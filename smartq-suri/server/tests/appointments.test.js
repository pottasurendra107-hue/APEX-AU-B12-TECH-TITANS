import { describe, it, expect } from 'vitest';
import request from 'supertest';
import './setup.js';
import { createApp } from '../src/app.js';
import { seedDatabase } from '../src/seed/seed.js';
import { getTodayDateKey } from '../src/utils/dateUtils.js';

const app = createApp();

async function loginAs(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.data.accessToken;
}

describe('OPD Appointments API', () => {
  it('checks slot availability, books OPD visit, rejects double-booking, reschedules, checks in, and cancels', async () => {
    const { hospital, departments, staff } = await seedDatabase();
    const genDept = departments.genDept;
    const today = getTodayDateKey();

    const patient1Token = await loginAs('patient1@example.com', 'Patient123!');
    const patient2Token = await loginAs('patient2@example.com', 'Patient123!');

    const slotsRes = await request(app).get('/api/appointments/slots').query({
      organizationId: hospital._id.toString(),
      serviceId: genDept._id.toString(),
      date: today,
    });
    expect(slotsRes.status).toBe(200);
    expect(slotsRes.body.data.isOpen).toBe(true);
    const openSlot = slotsRes.body.data.slots.find((s) => s.available && s.startTime === '11:30');
    expect(openSlot).toBeDefined();

    // Book 11:30
    const bookRes = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({
        organizationId: hospital._id.toString(),
        serviceId: genDept._id.toString(),
        assignedStaffId: staff.docChen._id.toString(),
        scheduledDate: today,
        startTime: '11:30',
        visitType: 'follow-up',
        notes: 'Fever follow-up',
      });
    expect(bookRes.status).toBe(201);
    expect(bookRes.body.data.appointment.status).toBe('booked');
    const apptId = bookRes.body.data.appointment._id;

    // Double-booking same slot -> 409
    const doubleBookRes = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${patient2Token}`)
      .send({
        organizationId: hospital._id.toString(),
        serviceId: genDept._id.toString(),
        scheduledDate: today,
        startTime: '11:30',
      });
    expect(doubleBookRes.status).toBe(409);

    // Patient 2 cannot cancel Patient 1's appointment -> 403
    const unauthCancel = await request(app)
      .patch(`/api/appointments/${apptId}/status`)
      .set('Authorization', `Bearer ${patient2Token}`)
      .send({ status: 'cancelled' });
    expect(unauthCancel.status).toBe(403);

    // Reschedule to 12:00
    const reschedRes = await request(app)
      .patch(`/api/appointments/${apptId}/reschedule`)
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({ scheduledDate: today, startTime: '12:00' });
    expect(reschedRes.status).toBe(200);
    expect(reschedRes.body.data.appointment.startTime).toBe('12:00');

    // Patient 4 books 11:30 (unique patient in GEN queue) and checks in -> gets appointment-priority token
    const patient4Token = await loginAs('patient4@example.com', 'Patient123!');
    const book4Res = await request(app)
      .post('/api/appointments')
      .set('Authorization', `Bearer ${patient4Token}`)
      .send({
        organizationId: hospital._id.toString(),
        serviceId: genDept._id.toString(),
        scheduledDate: today,
        startTime: '11:30',
      });
    expect(book4Res.status).toBe(201);

    const checkInRes = await request(app)
      .post(`/api/appointments/${book4Res.body.data.appointment._id}/check-in`)
      .set('Authorization', `Bearer ${patient4Token}`);
    expect(checkInRes.status).toBe(201);
    expect(checkInRes.body.data.appointment.status).toBe('checked-in');
    expect(checkInRes.body.data.queueEntry.triagePriority).toBe('appointment');
    expect(checkInRes.body.data.queueEntry.tokenNumber).toMatch(/^GEN-\d{3}$/);

    // Cancel appointment 1
    const cancelRes = await request(app)
      .patch(`/api/appointments/${apptId}/status`)
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({ status: 'cancelled' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.appointment.status).toBe('cancelled');
  });
});

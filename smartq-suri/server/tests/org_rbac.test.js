import { describe, it, expect } from 'vitest';
import request from 'supertest';
import './setup.js';
import { createApp } from '../src/app.js';
import { seedDatabase } from '../src/seed/seed.js';

const app = createApp();

async function loginAs(email, password) {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.data.accessToken;
}

describe('Hospital, Departments, Rooms & RBAC', () => {
  it('lists hospitals publicly and fetches departments, rooms, and doctors by slug', async () => {
    await seedDatabase();
    const listRes = await request(app).get('/api/organizations');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.organizations.length).toBe(1);

    const detailRes = await request(app).get('/api/organizations/apex-care-hospital');
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.services.length).toBe(5);
    expect(detailRes.body.data.counters.length).toBe(4);
    expect(detailRes.body.data.doctors.length).toBe(4);
  });

  it('blocks patient and staff from admin-only endpoints with 403', async () => {
    const { hospital } = await seedDatabase();
    const patientToken = await loginAs('patient1@example.com', 'Patient123!');
    const doctorToken = await loginAs('doctor.chen@apexcare.org', 'Staff123!');

    const patientCreateDept = await request(app)
      .post(`/api/organizations/${hospital._id}/services`)
      .set('Authorization', `Bearer ${patientToken}`)
      .send({ name: 'Dental', code: 'DEN', durationMinutes: 20 });
    expect(patientCreateDept.status).toBe(403);

    const doctorCreateDept = await request(app)
      .post(`/api/organizations/${hospital._id}/services`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ name: 'Dental', code: 'DEN', durationMinutes: 20 });
    expect(doctorCreateDept.status).toBe(403);

    const doctorAnalytics = await request(app)
      .get(`/api/analytics/${hospital._id}`)
      .set('Authorization', `Bearer ${doctorToken}`);
    expect(doctorAnalytics.status).toBe(403);
  });

  it('allows hospital admin to create a new department and OPD room', async () => {
    const { hospital } = await seedDatabase();
    const adminToken = await loginAs('admin@apexcare.org', 'Admin123!');

    const deptRes = await request(app)
      .post(`/api/organizations/${hospital._id}/services`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Dermatology',
        code: 'DERM',
        durationMinutes: 15,
        avgConsultationMinutes: 15,
        fee: 60,
      });
    expect(deptRes.status).toBe(201);
    expect(deptRes.body.data.service.code).toBe('DERM');

    const roomRes = await request(app)
      .post(`/api/organizations/${hospital._id}/counters`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'OPD-202 Dermatology',
        roomNumber: 'OPD-202',
        number: 5,
        departmentId: deptRes.body.data.service._id,
        status: 'open',
      });
    expect(roomRes.status).toBe(201);
    expect(roomRes.body.data.counter.roomNumber).toBe('OPD-202');
  });
});

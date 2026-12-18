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

describe('Hospital Priority Queue & Analytics API', () => {
  it('enforces triage priority ordering (emergency > priority > walk-in), skip/recall, consultation notes, and analytics', async () => {
    const { hospital, departments, rooms } = await seedDatabase();
    const pedDept = departments.pedDept;
    const room1 = rooms.room1; // handles genDept & pedDept

    const patient1Token = await loginAs('patient1@example.com', 'Patient123!');
    const patient2Token = await loginAs('patient2@example.com', 'Patient123!');
    const doctorToken = await loginAs('doctor.chen@apexcare.org', 'Staff123!');
    const receptionToken = await loginAs('reception@apexcare.org', 'Staff123!');
    const adminToken = await loginAs('admin@apexcare.org', 'Admin123!');

    // 1. Patient 1 joins Pediatrics as walk-in -> PED-001
    const walkInRes = await request(app)
      .post('/api/queue/join')
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({
        organizationId: hospital._id.toString(),
        serviceId: pedDept._id.toString(),
        triagePriority: 'walk-in',
        notes: 'Routine checkup',
      });
    expect(walkInRes.status).toBe(201);
    expect(walkInRes.body.data.entry.tokenNumber).toBe('PED-001');

    // Duplicate active token in same department -> 409
    const dupRes = await request(app)
      .post('/api/queue/join')
      .set('Authorization', `Bearer ${patient1Token}`)
      .send({
        organizationId: hospital._id.toString(),
        serviceId: pedDept._id.toString(),
      });
    expect(dupRes.status).toBe(409);

    // 2. Receptionist registers a walk-in patient and issues an EMERGENCY token in Pediatrics -> PED-002
    const newPatientRes = await request(app)
      .post('/api/auth/patients')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({
        name: 'Emergency Child',
        email: 'emerg.child@example.com',
        age: 6,
        gender: 'female',
      });
    expect(newPatientRes.status).toBe(201);
    const emergPatientId = newPatientRes.body.data.patient._id;

    const emergJoinRes = await request(app)
      .post('/api/queue/join')
      .set('Authorization', `Bearer ${receptionToken}`)
      .send({
        organizationId: hospital._id.toString(),
        serviceId: pedDept._id.toString(),
        patientId: emergPatientId,
        triagePriority: 'emergency',
        notes: 'High fever & breathing difficulty',
      });
    expect(emergJoinRes.status).toBe(201);
    expect(emergJoinRes.body.data.entry.tokenNumber).toBe('PED-002');
    const emergEntryId = emergJoinRes.body.data.entry._id;

    // 3. Doctor calls next in Pediatrics -> MUST pick PED-002 (emergency) before PED-001 (walk-in)
    const callRes = await request(app)
      .post('/api/queue/call-next')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ counterId: room1._id.toString(), serviceId: pedDept._id.toString() });
    expect(callRes.status).toBe(200);
    expect(callRes.body.data.entry._id).toBe(emergEntryId);
    expect(callRes.body.data.entry.status).toBe('called');

    // 4. Start consultation -> in-consultation
    const startRes = await request(app)
      .post(`/api/queue/${emergEntryId}/start`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({});
    expect(startRes.status).toBe(200);
    expect(startRes.body.data.entry.status).toBe('in-consultation');

    // 5. Complete visit with prescription notes
    const completeRes = await request(app)
      .post(`/api/queue/${emergEntryId}/complete`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ doctorPrescriptionNotes: 'Prescribed nebulizer & paracetamol syrup.' });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.entry.status).toBe('completed');
    expect(completeRes.body.data.entry.doctorPrescriptionNotes).toContain('nebulizer');

    // 6. Call next (PED-001), skip it, then recall it -> re-queued
    const callWalkIn = await request(app)
      .post('/api/queue/call-next')
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({ counterId: room1._id.toString(), serviceId: pedDept._id.toString() });
    expect(callWalkIn.status).toBe(200);
    const walkInId = callWalkIn.body.data.entry._id;

    const skipRes = await request(app)
      .post(`/api/queue/${walkInId}/skip`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({});
    expect(skipRes.status).toBe(200);
    expect(skipRes.body.data.entry.status).toBe('skipped');

    const recallRes = await request(app)
      .post(`/api/queue/${walkInId}/recall`)
      .set('Authorization', `Bearer ${doctorToken}`)
      .send({});
    expect(recallRes.status).toBe(200);
    expect(recallRes.body.data.entry.status).toBe('re-queued');

    // 7. Hospital Admin Analytics
    const analyticsRes = await request(app)
      .get(`/api/analytics/${hospital._id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.data.kpis.totalServed).toBeGreaterThanOrEqual(2);
    expect(analyticsRes.body.data.priorityBreakdown.emergency).toBeGreaterThanOrEqual(1);
    expect(patient2Token).toBeDefined();
  });
});

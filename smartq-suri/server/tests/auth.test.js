import { describe, it, expect } from 'vitest';
import request from 'supertest';
import './setup.js';
import { createApp } from '../src/app.js';

const app = createApp();

describe('Patient & Staff Auth API', () => {
  const validPatient = {
    name: 'Alice Tester',
    email: 'alice@example.com',
    password: 'Password123',
    phone: '+1-555-0001',
    age: 31,
    gender: 'female',
    bloodGroup: 'O+',
  };

  it('registers a new patient with auto-generated MRN (patientId) and returns tokens', async () => {
    const res = await request(app).post('/api/auth/register').send(validPatient);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('alice@example.com');
    expect(res.body.data.user.role).toBe('customer');
    expect(res.body.data.user.patientId).toMatch(/^PAT-\d{4}-\d{4}$/);
    expect(res.body.data.user.bloodGroup).toBe('O+');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.refreshToken).toBeDefined();
  });

  it('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send(validPatient);
    const res = await request(app).post('/api/auth/register').send(validPatient);
    expect(res.status).toBe(409);
  });

  it('rejects invalid input with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: '123',
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs in, accesses /me, refreshes tokens, and logs out', async () => {
    await request(app).post('/api/auth/register').send(validPatient);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: validPatient.email,
      password: validPatient.password,
    });
    expect(loginRes.status).toBe(200);
    const { accessToken, refreshToken } = loginRes.body.data;

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe(validPatient.email);

    const refreshRes = await request(app).post('/api/auth/refresh').send({ refreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeDefined();

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${refreshRes.body.data.accessToken}`);
    expect(logoutRes.status).toBe(200);

    const revokedRes = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: refreshRes.body.data.refreshToken });
    expect(revokedRes.status).toBe(401);
  });

  it('rejects unauthenticated access to /me with 401', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });
});

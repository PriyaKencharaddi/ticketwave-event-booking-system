import request from 'supertest';
import app from '../src/app';
import prisma from '../src/config/db';

beforeEach(async () => {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Auth API (/api/auth)', () => {
  it('registers a new user and returns a JWT token', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'Password@123',
    });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('token');
    expect(res.body.user.email).toBe('aarav@example.com');
  });

  it('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'Password@123',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Aarav Duplicate',
      email: 'aarav@example.com',
      password: 'Password@123',
    });

    expect(res.status).toBe(409);
  });

  it('logs in an existing user and returns a JWT token', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Aarav Sharma',
      email: 'aarav@example.com',
      password: 'Password@123',
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'aarav@example.com',
      password: 'Password@123',
    });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
  });
});

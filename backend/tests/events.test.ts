import request from 'supertest';
import app from '../src/app';
import prisma from '../src/config/db';

let adminToken: string;
let userToken: string;

beforeEach(async () => {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();

  const adminRes = await request(app).post('/api/auth/register').send({
    name: 'Admin User',
    email: 'admin@ticketwave.in',
    password: 'Password@123',
    role: 'ADMIN',
  });
  adminToken = adminRes.body.token;

  const userRes = await request(app).post('/api/auth/register').send({
    name: 'Regular User',
    email: 'user@ticketwave.in',
    password: 'Password@123',
    role: 'USER',
  });
  userToken = userRes.body.token;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Events API (/api/events)', () => {
  const sampleEvent = {
    eventCode: 'EVT-2026-NEON',
    name: 'Neon Nights Tour',
    venue: 'MMRDA Grounds, Mumbai',
    category: 'Concert',
    dateTime: new Date(Date.now() + 86400000 * 7).toISOString(),
    ticketPrice: 1499,
    seatsAvailable: 100,
  };

  it('allows Admin to create an event and rejects duplicate eventCode', async () => {
    const res1 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(sampleEvent);
    expect(res1.status).toBe(201);

    const res2 = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(sampleEvent);
    expect(res2.status).toBe(409);
  });

  it('blocks non-admin users from creating events with 403', async () => {
    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${userToken}`)
      .send(sampleEvent);
    expect(res.status).toBe(403);
  });

  it('searches events by category and price range', async () => {
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(sampleEvent);

    const res = await request(app)
      .get('/api/events/search?category=Concert&minPrice=1000&maxPrice=2000')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(1);
    expect(res.body[0].eventCode).toBe('EVT-2026-NEON');
  });

  it('lists only events that have not yet started', async () => {
    await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(sampleEvent);

    await prisma.event.create({
      data: {
        ...sampleEvent,
        eventCode: 'EVT-PAST-01',
        dateTime: new Date(Date.now() - 60_000),
      },
    });

    const res = await request(app).get('/api/events');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].eventCode).toBe('EVT-2026-NEON');
  });
});

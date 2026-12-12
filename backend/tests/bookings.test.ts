import request from 'supertest';
import app from '../src/app';
import prisma from '../src/config/db';

let adminToken: string;
let userToken: string;
let otherUserToken: string;
let eventId: number;

beforeEach(async () => {
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();

  const adminRes = await request(app).post('/api/auth/register').send({
    name: 'Admin',
    email: 'admin@ticketwave.in',
    password: 'Password@123',
    role: 'ADMIN',
  });
  adminToken = adminRes.body.token;

  const userRes = await request(app).post('/api/auth/register').send({
    name: 'Aarav',
    email: 'aarav@ticketwave.in',
    password: 'Password@123',
  });
  userToken = userRes.body.token;

  const otherRes = await request(app).post('/api/auth/register').send({
    name: 'Rohan',
    email: 'rohan@ticketwave.in',
    password: 'Password@123',
  });
  otherUserToken = otherRes.body.token;

  const eventRes = await request(app)
    .post('/api/events')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      eventCode: 'EVT-BOOK-01',
      name: 'Synthwave Live',
      venue: 'Bengaluru Arena',
      category: 'Concert',
      dateTime: new Date(Date.now() + 86400000 * 5).toISOString(),
      ticketPrice: 1500,
      seatsAvailable: 10,
    });
  eventId = eventRes.body.id;
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe('Bookings API (/api/bookings & /api/events/:id/book)', () => {
  it('books tickets, calculates total price, and decrements seatsAvailable', async () => {
    const res = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 3 });

    expect(res.status).toBe(201);
    expect(res.body.totalPrice).toBe(4500);
    expect(res.body.status).toBe('CONFIRMED');

    const event = await prisma.event.findUnique({ where: { id: eventId } });
    expect(event?.seatsAvailable).toBe(7);
  });

  it('always records the event ticket price, not a client-supplied price', async () => {
    const res = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 2, unitPrice: 1 });

    expect(res.status).toBe(201);
    expect(res.body.totalPrice).toBe(3000);
  });

  it('rejects fractional, zero, or excess ticket counts without changing seats', async () => {
    const bad1 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 0 });
    expect(bad1.status).toBe(400);

    const bad2 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 1.5 });
    expect(bad2.status).toBe(400);

    const bad3 = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 15 });
    expect(bad3.status).toBe(400);

    const event = await prisma.event.findUnique({ where: { id: eventId } });
    expect(event?.seatsAvailable).toBe(10);
  });

  it('allows owner to cancel booking once and restores seats, blocking other users and double cancels', async () => {
    const bookRes = await request(app)
      .post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ tickets: 4 });
    const bookingId = bookRes.body.id;

    const forbidden = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${otherUserToken}`);
    expect(forbidden.status).toBe(403);

    const cancelRes = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.status).toBe('CANCELLED');

    const event = await prisma.event.findUnique({ where: { id: eventId } });
    expect(event?.seatsAvailable).toBe(10);

    const doubleCancel = await request(app)
      .post(`/api/bookings/${bookingId}/cancel`)
      .set('Authorization', `Bearer ${userToken}`);
    expect(doubleCancel.status).toBe(400);
  });
});

import prisma from '../config/db';

export interface EventInput {
  eventCode: string;
  name: string;
  description?: string;
  venue: string;
  category: string;
  dateTime: string | Date;
  ticketPrice: number;
  seatsAvailable: number;
  totalSeats?: number;
}

export class EventService {
  static async createEvent(data: EventInput) {
    const { eventCode, name, description, venue, category, dateTime, ticketPrice, seatsAvailable, totalSeats } = data;
    if (!eventCode || !name || !venue || !category || !dateTime || ticketPrice == null || seatsAvailable == null) {
      throw { status: 400, message: 'All event fields are required' };
    }
    if (ticketPrice < 0 || !Number.isInteger(seatsAvailable) || seatsAvailable < 0) {
      throw { status: 400, message: 'Invalid ticket price or seatsAvailable' };
    }

    const duplicate = await prisma.event.findUnique({ where: { eventCode } });
    if (duplicate) {
      throw { status: 409, message: `Event code '${eventCode}' already exists` };
    }

    return prisma.event.create({
      data: {
        eventCode,
        name,
        description: description || 'Live scheduled showcase in the TicketWave 3D Studio amphitheater.',
        venue,
        category,
        dateTime: new Date(dateTime),
        ticketPrice: Number(ticketPrice),
        seatsAvailable: Number(seatsAvailable),
        totalSeats: Number(totalSeats || 240),
      },
    });
  }

  static async getUpcomingEvents() {
    return prisma.event.findMany({
      where: { dateTime: { gt: new Date() } },
      orderBy: { dateTime: 'asc' },
    });
  }

  static async searchEvents(filters: {
    name?: string;
    venue?: string;
    category?: string;
    startDate?: string;
    endDate?: string;
    minPrice?: string;
    maxPrice?: string;
  }) {
    const where: any = {};

    if (filters.name) {
      where.name = { contains: filters.name };
    }
    if (filters.venue) {
      where.venue = { contains: filters.venue };
    }
    if (filters.category && filters.category !== 'All') {
      where.category = { equals: filters.category };
    }
    if (filters.startDate || filters.endDate) {
      where.dateTime = {};
      if (filters.startDate) where.dateTime.gte = new Date(filters.startDate);
      if (filters.endDate) where.dateTime.lte = new Date(filters.endDate);
    }
    if (filters.minPrice || filters.maxPrice) {
      where.ticketPrice = {};
      if (filters.minPrice) where.ticketPrice.gte = Number(filters.minPrice);
      if (filters.maxPrice) where.ticketPrice.lte = Number(filters.maxPrice);
    }

    return prisma.event.findMany({ where, orderBy: { dateTime: 'asc' } });
  }

  static async updateEvent(id: number, data: Partial<EventInput>) {
    const existing = await prisma.event.findUnique({ where: { id } });
    if (!existing) {
      throw { status: 404, message: 'Event not found' };
    }

    if (data.eventCode && data.eventCode !== existing.eventCode) {
      const duplicate = await prisma.event.findUnique({ where: { eventCode: data.eventCode } });
      if (duplicate) {
        throw { status: 409, message: `Event code '${data.eventCode}' already exists` };
      }
    }

    return prisma.event.update({
      where: { id },
      data: {
        ...data,
        dateTime: data.dateTime ? new Date(data.dateTime) : undefined,
      },
    });
  }

  static async deleteEvent(id: number) {
    const existing = await prisma.event.findUnique({ where: { id } });
    if (!existing) {
      throw { status: 404, message: 'Event not found' };
    }
    await prisma.booking.deleteMany({ where: { eventId: id } });
    return prisma.event.delete({ where: { id } });
  }

  static async addSeats(id: number, seats: number) {
    if (!Number.isInteger(seats) || seats < 1) {
      throw { status: 400, message: 'Seats to add must be a whole number of at least 1' };
    }
    const existing = await prisma.event.findUnique({ where: { id } });
    if (!existing) {
      throw { status: 404, message: 'Event not found' };
    }
    const updatedSeats = Math.min(existing.totalSeats, existing.seatsAvailable + seats);
    return prisma.event.update({
      where: { id },
      data: { seatsAvailable: updatedSeats },
    });
  }
}

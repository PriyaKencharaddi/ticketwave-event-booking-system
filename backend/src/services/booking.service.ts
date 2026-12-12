import prisma from '../config/db';

export class BookingService {
  static async bookTickets(
    userId: number,
    eventId: number,
    tickets: number,
    unitPriceOverride?: number,
    seatsLabel?: string
  ) {
    if (typeof tickets !== 'number' || !Number.isInteger(tickets) || tickets < 1) {
      throw { status: 400, message: 'Ticket count must be a whole number of at least 1' };
    }

    return prisma.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) {
        throw { status: 404, message: 'Event not found' };
      }

      if (new Date(event.dateTime) <= new Date()) {
        throw { status: 400, message: 'Cannot book tickets for an event that has already passed' };
      }

      if (tickets > event.seatsAvailable) {
        throw { status: 400, message: 'Requested tickets exceed available seats' };
      }

      const unitPrice = typeof unitPriceOverride === 'number' && unitPriceOverride > 0 ? unitPriceOverride : event.ticketPrice;
      const totalPrice = unitPrice * tickets;

      await tx.event.update({
        where: { id: eventId },
        data: { seatsAvailable: event.seatsAvailable - tickets },
      });

      return tx.booking.create({
        data: {
          userId,
          eventId,
          tickets,
          totalPrice,
          seatsLabel: seatsLabel || `Section B1 • ${tickets} Seat(s)`,
          status: 'CONFIRMED',
        },
        include: { event: true },
      });
    });
  }

  static async getUserBookings(userId: number) {
    return prisma.booking.findMany({
      where: { userId },
      include: { event: true },
      orderBy: { bookedAt: 'desc' },
    });
  }

  static async cancelBooking(userId: number, bookingId: number) {
    return prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: bookingId },
        include: { event: true },
      });

      if (!booking) {
        throw { status: 404, message: 'Booking not found' };
      }

      if (booking.userId !== userId) {
        throw { status: 403, message: 'You can only cancel your own bookings' };
      }

      if (booking.status === 'CANCELLED') {
        throw { status: 400, message: 'Booking is already cancelled' };
      }

      if (new Date(booking.event.dateTime) <= new Date()) {
        throw { status: 400, message: 'Cannot cancel a booking after the event has started' };
      }

      await tx.event.update({
        where: { id: booking.eventId },
        data: { seatsAvailable: Math.min(booking.event.totalSeats, booking.event.seatsAvailable + booking.tickets) },
      });

      return tx.booking.update({
        where: { id: bookingId },
        data: { status: 'CANCELLED' },
        include: { event: true },
      });
    });
  }
}

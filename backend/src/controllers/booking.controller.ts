import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth';
import { BookingService } from '../services/booking.service';

export class BookingController {
  static async book(req: AuthRequest, res: Response) {
    try {
      const booking = await BookingService.bookTickets(
        req.user!.id,
        Number(req.params.id),
        req.body.tickets,
        req.body.unitPrice,
        req.body.seatsLabel
      );
      res.status(201).json(booking);
    } catch (err: any) {
      res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
    }
  }

  static async myBookings(req: AuthRequest, res: Response) {
    try {
      const bookings = await BookingService.getUserBookings(req.user!.id);
      res.status(200).json(bookings);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Internal server error' });
    }
  }

  static async cancel(req: AuthRequest, res: Response) {
    try {
      const booking = await BookingService.cancelBooking(req.user!.id, Number(req.params.id));
      res.status(200).json(booking);
    } catch (err: any) {
      res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
    }
  }
}

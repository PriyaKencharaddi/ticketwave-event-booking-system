import { Response } from 'express';
import { AuthRequest } from '../middlewares/auth';
import { EventService } from '../services/event.service';

export class EventController {
  static async create(req: AuthRequest, res: Response) {
    try {
      const event = await EventService.createEvent(req.body);
      res.status(201).json(event);
    } catch (err: any) {
      res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
    }
  }

  static async listUpcoming(_req: AuthRequest, res: Response) {
    try {
      const events = await EventService.getUpcomingEvents();
      res.status(200).json(events);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Internal server error' });
    }
  }

  static async search(req: AuthRequest, res: Response) {
    try {
      const events = await EventService.searchEvents(req.query as any);
      res.status(200).json(events);
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Internal server error' });
    }
  }

  static async update(req: AuthRequest, res: Response) {
    try {
      const event = await EventService.updateEvent(Number(req.params.id), req.body);
      res.status(200).json(event);
    } catch (err: any) {
      res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
    }
  }

  static async remove(req: AuthRequest, res: Response) {
    try {
      await EventService.deleteEvent(Number(req.params.id));
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (err: any) {
      res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
    }
  }

  static async addSeats(req: AuthRequest, res: Response) {
    try {
      const event = await EventService.addSeats(Number(req.params.id), req.body.seats);
      res.status(200).json(event);
    } catch (err: any) {
      res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
    }
  }
}

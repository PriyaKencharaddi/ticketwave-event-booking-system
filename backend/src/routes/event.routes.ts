import { Router } from 'express';
import { authenticate, requireAdmin } from '../middlewares/auth';
import { EventController } from '../controllers/event.controller';
import { BookingController } from '../controllers/booking.controller';

const router = Router();

router.get('/', EventController.listUpcoming);
router.get('/search', EventController.search);
router.post('/', authenticate, requireAdmin, EventController.create);
router.put('/:id', authenticate, requireAdmin, EventController.update);
router.delete('/:id', authenticate, requireAdmin, EventController.remove);
router.post('/:id/add-seats', authenticate, requireAdmin, EventController.addSeats);
router.post('/:id/book', authenticate, BookingController.book);

export default router;

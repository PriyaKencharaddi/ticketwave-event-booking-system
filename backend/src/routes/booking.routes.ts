import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import { BookingController } from '../controllers/booking.controller';

const router = Router();
router.get('/me', authenticate, BookingController.myBookings);
router.post('/:id/cancel', authenticate, BookingController.cancel);

export default router;

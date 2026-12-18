import { Router } from 'express';
import {
  getSlots,
  createAppointment,
  listAppointments,
  rescheduleAppointment,
  updateAppointmentStatus,
  checkInAppointment,
} from '../controllers/appointmentController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createAppointmentSchema,
  rescheduleAppointmentSchema,
  updateAppointmentStatusSchema,
} from '../validators/appointmentValidator.js';

const router = Router();

router.get('/slots', getSlots);
router.get('/', authenticate, listAppointments);
router.post('/', authenticate, validate(createAppointmentSchema), createAppointment);
router.patch(
  '/:id/reschedule',
  authenticate,
  validate(rescheduleAppointmentSchema),
  rescheduleAppointment
);
router.patch(
  '/:id/status',
  authenticate,
  validate(updateAppointmentStatusSchema),
  updateAppointmentStatus
);
router.post('/:id/check-in', authenticate, checkInAppointment);

export default router;

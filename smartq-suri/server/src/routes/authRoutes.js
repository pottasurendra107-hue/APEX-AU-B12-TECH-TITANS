import { Router } from 'express';
import {
  register,
  login,
  refresh,
  logout,
  me,
  listPatients,
  registerWalkInPatient,
  listOrgStaff,
  createStaff,
  updateStaff,
} from '../controllers/authController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import {
  registerSchema,
  loginSchema,
  refreshSchema,
  createWalkInPatientSchema,
  createStaffSchema,
  updateStaffSchema,
} from '../validators/authValidator.js';

const router = Router();

router.post('/register', authRateLimiter, validate(registerSchema), register);
router.post('/login', authRateLimiter, validate(loginSchema), login);
router.post('/refresh', validate(refreshSchema), refresh);
router.post('/logout', authenticate, logout);
router.get('/me', authenticate, me);

router.get('/patients', authenticate, authorizeRoles('staff', 'admin'), listPatients);
router.post(
  '/patients',
  authenticate,
  authorizeRoles('staff', 'admin'),
  validate(createWalkInPatientSchema),
  registerWalkInPatient
);

router.get('/staff', authenticate, authorizeRoles('staff', 'admin'), listOrgStaff);
router.post('/staff', authenticate, authorizeRoles('admin'), validate(createStaffSchema), createStaff);
router.patch('/staff/:id', authenticate, authorizeRoles('admin'), validate(updateStaffSchema), updateStaff);

export default router;

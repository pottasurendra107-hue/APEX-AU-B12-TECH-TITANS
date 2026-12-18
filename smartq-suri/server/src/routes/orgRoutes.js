import { Router } from 'express';
import {
  listOrganizations,
  getOrganization,
  listPublicDoctors,
  createOrganization,
  updateOrganization,
  deleteOrganization,
} from '../controllers/orgController.js';
import {
  listServices,
  createService,
  updateService,
  deleteService,
} from '../controllers/serviceController.js';
import {
  listCounters,
  createCounter,
  updateCounter,
  updateCounterStatus,
} from '../controllers/counterController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createOrgSchema,
  updateOrgSchema,
  createServiceSchema,
  updateServiceSchema,
  createCounterSchema,
  updateCounterSchema,
  updateCounterStatusSchema,
} from '../validators/orgValidator.js';

const router = Router();

router.get('/', listOrganizations);
router.get('/:idOrSlug', getOrganization);
router.get('/:orgId/doctors', listPublicDoctors);
router.post('/', authenticate, authorizeRoles('admin'), validate(createOrgSchema), createOrganization);
router.patch('/:id', authenticate, authorizeRoles('admin'), validate(updateOrgSchema), updateOrganization);
router.delete('/:id', authenticate, authorizeRoles('admin'), deleteOrganization);

router.get('/:orgId/services', listServices);
router.post(
  '/:orgId/services',
  authenticate,
  authorizeRoles('admin'),
  validate(createServiceSchema),
  createService
);
router.patch(
  '/services/:serviceId',
  authenticate,
  authorizeRoles('admin'),
  validate(updateServiceSchema),
  updateService
);
router.delete('/services/:serviceId', authenticate, authorizeRoles('admin'), deleteService);

router.get('/:orgId/counters', listCounters);
router.post(
  '/:orgId/counters',
  authenticate,
  authorizeRoles('admin'),
  validate(createCounterSchema),
  createCounter
);
router.patch(
  '/counters/:counterId',
  authenticate,
  authorizeRoles('admin'),
  validate(updateCounterSchema),
  updateCounter
);
router.patch(
  '/counters/:counterId/status',
  authenticate,
  authorizeRoles('staff', 'admin'),
  validate(updateCounterStatusSchema),
  updateCounterStatus
);

export default router;

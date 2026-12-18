import { Router } from 'express';
import {
  joinQueue,
  getLiveBoard,
  getMyQueueEntries,
  callNext,
  createQueueActionHandler,
} from '../controllers/queueController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  joinQueueSchema,
  callNextSchema,
  queueActionSchema,
} from '../validators/queueValidator.js';

const router = Router();

router.get('/board/:orgId', getLiveBoard);
router.get('/my', authenticate, getMyQueueEntries);
router.post('/join', authenticate, validate(joinQueueSchema), joinQueue);

router.post('/call-next', authenticate, authorizeRoles('staff', 'admin'), validate(callNextSchema), callNext);
router.post('/:id/start', authenticate, authorizeRoles('staff', 'admin'), validate(queueActionSchema), createQueueActionHandler('start'));
router.post('/:id/complete', authenticate, authorizeRoles('staff', 'admin'), validate(queueActionSchema), createQueueActionHandler('complete'));
router.post('/:id/skip', authenticate, authorizeRoles('staff', 'admin'), validate(queueActionSchema), createQueueActionHandler('skip'));
router.post('/:id/recall', authenticate, authorizeRoles('staff', 'admin'), validate(queueActionSchema), createQueueActionHandler('recall'));
router.post('/:id/hold', authenticate, authorizeRoles('staff', 'admin'), validate(queueActionSchema), createQueueActionHandler('hold'));
router.post('/:id/cancel', authenticate, validate(queueActionSchema), createQueueActionHandler('cancel'));

export default router;

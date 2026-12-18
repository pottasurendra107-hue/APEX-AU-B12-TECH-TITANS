import { Router } from 'express';
import { getAnalytics } from '../controllers/analyticsController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, authorizeRoles('admin'), getAnalytics);
router.get('/:orgId', authenticate, authorizeRoles('admin'), getAnalytics);

export default router;

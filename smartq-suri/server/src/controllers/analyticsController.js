import { getOrganizationAnalytics } from '../services/analyticsService.js';
import { ensureOrgScope } from '../middleware/auth.js';
import { AppError } from '../utils/AppError.js';

export async function getAnalytics(req, res, next) {
  try {
    const orgId = req.params.orgId || req.user.organizationId;
    if (!orgId) {
      throw new AppError('Organization ID required', 400, 'ORG_REQUIRED');
    }
    ensureOrgScope(req, orgId);

    const analytics = await getOrganizationAnalytics(orgId);
    res.json({ success: true, data: analytics });
  } catch (err) {
    next(err);
  }
}

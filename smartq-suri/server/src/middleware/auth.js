import { verifyAccessToken } from '../services/tokenService.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    const payload = verifyAccessToken(token);

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      throw new AppError('User account not found or inactive', 401, 'UNAUTHORIZED');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function authorizeRoles(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError('Insufficient permissions for this action', 403, 'FORBIDDEN'));
    }
    return next();
  };
}

export function ensureOrgScope(req, targetOrgId) {
  if (!req.user) {
    throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
  }
  if (req.user.role === 'customer') {
    return;
  }
  const userOrgId = req.user.organizationId?._id || req.user.organizationId;
  const targetId = targetOrgId?._id || targetOrgId;
  if (
    userOrgId &&
    targetId &&
    userOrgId.toString() !== targetId.toString()
  ) {
    throw new AppError('Access denied for another organization', 403, 'FORBIDDEN');
  }
}

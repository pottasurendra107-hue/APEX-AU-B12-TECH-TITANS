import { QueueEntry } from '../models/QueueEntry.js';
import {
  issueQueueToken,
  getLiveQueueBoard,
  callNextEntry,
  transitionQueueEntry,
} from '../services/queueService.js';
import { ensureOrgScope } from '../middleware/auth.js';
import { AppError } from '../utils/AppError.js';
import { getTodayDateKey } from '../utils/dateUtils.js';

export async function joinQueue(req, res, next) {
  try {
    const { organizationId, serviceId, patientId, triagePriority, notes } = req.body;
    const isStaffOrAdmin = req.user.role === 'staff' || req.user.role === 'admin';
    const targetCustomerId = isStaffOrAdmin && patientId ? patientId : req.user._id;
    const resolvedTriage = isStaffOrAdmin ? triagePriority || 'walk-in' : triagePriority === 'priority' ? 'priority' : 'walk-in';

    const entry = await issueQueueToken({
      organizationId,
      serviceId,
      customerId: targetCustomerId,
      triagePriority: resolvedTriage,
      notes,
    });
    res.status(201).json({ success: true, data: { entry } });
  } catch (err) {
    next(err);
  }
}

export async function getLiveBoard(req, res, next) {
  try {
    const { orgId } = req.params;
    const board = await getLiveQueueBoard(orgId, req.query.serviceId || null);
    res.json({ success: true, data: board });
  } catch (err) {
    next(err);
  }
}

export async function getMyQueueEntries(req, res, next) {
  try {
    const dateKey = req.query.date || getTodayDateKey();
    const filter = { customerId: req.user._id };
    if (req.query.history !== 'true') {
      filter.dateKey = dateKey;
    }

    const entries = await QueueEntry.find(filter)
      .sort({ createdAt: -1 })
      .limit(25)
      .populate('organizationId', 'name slug branchCode')
      .populate('serviceId', 'name code avgConsultationMinutes avgServiceTimeSec')
      .populate('counterId', 'name roomNumber number status');

    const enriched = await Promise.all(
      entries.map(async (entry) => {
        const obj = entry.toObject();
        if (obj.status === 'waiting' || obj.status === 're-queued') {
          const ahead = await QueueEntry.countDocuments({
            organizationId: obj.organizationId._id || obj.organizationId,
            serviceId: obj.serviceId._id || obj.serviceId,
            dateKey: obj.dateKey,
            status: { $in: ['waiting', 're-queued'] },
            $or: [
              { priority: { $gt: obj.priority } },
              { priority: obj.priority, sequenceNumber: { $lt: obj.sequenceNumber } },
            ],
          });
          obj.position = ahead + 1;
          const avgMin = obj.serviceId?.avgConsultationMinutes || 15;
          obj.estimatedWaitMinutes = Math.max(1, ahead * avgMin);
        } else {
          obj.position = 0;
          obj.estimatedWaitMinutes = 0;
        }
        return obj;
      })
    );

    res.json({ success: true, data: { entries: enriched } });
  } catch (err) {
    next(err);
  }
}

export async function callNext(req, res, next) {
  try {
    const orgId = req.user.organizationId || req.body.organizationId;
    if (!orgId) {
      throw new AppError('Hospital context required', 400, 'ORG_REQUIRED');
    }
    const entry = await callNextEntry({
      organizationId: orgId,
      counterId: req.body.counterId,
      serviceId: req.body.serviceId || null,
    });
    res.json({ success: true, data: { entry } });
  } catch (err) {
    next(err);
  }
}

export function createQueueActionHandler(action) {
  return async (req, res, next) => {
    try {
      const existing = await QueueEntry.findById(req.params.id);
      if (!existing) {
        throw new AppError('Queue entry not found', 404, 'QUEUE_ENTRY_NOT_FOUND');
      }

      if (req.user.role === 'customer') {
        if (action !== 'cancel' || existing.customerId.toString() !== req.user._id.toString()) {
          throw new AppError('Insufficient permissions', 403, 'FORBIDDEN');
        }
      } else {
        ensureOrgScope(req, existing.organizationId);
      }

      const entry = await transitionQueueEntry({
        entryId: req.params.id,
        organizationId: existing.organizationId,
        action,
        counterId: req.body?.counterId || null,
        notes: req.body?.notes,
        doctorPrescriptionNotes: req.body?.doctorPrescriptionNotes,
        actorUserId: req.user._id,
      });

      res.json({ success: true, data: { entry } });
    } catch (err) {
      next(err);
    }
  };
}

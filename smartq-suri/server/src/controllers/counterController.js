import { Counter } from '../models/Counter.js';
import { Organization } from '../models/Organization.js';
import { AppError } from '../utils/AppError.js';
import { ensureOrgScope } from '../middleware/auth.js';
import { emitOrgEvent } from '../services/socketService.js';

export async function listCounters(req, res, next) {
  try {
    const filter = { organizationId: req.params.orgId };
    if (req.query.includeInactive !== 'true') {
      filter.isActive = true;
    }
    const counters = await Counter.find(filter)
      .sort({ number: 1 })
      .populate('assignedStaffId', 'name email')
      .populate('serviceIds', 'name code')
      .populate('currentQueueEntryId', 'tokenNumber status');
    res.json({ success: true, data: { counters } });
  } catch (err) {
    next(err);
  }
}

export async function createCounter(req, res, next) {
  try {
    const { orgId } = req.params;
    ensureOrgScope(req, orgId);

    const org = await Organization.findById(orgId);
    if (!org) {
      throw new AppError('Organization not found', 404, 'ORG_NOT_FOUND');
    }

    const counter = await Counter.create({
      ...req.body,
      organizationId: orgId,
    });

    const populated = await Counter.findById(counter._id)
      .populate('assignedStaffId', 'name email')
      .populate('serviceIds', 'name code');

    emitOrgEvent(orgId, 'counter:updated', { counterId: counter._id });
    res.status(201).json({ success: true, data: { counter: populated } });
  } catch (err) {
    next(err);
  }
}

export async function updateCounter(req, res, next) {
  try {
    const counter = await Counter.findById(req.params.counterId);
    if (!counter) {
      throw new AppError('Counter not found', 404, 'COUNTER_NOT_FOUND');
    }
    ensureOrgScope(req, counter.organizationId);

    Object.assign(counter, req.body);
    await counter.save();

    const populated = await Counter.findById(counter._id)
      .populate('assignedStaffId', 'name email')
      .populate('serviceIds', 'name code')
      .populate('currentQueueEntryId', 'tokenNumber status');

    emitOrgEvent(counter.organizationId, 'counter:updated', { counterId: counter._id });
    res.json({ success: true, data: { counter: populated } });
  } catch (err) {
    next(err);
  }
}

export async function updateCounterStatus(req, res, next) {
  try {
    const counter = await Counter.findById(req.params.counterId);
    if (!counter) {
      throw new AppError('Counter not found', 404, 'COUNTER_NOT_FOUND');
    }
    ensureOrgScope(req, counter.organizationId);

    counter.status = req.body.status;
    await counter.save();

    emitOrgEvent(counter.organizationId, 'counter:updated', {
      counterId: counter._id,
      status: counter.status,
    });
    res.json({ success: true, data: { counter } });
  } catch (err) {
    next(err);
  }
}

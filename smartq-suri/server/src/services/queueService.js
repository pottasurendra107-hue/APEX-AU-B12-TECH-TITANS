import { DailySequence } from '../models/DailySequence.js';
import { QueueEntry, TRIAGE_PRIORITY_WEIGHTS } from '../models/QueueEntry.js';
import { Service } from '../models/Service.js';
import { Counter } from '../models/Counter.js';
import { Organization } from '../models/Organization.js';
import { Appointment } from '../models/Appointment.js';
import { User } from '../models/User.js';
import { getTodayDateKey } from '../utils/dateUtils.js';
import { AppError } from '../utils/AppError.js';
import { emitOrgEvent } from './socketService.js';

const ACTIVE_QUEUE_STATUSES = ['waiting', 'called', 'in-consultation', 'hold', 're-queued'];

export async function issueQueueToken({
  organizationId,
  serviceId,
  customerId,
  appointmentId = null,
  triagePriority = 'walk-in',
  notes = '',
}) {
  const [org, service] = await Promise.all([
    Organization.findById(organizationId),
    Service.findOne({ _id: serviceId, organizationId, isActive: true }),
  ]);

  if (!org || !org.isActive) {
    throw new AppError('Hospital not found or inactive', 404, 'ORG_NOT_FOUND');
  }
  if (!service) {
    throw new AppError('Department not found or inactive', 404, 'SERVICE_NOT_FOUND');
  }
  if (!appointmentId && org.settings?.allowWalkIns === false) {
    throw new AppError('Walk-in queue is disabled for this hospital', 403, 'WALKINS_DISABLED');
  }

  const dateKey = getTodayDateKey();

  const existingActive = await QueueEntry.findOne({
    organizationId,
    serviceId,
    customerId,
    dateKey,
    status: { $in: ACTIVE_QUEUE_STATUSES },
  });
  if (existingActive) {
    throw new AppError(
      `Patient already has an active token (${existingActive.tokenNumber}) in this department today`,
      409,
      'DUPLICATE_ACTIVE_TOKEN'
    );
  }

  const todayCount = await QueueEntry.countDocuments({ organizationId, serviceId, dateKey });
  if (todayCount >= service.maxDailyCapacity) {
    throw new AppError('Daily token limit reached for this department', 409, 'CAPACITY_REACHED');
  }

  const waitingAhead = await QueueEntry.countDocuments({
    organizationId,
    serviceId,
    dateKey,
    status: { $in: ['waiting', 're-queued'] },
  });

  const avgMin = service.avgConsultationMinutes || Math.round((service.avgServiceTimeSec || 900) / 60);
  const estimatedWaitMinutes = Math.max(0, waitingAhead * avgMin);

  const seqDoc = await DailySequence.findOneAndUpdate(
    { key: `${organizationId}:${serviceId}:${dateKey}` },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );

  const sequenceNumber = seqDoc.seq;
  const tokenNumber = `${service.code}-${String(sequenceNumber).padStart(3, '0')}`;
  const resolvedTriage = appointmentId && triagePriority === 'walk-in' ? 'appointment' : triagePriority;

  const entry = await QueueEntry.create({
    organizationId,
    serviceId,
    customerId,
    appointmentId,
    dateKey,
    sequenceNumber,
    tokenNumber,
    triagePriority: resolvedTriage,
    priority: TRIAGE_PRIORITY_WEIGHTS[resolvedTriage] || 1,
    estimatedWaitMinutes,
    notes,
    status: 'waiting',
    joinedAt: new Date(),
  });

  const populated = await QueueEntry.findById(entry._id)
    .populate('serviceId', 'name code avgConsultationMinutes avgServiceTimeSec fee')
    .populate('customerId', 'name email phone patientId age gender bloodGroup')
    .populate('counterId', 'name roomNumber number status');

  emitOrgEvent(organizationId, 'queue:updated', { action: 'joined', entryId: entry._id });
  return populated;
}

export async function getLiveQueueBoard(organizationId, serviceId = null) {
  const dateKey = getTodayDateKey();
  const filter = {
    organizationId,
    dateKey,
    status: { $in: [...ACTIVE_QUEUE_STATUSES, 'skipped'] },
  };
  if (serviceId) {
    filter.serviceId = serviceId;
  }

  const [entries, counters, services] = await Promise.all([
    QueueEntry.find(filter)
      .sort({ priority: -1, sequenceNumber: 1 })
      .populate('serviceId', 'name code avgConsultationMinutes avgServiceTimeSec')
      .populate('customerId', 'name email phone patientId age gender')
      .populate('counterId', 'name roomNumber number status'),
    Counter.find({ organizationId, isActive: true })
      .sort({ number: 1 })
      .populate('assignedStaffId', 'name email specialization availabilityStatus')
      .populate('serviceIds', 'name code')
      .populate('departmentId', 'name code')
      .populate('currentQueueEntryId', 'tokenNumber status customerId serviceId triagePriority'),
    Service.find({ organizationId, isActive: true }).sort({ name: 1 }),
  ]);

  const activeCountersCount = Math.max(
    1,
    counters.filter((c) => c.status === 'open' || c.status === 'busy').length
  );

  const waitingByService = new Map();
  const enrichedEntries = entries.map((entry) => {
    const obj = entry.toObject();
    if (obj.status === 'waiting' || obj.status === 're-queued') {
      const sId = obj.serviceId?._id?.toString() || obj.serviceId?.toString();
      const pos = (waitingByService.get(sId) || 0) + 1;
      waitingByService.set(sId, pos);
      const avgMin = obj.serviceId?.avgConsultationMinutes || 15;
      obj.position = pos;
      obj.estimatedWaitMinutes = Math.max(
        1,
        Math.round(((pos - 1) * avgMin) / activeCountersCount)
      );
    } else {
      obj.position = 0;
      obj.estimatedWaitMinutes = 0;
    }
    return obj;
  });

  return {
    dateKey,
    entries: enrichedEntries,
    counters,
    services,
    summary: {
      waiting: enrichedEntries.filter((e) => e.status === 'waiting' || e.status === 're-queued').length,
      called: enrichedEntries.filter((e) => e.status === 'called').length,
      inConsultation: enrichedEntries.filter((e) => e.status === 'in-consultation').length,
      hold: enrichedEntries.filter((e) => e.status === 'hold').length,
      skipped: enrichedEntries.filter((e) => e.status === 'skipped').length,
    },
  };
}

export async function callNextEntry({ organizationId, counterId, serviceId = null }) {
  const counter = await Counter.findOne({ _id: counterId, organizationId, isActive: true });
  if (!counter) {
    throw new AppError('OPD Room / Counter not found', 404, 'COUNTER_NOT_FOUND');
  }
  if (counter.status === 'closed' || counter.status === 'break') {
    throw new AppError(`Room ${counter.roomNumber || counter.name} is currently ${counter.status}`, 409, 'COUNTER_UNAVAILABLE');
  }
  if (counter.currentQueueEntryId) {
    const current = await QueueEntry.findById(counter.currentQueueEntryId);
    if (current && ['called', 'in-consultation'].includes(current.status)) {
      throw new AppError(
        `Room is already handling token ${current.tokenNumber}`,
        409,
        'COUNTER_BUSY'
      );
    }
  }

  const dateKey = getTodayDateKey();
  const allowedServiceIds = serviceId
    ? [serviceId]
    : counter.serviceIds?.length > 0
      ? counter.serviceIds
      : counter.departmentId
        ? [counter.departmentId]
        : null;

  const query = {
    organizationId,
    dateKey,
    status: { $in: ['waiting', 're-queued'] },
    ...(allowedServiceIds ? { serviceId: { $in: allowedServiceIds } } : {}),
  };

  const nextEntry = await QueueEntry.findOneAndUpdate(
    query,
    {
      $set: {
        status: 'called',
        counterId: counter._id,
        calledAt: new Date(),
      },
    },
    {
      sort: { priority: -1, sequenceNumber: 1 },
      new: true,
    }
  )
    .populate('serviceId', 'name code avgConsultationMinutes avgServiceTimeSec')
    .populate('customerId', 'name email phone patientId age gender bloodGroup')
    .populate('counterId', 'name roomNumber number status');

  if (!nextEntry) {
    throw new AppError('No waiting patients in queue', 404, 'QUEUE_EMPTY');
  }

  counter.currentQueueEntryId = nextEntry._id;
  counter.status = 'busy';
  await counter.save();

  emitOrgEvent(organizationId, 'queue:updated', {
    action: 'called',
    entryId: nextEntry._id,
    tokenNumber: nextEntry.tokenNumber,
    counterId: counter._id,
  });

  return nextEntry;
}

export async function transitionQueueEntry({
  entryId,
  organizationId,
  action,
  counterId = null,
  notes,
  doctorPrescriptionNotes,
  actorUserId = null,
}) {
  const entry = await QueueEntry.findOne({ _id: entryId, organizationId });
  if (!entry) {
    throw new AppError('Queue entry not found', 404, 'QUEUE_ENTRY_NOT_FOUND');
  }

  const now = new Date();
  let releaseCounter = false;

  switch (action) {
    case 'start': {
      if (!['called', 'hold', 'waiting', 're-queued'].includes(entry.status)) {
        throw new AppError(`Cannot start consultation from status ${entry.status}`, 409, 'INVALID_TRANSITION');
      }
      entry.status = 'in-consultation';
      entry.startedAt = entry.startedAt || now;
      if (counterId) entry.counterId = counterId;
      if (entry.appointmentId) {
        await Appointment.findByIdAndUpdate(entry.appointmentId, { status: 'in-consultation' });
      }
      if (actorUserId) {
        await User.findByIdAndUpdate(actorUserId, { availabilityStatus: 'in-consultation' });
      }
      break;
    }
    case 'complete': {
      if (!['in-consultation', 'called', 'hold'].includes(entry.status)) {
        throw new AppError(`Cannot complete visit from status ${entry.status}`, 409, 'INVALID_TRANSITION');
      }
      entry.status = 'completed';
      entry.completedAt = now;
      if (doctorPrescriptionNotes !== undefined) {
        entry.doctorPrescriptionNotes = doctorPrescriptionNotes;
      }
      releaseCounter = true;
      if (entry.appointmentId) {
        await Appointment.findByIdAndUpdate(entry.appointmentId, { status: 'completed' });
      }
      if (actorUserId) {
        await User.findByIdAndUpdate(actorUserId, { availabilityStatus: 'available' });
      }
      break;
    }
    case 'skip': {
      if (!['waiting', 're-queued', 'called', 'hold'].includes(entry.status)) {
        throw new AppError(`Cannot skip from status ${entry.status}`, 409, 'INVALID_TRANSITION');
      }
      entry.status = 'skipped';
      entry.completedAt = now;
      releaseCounter = true;
      if (entry.appointmentId) {
        await Appointment.findByIdAndUpdate(entry.appointmentId, { status: 'no-show' });
      }
      break;
    }
    case 'recall': {
      if (!['skipped', 'hold'].includes(entry.status)) {
        throw new AppError(`Cannot recall patient from status ${entry.status}`, 409, 'INVALID_TRANSITION');
      }
      entry.status = 're-queued';
      entry.requeuedAt = now;
      entry.completedAt = null;
      entry.counterId = null;
      break;
    }
    case 'hold': {
      if (!['in-consultation', 'called'].includes(entry.status)) {
        throw new AppError(`Cannot put on hold from status ${entry.status}`, 409, 'INVALID_TRANSITION');
      }
      entry.status = 'hold';
      releaseCounter = true;
      break;
    }
    case 'cancel': {
      if (!['waiting', 're-queued', 'called', 'hold'].includes(entry.status)) {
        throw new AppError(`Cannot cancel from status ${entry.status}`, 409, 'INVALID_TRANSITION');
      }
      entry.status = 'cancelled';
      entry.completedAt = now;
      releaseCounter = true;
      break;
    }
    default:
      throw new AppError('Unsupported queue action', 400, 'INVALID_ACTION');
  }

  if (notes !== undefined) {
    entry.notes = notes;
  }

  await entry.save();

  if (releaseCounter && entry.counterId) {
    await Counter.findOneAndUpdate(
      { _id: entry.counterId, currentQueueEntryId: entry._id },
      { $set: { currentQueueEntryId: null, status: 'open' } }
    );
  } else if (action === 'start' && entry.counterId) {
    await Counter.findByIdAndUpdate(entry.counterId, {
      $set: { currentQueueEntryId: entry._id, status: 'busy' },
    });
  }

  const populated = await QueueEntry.findById(entry._id)
    .populate('serviceId', 'name code avgConsultationMinutes avgServiceTimeSec')
    .populate('customerId', 'name email phone patientId age gender bloodGroup')
    .populate('counterId', 'name roomNumber number status');

  emitOrgEvent(organizationId, 'queue:updated', {
    action,
    entryId: entry._id,
    tokenNumber: entry.tokenNumber,
  });

  return populated;
}

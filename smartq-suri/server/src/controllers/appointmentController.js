import { Appointment } from '../models/Appointment.js';
import { Organization } from '../models/Organization.js';
import { Service } from '../models/Service.js';
import { getAvailableSlots } from '../services/slotService.js';
import { issueQueueToken } from '../services/queueService.js';
import { emitOrgEvent } from '../services/socketService.js';
import { timeToMinutes, minutesToTime, getTodayDateKey } from '../utils/dateUtils.js';
import { AppError } from '../utils/AppError.js';
import { ensureOrgScope } from '../middleware/auth.js';

export async function getSlots(req, res, next) {
  try {
    const { organizationId, serviceId, date } = req.query;
    if (!organizationId || !serviceId || !date) {
      throw new AppError('organizationId, serviceId, and date are required', 400, 'MISSING_PARAMS');
    }
    const result = await getAvailableSlots({ organizationId, serviceId, date });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function createAppointment(req, res, next) {
  try {
    const {
      organizationId,
      serviceId,
      assignedStaffId,
      scheduledDate,
      startTime,
      visitType,
      notes,
    } = req.body;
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

    const slotInfo = await getAvailableSlots({ organizationId, serviceId, date: scheduledDate });
    const matchedSlot = slotInfo.slots.find((s) => s.startTime === startTime);
    if (!matchedSlot) {
      throw new AppError('Requested time slot is outside OPD hours', 400, 'INVALID_SLOT');
    }
    if (!matchedSlot.available) {
      throw new AppError('This time slot is already booked', 409, 'SLOT_CONFLICT');
    }

    const duration = service.durationMinutes || org.settings?.slotDurationMinutes || 15;
    const endTime = minutesToTime(timeToMinutes(startTime) + duration);

    const appointment = await Appointment.create({
      organizationId,
      serviceId,
      customerId: req.user._id,
      assignedStaffId: assignedStaffId || null,
      scheduledDate,
      startTime,
      endTime,
      visitType: visitType || 'new-visit',
      status: org.settings?.autoConfirmAppointments ? 'booked' : 'pending',
      notes,
    });

    const populated = await Appointment.findById(appointment._id)
      .populate('organizationId', 'name slug branchCode')
      .populate('serviceId', 'name code durationMinutes fee')
      .populate('assignedStaffId', 'name specialization')
      .populate('customerId', 'name email phone patientId');

    emitOrgEvent(organizationId, 'appointment:updated', {
      action: 'created',
      appointmentId: appointment._id,
    });

    res.status(201).json({ success: true, data: { appointment: populated } });
  } catch (err) {
    next(err);
  }
}

export async function listAppointments(req, res, next) {
  try {
    const filter = {};
    if (req.user.role === 'customer') {
      filter.customerId = req.user._id;
    } else if (req.user.organizationId) {
      filter.organizationId = req.user.organizationId;
    } else if (req.query.organizationId) {
      filter.organizationId = req.query.organizationId;
    }

    if (req.query.date) filter.scheduledDate = req.query.date;
    if (req.query.status) filter.status = req.query.status;

    const appointments = await Appointment.find(filter)
      .sort({ scheduledDate: 1, startTime: 1 })
      .populate('organizationId', 'name slug branchCode')
      .populate('serviceId', 'name code durationMinutes fee')
      .populate('assignedStaffId', 'name specialization')
      .populate('customerId', 'name email phone patientId age gender');

    res.json({ success: true, data: { appointments } });
  } catch (err) {
    next(err);
  }
}

export async function rescheduleAppointment(req, res, next) {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      throw new AppError('Appointment not found', 404, 'APPOINTMENT_NOT_FOUND');
    }

    if (
      req.user.role === 'customer' &&
      appointment.customerId.toString() !== req.user._id.toString()
    ) {
      throw new AppError('Cannot modify another patient appointment', 403, 'FORBIDDEN');
    }
    ensureOrgScope(req, appointment.organizationId);

    if (!['booked', 'pending', 'confirmed'].includes(appointment.status)) {
      throw new AppError(
        `Cannot reschedule appointment in status ${appointment.status}`,
        409,
        'INVALID_TRANSITION'
      );
    }

    const { scheduledDate, startTime, notes } = req.body;
    const slotInfo = await getAvailableSlots({
      organizationId: appointment.organizationId,
      serviceId: appointment.serviceId,
      date: scheduledDate,
    });
    const matchedSlot = slotInfo.slots.find((s) => s.startTime === startTime);
    if (!matchedSlot) {
      throw new AppError('Requested time slot is outside OPD hours', 400, 'INVALID_SLOT');
    }
    if (!matchedSlot.available) {
      throw new AppError('This time slot is already booked', 409, 'SLOT_CONFLICT');
    }

    const service = await Service.findById(appointment.serviceId);
    const duration = service?.durationMinutes || 15;
    appointment.scheduledDate = scheduledDate;
    appointment.startTime = startTime;
    appointment.endTime = minutesToTime(timeToMinutes(startTime) + duration);
    if (notes !== undefined) appointment.notes = notes;
    await appointment.save();

    const populated = await Appointment.findById(appointment._id)
      .populate('organizationId', 'name slug branchCode')
      .populate('serviceId', 'name code durationMinutes fee')
      .populate('assignedStaffId', 'name specialization')
      .populate('customerId', 'name email phone patientId');

    emitOrgEvent(appointment.organizationId, 'appointment:updated', {
      action: 'rescheduled',
      appointmentId: appointment._id,
    });

    res.json({ success: true, data: { appointment: populated } });
  } catch (err) {
    next(err);
  }
}

export async function updateAppointmentStatus(req, res, next) {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      throw new AppError('Appointment not found', 404, 'APPOINTMENT_NOT_FOUND');
    }

    const { status } = req.body;
    if (req.user.role === 'customer') {
      if (appointment.customerId.toString() !== req.user._id.toString()) {
        throw new AppError('Cannot modify another patient appointment', 403, 'FORBIDDEN');
      }
      if (status !== 'cancelled') {
        throw new AppError('Patients can only cancel their appointments', 403, 'FORBIDDEN');
      }
    } else {
      ensureOrgScope(req, appointment.organizationId);
    }

    if (['completed', 'cancelled'].includes(appointment.status)) {
      throw new AppError(
        `Appointment is already ${appointment.status}`,
        409,
        'INVALID_TRANSITION'
      );
    }

    appointment.status = status;
    if (status === 'cancelled') {
      appointment.cancelledAt = new Date();
    }
    await appointment.save();

    emitOrgEvent(appointment.organizationId, 'appointment:updated', {
      action: status,
      appointmentId: appointment._id,
    });

    res.json({ success: true, data: { appointment } });
  } catch (err) {
    next(err);
  }
}

export async function checkInAppointment(req, res, next) {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      throw new AppError('Appointment not found', 404, 'APPOINTMENT_NOT_FOUND');
    }

    if (
      req.user.role === 'customer' &&
      appointment.customerId.toString() !== req.user._id.toString()
    ) {
      throw new AppError('Cannot check in another patient appointment', 403, 'FORBIDDEN');
    }
    ensureOrgScope(req, appointment.organizationId);

    if (!['booked', 'pending', 'confirmed'].includes(appointment.status)) {
      throw new AppError(
        `Cannot check in from status ${appointment.status}`,
        409,
        'INVALID_TRANSITION'
      );
    }

    const today = getTodayDateKey();
    if (appointment.scheduledDate !== today) {
      throw new AppError('Check-in is only allowed on the scheduled date', 400, 'INVALID_CHECKIN_DATE');
    }

    const queueEntry = await issueQueueToken({
      organizationId: appointment.organizationId,
      serviceId: appointment.serviceId,
      customerId: appointment.customerId,
      appointmentId: appointment._id,
      triagePriority: 'appointment',
      notes: appointment.notes || 'OPD Appointment Check-In',
    });

    appointment.status = 'checked-in';
    appointment.checkInTime = new Date();
    await appointment.save();

    emitOrgEvent(appointment.organizationId, 'appointment:updated', {
      action: 'checked-in',
      appointmentId: appointment._id,
    });

    res.status(201).json({
      success: true,
      data: { appointment, queueEntry },
    });
  } catch (err) {
    next(err);
  }
}

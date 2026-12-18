import { Organization } from '../models/Organization.js';
import { Service } from '../models/Service.js';
import { Appointment } from '../models/Appointment.js';
import { getWeekdayKey, timeToMinutes, minutesToTime, getTodayDateKey } from '../utils/dateUtils.js';
import { AppError } from '../utils/AppError.js';

export async function getAvailableSlots({ organizationId, serviceId, date }) {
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

  const today = getTodayDateKey();
  if (date < today) {
    return { date, isOpen: false, slots: [] };
  }

  const weekdayKey = getWeekdayKey(date);
  const daySchedule = org.operatingHours?.[weekdayKey];
  if (!daySchedule || !daySchedule.isOpen) {
    return { date, isOpen: false, slots: [] };
  }

  const openMinutes = timeToMinutes(daySchedule.open);
  const closeMinutes = timeToMinutes(daySchedule.close);
  const duration = service.durationMinutes || org.settings?.slotDurationMinutes || 15;

  if (openMinutes + duration > closeMinutes) {
    return { date, isOpen: false, slots: [] };
  }

  const bookedAppointments = await Appointment.find({
    organizationId,
    serviceId,
    scheduledDate: date,
    status: { $in: ['booked', 'pending', 'confirmed', 'checked-in', 'in-consultation'] },
  }).select('startTime');

  const bookedTimes = new Set(bookedAppointments.map((a) => a.startTime));
  const slots = [];

  for (let current = openMinutes; current + duration <= closeMinutes; current += duration) {
    const startTime = minutesToTime(current);
    const endTime = minutesToTime(current + duration);
    slots.push({
      startTime,
      endTime,
      available: !bookedTimes.has(startTime),
    });
  }

  return {
    date,
    isOpen: true,
    durationMinutes: duration,
    slots,
  };
}

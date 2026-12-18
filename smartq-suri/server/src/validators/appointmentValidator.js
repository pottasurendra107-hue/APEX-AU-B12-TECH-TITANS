import { z } from 'zod';

export const createAppointmentSchema = z.object({
  organizationId: z.string().min(1),
  serviceId: z.string().min(1),
  assignedStaffId: z.string().nullable().optional(),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Start time must be HH:mm'),
  visitType: z.enum(['new-visit', 'follow-up', 'lab-test']).optional().default('new-visit'),
  notes: z.string().trim().max(500).optional().default(''),
});

export const rescheduleAppointmentSchema = z.object({
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Start time must be HH:mm'),
  notes: z.string().trim().max(500).optional(),
});

export const updateAppointmentStatusSchema = z.object({
  status: z.enum(['booked', 'confirmed', 'cancelled', 'no-show', 'completed']),
});

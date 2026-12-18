import { z } from 'zod';

const dayScheduleSchema = z.object({
  isOpen: z.boolean(),
  open: z.string().regex(/^\d{2}:\d{2}$/),
  close: z.string().regex(/^\d{2}:\d{2}$/),
});

export const createOrgSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(2).max(80).regex(/^[a-z0-9-]+$/).toLowerCase(),
  joinCode: z.string().trim().min(3).max(20).toUpperCase(),
  branchCode: z.string().trim().max(20).toUpperCase().optional(),
  category: z.string().trim().max(60).optional().default('Multi-Specialty Hospital'),
  description: z.string().trim().max(500).optional().default(''),
  address: z.string().trim().max(250).optional().default(''),
  contactPhone: z.string().trim().max(30).optional().default(''),
  emergencyHelpline: z.string().trim().max(30).optional().default(''),
  timezone: z.string().trim().max(60).optional().default('UTC'),
});

export const updateOrgSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  branchCode: z.string().trim().max(20).toUpperCase().optional(),
  category: z.string().trim().max(60).optional(),
  description: z.string().trim().max(500).optional(),
  address: z.string().trim().max(250).optional(),
  contactPhone: z.string().trim().max(30).optional(),
  emergencyHelpline: z.string().trim().max(30).optional(),
  timezone: z.string().trim().max(60).optional(),
  isActive: z.boolean().optional(),
  operatingHours: z
    .object({
      mon: dayScheduleSchema.optional(),
      tue: dayScheduleSchema.optional(),
      wed: dayScheduleSchema.optional(),
      thu: dayScheduleSchema.optional(),
      fri: dayScheduleSchema.optional(),
      sat: dayScheduleSchema.optional(),
      sun: dayScheduleSchema.optional(),
    })
    .optional(),
  settings: z
    .object({
      slotDurationMinutes: z.number().int().min(5).max(240).optional(),
      maxAdvanceBookingDays: z.number().int().min(1).max(365).optional(),
      allowWalkIns: z.boolean().optional(),
      autoConfirmAppointments: z.boolean().optional(),
    })
    .optional(),
});

export const createServiceSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z.string().trim().min(2).max(8).regex(/^[A-Za-z0-9]+$/).transform((v) => v.toUpperCase()),
  description: z.string().trim().max(400).optional().default(''),
  durationMinutes: z.number().int().min(5).max(480).default(15),
  avgConsultationMinutes: z.number().int().min(1).max(240).default(15),
  avgServiceTimeSec: z.number().int().min(30).max(28800).optional(),
  maxDailyCapacity: z.number().int().min(1).max(5000).default(100),
  fee: z.number().min(0).default(0),
  isActive: z.boolean().optional().default(true),
});

export const updateServiceSchema = createServiceSchema.partial();

export const createCounterSchema = z.object({
  name: z.string().trim().min(1).max(60),
  roomNumber: z.string().trim().max(20).optional().default(''),
  number: z.number().int().min(1),
  departmentId: z.string().nullable().optional(),
  assignedStaffId: z.string().nullable().optional(),
  serviceIds: z.array(z.string()).optional().default([]),
  status: z.enum(['open', 'busy', 'break', 'closed']).optional().default('closed'),
  isActive: z.boolean().optional().default(true),
});

export const updateCounterSchema = createCounterSchema.partial();

export const updateCounterStatusSchema = z.object({
  status: z.enum(['open', 'busy', 'break', 'closed']),
});

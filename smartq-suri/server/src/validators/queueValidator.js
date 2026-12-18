import { z } from 'zod';

export const joinQueueSchema = z.object({
  organizationId: z.string().min(1),
  serviceId: z.string().min(1),
  patientId: z.string().optional(),
  triagePriority: z.enum(['emergency', 'priority', 'appointment', 'walk-in']).optional().default('walk-in'),
  notes: z.string().trim().max(300).optional().default(''),
});

export const callNextSchema = z.object({
  counterId: z.string().min(1),
  serviceId: z.string().optional(),
});

export const queueActionSchema = z.object({
  counterId: z.string().optional(),
  notes: z.string().trim().max(300).optional(),
  doctorPrescriptionNotes: z.string().trim().max(1000).optional(),
});

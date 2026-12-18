import { z } from 'zod';

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Za-z]/, 'Password must contain a letter')
    .regex(/[0-9]/, 'Password must contain a number'),
  phone: z.string().trim().max(30).optional().default(''),
  age: z.coerce.number().int().min(0).max(130).nullable().optional(),
  gender: z.enum(['male', 'female', 'other', '']).optional().default(''),
  bloodGroup: z
    .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', ''])
    .optional()
    .default(''),
});

export const createWalkInPatientSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().max(30).optional().default(''),
  age: z.coerce.number().int().min(0).max(130).nullable().optional(),
  gender: z.enum(['male', 'female', 'other', '']).optional().default(''),
  bloodGroup: z
    .enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', ''])
    .optional()
    .default(''),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8).max(128),
  role: z.enum(['staff', 'admin']).default('staff'),
  phone: z.string().trim().max(30).optional().default(''),
  organizationId: z.string().optional(),
  specialization: z.string().trim().max(120).optional().default(''),
  departmentId: z.string().nullable().optional(),
});

export const updateStaffSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  role: z.enum(['staff', 'admin']).optional(),
  phone: z.string().trim().max(30).optional(),
  specialization: z.string().trim().max(120).optional(),
  departmentId: z.string().nullable().optional(),
  availabilityStatus: z.enum(['available', 'in-consultation', 'on-break', 'offline']).optional(),
  isActive: z.boolean().optional(),
});

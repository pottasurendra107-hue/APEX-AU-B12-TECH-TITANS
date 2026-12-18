import mongoose from 'mongoose';

const dayScheduleSchema = new mongoose.Schema(
  {
    isOpen: { type: Boolean, default: true },
    open: { type: String, default: '08:00', match: /^\d{2}:\d{2}$/ },
    close: { type: String, default: '18:00', match: /^\d{2}:\d{2}$/ },
  },
  { _id: false }
);

const organizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Hospital name is required'],
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    slug: {
      type: String,
      required: [true, 'Slug is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens'],
    },
    joinCode: {
      type: String,
      required: [true, 'Branch code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 20,
    },
    branchCode: {
      type: String,
      uppercase: true,
      trim: true,
      default: '',
      maxlength: 20,
    },
    category: {
      type: String,
      trim: true,
      default: 'Multi-Specialty Hospital',
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    address: {
      type: String,
      trim: true,
      default: '',
      maxlength: 250,
    },
    contactPhone: {
      type: String,
      trim: true,
      default: '',
      maxlength: 30,
    },
    emergencyHelpline: {
      type: String,
      trim: true,
      default: '',
      maxlength: 30,
    },
    timezone: {
      type: String,
      trim: true,
      default: 'UTC',
    },
    operatingHours: {
      mon: { type: dayScheduleSchema, default: () => ({ isOpen: true, open: '08:00', close: '18:00' }) },
      tue: { type: dayScheduleSchema, default: () => ({ isOpen: true, open: '08:00', close: '18:00' }) },
      wed: { type: dayScheduleSchema, default: () => ({ isOpen: true, open: '08:00', close: '18:00' }) },
      thu: { type: dayScheduleSchema, default: () => ({ isOpen: true, open: '08:00', close: '18:00' }) },
      fri: { type: dayScheduleSchema, default: () => ({ isOpen: true, open: '08:00', close: '18:00' }) },
      sat: { type: dayScheduleSchema, default: () => ({ isOpen: true, open: '09:00', close: '14:00' }) },
      sun: { type: dayScheduleSchema, default: () => ({ isOpen: false, open: '09:00', close: '13:00' }) },
    },
    settings: {
      slotDurationMinutes: { type: Number, default: 15, min: 5, max: 240 },
      maxAdvanceBookingDays: { type: Number, default: 30, min: 1, max: 365 },
      allowWalkIns: { type: Boolean, default: true },
      autoConfirmAppointments: { type: Boolean, default: true },
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

organizationSchema.pre('save', function syncBranchCode(next) {
  if (!this.branchCode && this.joinCode) {
    this.branchCode = this.joinCode;
  }
  next();
});

export const Organization = mongoose.model('Organization', organizationSchema);

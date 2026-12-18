import mongoose from 'mongoose';

const appointmentSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    assignedStaffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    scheduledDate: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'scheduledDate must be YYYY-MM-DD'],
      index: true,
    },
    startTime: {
      type: String,
      required: true,
      match: [/^\d{2}:\d{2}$/, 'startTime must be HH:mm'],
    },
    endTime: {
      type: String,
      required: true,
      match: [/^\d{2}:\d{2}$/, 'endTime must be HH:mm'],
    },
    visitType: {
      type: String,
      enum: ['new-visit', 'follow-up', 'lab-test'],
      default: 'new-visit',
    },
    status: {
      type: String,
      enum: [
        'booked',
        'pending',
        'confirmed',
        'checked-in',
        'in-consultation',
        'completed',
        'cancelled',
        'no-show',
      ],
      default: 'booked',
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    checkInTime: {
      type: Date,
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// Prevent double-booking the same department/slot for active appointments
appointmentSchema.index(
  { organizationId: 1, serviceId: 1, scheduledDate: 1, startTime: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['booked', 'pending', 'confirmed', 'checked-in', 'in-consultation'] },
    },
  }
);

export const Appointment = mongoose.model('Appointment', appointmentSchema);

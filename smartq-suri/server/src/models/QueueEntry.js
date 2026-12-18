import mongoose from 'mongoose';

export const TRIAGE_PRIORITY_WEIGHTS = {
  emergency: 4,
  priority: 3,
  appointment: 2,
  'walk-in': 1,
};

const queueEntrySchema = new mongoose.Schema(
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
    counterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Counter',
      default: null,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      default: null,
    },
    dateKey: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'dateKey must be YYYY-MM-DD'],
      index: true,
    },
    sequenceNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    tokenNumber: {
      type: String,
      required: true,
      trim: true,
    },
    triagePriority: {
      type: String,
      enum: ['emergency', 'priority', 'appointment', 'walk-in'],
      default: 'walk-in',
      index: true,
    },
    priority: {
      type: Number,
      default: 1,
      min: 1,
      max: 10,
    },
    status: {
      type: String,
      enum: [
        'waiting',
        'called',
        'in-consultation',
        'hold',
        'completed',
        'skipped',
        're-queued',
        'cancelled',
      ],
      default: 'waiting',
      index: true,
    },
    estimatedWaitMinutes: {
      type: Number,
      default: 0,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    calledAt: {
      type: Date,
      default: null,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    requeuedAt: {
      type: Date,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    doctorPrescriptionNotes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
  },
  { timestamps: true }
);

queueEntrySchema.index(
  { organizationId: 1, serviceId: 1, dateKey: 1, sequenceNumber: 1 },
  { unique: true }
);

// Prevent duplicate active queue entries for the same patient in the same department on the same day
queueEntrySchema.index(
  { organizationId: 1, serviceId: 1, customerId: 1, dateKey: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['waiting', 'called', 'in-consultation', 'hold', 're-queued'] },
    },
  }
);

queueEntrySchema.pre('validate', function syncPriorityWeight(next) {
  if (this.triagePriority && TRIAGE_PRIORITY_WEIGHTS[this.triagePriority]) {
    this.priority = TRIAGE_PRIORITY_WEIGHTS[this.triagePriority];
  }
  next();
});

export const QueueEntry = mongoose.model('QueueEntry', queueEntrySchema);

import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Department name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    code: {
      type: String,
      required: [true, 'Department code is required'],
      uppercase: true,
      trim: true,
      minlength: 2,
      maxlength: 8,
      match: [/^[A-Z0-9]+$/, 'Department code must be alphanumeric uppercase'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: 400,
    },
    durationMinutes: {
      type: Number,
      required: true,
      default: 15,
      min: 5,
      max: 480,
    },
    avgConsultationMinutes: {
      type: Number,
      default: 15,
      min: 1,
      max: 240,
    },
    avgServiceTimeSec: {
      type: Number,
      default: 900,
      min: 30,
      max: 28800,
    },
    maxDailyCapacity: {
      type: Number,
      default: 100,
      min: 1,
      max: 5000,
    },
    fee: {
      type: Number,
      default: 0,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

serviceSchema.index({ organizationId: 1, code: 1 }, { unique: true });

serviceSchema.pre('save', function syncConsultationTime(next) {
  if (this.isModified('avgConsultationMinutes')) {
    this.avgServiceTimeSec = this.avgConsultationMinutes * 60;
  } else if (this.isModified('avgServiceTimeSec')) {
    this.avgConsultationMinutes = Math.max(1, Math.round(this.avgServiceTimeSec / 60));
  }
  next();
});

export const Service = mongoose.model('Service', serviceSchema);

import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Room / Counter name is required'],
      trim: true,
      maxlength: 60,
    },
    roomNumber: {
      type: String,
      trim: true,
      default: '',
      maxlength: 20,
    },
    number: {
      type: Number,
      required: true,
      min: 1,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      default: null,
    },
    assignedStaffId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    serviceIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Service',
      },
    ],
    status: {
      type: String,
      enum: ['open', 'busy', 'break', 'closed'],
      default: 'closed',
      index: true,
    },
    currentQueueEntryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'QueueEntry',
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

counterSchema.index({ organizationId: 1, number: 1 }, { unique: true });

counterSchema.pre('save', function syncDepartment(next) {
  if (this.departmentId && (!this.serviceIds || this.serviceIds.length === 0)) {
    this.serviceIds = [this.departmentId];
  } else if (!this.departmentId && this.serviceIds?.length > 0) {
    this.departmentId = this.serviceIds[0];
  }
  if (!this.roomNumber) {
    this.roomNumber = `OPD-${100 + this.number}`;
  }
  next();
});

export const Counter = mongoose.model('Counter', counterSchema);

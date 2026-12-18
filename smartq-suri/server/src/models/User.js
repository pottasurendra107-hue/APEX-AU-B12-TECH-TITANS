import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { DailySequence } from './DailySequence.js';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      select: false,
    },
    role: {
      type: String,
      enum: ['customer', 'staff', 'admin'],
      default: 'customer',
      index: true,
    },
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      default: null,
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
      maxlength: 30,
    },
    // Patient-specific fields (role === 'customer')
    patientId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    age: {
      type: Number,
      min: 0,
      max: 130,
      default: null,
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other', ''],
      default: '',
    },
    bloodGroup: {
      type: String,
      enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', ''],
      default: '',
    },
    // Staff / Doctor-specific fields (role === 'staff' | 'admin')
    specialization: {
      type: String,
      trim: true,
      default: '',
      maxlength: 120,
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      default: null,
    },
    availabilityStatus: {
      type: String,
      enum: ['available', 'in-consultation', 'on-break', 'offline'],
      default: 'available',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    refreshTokenHash: {
      type: String,
      select: false,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.refreshTokenHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.pre('validate', async function assignPatientMrn(next) {
  if (this.isNew && this.role === 'customer' && !this.patientId) {
    const year = new Date().getUTCFullYear();
    const seqDoc = await DailySequence.findOneAndUpdate(
      { key: `PATIENT_MRN:${year}` },
      { $inc: { seq: 1 } },
      { upsert: true, new: true }
    );
    this.patientId = `PAT-${year}-${String(seqDoc.seq).padStart(4, '0')}`;
  }
  next();
});

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('passwordHash')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
  return next();
});

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

export const User = mongoose.model('User', userSchema);

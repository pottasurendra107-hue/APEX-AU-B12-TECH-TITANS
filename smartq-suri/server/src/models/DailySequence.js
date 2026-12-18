import mongoose from 'mongoose';

const dailySequenceSchema = new mongoose.Schema({
  key: {
    type: String,
    required: true,
    unique: true,
  },
  seq: {
    type: Number,
    default: 0,
  },
});

export const DailySequence = mongoose.model('DailySequence', dailySequenceSchema);

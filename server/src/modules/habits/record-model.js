import mongoose from 'mongoose';

export const RECORD_STATUSES = Object.freeze(['completed', 'partial', 'skipped']);
export const RECORD_SOURCES = Object.freeze(['manual', 'camera', 'proof', 'coach']);

// A day without a record is unknown, not failed.
const habitRecordSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    habitId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Habit',
      required: true,
    },
    localDate: { type: String, required: true },
    status: { type: String, required: true, enum: RECORD_STATUSES },
    value: { type: Number },
    // The target of that day, because it may grow later.
    target: { type: Number },
    // For the kind "sessions": which parts of the day were confirmed.
    sessions: { type: [Number], default: undefined },
    source: {
      type: String,
      required: true,
      enum: RECORD_SOURCES,
      default: 'manual',
    },
  },
  { timestamps: true },
);
habitRecordSchema.index({ userId: 1, habitId: 1, localDate: 1 }, { unique: true });
habitRecordSchema.index({ userId: 1, localDate: 1 });

export const HabitRecord = mongoose.model('HabitRecord', habitRecordSchema);

import mongoose from 'mongoose';
import { EXERCISE_UNITS } from './rules.js';

export const RECORD_STATUSES = Object.freeze(['completed', 'partial', 'skipped']);
export const RECORD_SOURCES = Object.freeze(['manual', 'camera', 'proof', 'coach']);

// For the kind "gym": that day the training was at home, which has goals of its own.
export const AT_HOME = 'replaced';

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
    status: { type: String, required: true, enum: [...RECORD_STATUSES, AT_HOME] },
    value: { type: Number },
    // The target of that day, because it may grow later.
    target: { type: Number },
    // For the kind "sessions": which parts of the day were confirmed.
    sessions: { type: [Number], default: undefined },
    // For the kind "gym": what was done there.
    exercises: {
      type: [
        {
          _id: false,
          name: { type: String, required: true, trim: true, maxlength: 40 },
          quantity: { type: Number, required: true },
          unit: { type: String, required: true, enum: EXERCISE_UNITS },
          notes: { type: String, trim: true, maxlength: 200 },
        },
      ],
      default: undefined,
    },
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

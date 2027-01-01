import mongoose from 'mongoose';
import { PILLARS } from '../../constants.js';
import { EXERCISES, KINDS } from './rules.js';

// Shown to people as a "goal". Records hang on it, one per day.
const habitSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    pillar: { type: String, required: true, enum: PILLARS },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 120,
    },
    // How it is measured. See rules.js.
    kind: { type: String, required: true, enum: KINDS, default: 'check' },
    exercise: { type: String, enum: [...EXERCISES, null], default: null },
    schedule: {
      // ISO weekdays: 1 is Monday, 7 is Sunday.
      daysOfWeek: { type: [Number], required: true },
      // If set, any of these days will do, until it was done this often in a week.
      timesPerWeek: { type: Number, default: null },
    },
    // Per day, or the whole amount to reach for the kind "amount".
    target: {
      value: { type: Number, required: true },
      unit: { type: String, required: true, trim: true, maxlength: 20 },
    },
    // Every day on which the target is met makes the next target 1% bigger, up to the limit.
    grows: { type: Boolean, required: true, default: false },
    growthLimit: { type: Number, default: null },
    // Days before this one do not count, because the target was changed by hand since.
    growthFrom: { type: String, default: null },
    // Never given to the Coach or any other outside service.
    private: { type: Boolean, required: true, default: false },
    // First local date on which the habit is scheduled.
    startDate: { type: String, required: true },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
habitSchema.index({ userId: 1, archivedAt: 1 });

export const Habit = mongoose.model('Habit', habitSchema);

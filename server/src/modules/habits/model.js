import mongoose from 'mongoose';
import { PILLARS } from '../../constants.js';

const habitSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    pillar: { type: String, required: true, enum: PILLARS },
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 },
    // ISO weekdays: 1 is Monday, 7 is Sunday.
    schedule: { daysOfWeek: { type: [Number], required: true } },
    target: {
      value: { type: Number, required: true },
      unit: { type: String, required: true, trim: true, maxlength: 20 },
    },
    // First local date on which the habit is scheduled.
    startDate: { type: String, required: true },
    archivedAt: { type: Date, default: null },
  },
  { timestamps: true },
);
habitSchema.index({ userId: 1, archivedAt: 1 });

export const Habit = mongoose.model('Habit', habitSchema);

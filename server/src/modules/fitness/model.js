import mongoose from 'mongoose';
import { HOME_UNITS } from './rules.js';

// A workout at home for one day: what to do, and how much of it was done.
const homeWorkoutSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    localDate: { type: String, required: true },
    exercises: {
      type: [
        {
          _id: false,
          name: { type: String, required: true, trim: true, maxlength: 40 },
          sets: { type: Number, required: true },
          amount: { type: Number, required: true },
          unit: { type: String, required: true, enum: HOME_UNITS },
          how: { type: String, default: '', maxlength: 160 },
          // In total, over all sets.
          done: { type: Number, required: true, default: 0 },
        },
      ],
      required: true,
    },
    madeBy: { type: String, required: true, enum: ['coach', 'lifeverse'] },
    // Null until something was done.
    status: { type: String, enum: ['completed', 'partial', null], default: null },
  },
  { timestamps: true },
);
homeWorkoutSchema.index({ userId: 1, localDate: 1 }, { unique: true });

export const HomeWorkout = mongoose.model('HomeWorkout', homeWorkoutSchema);

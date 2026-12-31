import mongoose from 'mongoose';

export const RECORD_STATUSES = Object.freeze(['completed', 'partial', 'skipped']);

// A day without a document is "not recorded". Nothing ever writes a "missed" record.
const habitRecordSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    habitId: { type: mongoose.Schema.Types.ObjectId, ref: 'Habit', required: true },
    localDate: { type: String, required: true },
    status: { type: String, required: true, enum: RECORD_STATUSES },
    value: { type: Number, min: 0 },
    source: { type: String, required: true, enum: ['manual'], default: 'manual' },
  },
  { timestamps: true },
);
habitRecordSchema.index({ userId: 1, habitId: 1, localDate: 1 }, { unique: true });
habitRecordSchema.index({ userId: 1, localDate: 1 });

export const HabitRecord = mongoose.model('HabitRecord', habitRecordSchema);

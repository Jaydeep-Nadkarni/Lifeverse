import mongoose from 'mongoose';
import { PILLARS } from '../../constants.js';

const focusSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // The timer stands by itself. Only older sessions and the Android app name a pillar.
    pillar: { type: String, enum: [...PILLARS, null], default: null },
    // What the user says they are working on, in their own words.
    label: { type: String, default: null },
    plannedMinutes: { type: Number, required: true },
    startedAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    // active: running. completed: ran its full length. ended: stopped early.
    status: {
      type: String,
      required: true,
      enum: ['active', 'completed', 'ended'],
    },
    finishedAt: { type: Date, default: null },
    // Set when it finishes. The day is the user's calendar day at that moment.
    localDate: { type: String, default: null },
    minutes: { type: Number, default: 0 },
    coins: { type: Number, default: 0 },
    xp: { type: Number, default: 0 },
  },
  { timestamps: true },
);
// At most one running session per user.
focusSessionSchema.index(
  { userId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'active' },
    name: 'one_active_per_user',
  },
);
focusSessionSchema.index({ userId: 1, localDate: 1 });
focusSessionSchema.index({ userId: 1, finishedAt: -1 });

export const FocusSession = mongoose.model('FocusSession', focusSessionSchema);

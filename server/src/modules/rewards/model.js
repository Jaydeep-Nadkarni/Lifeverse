import mongoose from 'mongoose';
import { PILLARS } from '../../constants.js';

const userId = {
  type: mongoose.Schema.Types.ObjectId,
  ref: 'User',
  required: true,
};
const wholeNumber = {
  type: Number,
  required: true,
  validate: Number.isInteger,
};

// Append-only. Corrections are new entries with opposite amounts.
const rewardEntrySchema = new mongoose.Schema(
  {
    userId,
    sequence: wholeNumber,
    coins: wholeNumber,
    xp: wholeNumber,
    sourceType: {
      type: String,
      required: true,
      enum: ['focus', 'habit', 'task', 'achievement', 'city', 'reels', 'workout', 'invite'],
    },
    sourceId: { type: String, required: true },
    // Null for anything that belongs to no pillar.
    pillar: { type: String, enum: [...PILLARS, null], default: null },
    // What the reward was for, kept so history still reads well after a rename or deletion.
    title: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
rewardEntrySchema.index({ userId: 1, sequence: -1 }, { unique: true });
rewardEntrySchema.index({ userId: 1, sourceType: 1, sourceId: 1 });

// Running totals of the ledger, updated in the same transaction. Can be rebuilt from it.
const walletSchema = new mongoose.Schema(
  {
    userId: { ...userId, unique: true },
    coins: { ...wholeNumber, default: 0 },
    xp: { ...wholeNumber, default: 0 },
    sequence: { ...wholeNumber, default: 0 },
  },
  { timestamps: true },
);

export const RewardEntry = mongoose.model('RewardEntry', rewardEntrySchema);
export const Wallet = mongoose.model('Wallet', walletSchema);

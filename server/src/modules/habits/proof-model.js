import mongoose from 'mongoose';

// Proof that was checked and accepted. Anything else is not stored.
const goalProofSchema = new mongoose.Schema(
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
    url: { type: String, required: true },
    // Of the code itself, so the same solution cannot count twice under another link.
    contentHash: { type: String, required: true },
    problem: { type: String, required: true },
    comment: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
goalProofSchema.index({ userId: 1, contentHash: 1 }, { unique: true });
goalProofSchema.index({ userId: 1, habitId: 1, localDate: 1 });

export const GoalProof = mongoose.model('GoalProof', goalProofSchema);

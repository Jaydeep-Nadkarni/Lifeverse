import mongoose from 'mongoose';

// Once earned, an achievement stays, even if the numbers go down later.
const earnedAchievementSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    code: { type: String, required: true },
  },
  { timestamps: { createdAt: 'earnedAt', updatedAt: false } },
);
earnedAchievementSchema.index({ userId: 1, code: 1 }, { unique: true });

export const EarnedAchievement = mongoose.model('EarnedAchievement', earnedAchievementSchema);

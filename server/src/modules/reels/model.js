import mongoose from 'mongoose';

// Extra videos bought for one day. The phone counts them; the server only takes the coins.
const reelsPurchaseSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    clientId: { type: String, required: true },
    localDate: { type: String, required: true },
    reels: { type: Number, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
reelsPurchaseSchema.index({ userId: 1, clientId: 1 }, { unique: true });
reelsPurchaseSchema.index({ userId: 1, localDate: 1 });

export const ReelsPurchase = mongoose.model('ReelsPurchase', reelsPurchaseSchema);

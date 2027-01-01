import mongoose from 'mongoose';

const weightSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    localDate: { type: String, required: true },
    kg: { type: Number, required: true, min: 20, max: 400 },
  },
  { timestamps: true },
);
weightSchema.index({ userId: 1, localDate: 1 }, { unique: true });

export const Weight = mongoose.model('Weight', weightSchema);

import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    // Google's stable account ID. Emails can change, so they are never used as the key.
    googleSub: { type: String, required: true, unique: true },
    displayName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    timezone: { type: String, required: true, default: 'UTC' },
    // When the first goals were added. Null for users who were not given any yet.
    starterGoalsAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const User = mongoose.model('User', userSchema);

import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Only a hash is stored, so a leaked database cannot be used to sign in.
    tokenHash: { type: String, required: true, unique: true },
    // MongoDB deletes the document once this time has passed.
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export const Session = mongoose.model('Session', sessionSchema);

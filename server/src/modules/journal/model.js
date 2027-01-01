import mongoose from 'mongoose';

const journalEntrySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    localDate: { type: String, required: true },
    // From 1 (very hard) to 5 (great).
    mood: { type: Number, required: true, min: 1, max: 5 },
    note: { type: String, default: '' },
  },
  { timestamps: true },
);
journalEntrySchema.index({ userId: 1, localDate: 1 }, { unique: true });

export const JournalEntry = mongoose.model('JournalEntry', journalEntrySchema);

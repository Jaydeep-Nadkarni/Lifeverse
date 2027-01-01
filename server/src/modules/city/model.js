import mongoose from 'mongoose';
import { PILLARS } from '../../constants.js';
import { DECORATIONS } from './rules.js';

const decorationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    clientId: { type: String, required: true },
    district: { type: String, required: true, enum: PILLARS },
    type: {
      type: String,
      required: true,
      enum: DECORATIONS.map(({ type }) => type),
    },
  },
  { timestamps: true },
);
decorationSchema.index({ userId: 1, clientId: 1 }, { unique: true });

export const Decoration = mongoose.model('Decoration', decorationSchema);

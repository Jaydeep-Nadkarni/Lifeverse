import mongoose from 'mongoose';
import { PILLARS } from '../../constants.js';

const taskSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    clientId: { type: String },
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 200 },
    notes: { type: String, default: '', maxlength: 5000 },
    pillar: { type: String, enum: [...PILLARS, null], default: null },
    dueDate: { type: String, default: null },
    status: { type: String, required: true, enum: ['open', 'completed'], default: 'open' },
    completedAt: { type: Date, default: null },
    // The user's calendar day at completion. Later timezone changes do not move it.
    completedOn: { type: String, default: null },
  },
  { timestamps: true },
);
taskSchema.index({ userId: 1, status: 1, _id: -1 });
taskSchema.index({ userId: 1, status: 1, dueDate: 1 });
taskSchema.index({ userId: 1, completedOn: 1 });
taskSchema.index(
  { userId: 1, clientId: 1 },
  { unique: true, partialFilterExpression: { clientId: { $type: 'string' } } },
);

export const Task = mongoose.model('Task', taskSchema);

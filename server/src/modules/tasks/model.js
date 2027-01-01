import mongoose from 'mongoose';
import { DIFFICULTIES, PILLARS } from '../../constants.js';

const taskSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    clientId: { type: String },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 200,
    },
    notes: { type: String, default: '', maxlength: 5000 },
    pillar: { type: String, enum: [...PILLARS, null], default: null },
    dueDate: { type: String, default: null },
    // "09:30" in the user's timezone. Only with a due date.
    dueTime: { type: String, default: null },
    parentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
    // The top task of the tree. Null on the top task itself.
    rootId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
    depth: { type: Number, required: true, default: 0, min: 0, max: 2 },
    status: {
      type: String,
      required: true,
      enum: ['open', 'completed'],
      default: 'open',
    },
    // Chosen by the Coach, never by the user. Null until then. Decides what the task pays.
    difficulty: { type: String, enum: [...DIFFICULTIES, null], default: null },
    completedAt: { type: Date, default: null },
    // The user's calendar day at completion. Later timezone changes do not move it.
    completedOn: { type: String, default: null },
  },
  { timestamps: true },
);
taskSchema.index({ userId: 1, status: 1, _id: -1 });
taskSchema.index({ userId: 1, rootId: 1 });
taskSchema.index({ userId: 1, parentId: 1 });
taskSchema.index({ userId: 1, status: 1, dueDate: 1 });
taskSchema.index({ userId: 1, completedOn: 1 });
taskSchema.index(
  { userId: 1, clientId: 1 },
  { unique: true, partialFilterExpression: { clientId: { $type: 'string' } } },
);

export const Task = mongoose.model('Task', taskSchema);

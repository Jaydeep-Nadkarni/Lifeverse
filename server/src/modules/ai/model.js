import mongoose from 'mongoose';

const userId = {
  type: mongoose.Schema.Types.ObjectId,
  ref: 'User',
  required: true,
};
export const TONES = Object.freeze(['gentle', 'cheerful', 'direct']);
const createdOnly = { timestamps: { createdAt: true, updatedAt: false } };

// Everything is off until the user turns it on.
const coachSettingsSchema = new mongoose.Schema(
  {
    userId: { ...userId, unique: true },
    enabled: { type: Boolean, required: true, default: false },
    autoGoals: { type: Boolean, required: true, default: true },
    autoTasks: { type: Boolean, required: true, default: true },
    tone: { type: String, required: true, enum: TONES, default: 'gentle' },
  },
  { timestamps: true },
);

const coachMessageSchema = new mongoose.Schema(
  {
    userId,
    role: { type: String, required: true, enum: ['user', 'coach'] },
    text: { type: String, required: true },
    // What the Coach did while answering.
    actions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'CoachLog' }],
  },
  createdOnly,
);
coachMessageSchema.index({ userId: 1, _id: -1 });

// What the user wants the Coach to know. Shown to them, and removed by them.
const coachMemorySchema = new mongoose.Schema(
  { userId, text: { type: String, required: true, maxlength: 200 } },
  createdOnly,
);
coachMemorySchema.index({ userId: 1, _id: 1 });

// How often the model was asked for a user on a day. Kept apart, so clearing the chat does not reset it.
const coachUsageSchema = new mongoose.Schema({
  userId,
  localDate: { type: String, required: true },
  kind: {
    type: String,
    required: true,
    enum: ['message', 'proof', 'rating', 'report', 'questions', 'workout'],
  },
  used: { type: Number, required: true },
});
coachUsageSchema.index({ userId: 1, localDate: 1, kind: 1 }, { unique: true });

const coachProposalSchema = new mongoose.Schema(
  {
    userId,
    tool: { type: String, required: true },
    input: { type: mongoose.Schema.Types.Mixed, required: true },
    // What the user is asked to agree to. Worked out by the server, not by the model.
    summary: { type: String, required: true },
    reason: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'approved', 'rejected', 'failed'],
      default: 'pending',
    },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);
coachProposalSchema.index({ userId: 1, status: 1, expiresAt: 1 });

// Append-only. Every tool request is written down, also the refused ones.
const coachLogSchema = new mongoose.Schema(
  {
    userId,
    localDate: { type: String, required: true },
    tool: { type: String, required: true },
    level: {
      type: String,
      enum: ['read', 'bounded', 'approval', null],
      default: null,
    },
    decision: {
      type: String,
      required: true,
      enum: ['ran', 'proposed', 'refused', 'approved', 'rejected', 'undone'],
    },
    status: {
      type: String,
      required: true,
      enum: ['done', 'failed', 'waiting'],
    },
    input: { type: mongoose.Schema.Types.Mixed, default: null },
    summary: { type: String, default: '' },
    reason: { type: String, default: '' },
    result: { type: mongoose.Schema.Types.Mixed, default: null },
    model: { type: String, default: null },
    promptVersion: { type: String, default: null },
    undoOf: { type: mongoose.Schema.Types.ObjectId, ref: 'CoachLog' },
  },
  createdOnly,
);
coachLogSchema.index({ userId: 1, _id: -1 });
coachLogSchema.index(
  { undoOf: 1 },
  { unique: true, partialFilterExpression: { undoOf: { $exists: true } } },
);

export const CoachSettings = mongoose.model('CoachSettings', coachSettingsSchema);
export const CoachMessage = mongoose.model('CoachMessage', coachMessageSchema);
export const CoachMemory = mongoose.model('CoachMemory', coachMemorySchema);
export const CoachUsage = mongoose.model('CoachTurn', coachUsageSchema);
export const CoachProposal = mongoose.model('CoachProposal', coachProposalSchema);
export const CoachLog = mongoose.model('CoachLog', coachLogSchema);

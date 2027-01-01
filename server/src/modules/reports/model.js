import mongoose from 'mongoose';

const amount = { now: Number, before: Number };

// One per calendar week. Made again, it replaces the earlier one.
const weeklyReportSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // The Monday of the week in which it was made.
    week: { type: String, required: true },
    from: { type: String, required: true },
    to: { type: String, required: true },
    answers: [
      {
        _id: false,
        id: { type: String, required: true },
        question: { type: String, required: true },
        answer: { type: String, required: true },
      },
    ],
    // The numbers of that time, because goals and records can change later.
    facts: {
      overall: amount,
      areas: [{ _id: false, pillar: String, ...amount }],
      points: amount,
      goalsDone: amount,
      focusMinutes: amount,
      tasksDone: amount,
      weightKg: amount,
      wakeMinutes: amount,
    },
    text: { type: String, required: true },
    writtenBy: { type: String, required: true, enum: ['coach', 'lifeverse'] },
  },
  { timestamps: true },
);
weeklyReportSchema.index({ userId: 1, week: 1 }, { unique: true });

export const WeeklyReport = mongoose.model('WeeklyReport', weeklyReportSchema);

// The questions that the model wrote for one week. Each user has only the latest.
const reportQuestionsSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    week: { type: String, required: true },
    questions: [
      {
        _id: false,
        id: { type: String, required: true },
        question: { type: String, required: true },
        options: [{ type: String, required: true }],
      },
    ],
  },
  { timestamps: true },
);

export const ReportQuestions = mongoose.model('ReportQuestions', reportQuestionsSchema);

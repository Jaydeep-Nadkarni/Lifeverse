import mongoose from 'mongoose';

// How the user wants LIFEVERSE to look. Only names from these lists, which the website knows.
export const AVATARS = Object.freeze([
  'planet',
  'rocket',
  'cat',
  'bird',
  'fish',
  'flame',
  'crown',
  'ghost',
  'leaf',
  'bolt',
  'moon',
  'mountain',
]);
export const ACCENTS = Object.freeze(['gold', 'rose', 'mint', 'sky', 'violet']);
export const WEIGHT_UNITS = Object.freeze(['kg', 'lb']);
export const HEIGHT_CM = Object.freeze({ min: 50, max: 260 });
export const CARDS = Object.freeze(['picture', 'timer', 'tasks', 'mood', 'weight']);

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
    // Which version of the first goals they got. Missing for users from before there were versions.
    starterVersion: { type: Number },
    motto: { type: String, default: '', maxlength: 100 },
    avatar: { type: String, enum: AVATARS, default: 'planet' },
    accent: { type: String, enum: ACCENTS, default: 'gold' },
    // A small square JPEG as a data URL. The website makes it from what the user chose.
    photo: { type: String, default: null },
    heightCm: {
      type: Number,
      default: null,
      min: HEIGHT_CM.min,
      max: HEIGHT_CM.max,
    },
    weightUnit: { type: String, enum: WEIGHT_UNITS, default: 'kg' },
    // Cards of the Today page that are switched off.
    hiddenCards: { type: [{ type: String, enum: CARDS }], default: [] },
  },
  { timestamps: true },
);

export const User = mongoose.model('User', userSchema);

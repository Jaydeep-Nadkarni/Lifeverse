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
export const GENDERS = Object.freeze(['male', 'female', 'other', 'unsaid']);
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
    motto: { type: String, default: '', maxlength: 100 },
    avatar: { type: String, enum: AVATARS, default: 'planet' },
    accent: { type: String, enum: ACCENTS, default: 'gold' },
    // A small square JPEG as a data URL. The website makes it from what the user chose.
    photo: { type: String, default: null },
    // A calendar day such as 2000-01-31, so that no timezone can shift it.
    birthDate: { type: String, default: null },
    gender: { type: String, enum: [...GENDERS, null], default: null },
    // Made when the user first opens the invitations.
    inviteCode: { type: String, default: null },
    // Whose code this user redeemed. It can be done once.
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    // When the user finished the welcome pages. Null shows them.
    welcomedAt: { type: Date, default: null },
    heightCm: {
      type: Number,
      default: null,
      min: HEIGHT_CM.min,
      max: HEIGHT_CM.max,
    },
    // Where the weather on the Today page is from. Chosen by the user, never looked up by itself.
    place: {
      type: new mongoose.Schema(
        // `live` places follow where the user is.
        { name: String, latitude: Number, longitude: Number, live: Boolean },
        { _id: false },
      ),
      default: null,
    },
    weightUnit: { type: String, enum: WEIGHT_UNITS, default: 'kg' },
    // Cards of the Today page that are switched off.
    hiddenCards: { type: [{ type: String, enum: CARDS }], default: [] },
  },
  { timestamps: true },
);

userSchema.index(
  { inviteCode: 1 },
  { unique: true, partialFilterExpression: { inviteCode: { $type: 'string' } } },
);
userSchema.index({ invitedBy: 1 }, { sparse: true });

export const User = mongoose.model('User', userSchema);

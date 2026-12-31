import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type UserRole = 'admin' | 'member';
export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';
export type ThemePreference = 'light' | 'dark' | 'system';

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  emailVerified: boolean;
  emailVerificationTokenHash?: string | null;
  emailVerificationExpiresAt?: Date | null;
  role: UserRole;
  profileImage?: string | null;
  currencyPreference: CurrencyCode;
  themePreference: ThemePreference;
  totpEnabled: boolean;
  totpSecretEncrypted?: string | null;
  backupCodeHashes: string[];
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    emailVerificationExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
    role: {
      type: String,
      enum: ['admin', 'member'],
      default: 'member',
    },
    profileImage: {
      type: String,
      default: null,
      maxlength: 500000, // allow small base64 avatar or URL
    },
    currencyPreference: {
      type: String,
      enum: ['INR', 'USD', 'EUR', 'GBP'],
      default: 'INR',
    },
    themePreference: {
      type: String,
      enum: ['light', 'dark', 'system'],
      default: 'light',
    },
    totpEnabled: {
      type: Boolean,
      default: false,
    },
    totpSecretEncrypted: {
      type: String,
      default: null,
      select: false,
    },
    backupCodeHashes: {
      type: [String],
      default: [],
      select: false,
    },
  },
  {
    timestamps: true,
  }
);

export const User: Model<IUser> = mongoose.model<IUser>('User', userSchema);

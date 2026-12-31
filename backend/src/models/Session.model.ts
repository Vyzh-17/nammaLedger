import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface ISession extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  sessionHash: string;
  csrfToken: string;
  twoFactorPending: boolean;
  userAgent: string;
  ipAddress: string;
  lastActiveAt: Date;
  expiresAt: Date;
  createdAt: Date;
}

const sessionSchema = new Schema<ISession>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sessionHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    csrfToken: {
      type: String,
      required: true,
    },
    twoFactorPending: {
      type: Boolean,
      default: false,
    },
    userAgent: {
      type: String,
      default: 'Unknown device',
      maxlength: 512,
    },
    ipAddress: {
      type: String,
      default: 'Unknown',
      maxlength: 128,
    },
    lastActiveAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Session: Model<ISession> = mongoose.model<ISession>('Session', sessionSchema);

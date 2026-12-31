import mongoose, { Schema, type Document, type Model } from 'mongoose';
import type { UserRole } from './User.model.js';

export interface IInvitation extends Document {
  _id: mongoose.Types.ObjectId;
  email: string;
  role: UserRole;
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date | null;
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
}

const invitationSchema = new Schema<IInvitation>(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    role: {
      type: String,
      enum: ['admin', 'member'],
      default: 'member',
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
      select: false,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    usedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

invitationSchema.index({ email: 1, usedAt: 1 });
invitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Invitation: Model<IInvitation> = mongoose.model<IInvitation>('Invitation', invitationSchema);

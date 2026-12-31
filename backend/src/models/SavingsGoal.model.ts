import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface ISavingsGoal extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  name: string;
  targetAmount: number; // integer paise > 0
  currentAmount: number; // integer paise >= 0
  targetDate: Date;
  createdAt: Date;
  updatedAt: Date;
}

const savingsGoalSchema = new Schema<ISavingsGoal>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
    },
    targetAmount: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: 'Target amount must be a positive integer in paise',
      },
    },
    currentAmount: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: 'Current amount must be a non-negative integer in paise',
      },
    },
    targetDate: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

savingsGoalSchema.index({ userId: 1, targetDate: 1 });

export const SavingsGoal: Model<ISavingsGoal> = mongoose.model<ISavingsGoal>(
  'SavingsGoal',
  savingsGoalSchema
);

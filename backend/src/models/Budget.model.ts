import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface IBudget extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  category: string; // 'OVERALL' or category name
  monthlyLimit: number; // integer paise >= 0
  month: string; // YYYY-MM
  createdAt: Date;
  updatedAt: Date;
}

const budgetSchema = new Schema<IBudget>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    monthlyLimit: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: 'Monthly limit must be a non-negative integer in paise',
      },
    },
    month: {
      type: String,
      required: true,
      match: /^\d{4}-(0[1-9]|1[0-2])$/,
    },
  },
  {
    timestamps: true,
  }
);

budgetSchema.index({ userId: 1, month: 1, category: 1 }, { unique: true });

export const Budget: Model<IBudget> = mongoose.model<IBudget>('Budget', budgetSchema);

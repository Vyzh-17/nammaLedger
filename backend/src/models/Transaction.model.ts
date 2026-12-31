import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type TransactionType = 'income' | 'expense';
export type SharingMode = 'private' | 'shared';

export interface ITransaction extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  type: TransactionType;
  amount: number; // integer paise > 0
  category: string;
  description: string;
  date: Date;
  paymentMethod: string;
  notes?: string;
  sharingMode: SharingMode;
  sharedExpenseId?: mongoose.Types.ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

const transactionSchema = new Schema<ITransaction>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['income', 'expense'],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: 'Amount must be a positive integer in paise',
      },
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    date: {
      type: Date,
      required: true,
    },
    paymentMethod: {
      type: String,
      required: true,
      trim: true,
      maxlength: 40,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    sharingMode: {
      type: String,
      enum: ['private', 'shared'],
      default: 'private',
    },
    sharedExpenseId: {
      type: Schema.Types.ObjectId,
      ref: 'SharedExpense',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

transactionSchema.index({ userId: 1, date: -1 });
transactionSchema.index({ userId: 1, type: 1, date: -1 });
transactionSchema.index({ userId: 1, category: 1, date: -1 });

export const Transaction: Model<ITransaction> = mongoose.model<ITransaction>(
  'Transaction',
  transactionSchema
);

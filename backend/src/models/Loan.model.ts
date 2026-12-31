import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type LoanDirection = 'lent' | 'borrowed';
export type LoanStatus = 'open' | 'partial' | 'settled';

export interface IRepayment {
  _id: mongoose.Types.ObjectId;
  amount: number; // integer paise > 0
  date: Date;
  note?: string;
}

export interface ILoan extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  direction: LoanDirection;
  personName: string;
  amount: number; // integer paise > 0
  repaidAmount: number; // integer paise >= 0
  date: Date;
  dueDate?: Date | null;
  status: LoanStatus;
  notes?: string;
  repayments: IRepayment[];
  createdAt: Date;
  updatedAt: Date;
}

const repaymentSchema = new Schema<IRepayment>(
  {
    amount: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isSafeInteger,
        message: 'Repayment amount must be a positive integer in paise',
      },
    },
    date: {
      type: Date,
      required: true,
    },
    note: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
  },
  { _id: true }
);

const loanSchema = new Schema<ILoan>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    direction: {
      type: String,
      enum: ['lent', 'borrowed'],
      required: true,
    },
    personName: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 80,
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
    repaidAmount: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      validate: {
        validator: Number.isSafeInteger,
        message: 'Repaid amount must be a non-negative integer in paise',
      },
    },
    date: {
      type: Date,
      required: true,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['open', 'partial', 'settled'],
      default: 'open',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    repayments: {
      type: [repaymentSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

loanSchema.index({ userId: 1, status: 1, date: -1 });
loanSchema.index({ userId: 1, direction: 1, date: -1 });

export const Loan: Model<ILoan> = mongoose.model<ILoan>('Loan', loanSchema);

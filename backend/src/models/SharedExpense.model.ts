import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface ISharedParticipant {
  userId: mongoose.Types.ObjectId;
  canEdit: boolean;
}

export interface ISharedExpense extends Document {
  _id: mongoose.Types.ObjectId;
  createdBy: mongoose.Types.ObjectId;
  title: string;
  amount: number; // integer paise > 0
  category: string;
  participants: ISharedParticipant[];
  date: Date;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const participantSchema = new Schema<ISharedParticipant>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    canEdit: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const sharedExpenseSchema = new Schema<ISharedExpense>(
  {
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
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
    participants: {
      type: [participantSchema],
      default: [],
    },
    date: {
      type: Date,
      required: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

sharedExpenseSchema.index({ createdBy: 1, date: -1 });
sharedExpenseSchema.index({ 'participants.userId': 1, date: -1 });

export const SharedExpense: Model<ISharedExpense> = mongoose.model<ISharedExpense>(
  'SharedExpense',
  sharedExpenseSchema
);

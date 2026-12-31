import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type CategoryType = 'income' | 'expense';

export interface ICategory extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  name: string;
  type: CategoryType;
  createdAt: Date;
}

const categorySchema = new Schema<ICategory>(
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
      maxlength: 40,
    },
    type: {
      type: String,
      enum: ['income', 'expense'],
      required: true,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

categorySchema.index({ userId: 1, type: 1, name: 1 }, { unique: true });

export const Category: Model<ICategory> = mongoose.model<ICategory>('Category', categorySchema);

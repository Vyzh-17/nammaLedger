import mongoose from 'mongoose';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_INCOME_CATEGORIES,
} from '../constants/categories.js';
import { Category, type CategoryType } from '../models/Category.model.js';
import { ConflictError, NotFoundError } from '../utils/errors.js';

export async function listCategories(userId: mongoose.Types.ObjectId) {
  const custom = await Category.find({ userId }).sort({ name: 1 });

  return {
    income: [
      ...DEFAULT_INCOME_CATEGORIES.map((name) => ({ id: null, name, type: 'income' as const, isDefault: true })),
      ...custom
        .filter((c) => c.type === 'income')
        .map((c) => ({ id: c._id.toString(), name: c.name, type: c.type, isDefault: false })),
    ],
    expense: [
      ...DEFAULT_EXPENSE_CATEGORIES.map((name) => ({ id: null, name, type: 'expense' as const, isDefault: true })),
      ...custom
        .filter((c) => c.type === 'expense')
        .map((c) => ({ id: c._id.toString(), name: c.name, type: c.type, isDefault: false })),
    ],
  };
}

export async function createCategory(
  userId: mongoose.Types.ObjectId,
  input: { name: string; type: CategoryType }
) {
  const defaults =
    input.type === 'income' ? DEFAULT_INCOME_CATEGORIES : DEFAULT_EXPENSE_CATEGORIES;
  if (defaults.some((d) => d.toLowerCase() === input.name.toLowerCase())) {
    throw new ConflictError('This category already exists as a default category');
  }

  const existing = await Category.findOne({
    userId,
    type: input.type,
    name: { $regex: new RegExp(`^${input.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
  });

  if (existing) {
    throw new ConflictError('You already have a category with this name');
  }

  const category = await Category.create({
    userId,
    name: input.name,
    type: input.type,
  });

  return {
    id: category._id.toString(),
    name: category.name,
    type: category.type,
    isDefault: false,
  };
}

export async function deleteCategory(userId: mongoose.Types.ObjectId, categoryId: string): Promise<void> {
  const deleted = await Category.findOneAndDelete({ _id: categoryId, userId });
  if (!deleted) {
    throw new NotFoundError('Custom category not found');
  }
}

import mongoose from 'mongoose';
import { Budget } from '../models/Budget.model.js';
import { Transaction } from '../models/Transaction.model.js';
import { NotFoundError } from '../utils/errors.js';

function getCurrentMonth(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

function getMonthDateRange(month: string): { start: Date; end: Date } {
  const [yearStr, monthStr] = month.split('-');
  const year = Number(yearStr);
  const monthIdx = Number(monthStr) - 1;
  const start = new Date(Date.UTC(year, monthIdx, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, monthIdx + 1, 0, 23, 59, 59, 999));
  return { start, end };
}

export async function listBudgets(userId: mongoose.Types.ObjectId, monthInput?: string) {
  const month = monthInput ?? getCurrentMonth();
  const { start, end } = getMonthDateRange(month);

  const [budgets, categorySpending] = await Promise.all([
    Budget.find({ userId, month }).sort({ category: 1 }),
    Transaction.aggregate<{ _id: string; total: number }>([
      {
        $match: {
          userId,
          type: 'expense',
          date: { $gte: start, $lte: end },
        },
      },
      {
        $group: {
          _id: '$category',
          total: { $sum: '$amount' },
        },
      },
    ]),
  ]);

  const spendingMap = new Map<string, number>();
  let totalExpense = 0;
  for (const row of categorySpending) {
    spendingMap.set(row._id, row.total);
    totalExpense += row.total;
  }

  return budgets.map((budget) => {
    const spent =
      budget.category === 'OVERALL' ? totalExpense : (spendingMap.get(budget.category) ?? 0);
    const remaining = budget.monthlyLimit - spent;
    const percentage =
      budget.monthlyLimit > 0 ? Math.round((spent / budget.monthlyLimit) * 100) : spent > 0 ? 100 : 0;

    let status: 'ok' | 'warning' | 'exceeded' = 'ok';
    if (spent > budget.monthlyLimit) {
      status = 'exceeded';
    } else if (percentage >= 80) {
      status = 'warning';
    }

    return {
      id: budget._id.toString(),
      category: budget.category,
      monthlyLimit: budget.monthlyLimit,
      month: budget.month,
      spent,
      remaining,
      percentage,
      status,
      createdAt: budget.createdAt,
      updatedAt: budget.updatedAt,
    };
  });
}

export async function upsertBudget(
  userId: mongoose.Types.ObjectId,
  input: { category: string; monthlyLimit: number; month: string }
) {
  const budget = await Budget.findOneAndUpdate(
    { userId, month: input.month, category: input.category },
    { $set: { monthlyLimit: input.monthlyLimit } },
    { upsert: true, new: true, runValidators: true }
  );

  const list = await listBudgets(userId, input.month);
  const found = list.find((b) => b.id === budget._id.toString());
  return found!;
}

export async function updateBudget(
  userId: mongoose.Types.ObjectId,
  budgetId: string,
  updates: { monthlyLimit?: number; category?: string; month?: string }
) {
  const budget = await Budget.findOneAndUpdate(
    { _id: budgetId, userId },
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!budget) {
    throw new NotFoundError('Budget not found');
  }

  const list = await listBudgets(userId, budget.month);
  const found = list.find((b) => b.id === budget._id.toString());
  return found!;
}

export async function deleteBudget(userId: mongoose.Types.ObjectId, budgetId: string): Promise<void> {
  const deleted = await Budget.findOneAndDelete({ _id: budgetId, userId });
  if (!deleted) {
    throw new NotFoundError('Budget not found');
  }
}

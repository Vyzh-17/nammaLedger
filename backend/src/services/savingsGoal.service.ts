import mongoose from 'mongoose';
import { SavingsGoal, type ISavingsGoal } from '../models/SavingsGoal.model.js';
import { NotFoundError } from '../utils/errors.js';

function toSavingsGoalDTO(goal: ISavingsGoal) {
  const percentage =
    goal.targetAmount > 0
      ? Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100))
      : 0;

  return {
    id: goal._id.toString(),
    name: goal.name,
    targetAmount: goal.targetAmount,
    currentAmount: goal.currentAmount,
    targetDate: goal.targetDate,
    percentage,
    remainingAmount: Math.max(0, goal.targetAmount - goal.currentAmount),
    createdAt: goal.createdAt,
    updatedAt: goal.updatedAt,
  };
}

export async function listSavingsGoals(userId: mongoose.Types.ObjectId) {
  const goals = await SavingsGoal.find({ userId }).sort({ targetDate: 1 });
  return goals.map(toSavingsGoalDTO);
}

export async function createSavingsGoal(
  userId: mongoose.Types.ObjectId,
  input: {
    name: string;
    targetAmount: number;
    currentAmount: number;
    targetDate: Date;
  }
) {
  const goal = await SavingsGoal.create({
    userId,
    name: input.name,
    targetAmount: input.targetAmount,
    currentAmount: input.currentAmount,
    targetDate: input.targetDate,
  });
  return toSavingsGoalDTO(goal);
}

export async function updateSavingsGoal(
  userId: mongoose.Types.ObjectId,
  goalId: string,
  updates: {
    name?: string;
    targetAmount?: number;
    currentAmount?: number;
    targetDate?: Date;
  }
) {
  const goal = await SavingsGoal.findOneAndUpdate(
    { _id: goalId, userId },
    { $set: updates },
    { new: true, runValidators: true }
  );

  if (!goal) {
    throw new NotFoundError('Savings goal not found');
  }
  return toSavingsGoalDTO(goal);
}

export async function deleteSavingsGoal(userId: mongoose.Types.ObjectId, goalId: string): Promise<void> {
  const deleted = await SavingsGoal.findOneAndDelete({ _id: goalId, userId });
  if (!deleted) {
    throw new NotFoundError('Savings goal not found');
  }
}

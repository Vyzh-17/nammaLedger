import type { NextFunction, Request, Response } from 'express';
import * as savingsGoalService from '../services/savingsGoal.service.js';

export async function listSavingsGoals(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const goals = await savingsGoalService.listSavingsGoals(req.user!._id);
    res.json({ goals });
  } catch (error) {
    next(error);
  }
}

export async function createSavingsGoal(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const goal = await savingsGoalService.createSavingsGoal(req.user!._id, req.body);
    res.status(201).json({ goal });
  } catch (error) {
    next(error);
  }
}

export async function updateSavingsGoal(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const goal = await savingsGoalService.updateSavingsGoal(req.user!._id, String(req.params.id), req.body);
    res.json({ goal });
  } catch (error) {
    next(error);
  }
}

export async function deleteSavingsGoal(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await savingsGoalService.deleteSavingsGoal(req.user!._id, String(req.params.id));
    res.json({ message: 'Savings goal deleted' });
  } catch (error) {
    next(error);
  }
}

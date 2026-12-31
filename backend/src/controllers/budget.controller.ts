import type { NextFunction, Request, Response } from 'express';
import * as budgetService from '../services/budget.service.js';

export async function listBudgets(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const month = typeof req.query.month === 'string' ? req.query.month : undefined;
    const budgets = await budgetService.listBudgets(req.user!._id, month);
    res.json({ budgets });
  } catch (error) {
    next(error);
  }
}

export async function upsertBudget(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const budget = await budgetService.upsertBudget(req.user!._id, req.body);
    res.status(201).json({ budget });
  } catch (error) {
    next(error);
  }
}

export async function updateBudget(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const budget = await budgetService.updateBudget(req.user!._id, String(req.params.id), req.body);
    res.json({ budget });
  } catch (error) {
    next(error);
  }
}

export async function deleteBudget(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await budgetService.deleteBudget(req.user!._id, String(req.params.id));
    res.json({ message: 'Budget deleted' });
  } catch (error) {
    next(error);
  }
}

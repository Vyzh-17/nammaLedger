import type { NextFunction, Request, Response } from 'express';
import * as sharedExpenseService from '../services/sharedExpense.service.js';

export async function listSharedExpenses(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sharedExpenses = await sharedExpenseService.listSharedExpenses(req.user!._id);
    res.json({ sharedExpenses });
  } catch (error) {
    next(error);
  }
}

export async function getSharedExpense(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sharedExpense = await sharedExpenseService.getSharedExpenseById(
      req.user!._id,
      String(req.params.id)
    );
    res.json({ sharedExpense });
  } catch (error) {
    next(error);
  }
}

export async function createSharedExpense(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sharedExpense = await sharedExpenseService.createSharedExpense(req.user!._id, req.body);
    res.status(201).json({ sharedExpense });
  } catch (error) {
    next(error);
  }
}

export async function updateSharedExpense(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sharedExpense = await sharedExpenseService.updateSharedExpense(
      req.user!._id,
      String(req.params.id),
      req.body
    );
    res.json({ sharedExpense });
  } catch (error) {
    next(error);
  }
}

export async function deleteSharedExpense(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await sharedExpenseService.deleteSharedExpense(req.user!._id, String(req.params.id));
    res.json({ message: 'Shared expense deleted' });
  } catch (error) {
    next(error);
  }
}

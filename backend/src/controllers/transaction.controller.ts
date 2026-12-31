import type { NextFunction, Request, Response } from 'express';
import * as transactionService from '../services/transaction.service.js';

export async function listTransactions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await transactionService.listTransactions(req.user!._id, req.query as never);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function getTransaction(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const transaction = await transactionService.getTransactionById(req.user!._id, String(req.params.id));
    res.json({ transaction });
  } catch (error) {
    next(error);
  }
}

export async function createTransaction(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const transaction = await transactionService.createTransaction(req.user!._id, req.body);
    res.status(201).json({ transaction });
  } catch (error) {
    next(error);
  }
}

export async function updateTransaction(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const transaction = await transactionService.updateTransaction(
      req.user!._id,
      String(req.params.id),
      req.body
    );
    res.json({ transaction });
  } catch (error) {
    next(error);
  }
}

export async function deleteTransaction(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await transactionService.deleteTransaction(req.user!._id, String(req.params.id));
    res.json({ message: 'Transaction deleted' });
  } catch (error) {
    next(error);
  }
}

import type { NextFunction, Request, Response } from 'express';
import * as loanService from '../services/loan.service.js';

export async function listLoans(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await loanService.listLoans(req.user!._id, req.query as never);
    res.json(result);
  } catch (error) {
    next(error);
  }
}

export async function createLoan(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const loan = await loanService.createLoan(req.user!._id, req.body);
    res.status(201).json({ loan });
  } catch (error) {
    next(error);
  }
}

export async function updateLoan(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const loan = await loanService.updateLoan(req.user!._id, String(req.params.id), req.body);
    res.json({ loan });
  } catch (error) {
    next(error);
  }
}

export async function addRepayment(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const loan = await loanService.addRepayment(req.user!._id, String(req.params.id), req.body);
    res.json({ loan });
  } catch (error) {
    next(error);
  }
}

export async function settleLoan(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const loan = await loanService.settleLoan(req.user!._id, String(req.params.id));
    res.json({ loan });
  } catch (error) {
    next(error);
  }
}

export async function deleteLoan(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await loanService.deleteLoan(req.user!._id, String(req.params.id));
    res.json({ message: 'Loan record deleted' });
  } catch (error) {
    next(error);
  }
}

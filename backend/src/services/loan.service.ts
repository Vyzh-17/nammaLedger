import mongoose from 'mongoose';
import { Loan, type ILoan, type LoanDirection, type LoanStatus } from '../models/Loan.model.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function computeStatus(amount: number, repaidAmount: number): LoanStatus {
  if (repaidAmount >= amount) return 'settled';
  if (repaidAmount > 0) return 'partial';
  return 'open';
}

function toLoanDTO(loan: ILoan) {
  const remainingAmount = Math.max(0, loan.amount - loan.repaidAmount);
  const percentage = loan.amount > 0 ? Math.min(100, Math.round((loan.repaidAmount / loan.amount) * 100)) : 0;

  return {
    id: loan._id.toString(),
    direction: loan.direction,
    personName: loan.personName,
    amount: loan.amount,
    repaidAmount: loan.repaidAmount,
    remainingAmount,
    percentage,
    date: loan.date,
    dueDate: loan.dueDate ?? null,
    status: loan.status,
    notes: loan.notes ?? '',
    repayments: loan.repayments.map((r) => ({
      id: r._id.toString(),
      amount: r.amount,
      date: r.date,
      note: r.note ?? '',
    })),
    createdAt: loan.createdAt,
    updatedAt: loan.updatedAt,
  };
}

export async function listLoans(
  userId: mongoose.Types.ObjectId,
  query: { direction?: LoanDirection; status?: LoanStatus; search?: string }
) {
  const filter: Record<string, unknown> = { userId };
  if (query.direction) filter.direction = query.direction;
  if (query.status) filter.status = query.status;
  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [{ personName: regex }, { notes: regex }];
  }

  const [loans, allUserLoans] = await Promise.all([
    Loan.find(filter).sort({ status: 1, date: -1, createdAt: -1 }),
    Loan.find({ userId }).select('direction amount repaidAmount status'),
  ]);

  let totalLentOutstanding = 0;
  let totalBorrowedOutstanding = 0;

  for (const item of allUserLoans) {
    const remaining = Math.max(0, item.amount - item.repaidAmount);
    if (item.direction === 'lent') totalLentOutstanding += remaining;
    if (item.direction === 'borrowed') totalBorrowedOutstanding += remaining;
  }

  return {
    loans: loans.map(toLoanDTO),
    summary: {
      totalLentOutstanding,
      totalBorrowedOutstanding,
      netPosition: totalLentOutstanding - totalBorrowedOutstanding,
    },
  };
}

export async function createLoan(
  userId: mongoose.Types.ObjectId,
  input: {
    direction: LoanDirection;
    personName: string;
    amount: number;
    date: Date;
    dueDate?: Date | null;
    notes?: string;
  }
) {
  const loan = await Loan.create({
    userId,
    direction: input.direction,
    personName: input.personName,
    amount: input.amount,
    repaidAmount: 0,
    date: input.date,
    dueDate: input.dueDate ?? null,
    status: 'open',
    notes: input.notes ?? '',
  });

  return toLoanDTO(loan);
}

export async function updateLoan(
  userId: mongoose.Types.ObjectId,
  id: string,
  input: {
    direction?: LoanDirection;
    personName?: string;
    amount?: number;
    date?: Date;
    dueDate?: Date | null;
    notes?: string;
  }
) {
  const loan = await Loan.findOne({ _id: id, userId });
  if (!loan) {
    throw new NotFoundError('Loan record not found');
  }

  if (input.amount !== undefined && input.amount < loan.repaidAmount) {
    throw new BadRequestError('Total amount cannot be less than already repaid amount');
  }

  if (input.direction !== undefined) loan.direction = input.direction;
  if (input.personName !== undefined) loan.personName = input.personName;
  if (input.amount !== undefined) loan.amount = input.amount;
  if (input.date !== undefined) loan.date = input.date;
  if (input.dueDate !== undefined) loan.dueDate = input.dueDate;
  if (input.notes !== undefined) loan.notes = input.notes;

  loan.status = computeStatus(loan.amount, loan.repaidAmount);
  await loan.save();
  return toLoanDTO(loan);
}

export async function addRepayment(
  userId: mongoose.Types.ObjectId,
  id: string,
  input: { amount: number; date?: Date; note?: string }
) {
  const loan = await Loan.findOne({ _id: id, userId });
  if (!loan) {
    throw new NotFoundError('Loan record not found');
  }

  const remaining = Math.max(0, loan.amount - loan.repaidAmount);
  if (remaining === 0) {
    throw new BadRequestError('This loan is already settled');
  }
  if (input.amount > remaining) {
    throw new BadRequestError('Repayment exceeds remaining balance');
  }

  loan.repayments.push({
    _id: new mongoose.Types.ObjectId(),
    amount: input.amount,
    date: input.date ?? new Date(),
    note: input.note ?? '',
  });

  loan.repaidAmount += input.amount;
  loan.status = computeStatus(loan.amount, loan.repaidAmount);
  await loan.save();
  return toLoanDTO(loan);
}

export async function settleLoan(userId: mongoose.Types.ObjectId, id: string) {
  const loan = await Loan.findOne({ _id: id, userId });
  if (!loan) {
    throw new NotFoundError('Loan record not found');
  }

  const remaining = Math.max(0, loan.amount - loan.repaidAmount);
  if (remaining > 0) {
    loan.repayments.push({
      _id: new mongoose.Types.ObjectId(),
      amount: remaining,
      date: new Date(),
      note: 'Marked as settled',
    });
    loan.repaidAmount = loan.amount;
  }

  loan.status = 'settled';
  await loan.save();
  return toLoanDTO(loan);
}

export async function deleteLoan(userId: mongoose.Types.ObjectId, id: string): Promise<void> {
  const deleted = await Loan.findOneAndDelete({ _id: id, userId });
  if (!deleted) {
    throw new NotFoundError('Loan record not found');
  }
}

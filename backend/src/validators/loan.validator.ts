import { z } from 'zod';

export const loanIdParamsSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid loan ID'),
});

export const listLoansQuerySchema = z.object({
  direction: z.enum(['lent', 'borrowed']).optional(),
  status: z.enum(['open', 'partial', 'settled']).optional(),
  search: z.string().trim().max(80).optional(),
});

export const createLoanSchema = z.object({
  direction: z.enum(['lent', 'borrowed']),
  personName: z.string().trim().min(1, 'Person name is required').max(80),
  amount: z.number().int('Amount must be integer paise').positive('Amount must be greater than zero').max(1_000_000_000_00),
  date: z.coerce.date(),
  dueDate: z.coerce.date().nullable().optional(),
  notes: z.string().trim().max(500).optional().default(''),
});

export const updateLoanSchema = z.object({
  direction: z.enum(['lent', 'borrowed']).optional(),
  personName: z.string().trim().min(1).max(80).optional(),
  amount: z.number().int('Amount must be integer paise').positive().max(1_000_000_000_00).optional(),
  date: z.coerce.date().optional(),
  dueDate: z.coerce.date().nullable().optional(),
  notes: z.string().trim().max(500).optional(),
});

export const addRepaymentSchema = z.object({
  amount: z.number().int('Repayment must be integer paise').positive('Repayment must be greater than zero').max(1_000_000_000_00),
  date: z.coerce.date().optional(),
  note: z.string().trim().max(200).optional().default(''),
});

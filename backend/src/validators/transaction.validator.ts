import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');

export const transactionIdParamsSchema = z.object({
  id: objectIdSchema,
});

const participantInputSchema = z.object({
  userId: objectIdSchema,
  canEdit: z.boolean().default(false),
});

export const createTransactionSchema = z
  .object({
    type: z.enum(['income', 'expense']),
    amount: z.number().int('Amount must be integer paise').positive('Amount must be greater than zero').max(1_000_000_000_00),
    category: z.string().trim().min(1, 'Category is required').max(40),
    description: z.string().trim().min(1, 'Description is required').max(200),
    date: z.coerce.date(),
    paymentMethod: z.string().trim().min(1, 'Payment method is required').max(40),
    notes: z.string().trim().max(500).optional().default(''),
    sharingMode: z.enum(['private', 'shared']).default('private'),
    participants: z.array(participantInputSchema).optional().default([]),
  })
  .refine(
    (data) => !(data.type === 'income' && data.sharingMode === 'shared'),
    { message: 'Only expenses can be shared', path: ['sharingMode'] }
  );

export const updateTransactionSchema = z.object({
  type: z.enum(['income', 'expense']).optional(),
  amount: z.number().int('Amount must be integer paise').positive('Amount must be greater than zero').max(1_000_000_000_00).optional(),
  category: z.string().trim().min(1).max(40).optional(),
  description: z.string().trim().min(1).max(200).optional(),
  date: z.coerce.date().optional(),
  paymentMethod: z.string().trim().min(1).max(40).optional(),
  notes: z.string().trim().max(500).optional(),
  sharingMode: z.enum(['private', 'shared']).optional(),
  participants: z.array(participantInputSchema).optional(),
});

export const listTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  type: z.enum(['income', 'expense']).optional(),
  category: z.string().trim().max(40).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  sortBy: z.enum(['date', 'amount']).default('date'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

import { z } from 'zod';

export const savingsGoalIdParamsSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid savings goal ID'),
});

export const createSavingsGoalSchema = z.object({
  name: z.string().trim().min(1, 'Goal name is required').max(80),
  targetAmount: z.number().int('Target amount must be integer paise').positive().max(1_000_000_000_00),
  currentAmount: z.number().int('Current amount must be integer paise').min(0).max(1_000_000_000_00).default(0),
  targetDate: z.coerce.date(),
});

export const updateSavingsGoalSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  targetAmount: z.number().int('Target amount must be integer paise').positive().max(1_000_000_000_00).optional(),
  currentAmount: z.number().int('Current amount must be integer paise').min(0).max(1_000_000_000_00).optional(),
  targetDate: z.coerce.date().optional(),
});

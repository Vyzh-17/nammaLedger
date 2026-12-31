import { z } from 'zod';

export const budgetIdParamsSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid budget ID'),
});

export const listBudgetsQuerySchema = z.object({
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be YYYY-MM').optional(),
});

export const upsertBudgetSchema = z.object({
  category: z.string().trim().min(1, 'Category is required').max(40),
  monthlyLimit: z.number().int('Monthly limit must be integer paise').min(0).max(1_000_000_000_00),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be YYYY-MM'),
});

export const updateBudgetSchema = z.object({
  monthlyLimit: z.number().int('Monthly limit must be integer paise').min(0).max(1_000_000_000_00).optional(),
  category: z.string().trim().min(1).max(40).optional(),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be YYYY-MM').optional(),
});

import { z } from 'zod';

export const analyticsOverviewQuerySchema = z.object({
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

export const analyticsMonthlyQuerySchema = z.object({
  months: z.coerce.number().int().min(1).max(24).default(6),
});

export const analyticsCategoriesQuerySchema = z.object({
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  type: z.enum(['income', 'expense']).default('expense'),
});

import { z } from 'zod';

const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier');

export const sharedExpenseIdParamsSchema = z.object({
  id: objectIdSchema,
});

const participantSchema = z.object({
  userId: objectIdSchema,
  canEdit: z.boolean().default(false),
});

export const createSharedExpenseSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  amount: z.number().int('Amount must be integer paise').positive('Amount must be greater than zero').max(1_000_000_000_00),
  category: z.string().trim().min(1, 'Category is required').max(40),
  date: z.coerce.date(),
  description: z.string().trim().max(500).optional().default(''),
  participants: z.array(participantSchema).min(1, 'Select at least one participant'),
});

export const updateSharedExpenseSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  amount: z.number().int('Amount must be integer paise').positive().max(1_000_000_000_00).optional(),
  category: z.string().trim().min(1).max(40).optional(),
  date: z.coerce.date().optional(),
  description: z.string().trim().max(500).optional(),
  participants: z.array(participantSchema).optional(),
});

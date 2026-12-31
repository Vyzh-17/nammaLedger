import { z } from 'zod';

export const createInvitationSchema = z.object({
  email: z.string().email('Valid email is required').max(254).transform((v) => v.toLowerCase().trim()),
  role: z.enum(['admin', 'member']).default('member'),
});

export const invitationIdParamsSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid invitation ID'),
});

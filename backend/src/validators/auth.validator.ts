import { z } from 'zod';

const passwordSchema = z
  .string()
  .min(10, 'Password must be at least 10 characters')
  .max(128, 'Password must not exceed 128 characters')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const loginSchema = z.object({
  email: z.string().email('Valid email is required').max(254).transform((v) => v.toLowerCase().trim()),
  password: z.string().min(1, 'Password is required').max(128),
});

export const registerSchema = z.object({
  token: z.string().min(16, 'Valid invitation token is required').max(256),
  name: z.string().trim().min(1, 'Name is required').max(80),
  email: z.string().email('Valid email is required').max(254).transform((v) => v.toLowerCase().trim()),
  password: passwordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string().min(16, 'Verification token is required').max(256),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Valid email is required').max(254).transform((v) => v.toLowerCase().trim()),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(16, 'Reset token is required').max(256),
  password: passwordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: passwordSchema,
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  profileImage: z.string().max(500000).nullable().optional(),
  currencyPreference: z.enum(['INR', 'USD', 'EUR', 'GBP']).optional(),
  themePreference: z.enum(['light', 'dark', 'system']).optional(),
});

export const totpVerifySchema = z.object({
  code: z.string().trim().min(6, 'Code is required').max(32),
});

export const disableTotpSchema = z.object({
  password: z.string().min(1, 'Password is required').max(128),
  code: z.string().trim().min(6, '2FA code is required').max(32),
});

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Password is required').max(128),
});

export const sessionIdParamsSchema = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid session ID'),
});

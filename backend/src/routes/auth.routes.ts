import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrf.middleware.js';
import { authRateLimiter, strictAuthRateLimiter } from '../middleware/rateLimit.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  changePasswordSchema,
  deleteAccountSchema,
  disableTotpSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  sessionIdParamsSchema,
  totpVerifySchema,
  updateProfileSchema,
  verifyEmailSchema,
} from '../validators/auth.validator.js';

const router = Router();

// Public auth endpoints (rate-limited)
router.post('/login', strictAuthRateLimiter, validate({ body: loginSchema }), authController.login);
router.post('/register', authRateLimiter, validate({ body: registerSchema }), authController.register);
router.post('/verify-email', authRateLimiter, validate({ body: verifyEmailSchema }), authController.verifyEmail);
router.post('/forgot-password', strictAuthRateLimiter, validate({ body: forgotPasswordSchema }), authController.forgotPassword);
router.post('/reset-password', strictAuthRateLimiter, validate({ body: resetPasswordSchema }), authController.resetPassword);

// Pending-2FA allowed endpoints
router.get('/me', requireAuth({ allowPending2FA: true }), authController.me);
router.post(
  '/2fa/verify',
  strictAuthRateLimiter,
  requireAuth({ allowPending2FA: true }),
  csrfProtection,
  validate({ body: totpVerifySchema }),
  authController.verifyLoginTotp
);
router.post('/logout', requireAuth({ allowPending2FA: true }), csrfProtection, authController.logout);

// Fully authenticated endpoints
router.post('/resend-verification', requireAuth(), csrfProtection, authController.resendVerification);
router.put('/profile', requireAuth(), csrfProtection, validate({ body: updateProfileSchema }), authController.updateProfile);
router.put('/password', requireAuth(), csrfProtection, validate({ body: changePasswordSchema }), authController.changePassword);
router.post('/2fa/setup', requireAuth(), csrfProtection, authController.setupTotp);
router.post('/2fa/enable', requireAuth(), csrfProtection, validate({ body: totpVerifySchema }), authController.enableTotp);
router.post('/2fa/disable', requireAuth(), csrfProtection, validate({ body: disableTotpSchema }), authController.disableTotp);
router.get('/sessions', requireAuth(), authController.listSessions);
router.delete('/sessions/others', requireAuth(), csrfProtection, authController.revokeOtherSessions);
router.delete('/sessions/:id', requireAuth(), csrfProtection, validate({ params: sessionIdParamsSchema }), authController.revokeSession);
router.get('/members', requireAuth(), authController.listMembers);
router.delete('/account', requireAuth(), csrfProtection, validate({ body: deleteAccountSchema }), authController.deleteAccount);

export default router;

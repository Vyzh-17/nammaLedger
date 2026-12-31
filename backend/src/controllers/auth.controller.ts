import type { NextFunction, Request, Response } from 'express';
import { Session } from '../models/Session.model.js';
import * as authService from '../services/auth.service.js';
import { clearSessionCookie, setSessionCookie } from '../utils/cookies.js';

function getClientMeta(req: Request) {
  return {
    userAgent: req.get('user-agent') || 'Unknown device',
    ipAddress: req.ip || req.socket.remoteAddress || 'Unknown',
  };
}

export async function register(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.registerWithInvitation(req.body, getClientMeta(req));
    setSessionCookie(res, result.rawToken, result.session.expiresAt);
    res.status(201).json({
      user: result.user,
      csrfToken: result.session.csrfToken,
      ...(result.verificationToken ? { verificationToken: result.verificationToken } : {}),
    });
  } catch (error) {
    next(error);
  }
}

export async function login(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.loginUser(req.body, getClientMeta(req));
    setSessionCookie(res, result.rawToken, result.session.expiresAt);
    res.json({
      user: result.user,
      csrfToken: result.session.csrfToken,
      twoFactorRequired: result.twoFactorRequired,
    });
  } catch (error) {
    next(error);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (req.session) {
      await Session.deleteOne({ _id: req.session._id });
    }
    clearSessionCookie(res);
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
}

export async function me(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user || !req.session) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });
      return;
    }
    res.json({
      user: authService.toSafeUser(req.user),
      csrfToken: req.session.csrfToken,
      twoFactorPending: req.session.twoFactorPending,
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await authService.verifyEmailToken(req.body.token);
    res.json({ message: 'Email verified successfully' });
  } catch (error) {
    next(error);
  }
}

export async function resendVerification(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.resendVerificationEmail(req.user!._id);
    res.json({
      message: 'Verification email sent if not already verified',
      ...(result.verificationToken ? { verificationToken: result.verificationToken } : {}),
    });
  } catch (error) {
    next(error);
  }
}

export async function forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.requestPasswordReset(req.body.email);
    res.json({
      message: 'If an account with that email exists, a password reset link has been sent.',
      ...(result.resetToken ? { resetToken: result.resetToken } : {}),
    });
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await authService.resetPassword(req.body.token, req.body.password);
    clearSessionCookie(res);
    res.json({ message: 'Password reset successfully. Please log in with your new password.' });
  } catch (error) {
    next(error);
  }
}

export async function changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rotated = await authService.changePassword(
      req.user!._id,
      req.session!._id,
      req.body,
      getClientMeta(req)
    );
    setSessionCookie(res, rotated.rawToken, rotated.session.expiresAt);
    res.json({
      message: 'Password updated successfully',
      csrfToken: rotated.session.csrfToken,
    });
  } catch (error) {
    next(error);
  }
}

export async function setupTotp(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await authService.setupTotp(req.user!._id);
    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function enableTotp(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const data = await authService.enableTotp(req.user!._id, req.body.code);
    res.json(data);
  } catch (error) {
    next(error);
  }
}

export async function verifyLoginTotp(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const rotated = await authService.verifyLoginTotp(
      req.user!._id,
      req.session!._id,
      req.body.code,
      getClientMeta(req)
    );
    setSessionCookie(res, rotated.rawToken, rotated.session.expiresAt);
    res.json({
      user: rotated.user,
      csrfToken: rotated.session.csrfToken,
    });
  } catch (error) {
    next(error);
  }
}

export async function disableTotp(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await authService.disableTotp(req.user!._id, req.body.password, req.body.code);
    res.json({ message: 'Two-factor authentication disabled' });
  } catch (error) {
    next(error);
  }
}

export async function listSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sessions = await authService.listUserSessions(req.user!._id, req.session!._id);
    res.json({ sessions });
  } catch (error) {
    next(error);
  }
}

export async function revokeSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await authService.revokeSession(req.user!._id, String(req.params.id));
    res.json({ message: 'Session revoked' });
  } catch (error) {
    next(error);
  }
}

export async function revokeOtherSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const count = await authService.revokeOtherSessions(req.user!._id, req.session!._id);
    res.json({ message: 'Other sessions revoked', revokedCount: count });
  } catch (error) {
    next(error);
  }
}

export async function updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await authService.updateUserProfile(req.user!._id, req.body);
    res.json({ user });
  } catch (error) {
    next(error);
  }
}

export async function listMembers(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const members = await authService.listHouseholdMembers(req.user!._id);
    res.json({ members });
  } catch (error) {
    next(error);
  }
}

export async function deleteAccount(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await authService.deleteAccount(req.user!._id, req.body.password);
    clearSessionCookie(res);
    res.json({ message: 'Account deleted permanently' });
  } catch (error) {
    next(error);
  }
}

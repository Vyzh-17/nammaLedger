import type { NextFunction, Request, Response } from 'express';
import { Session, type ISession } from '../models/Session.model.js';
import { User, type IUser } from '../models/User.model.js';
import { SESSION_COOKIE_NAME, clearSessionCookie } from '../utils/cookies.js';
import { hashToken } from '../utils/crypto.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';

declare global {
  namespace Express {
    interface Request {
      user?: IUser;
      session?: ISession;
    }
  }
}

async function resolveSession(req: Request): Promise<{ session: ISession; user: IUser }> {
  const rawToken = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (!rawToken) {
    throw new UnauthorizedError('Authentication required');
  }

  const sessionHash = hashToken(rawToken);
  const session = await Session.findOne({ sessionHash });

  if (!session || session.expiresAt <= new Date()) {
    if (session) {
      await Session.deleteOne({ _id: session._id });
    }
    throw new UnauthorizedError('Session expired or invalid');
  }

  const user = await User.findById(session.userId);
  if (!user) {
    await Session.deleteOne({ _id: session._id });
    throw new UnauthorizedError('Authentication required');
  }

  // Update lastActiveAt periodically (every 60s) to avoid write amplification
  const now = new Date();
  if (now.getTime() - session.lastActiveAt.getTime() > 60_000) {
    session.lastActiveAt = now;
    await Session.updateOne({ _id: session._id }, { $set: { lastActiveAt: now } });
  }

  return { session, user };
}

export function requireAuth(options: { allowPending2FA?: boolean } = {}) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { session, user } = await resolveSession(req);
      if (session.twoFactorPending && !options.allowPending2FA) {
        throw new UnauthorizedError('Two-factor authentication verification required', 'TWO_FACTOR_REQUIRED');
      }
      req.session = session;
      req.user = user;
      next();
    } catch (error) {
      if (error instanceof UnauthorizedError && error.code !== 'TWO_FACTOR_REQUIRED') {
        clearSessionCookie(res);
      }
      next(error);
    }
  };
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction): void {
  if (!req.user || req.user.role !== 'admin') {
    next(new ForbiddenError('Administrator privileges required'));
    return;
  }
  next();
}

import mongoose from 'mongoose';
import { authenticator } from 'otplib';
import QRCode from 'qrcode';
import { env } from '../config/env.js';
import { Invitation } from '../models/Invitation.model.js';
import { PasswordResetToken } from '../models/PasswordResetToken.model.js';
import { Session, type ISession } from '../models/Session.model.js';
import { User, type IUser } from '../models/User.model.js';
import {
  decryptText,
  encryptText,
  generateOpaqueToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../utils/crypto.js';
import { sendEmail } from '../utils/email.js';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../utils/errors.js';

export interface SafeUserDTO {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: 'admin' | 'member';
  profileImage: string | null;
  currencyPreference: 'INR' | 'USD' | 'EUR' | 'GBP';
  themePreference: 'light' | 'dark' | 'system';
  totpEnabled: boolean;
  createdAt: Date;
}

export function toSafeUser(user: IUser): SafeUserDTO {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    emailVerified: user.emailVerified,
    role: user.role,
    profileImage: user.profileImage ?? null,
    currencyPreference: user.currencyPreference,
    themePreference: user.themePreference,
    totpEnabled: user.totpEnabled,
    createdAt: user.createdAt,
  };
}

function getSessionExpiry(): Date {
  return new Date(Date.now() + env.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export async function createSession(
  userId: mongoose.Types.ObjectId,
  meta: { userAgent?: string; ipAddress?: string; twoFactorPending?: boolean }
): Promise<{ rawToken: string; session: ISession }> {
  const rawToken = generateOpaqueToken(32);
  const sessionHash = hashToken(rawToken);
  const csrfToken = generateOpaqueToken(24);
  const expiresAt = getSessionExpiry();

  const session = await Session.create({
    userId,
    sessionHash,
    csrfToken,
    twoFactorPending: Boolean(meta.twoFactorPending),
    userAgent: (meta.userAgent || 'Unknown device').slice(0, 512),
    ipAddress: (meta.ipAddress || 'Unknown').slice(0, 128),
    lastActiveAt: new Date(),
    expiresAt,
  });

  return { rawToken, session };
}

export async function rotateSession(
  oldSessionId: mongoose.Types.ObjectId,
  userId: mongoose.Types.ObjectId,
  meta: { userAgent?: string; ipAddress?: string; twoFactorPending?: boolean }
): Promise<{ rawToken: string; session: ISession }> {
  await Session.deleteOne({ _id: oldSessionId });
  return createSession(userId, meta);
}

export async function registerWithInvitation(
  input: { token: string; name: string; email: string; password: string },
  meta: { userAgent?: string; ipAddress?: string }
): Promise<{ user: SafeUserDTO; rawToken: string; session: ISession; verificationToken?: string }> {
  const tokenHash = hashToken(input.token);
  const invitation = await Invitation.findOne({
    tokenHash,
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!invitation || invitation.email !== input.email.toLowerCase()) {
    throw new BadRequestError('Invalid or expired invitation', 'INVALID_INVITATION');
  }

  const existingUser = await User.findOne({ email: input.email.toLowerCase() });
  if (existingUser) {
    throw new ConflictError('An account with this email already exists');
  }

  const passwordHash = await hashPassword(input.password);
  const rawVerificationToken = generateOpaqueToken(32);
  const emailVerificationTokenHash = hashToken(rawVerificationToken);
  const emailVerificationExpiresAt = new Date(
    Date.now() + env.EMAIL_VERIFICATION_TTL_HOURS * 60 * 60 * 1000
  );

  const user = await User.create({
    name: input.name,
    email: input.email.toLowerCase(),
    passwordHash,
    emailVerified: false,
    emailVerificationTokenHash,
    emailVerificationExpiresAt,
    role: invitation.role,
  });

  invitation.usedAt = new Date();
  await invitation.save();

  const verifyUrl = `${env.FRONTEND_URL.split(',')[0]}/verify-email?token=${encodeURIComponent(rawVerificationToken)}`;
  await sendEmail({
    to: user.email,
    subject: 'Verify your nammaLedger email address',
    text: `Welcome to nammaLedger, ${user.name}! Please verify your email by visiting: ${verifyUrl}`,
    html: `<p>Welcome to nammaLedger, <strong>${user.name}</strong>!</p><p>Please verify your email by clicking <a href="${verifyUrl}">here</a>.</p>`,
  });

  const { rawToken, session } = await createSession(user._id, meta);

  return {
    user: toSafeUser(user),
    rawToken,
    session,
    ...(env.NODE_ENV === 'test' ? { verificationToken: rawVerificationToken } : {}),
  };
}

export async function loginUser(
  input: { email: string; password: string },
  meta: { userAgent?: string; ipAddress?: string }
): Promise<{ user: SafeUserDTO; rawToken: string; session: ISession; twoFactorRequired: boolean }> {
  const user = await User.findOne({ email: input.email.toLowerCase() }).select('+passwordHash');

  if (!user) {
    // Dummy verify to mitigate timing side-channel
    await verifyPassword('$argon2id$v=19$m=65536,t=3,p=1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', input.password);
    throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const valid = await verifyPassword(user.passwordHash, input.password);
  if (!valid) {
    throw new UnauthorizedError('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  const twoFactorRequired = Boolean(user.totpEnabled);
  const { rawToken, session } = await createSession(user._id, {
    ...meta,
    twoFactorPending: twoFactorRequired,
  });

  return {
    user: toSafeUser(user),
    rawToken,
    session,
    twoFactorRequired,
  };
}

export async function verifyEmailToken(rawToken: string): Promise<void> {
  const tokenHash = hashToken(rawToken);
  const user = await User.findOne({
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpiresAt: { $gt: new Date() },
  }).select('+emailVerificationTokenHash +emailVerificationExpiresAt');

  if (!user) {
    throw new BadRequestError('Invalid or expired verification link', 'INVALID_VERIFICATION_TOKEN');
  }

  user.emailVerified = true;
  user.emailVerificationTokenHash = null;
  user.emailVerificationExpiresAt = null;
  await user.save();
}

export async function resendVerificationEmail(userId: mongoose.Types.ObjectId): Promise<{ verificationToken?: string }> {
  const user = await User.findById(userId);
  if (!user) {
    throw new NotFoundError('User not found');
  }
  if (user.emailVerified) {
    return {};
  }

  const rawVerificationToken = generateOpaqueToken(32);
  user.emailVerificationTokenHash = hashToken(rawVerificationToken);
  user.emailVerificationExpiresAt = new Date(
    Date.now() + env.EMAIL_VERIFICATION_TTL_HOURS * 60 * 60 * 1000
  );
  await user.save();

  const verifyUrl = `${env.FRONTEND_URL.split(',')[0]}/verify-email?token=${encodeURIComponent(rawVerificationToken)}`;
  await sendEmail({
    to: user.email,
    subject: 'Verify your nammaLedger email address',
    text: `Please verify your nammaLedger email by visiting: ${verifyUrl}`,
    html: `<p>Please verify your nammaLedger email by clicking <a href="${verifyUrl}">here</a>.</p>`,
  });

  return env.NODE_ENV === 'test' ? { verificationToken: rawVerificationToken } : {};
}

export async function requestPasswordReset(email: string): Promise<{ resetToken?: string }> {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    // Generic response to prevent account enumeration
    return {};
  }

  await PasswordResetToken.deleteMany({ userId: user._id, usedAt: null });

  const rawResetToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawResetToken, env.PASSWORD_RESET_SECRET);
  const expiresAt = new Date(Date.now() + env.PASSWORD_RESET_TTL_MINUTES * 60 * 1000);

  await PasswordResetToken.create({
    userId: user._id,
    tokenHash,
    expiresAt,
  });

  const resetUrl = `${env.FRONTEND_URL.split(',')[0]}/reset-password?token=${encodeURIComponent(rawResetToken)}`;
  await sendEmail({
    to: user.email,
    subject: 'Reset your nammaLedger password',
    text: `You requested a password reset. Use this link within ${env.PASSWORD_RESET_TTL_MINUTES} minutes: ${resetUrl}`,
    html: `<p>You requested a password reset. Click <a href="${resetUrl}">here</a> within ${env.PASSWORD_RESET_TTL_MINUTES} minutes. If you did not request this, ignore this email.</p>`,
  });

  return env.NODE_ENV === 'test' ? { resetToken: rawResetToken } : {};
}

export async function resetPassword(rawToken: string, newPassword: string): Promise<void> {
  const tokenHash = hashToken(rawToken, env.PASSWORD_RESET_SECRET);
  const resetDoc = await PasswordResetToken.findOne({
    tokenHash,
    usedAt: null,
    expiresAt: { $gt: new Date() },
  });

  if (!resetDoc) {
    throw new BadRequestError('Invalid or expired password reset link', 'INVALID_RESET_TOKEN');
  }

  const user = await User.findById(resetDoc.userId).select('+passwordHash');
  if (!user) {
    throw new BadRequestError('Invalid or expired password reset link', 'INVALID_RESET_TOKEN');
  }

  user.passwordHash = await hashPassword(newPassword);
  await user.save();

  resetDoc.usedAt = new Date();
  await resetDoc.save();

  // Invalidate all existing sessions after password reset
  await Session.deleteMany({ userId: user._id });
}

export async function changePassword(
  userId: mongoose.Types.ObjectId,
  currentSessionId: mongoose.Types.ObjectId,
  input: { currentPassword: string; newPassword: string },
  meta: { userAgent?: string; ipAddress?: string }
): Promise<{ rawToken: string; session: ISession }> {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new NotFoundError('User not found');
  }

  const valid = await verifyPassword(user.passwordHash, input.currentPassword);
  if (!valid) {
    throw new UnauthorizedError('Current password is incorrect', 'INVALID_CREDENTIALS');
  }

  user.passwordHash = await hashPassword(input.newPassword);
  await user.save();

  // Revoke other sessions and rotate current session
  await Session.deleteMany({ userId: user._id, _id: { $ne: currentSessionId } });
  return rotateSession(currentSessionId, user._id, meta);
}

export async function setupTotp(userId: mongoose.Types.ObjectId): Promise<{
  qrCodeDataUrl: string;
  manualSecret: string;
}> {
  const user = await User.findById(userId).select('+totpSecretEncrypted');
  if (!user) {
    throw new NotFoundError('User not found');
  }

  const secret = authenticator.generateSecret();
  user.totpSecretEncrypted = encryptText(secret);
  await user.save();

  const otpauthUrl = authenticator.keyuri(user.email, 'nammaLedger', secret);
  const qrCodeDataUrl = await QRCode.toDataURL(otpauthUrl);

  return { qrCodeDataUrl, manualSecret: secret };
}

export async function enableTotp(
  userId: mongoose.Types.ObjectId,
  code: string
): Promise<{ backupCodes: string[] }> {
  const user = await User.findById(userId).select('+totpSecretEncrypted +backupCodeHashes');
  if (!user || !user.totpSecretEncrypted) {
    throw new BadRequestError('Two-factor setup has not been initiated');
  }

  const secret = decryptText(user.totpSecretEncrypted);
  const isValid = authenticator.verify({ token: code.replace(/\s+/g, ''), secret });
  if (!isValid) {
    throw new BadRequestError('Invalid authentication code', 'INVALID_2FA_CODE');
  }

  const backupCodes = Array.from({ length: 8 }, () => generateOpaqueToken(6).toUpperCase());
  user.backupCodeHashes = await Promise.all(backupCodes.map((c) => hashPassword(c)));
  user.totpEnabled = true;
  await user.save();

  return { backupCodes };
}

export async function verifyLoginTotp(
  userId: mongoose.Types.ObjectId,
  sessionId: mongoose.Types.ObjectId,
  code: string,
  meta: { userAgent?: string; ipAddress?: string }
): Promise<{ rawToken: string; session: ISession; user: SafeUserDTO }> {
  const user = await User.findById(userId).select('+totpSecretEncrypted +backupCodeHashes');
  if (!user || !user.totpEnabled || !user.totpSecretEncrypted) {
    throw new BadRequestError('Two-factor authentication is not enabled');
  }

  const cleanCode = code.replace(/\s+/g, '');
  const secret = decryptText(user.totpSecretEncrypted);
  let verified = authenticator.verify({ token: cleanCode, secret });

  if (!verified && user.backupCodeHashes.length > 0) {
    for (let i = 0; i < user.backupCodeHashes.length; i++) {
      const hash = user.backupCodeHashes[i];
      if (hash && (await verifyPassword(hash, cleanCode.toUpperCase()))) {
        verified = true;
        user.backupCodeHashes.splice(i, 1);
        await user.save();
        break;
      }
    }
  }

  if (!verified) {
    throw new UnauthorizedError('Invalid two-factor authentication code', 'INVALID_2FA_CODE');
  }

  const rotated = await rotateSession(sessionId, user._id, {
    ...meta,
    twoFactorPending: false,
  });

  return {
    ...rotated,
    user: toSafeUser(user),
  };
}

export async function disableTotp(
  userId: mongoose.Types.ObjectId,
  password: string,
  code: string
): Promise<void> {
  const user = await User.findById(userId).select('+passwordHash +totpSecretEncrypted');
  if (!user) {
    throw new NotFoundError('User not found');
  }

  const validPassword = await verifyPassword(user.passwordHash, password);
  if (!validPassword) {
    throw new UnauthorizedError('Invalid password', 'INVALID_CREDENTIALS');
  }

  if (user.totpEnabled && user.totpSecretEncrypted) {
    const secret = decryptText(user.totpSecretEncrypted);
    const validCode = authenticator.verify({ token: code.replace(/\s+/g, ''), secret });
    if (!validCode) {
      throw new BadRequestError('Invalid two-factor authentication code', 'INVALID_2FA_CODE');
    }
  }

  user.totpEnabled = false;
  user.totpSecretEncrypted = null;
  user.backupCodeHashes = [];
  await user.save();
}

export async function listUserSessions(
  userId: mongoose.Types.ObjectId,
  currentSessionId: mongoose.Types.ObjectId
) {
  const sessions = await Session.find({
    userId,
    expiresAt: { $gt: new Date() },
  }).sort({ lastActiveAt: -1 });

  return sessions.map((s) => ({
    id: s._id.toString(),
    userAgent: s.userAgent,
    ipAddress: s.ipAddress,
    lastActiveAt: s.lastActiveAt,
    createdAt: s.createdAt,
    expiresAt: s.expiresAt,
    isCurrent: s._id.equals(currentSessionId),
  }));
}

export async function revokeSession(
  userId: mongoose.Types.ObjectId,
  sessionId: string
): Promise<void> {
  const result = await Session.deleteOne({ _id: sessionId, userId });
  if (result.deletedCount === 0) {
    throw new NotFoundError('Session not found');
  }
}

export async function revokeOtherSessions(
  userId: mongoose.Types.ObjectId,
  currentSessionId: mongoose.Types.ObjectId
): Promise<number> {
  const result = await Session.deleteMany({ userId, _id: { $ne: currentSessionId } });
  return result.deletedCount;
}

export async function updateUserProfile(
  userId: mongoose.Types.ObjectId,
  updates: {
    name?: string;
    profileImage?: string | null;
    currencyPreference?: 'INR' | 'USD' | 'EUR' | 'GBP';
    themePreference?: 'light' | 'dark' | 'system';
  }
): Promise<SafeUserDTO> {
  const user = await User.findByIdAndUpdate(
    userId,
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!user) {
    throw new NotFoundError('User not found');
  }
  return toSafeUser(user);
}

export async function listHouseholdMembers(currentUserId: mongoose.Types.ObjectId) {
  const users = await User.find({ _id: { $ne: currentUserId } })
    .select('_id name email profileImage')
    .sort({ name: 1 });
  return users.map((u) => ({
    id: u._id.toString(),
    name: u.name,
    email: u.email,
    profileImage: u.profileImage ?? null,
  }));
}

export async function deleteAccount(
  userId: mongoose.Types.ObjectId,
  password: string
): Promise<void> {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new NotFoundError('User not found');
  }

  const valid = await verifyPassword(user.passwordHash, password);
  if (!valid) {
    throw new UnauthorizedError('Invalid password', 'INVALID_CREDENTIALS');
  }

  const { Transaction } = await import('../models/Transaction.model.js');
  const { Budget } = await import('../models/Budget.model.js');
  const { SavingsGoal } = await import('../models/SavingsGoal.model.js');
  const { Category } = await import('../models/Category.model.js');
  const { SharedExpense } = await import('../models/SharedExpense.model.js');
  const { Loan } = await import('../models/Loan.model.js');

  await Promise.all([
    Transaction.deleteMany({ userId }),
    Budget.deleteMany({ userId }),
    SavingsGoal.deleteMany({ userId }),
    Category.deleteMany({ userId }),
    Loan.deleteMany({ userId }),
    SharedExpense.deleteMany({ createdBy: userId }),
    SharedExpense.updateMany(
      { 'participants.userId': userId },
      { $pull: { participants: { userId } } }
    ),
    Session.deleteMany({ userId }),
    PasswordResetToken.deleteMany({ userId }),
    User.deleteOne({ _id: userId }),
  ]);
}

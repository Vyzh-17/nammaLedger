import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Invitation } from '../models/Invitation.model.js';
import { User, type UserRole } from '../models/User.model.js';
import { generateOpaqueToken, hashToken } from '../utils/crypto.js';
import { sendEmail } from '../utils/email.js';
import { ConflictError, NotFoundError } from '../utils/errors.js';

export async function createInvitation(
  createdBy: mongoose.Types.ObjectId,
  input: { email: string; role: UserRole }
) {
  const email = input.email.toLowerCase();
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new ConflictError('A user with this email is already registered');
  }

  // Revoke any previous unused invitations for this email
  await Invitation.deleteMany({ email, usedAt: null });

  const rawToken = generateOpaqueToken(32);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + env.INVITATION_TTL_HOURS * 60 * 60 * 1000);

  const invitation = await Invitation.create({
    email,
    role: input.role,
    tokenHash,
    expiresAt,
    createdBy,
  });

  const inviteUrl = `${env.FRONTEND_URL.split(',')[0]}/register?token=${encodeURIComponent(rawToken)}&email=${encodeURIComponent(email)}`;

  await sendEmail({
    to: email,
    subject: 'You are invited to nammaLedger',
    text: `You have been invited to join nammaLedger. Complete your registration within ${env.INVITATION_TTL_HOURS} hours: ${inviteUrl}`,
    html: `<p>You have been invited to join <strong>nammaLedger</strong>.</p><p>Complete your registration within ${env.INVITATION_TTL_HOURS} hours by clicking <a href="${inviteUrl}">here</a>.</p>`,
  });

  return {
    invitation: {
      id: invitation._id.toString(),
      email: invitation.email,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
      usedAt: invitation.usedAt,
      createdAt: invitation.createdAt,
    },
    inviteUrl,
    ...(env.NODE_ENV === 'test' ? { rawToken } : {}),
  };
}

export async function listInvitations() {
  const invitations = await Invitation.find()
    .populate('createdBy', 'name email')
    .sort({ createdAt: -1 });

  return invitations.map((inv) => ({
    id: inv._id.toString(),
    email: inv.email,
    role: inv.role,
    expiresAt: inv.expiresAt,
    usedAt: inv.usedAt,
    createdAt: inv.createdAt,
  }));
}

export async function deleteInvitation(invitationId: string): Promise<void> {
  const deleted = await Invitation.findByIdAndDelete(invitationId);
  if (!deleted) {
    throw new NotFoundError('Invitation not found');
  }
}

import type { NextFunction, Request, Response } from 'express';
import * as invitationService from '../services/invitation.service.js';

export async function createInvitation(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await invitationService.createInvitation(req.user!._id, req.body);
    res.status(201).json(result);
  } catch (error) {
    next(error);
  }
}

export async function listInvitations(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const invitations = await invitationService.listInvitations();
    res.json({ invitations });
  } catch (error) {
    next(error);
  }
}

export async function deleteInvitation(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await invitationService.deleteInvitation(String(req.params.id));
    res.json({ message: 'Invitation revoked' });
  } catch (error) {
    next(error);
  }
}

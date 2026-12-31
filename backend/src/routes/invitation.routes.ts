import { Router } from 'express';
import * as invitationController from '../controllers/invitation.controller.js';
import { requireAdmin, requireAuth } from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrf.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { createInvitationSchema, invitationIdParamsSchema } from '../validators/invitation.validator.js';

const router = Router();

router.use(requireAuth(), requireAdmin);

router.post('/', csrfProtection, validate({ body: createInvitationSchema }), invitationController.createInvitation);
router.get('/', invitationController.listInvitations);
router.delete('/:id', csrfProtection, validate({ params: invitationIdParamsSchema }), invitationController.deleteInvitation);

export default router;

import { Router } from 'express';
import * as savingsGoalController from '../controllers/savingsGoal.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrf.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createSavingsGoalSchema,
  savingsGoalIdParamsSchema,
  updateSavingsGoalSchema,
} from '../validators/savingsGoal.validator.js';

const router = Router();

router.use(requireAuth());

router.get('/', savingsGoalController.listSavingsGoals);
router.post('/', csrfProtection, validate({ body: createSavingsGoalSchema }), savingsGoalController.createSavingsGoal);
router.put(
  '/:id',
  csrfProtection,
  validate({ params: savingsGoalIdParamsSchema, body: updateSavingsGoalSchema }),
  savingsGoalController.updateSavingsGoal
);
router.delete('/:id', csrfProtection, validate({ params: savingsGoalIdParamsSchema }), savingsGoalController.deleteSavingsGoal);

export default router;

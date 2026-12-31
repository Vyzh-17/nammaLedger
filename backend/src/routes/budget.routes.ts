import { Router } from 'express';
import * as budgetController from '../controllers/budget.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrf.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  budgetIdParamsSchema,
  listBudgetsQuerySchema,
  updateBudgetSchema,
  upsertBudgetSchema,
} from '../validators/budget.validator.js';

const router = Router();

router.use(requireAuth());

router.get('/', validate({ query: listBudgetsQuerySchema }), budgetController.listBudgets);
router.post('/', csrfProtection, validate({ body: upsertBudgetSchema }), budgetController.upsertBudget);
router.put(
  '/:id',
  csrfProtection,
  validate({ params: budgetIdParamsSchema, body: updateBudgetSchema }),
  budgetController.updateBudget
);
router.delete('/:id', csrfProtection, validate({ params: budgetIdParamsSchema }), budgetController.deleteBudget);

export default router;

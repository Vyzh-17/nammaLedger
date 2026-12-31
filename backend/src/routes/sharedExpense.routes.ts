import { Router } from 'express';
import * as sharedExpenseController from '../controllers/sharedExpense.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrf.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createSharedExpenseSchema,
  sharedExpenseIdParamsSchema,
  updateSharedExpenseSchema,
} from '../validators/sharedExpense.validator.js';

const router = Router();

router.use(requireAuth());

router.get('/', sharedExpenseController.listSharedExpenses);
router.post('/', csrfProtection, validate({ body: createSharedExpenseSchema }), sharedExpenseController.createSharedExpense);
router.get('/:id', validate({ params: sharedExpenseIdParamsSchema }), sharedExpenseController.getSharedExpense);
router.put(
  '/:id',
  csrfProtection,
  validate({ params: sharedExpenseIdParamsSchema, body: updateSharedExpenseSchema }),
  sharedExpenseController.updateSharedExpense
);
router.delete('/:id', csrfProtection, validate({ params: sharedExpenseIdParamsSchema }), sharedExpenseController.deleteSharedExpense);

export default router;

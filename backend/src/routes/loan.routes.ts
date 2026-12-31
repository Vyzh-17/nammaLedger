import { Router } from 'express';
import * as loanController from '../controllers/loan.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrf.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  addRepaymentSchema,
  createLoanSchema,
  listLoansQuerySchema,
  loanIdParamsSchema,
  updateLoanSchema,
} from '../validators/loan.validator.js';

const router = Router();

router.use(requireAuth());

router.get('/', validate({ query: listLoansQuerySchema }), loanController.listLoans);
router.post('/', csrfProtection, validate({ body: createLoanSchema }), loanController.createLoan);
router.put(
  '/:id',
  csrfProtection,
  validate({ params: loanIdParamsSchema, body: updateLoanSchema }),
  loanController.updateLoan
);
router.post(
  '/:id/repayments',
  csrfProtection,
  validate({ params: loanIdParamsSchema, body: addRepaymentSchema }),
  loanController.addRepayment
);
router.post(
  '/:id/settle',
  csrfProtection,
  validate({ params: loanIdParamsSchema }),
  loanController.settleLoan
);
router.delete('/:id', csrfProtection, validate({ params: loanIdParamsSchema }), loanController.deleteLoan);

export default router;

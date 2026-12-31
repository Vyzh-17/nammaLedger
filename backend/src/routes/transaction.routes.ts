import { Router } from 'express';
import * as transactionController from '../controllers/transaction.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrf.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createTransactionSchema,
  listTransactionsQuerySchema,
  transactionIdParamsSchema,
  updateTransactionSchema,
} from '../validators/transaction.validator.js';

const router = Router();

router.use(requireAuth());

router.get('/', validate({ query: listTransactionsQuerySchema }), transactionController.listTransactions);
router.post('/', csrfProtection, validate({ body: createTransactionSchema }), transactionController.createTransaction);
router.get('/:id', validate({ params: transactionIdParamsSchema }), transactionController.getTransaction);
router.put(
  '/:id',
  csrfProtection,
  validate({ params: transactionIdParamsSchema, body: updateTransactionSchema }),
  transactionController.updateTransaction
);
router.delete('/:id', csrfProtection, validate({ params: transactionIdParamsSchema }), transactionController.deleteTransaction);

export default router;

import { Router } from 'express';
import * as analyticsController from '../controllers/analytics.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  analyticsCategoriesQuerySchema,
  analyticsMonthlyQuerySchema,
  analyticsOverviewQuerySchema,
} from '../validators/analytics.validator.js';

const router = Router();

router.use(requireAuth());

router.get('/overview', validate({ query: analyticsOverviewQuerySchema }), analyticsController.getOverview);
router.get('/monthly', validate({ query: analyticsMonthlyQuerySchema }), analyticsController.getMonthly);
router.get('/categories', validate({ query: analyticsCategoriesQuerySchema }), analyticsController.getCategories);

export default router;

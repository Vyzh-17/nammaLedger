import { Router } from 'express';
import * as categoryController from '../controllers/category.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { csrfProtection } from '../middleware/csrf.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { categoryIdParamsSchema, createCategorySchema } from '../validators/category.validator.js';

const router = Router();

router.use(requireAuth());

router.get('/', categoryController.listCategories);
router.post('/', csrfProtection, validate({ body: createCategorySchema }), categoryController.createCategory);
router.delete('/:id', csrfProtection, validate({ params: categoryIdParamsSchema }), categoryController.deleteCategory);

export default router;

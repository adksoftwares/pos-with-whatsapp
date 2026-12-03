import { Router } from 'express';
import * as categoryController from '../../controllers/categoryController';
import { validate } from '../../middleware/validate';
import { authenticate, requireBusinessAccess } from '../../middleware/auth';
import { createCategorySchema, updateCategorySchema } from '../../validation/schemas';

const router = Router();
router.use(authenticate, requireBusinessAccess());

router.get('/', categoryController.getCategories);
router.post('/', validate(createCategorySchema), categoryController.createCategory);
router.patch('/:id', validate(updateCategorySchema), categoryController.updateCategory);
router.delete('/:id', categoryController.deleteCategory);

export default router;

import { Router } from 'express';
import { authenticate, requireBusinessAccess } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { expenseSchema } from '../../validation/schemas';
import * as expenseController from '../../controllers/expenseController';

const router = Router();
router.use(authenticate, requireBusinessAccess(['OWNER', 'ADMIN', 'MANAGER']));

router.get('/', expenseController.listExpenses);
router.post('/', validate(expenseSchema), expenseController.createExpense);
router.delete('/:id', expenseController.deleteExpense);

export default router;

import { Router } from 'express';
import { authenticate, requireBusinessAccess } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { createReturnSchema } from '../../validation/schemas';
import * as returnController from '../../controllers/returnController';

const router = Router();
router.use(authenticate, requireBusinessAccess());

router.get('/', returnController.listReturns);
router.post('/', validate(createReturnSchema), returnController.createReturn);

export default router;

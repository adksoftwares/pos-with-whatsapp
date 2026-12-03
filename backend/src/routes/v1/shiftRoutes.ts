import { Router } from 'express';
import { authenticate, requireBusinessAccess } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { closeShiftSchema, openShiftSchema } from '../../validation/schemas';
import * as shiftController from '../../controllers/shiftController';

const router = Router();
router.use(authenticate, requireBusinessAccess());

router.get('/', shiftController.listShifts);
router.get('/current', shiftController.getCurrentShift);
router.post('/open', validate(openShiftSchema), shiftController.openShift);
router.post('/:id/close', validate(closeShiftSchema), shiftController.closeShift);

export default router;

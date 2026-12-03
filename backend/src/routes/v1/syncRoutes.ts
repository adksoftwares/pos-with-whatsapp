import { Router } from 'express';
import * as syncController from '../../controllers/syncController';
import { authenticate, requireBusinessAccess } from '../../middleware/auth';

const router = Router();
router.use(authenticate, requireBusinessAccess());

router.get('/bootstrap', syncController.bootstrapOfflineData);
router.post('/orders', syncController.syncOfflineOrder);

export default router;

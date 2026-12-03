import { Router } from 'express';
import { authenticate, requireBusinessAccess } from '../../middleware/auth';
import * as inventoryController from '../../controllers/inventoryController';

const router = Router();
router.use(authenticate, requireBusinessAccess(['OWNER', 'ADMIN', 'MANAGER']));

router.get('/movements', inventoryController.getMovements);

export default router;

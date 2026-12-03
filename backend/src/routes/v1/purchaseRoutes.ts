import { Router } from 'express';
import { authenticate, requireBusinessAccess } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { receivePurchaseSchema } from '../../validation/schemas';
import * as purchaseController from '../../controllers/purchaseController';

const router = Router();
router.use(authenticate, requireBusinessAccess(['OWNER', 'ADMIN', 'MANAGER']));

router.get('/', purchaseController.listPurchases);
router.post('/receive', validate(receivePurchaseSchema), purchaseController.receivePurchase);

export default router;

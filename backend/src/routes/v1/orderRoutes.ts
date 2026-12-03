import { Router } from 'express';
import * as orderController from '../../controllers/orderController';
import { validate } from '../../middleware/validate';
import { authenticate, requireBusinessAccess } from '../../middleware/auth';
import { createOrderSchema, previewOrderSchema } from '../../validation/schemas';

const router = Router();
router.use(authenticate, requireBusinessAccess());

router.get('/', orderController.getOrders);
router.post('/preview', validate(previewOrderSchema), orderController.previewOrder);
router.post('/', validate(createOrderSchema), orderController.createOrder);
router.get('/:id/receipt', orderController.getReceipt);
router.get('/:id', orderController.getOrderById);

export default router;

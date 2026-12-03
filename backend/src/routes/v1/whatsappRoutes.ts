import { Router } from 'express';
import { authenticate, requireBusinessAccess } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { whatsappSendSchema } from '../../validation/schemas';
import * as whatsappController from '../../controllers/whatsappController';

const router = Router();
router.use(authenticate, requireBusinessAccess());

router.get('/status', whatsappController.getWhatsAppStatus);
router.post('/receipt', validate(whatsappSendSchema), whatsappController.sendReceipt);

export default router;

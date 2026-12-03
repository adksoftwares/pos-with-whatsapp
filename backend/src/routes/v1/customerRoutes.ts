import { Router } from 'express';
import { authenticate, requireBusinessAccess } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { customerSchema } from '../../validation/schemas';
import * as customerController from '../../controllers/customerController';

const router = Router();
router.use(authenticate, requireBusinessAccess());

router.get('/', customerController.listCustomers);
router.post('/', validate(customerSchema), customerController.createCustomer);
router.patch('/:id', customerController.updateCustomer);
router.delete('/:id', customerController.deleteCustomer);

export default router;

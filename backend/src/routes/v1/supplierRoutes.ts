import { Router } from 'express';
import { authenticate, requireBusinessAccess } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { supplierSchema } from '../../validation/schemas';
import * as supplierController from '../../controllers/supplierController';

const router = Router();
router.use(authenticate, requireBusinessAccess());

router.get('/', supplierController.listSuppliers);
router.post('/', validate(supplierSchema), supplierController.createSupplier);
router.patch('/:id', supplierController.updateSupplier);
router.delete('/:id', supplierController.deleteSupplier);

export default router;

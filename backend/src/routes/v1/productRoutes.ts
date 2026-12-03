import { Router } from 'express';
import * as productController from '../../controllers/productController';
import { validate } from '../../middleware/validate';
import { authenticate, requireBusinessAccess } from '../../middleware/auth';
import { adjustStockSchema, createProductSchema, updateProductSchema } from '../../validation/schemas';

const router = Router();
router.use(authenticate, requireBusinessAccess());

router.get('/stock-value', productController.getStockValue);
router.get('/barcode/:barcode', productController.getProductByBarcode);
router.get('/', productController.getProducts);
router.post('/', validate(createProductSchema), productController.createProduct);
router.post('/:id/adjust-stock', validate(adjustStockSchema), productController.adjustStock);
router.get('/:id', productController.getProductById);
router.patch('/:id', validate(updateProductSchema), productController.updateProduct);
router.patch('/:id/status', productController.updateProductStatus);

export default router;

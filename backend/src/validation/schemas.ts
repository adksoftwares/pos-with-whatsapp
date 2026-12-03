import { z } from 'zod';

export const registerSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Full name must be at least 2 characters'),
    email: z.string().email('Valid email address is required'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    businessName: z.string().min(2, 'Business name is required'),
    businessType: z.string().optional(),
    phone: z.string().optional(),
    address: z.string().optional(),
    city: z.string().optional(),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.string().email('Valid email address is required'),
    password: z.string().min(1, 'Password is required'),
  }),
});

export const createCategorySchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Category name is required').max(100),
    description: z.string().max(300).optional().nullable(),
  }),
});

export const updateCategorySchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(300).optional().nullable(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  }),
});

export const createProductSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Product name is required').max(160),
    categoryId: z.string().optional().nullable(),
    sku: z.string().max(80).optional().nullable(),
    barcode: z.string().max(80).optional().nullable(),
    description: z.string().max(500).optional().nullable(),
    company: z.string().max(120).optional().nullable(),
    sellingPrice: z.coerce.number().min(0, 'Selling price must be >= 0'),
    costPrice: z.coerce.number().min(0).optional().nullable(),
    mrpPrice: z.coerce.number().min(0).optional().nullable(),
    stockQuantity: z.coerce.number().min(0).default(0),
    lowStockThreshold: z.coerce.number().min(0).default(5),
    unit: z.string().min(1).max(30).default('piece'),
    unitSize: z.coerce.number().min(0).optional().nullable(),
    discountAllowed: z.coerce.number().min(0).max(100).optional().nullable(),
    discountReceived: z.coerce.number().min(0).max(100).optional().nullable(),
    expiryDate: z.string().optional().nullable(),
    status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
  }),
});

export const updateProductSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: createProductSchema.shape.body.partial(),
});

export const adjustStockSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    quantity: z.coerce.number().refine((v) => v !== 0, 'Adjustment delta cannot be 0'),
    type: z.enum(['OPENING', 'PURCHASE', 'RETURN', 'ADJUSTMENT', 'DAMAGE']).default('ADJUSTMENT'),
    note: z.string().max(250).optional(),
  }),
});

export const orderItemInputSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().positive('Item quantity must be greater than 0'),
  lineDiscount: z.coerce.number().min(0).default(0),
  lineDiscountPercent: z.coerce.number().min(0).max(100).optional(),
});

export const previewOrderSchema = z.object({
  body: z.object({
    items: z.array(orderItemInputSchema).min(1, 'Cart cannot be empty'),
    orderDiscountAmount: z.coerce.number().min(0).default(0),
    orderDiscountPercent: z.coerce.number().min(0).max(100).default(0),
    customerId: z.string().optional().nullable(),
  }),
});

export const createOrderSchema = z.object({
  body: z.object({
    clientTransactionId: z.string().optional(),
    items: z.array(orderItemInputSchema).min(1, 'Cart cannot be empty'),
    orderDiscountAmount: z.coerce.number().min(0).default(0),
    orderDiscountPercent: z.coerce.number().min(0).max(100).default(0),
    paymentMethod: z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'QR', 'OTHER']).default('CASH'),
    amountTendered: z.coerce.number().min(0).optional(),
    referenceNumber: z.string().max(120).optional().nullable(),
    customerId: z.string().optional().nullable(),
  }),
});

export const customerSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Customer name is required').max(120),
    phone: z.string().max(30).optional().nullable(),
    email: z.string().email().optional().nullable().or(z.literal('')),
    address: z.string().max(300).optional().nullable(),
    notes: z.string().max(500).optional().nullable(),
  }),
});

export const supplierSchema = z.object({
  body: z.object({
    name: z.string().min(1, 'Supplier name is required').max(120),
    phone: z.string().max(30).optional().nullable(),
    email: z.string().email().optional().nullable().or(z.literal('')),
    address: z.string().max(300).optional().nullable(),
    notes: z.string().max(500).optional().nullable(),
  }),
});

export const expenseSchema = z.object({
  body: z.object({
    category: z.string().min(1, 'Category is required').max(80),
    description: z.string().min(1, 'Description is required').max(250),
    amount: z.coerce.number().positive('Amount must be positive'),
    paymentMethod: z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'QR', 'OTHER']).default('CASH'),
    expenseDate: z.string().optional(),
    reference: z.string().max(100).optional().nullable(),
  }),
});

export const openShiftSchema = z.object({
  body: z.object({
    openingCash: z.coerce.number().min(0).default(0),
    notes: z.string().max(300).optional().nullable(),
  }),
});

export const closeShiftSchema = z.object({
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    closingCash: z.coerce.number().min(0),
    notes: z.string().max(300).optional().nullable(),
  }),
});

export const createReturnSchema = z.object({
  body: z.object({
    orderId: z.string().min(1),
    reason: z.string().min(2, 'Return reason is required').max(300),
    amount: z.coerce.number().positive().optional(),
    restocked: z.boolean().default(true),
  }),
});

export const receivePurchaseSchema = z.object({
  body: z.object({
    supplierId: z.string().min(1, 'Supplier is required'),
    reference: z.string().max(100).optional().nullable(),
    notes: z.string().max(300).optional().nullable(),
    items: z
      .array(
        z.object({
          productId: z.string().min(1),
          quantity: z.coerce.number().positive(),
          unitCost: z.coerce.number().min(0),
        })
      )
      .min(1, 'At least one item is required'),
  }),
});

export const whatsappSendSchema = z.object({
  body: z.object({
    orderId: z.string().min(1),
    phoneNumber: z.string().min(7, 'Valid phone number required'),
    customMessage: z.string().optional(),
  }),
});

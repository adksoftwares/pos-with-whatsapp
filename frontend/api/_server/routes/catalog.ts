import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../prisma';
import { ApiError, asyncHandler, created, ok, paramStr } from '../http';
import { authenticate, requireBusiness } from '../auth';

const categoriesRouter = Router();
categoriesRouter.use(authenticate, requireBusiness());

categoriesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const list = await prisma.category.findMany({
      where: { businessId: req.businessMembership.businessId },
      orderBy: { name: 'asc' },
      include: { _count: { select: { products: true } } },
    });
    return ok(res, list);
  })
);

categoriesRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = z.object({ name: z.string().min(1).max(100), description: z.string().optional().nullable() }).parse(req.body);
    const cat = await prisma.category.create({
      data: {
        businessId: req.businessMembership.businessId,
        name: body.name.trim(),
        description: body.description?.trim() || null,
      },
    });
    return created(res, cat, 'Category created');
  })
);

categoriesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.category.findFirst({
      where: { id: paramStr(req.params.id), businessId: req.businessMembership.businessId },
    });
    if (!existing) throw ApiError.notFound('Category not found');
    await prisma.category.delete({ where: { id: existing.id } });
    return ok(res, { id: existing.id });
  })
);

const productsRouter = Router();
productsRouter.use(authenticate, requireBusiness());

const productSchema = z.object({
  name: z.string().min(1, 'Product name is required').max(160),
  categoryId: z.string().optional().nullable(),
  sku: z.string().max(80).optional().nullable(),
  barcode: z.string().max(80).optional().nullable(),
  company: z.string().max(120).optional().nullable(),
  sellingPrice: z.coerce.number().min(0),
  costPrice: z.coerce.number().min(0).optional().nullable(),
  mrpPrice: z.coerce.number().min(0).optional().nullable(),
  stockQuantity: z.coerce.number().min(0).default(0),
  lowStockThreshold: z.coerce.number().min(0).default(5),
  unit: z.string().min(1).max(30).default('piece'),
  expiryDate: z.string().optional().nullable(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});

const serializeProduct = (p: any) => ({
  ...p,
  sellingPrice: Number(p.sellingPrice),
  costPrice: p.costPrice != null ? Number(p.costPrice) : null,
  mrpPrice: p.mrpPrice != null ? Number(p.mrpPrice) : null,
  stockQuantity: Number(p.stockQuantity),
  lowStockThreshold: Number(p.lowStockThreshold),
});

productsRouter.get(
  '/stock-value',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const rows = await prisma.product.findMany({
      where: { businessId, status: 'ACTIVE' },
      select: { stockQuantity: true, costPrice: true, sellingPrice: true, lowStockThreshold: true, expiryDate: true },
    });

    let totalCostValue = 0;
    let totalRetailValue = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let expiringSoonCount = 0;
    const in30Days = Date.now() + 30 * 86400_000;

    for (const r of rows) {
      const qty = Number(r.stockQuantity);
      const sell = Number(r.sellingPrice);
      const cost = r.costPrice != null ? Number(r.costPrice) : sell * 0.8;
      totalCostValue += qty * cost;
      totalRetailValue += qty * sell;
      if (qty <= 0) outOfStockCount++;
      else if (qty <= Math.max(1, Number(r.lowStockThreshold || 5))) lowStockCount++;
      if (r.expiryDate && r.expiryDate.getTime() <= in30Days) expiringSoonCount++;
    }

    return ok(res, {
      totalProducts: rows.length,
      totalCostValue: Math.round(totalCostValue * 100) / 100,
      totalRetailValue: Math.round(totalRetailValue * 100) / 100,
      lowStockCount,
      outOfStockCount,
      expiringSoonCount,
    });
  })
);

productsRouter.get(
  '/barcode/:barcode',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const code = paramStr(req.params.barcode).trim();
    if (!code) throw ApiError.badRequest('Barcode required');

    const product = await prisma.product.findFirst({
      where: { businessId, OR: [{ barcode: code }, { sku: { equals: code, mode: 'insensitive' } }] },
      include: { category: { select: { id: true, name: true } } },
    });
    if (!product) throw ApiError.notFound(`No product matching "${code}"`);
    return ok(res, serializeProduct(product));
  })
);

productsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId : undefined;
    const expiryStatus = typeof req.query.expiryStatus === 'string' ? req.query.expiryStatus : undefined;

    const where: Prisma.ProductWhereInput = {
      businessId,
      ...(status && ['ACTIVE', 'INACTIVE'].includes(status) ? { status: status as any } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { sku: { contains: search, mode: 'insensitive' } },
              { barcode: { contains: search, mode: 'insensitive' } },
              { company: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    if (expiryStatus === 'EXPIRED') {
      where.expiryDate = { lt: new Date() };
    } else if (expiryStatus === 'EXPIRING') {
      where.expiryDate = { gte: new Date(), lte: new Date(Date.now() + 30 * 86400_000) };
    }

    const [rows, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: { category: { select: { id: true, name: true } } },
        orderBy: { name: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);

    return ok(res, {
      products: rows.map(serializeProduct),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  })
);

productsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const data = productSchema.parse(req.body);

    const [activeCount, sub, freePlan] = await Promise.all([
      prisma.product.count({ where: { businessId, status: 'ACTIVE' } }),
      prisma.subscription.findFirst({ where: { businessId }, include: { plan: true }, orderBy: { createdAt: 'desc' } }),
      prisma.plan.findUnique({ where: { code: 'FREE' } }),
    ]);
    const isExpired = Boolean(sub?.expiresAt && new Date() >= sub.expiresAt && sub.plan.code !== 'FREE');
    const activeLimit = (isExpired ? freePlan?.productLimit : sub?.plan?.productLimit) ?? freePlan?.productLimit ?? 250;
    if (activeCount >= activeLimit) {
      throw ApiError.forbidden(`Plan SKU limit reached (${activeLimit}). Upgrade your subscription to add more products.`);
    }

    const createdProd = await prisma.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: {
          businessId,
          categoryId: data.categoryId || null,
          name: data.name.trim(),
          sku: data.sku?.trim() || null,
          barcode: data.barcode?.trim() || null,
          company: data.company?.trim() || null,
          sellingPrice: data.sellingPrice,
          costPrice: data.costPrice ?? null,
          mrpPrice: data.mrpPrice ?? null,
          stockQuantity: data.stockQuantity ?? 0,
          lowStockThreshold: data.lowStockThreshold ?? 5,
          unit: data.unit,
          expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
          status: data.status || 'ACTIVE',
        },
        include: { category: { select: { id: true, name: true } } },
      });

      if (data.stockQuantity > 0) {
        await tx.inventoryTransaction.create({
          data: {
            businessId,
            productId: p.id,
            type: 'OPENING',
            quantity: data.stockQuantity,
            referenceType: 'PRODUCT',
            referenceId: p.id,
            note: 'Opening stock',
            createdById: req.user.id,
          },
        });
      }
      return p;
    });

    return created(res, serializeProduct(createdProd), 'Product created');
  })
);

productsRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const existing = await prisma.product.findFirst({ where: { id: paramStr(req.params.id), businessId } });
    if (!existing) throw ApiError.notFound('Product not found');

    const data = productSchema.partial().parse(req.body);
    const updated = await prisma.product.update({
      where: { id: existing.id },
      data: {
        ...(data.name !== undefined && { name: data.name.trim() }),
        ...(data.categoryId !== undefined && { categoryId: data.categoryId || null }),
        ...(data.sku !== undefined && { sku: data.sku?.trim() || null }),
        ...(data.barcode !== undefined && { barcode: data.barcode?.trim() || null }),
        ...(data.company !== undefined && { company: data.company?.trim() || null }),
        ...(data.sellingPrice !== undefined && { sellingPrice: data.sellingPrice }),
        ...(data.costPrice !== undefined && { costPrice: data.costPrice }),
        ...(data.mrpPrice !== undefined && { mrpPrice: data.mrpPrice }),
        ...(data.lowStockThreshold !== undefined && { lowStockThreshold: data.lowStockThreshold }),
        ...(data.unit !== undefined && { unit: data.unit }),
        ...(data.expiryDate !== undefined && { expiryDate: data.expiryDate ? new Date(data.expiryDate) : null }),
        ...(data.status !== undefined && { status: data.status }),
      },
      include: { category: { select: { id: true, name: true } } },
    });

    return ok(res, serializeProduct(updated), 'Product updated');
  })
);

productsRouter.patch(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const { status } = z.object({ status: z.enum(['ACTIVE', 'INACTIVE']) }).parse(req.body);
    const existing = await prisma.product.findFirst({ where: { id: paramStr(req.params.id), businessId } });
    if (!existing) throw ApiError.notFound('Product not found');
    const updated = await prisma.product.update({ where: { id: existing.id }, data: { status } });
    return ok(res, serializeProduct(updated), `Product ${status}`);
  })
);

productsRouter.post(
  '/:id/adjust-stock',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const { quantity, type, note } = z
      .object({
        quantity: z.coerce.number().refine((v) => v !== 0, 'Delta cannot be 0'),
        type: z.enum(['OPENING', 'PURCHASE', 'RETURN', 'ADJUSTMENT', 'DAMAGE']).default('ADJUSTMENT'),
        note: z.string().optional(),
      })
      .parse(req.body);

    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.product.findFirst({ where: { id: paramStr(req.params.id), businessId } });
      if (!p) throw ApiError.notFound('Product not found');
      const nextQty = Number(p.stockQuantity) + quantity;
      if (nextQty < 0) throw ApiError.badRequest('Stock cannot drop below zero');

      const prod = await tx.product.update({ where: { id: p.id }, data: { stockQuantity: nextQty } });
      await tx.inventoryTransaction.create({
        data: {
          businessId,
          productId: p.id,
          type,
          quantity,
          referenceType: 'MANUAL',
          referenceId: p.id,
          note: note?.trim() || 'Stock adjustment',
          createdById: req.user.id,
        },
      });
      return prod;
    });

    return ok(res, serializeProduct(updated), 'Stock adjusted');
  })
);

productsRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const productId = paramStr(req.params.id);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findFirst({ where: { id: productId, businessId } });
      if (!existing) throw ApiError.notFound('Product not found');

      // Preserve past invoice line snapshots while removing the catalog product FK
      await tx.orderItem.updateMany({
        where: { productId: existing.id },
        data: { productId: null },
      });

      await tx.product.delete({ where: { id: existing.id } });
    });

    return ok(res, { id: productId }, 'Product deleted');
  })
);

export { categoriesRouter, productsRouter };

import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';
import { checkProductLimit } from '../services/entitlementService';
import { Prisma } from '@prisma/client';

const serializeProduct = (p: any) => ({
  ...p,
  sellingPrice: Number(p.sellingPrice),
  costPrice: p.costPrice != null ? Number(p.costPrice) : null,
  mrpPrice: p.mrpPrice != null ? Number(p.mrpPrice) : null,
  stockQuantity: Number(p.stockQuantity),
  lowStockThreshold: Number(p.lowStockThreshold),
  unitSize: p.unitSize != null ? Number(p.unitSize) : null,
  discountAllowed: p.discountAllowed != null ? Number(p.discountAllowed) : 0,
  discountReceived: p.discountReceived != null ? Number(p.discountReceived) : 0,
});

export const getProducts = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 25));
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
    const in30Days = new Date(Date.now() + 30 * 86400_000);
    where.expiryDate = { gte: new Date(), lte: in30Days };
  }

  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: { category: { select: { id: true, name: true } } },
      orderBy: [{ name: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.product.count({ where }),
  ]);

  const products = rows.map(serializeProduct);
  return ApiResponse.success(
    res,
    {
      products,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
    'Products loaded'
  );
});

export const getProductById = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const product = await prisma.product.findFirst({
    where: { id: req.params.id, businessId },
    include: { category: { select: { id: true, name: true } } },
  });
  if (!product) throw ApiError.notFound('Product not found');
  return ApiResponse.success(res, serializeProduct(product));
});

export const getProductByBarcode = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const code = req.params.barcode?.trim();
  if (!code) throw ApiError.badRequest('Barcode is required');

  const product = await prisma.product.findFirst({
    where: {
      businessId,
      OR: [{ barcode: code }, { sku: { equals: code, mode: 'insensitive' } }],
    },
    include: { category: { select: { id: true, name: true } } },
  });
  if (!product) throw ApiError.notFound(`No product matching barcode "${code}"`);
  return ApiResponse.success(res, serializeProduct(product));
});

export const getStockValue = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const products = await prisma.product.findMany({
    where: { businessId, status: 'ACTIVE' },
    select: { stockQuantity: true, costPrice: true, sellingPrice: true, lowStockThreshold: true, expiryDate: true },
  });

  let totalCostValue = 0;
  let totalRetailValue = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let expiringSoonCount = 0;
  const now = Date.now();
  const in30Days = now + 30 * 86400_000;

  for (const p of products) {
    const qty = Number(p.stockQuantity);
    const cost = p.costPrice != null ? Number(p.costPrice) : Number(p.sellingPrice);
    const sell = Number(p.sellingPrice);
    totalCostValue += qty * cost;
    totalRetailValue += qty * sell;

    if (qty <= 0) outOfStockCount++;
    else if (qty <= Math.max(1, Number(p.lowStockThreshold || 5))) lowStockCount++;

    if (p.expiryDate) {
      const exp = p.expiryDate.getTime();
      if (exp <= in30Days) expiringSoonCount++;
    }
  }

  return ApiResponse.success(res, {
    totalProducts: products.length,
    totalCostValue: Math.round(totalCostValue * 100) / 100,
    totalRetailValue: Math.round(totalRetailValue * 100) / 100,
    potentialProfit: Math.round((totalRetailValue - totalCostValue) * 100) / 100,
    lowStockCount,
    outOfStockCount,
    expiringSoonCount,
  });
});

export const createProduct = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  await checkProductLimit(businessId);

  const data = req.body;
  const created = await prisma.$transaction(async (tx) => {
    const prod = await tx.product.create({
      data: {
        businessId,
        categoryId: data.categoryId || null,
        name: data.name.trim(),
        sku: data.sku?.trim() || null,
        barcode: data.barcode?.trim() || null,
        description: data.description?.trim() || null,
        company: data.company?.trim() || null,
        sellingPrice: data.sellingPrice,
        costPrice: data.costPrice ?? null,
        mrpPrice: data.mrpPrice ?? null,
        stockQuantity: data.stockQuantity ?? 0,
        lowStockThreshold: data.lowStockThreshold ?? 5,
        unit: data.unit || 'piece',
        unitSize: data.unitSize ?? null,
        discountAllowed: data.discountAllowed ?? 0,
        discountReceived: data.discountReceived ?? 0,
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
        status: data.status || 'ACTIVE',
      },
      include: { category: { select: { id: true, name: true } } },
    });

    if (Number(data.stockQuantity) > 0) {
      await tx.inventoryTransaction.create({
        data: {
          businessId,
          productId: prod.id,
          type: 'OPENING',
          quantity: data.stockQuantity,
          referenceType: 'PRODUCT',
          referenceId: prod.id,
          note: 'Initial opening stock',
          createdById: req.user.id,
        },
      });
    }

    return prod;
  });

  return ApiResponse.created(res, serializeProduct(created), 'Product created successfully');
});

export const updateProduct = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { id } = req.params;

  const existing = await prisma.product.findFirst({ where: { id, businessId } });
  if (!existing) throw ApiError.notFound('Product not found');

  const data = req.body;
  const updated = await prisma.product.update({
    where: { id },
    data: {
      ...(data.name !== undefined && { name: data.name.trim() }),
      ...(data.categoryId !== undefined && { categoryId: data.categoryId || null }),
      ...(data.sku !== undefined && { sku: data.sku?.trim() || null }),
      ...(data.barcode !== undefined && { barcode: data.barcode?.trim() || null }),
      ...(data.description !== undefined && { description: data.description?.trim() || null }),
      ...(data.company !== undefined && { company: data.company?.trim() || null }),
      ...(data.sellingPrice !== undefined && { sellingPrice: data.sellingPrice }),
      ...(data.costPrice !== undefined && { costPrice: data.costPrice }),
      ...(data.mrpPrice !== undefined && { mrpPrice: data.mrpPrice }),
      ...(data.lowStockThreshold !== undefined && { lowStockThreshold: data.lowStockThreshold }),
      ...(data.unit !== undefined && { unit: data.unit }),
      ...(data.unitSize !== undefined && { unitSize: data.unitSize }),
      ...(data.discountAllowed !== undefined && { discountAllowed: data.discountAllowed }),
      ...(data.discountReceived !== undefined && { discountReceived: data.discountReceived }),
      ...(data.expiryDate !== undefined && { expiryDate: data.expiryDate ? new Date(data.expiryDate) : null }),
      ...(data.status !== undefined && { status: data.status }),
    },
    include: { category: { select: { id: true, name: true } } },
  });

  return ApiResponse.success(res, serializeProduct(updated), 'Product updated');
});

export const updateProductStatus = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { id } = req.params;
  const { status } = req.body;

  const existing = await prisma.product.findFirst({ where: { id, businessId } });
  if (!existing) throw ApiError.notFound('Product not found');

  if (status === 'ACTIVE' && existing.status !== 'ACTIVE') {
    await checkProductLimit(businessId);
  }

  const updated = await prisma.product.update({
    where: { id },
    data: { status },
  });

  return ApiResponse.success(res, serializeProduct(updated), `Product marked as ${status}`);
});

export const adjustStock = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { id } = req.params;
  const { quantity, type, note } = req.body;
  const delta = Number(quantity);

  const result = await prisma.$transaction(async (tx) => {
    const product = await tx.product.findFirst({ where: { id, businessId } });
    if (!product) throw ApiError.notFound('Product not found');

    const nextStock = Number(product.stockQuantity) + delta;
    if (nextStock < 0) {
      throw ApiError.badRequest(`Insufficient stock. Current: ${product.stockQuantity}, Adjustment: ${delta}`);
    }

    const updated = await tx.product.update({
      where: { id },
      data: { stockQuantity: nextStock },
    });

    await tx.inventoryTransaction.create({
      data: {
        businessId,
        productId: id,
        type: type || (delta > 0 ? 'ADJUSTMENT' : 'DAMAGE'),
        quantity: delta,
        referenceType: 'MANUAL_ADJUSTMENT',
        referenceId: id,
        note: note?.trim() || 'Manual stock adjustment',
        createdById: req.user.id,
      },
    });

    return updated;
  });

  return ApiResponse.success(res, serializeProduct(result), 'Stock adjusted successfully');
});

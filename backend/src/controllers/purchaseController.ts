import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';
import { roundCurrency } from '../utils/pricing';

export const listPurchases = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const purchases = await prisma.purchase.findMany({
    where: { businessId },
    orderBy: { createdAt: 'desc' },
    include: {
      supplier: { select: { id: true, name: true } },
      items: true,
    },
  });

  const formatted = purchases.map((p) => ({
    ...p,
    total: Number(p.total),
    items: p.items.map((it) => ({
      ...it,
      quantity: Number(it.quantity),
      unitCost: Number(it.unitCost),
      lineTotal: Number(it.lineTotal),
    })),
  }));

  return ApiResponse.success(res, formatted);
});

export const receivePurchase = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { supplierId, reference, notes, items } = req.body;

  const supplier = await prisma.supplier.findFirst({ where: { id: supplierId, businessId } });
  if (!supplier) throw ApiError.notFound('Supplier not found');

  const purchase = await prisma.$transaction(async (tx) => {
    const productIds = items.map((i: any) => i.productId);
    const products = await tx.product.findMany({ where: { id: { in: productIds }, businessId } });
    const productMap = new Map(products.map((p) => [p.id, p]));

    let total = 0;
    const itemRows = items.map((i: any) => {
      const prod = productMap.get(i.productId);
      if (!prod) throw ApiError.badRequest(`Product ${i.productId} not found in this store.`);
      const qty = Number(i.quantity);
      const unitCost = Number(i.unitCost);
      const lineTotal = roundCurrency(qty * unitCost);
      total += lineTotal;
      return {
        productId: prod.id,
        productName: prod.name,
        quantity: qty,
        unitCost,
        lineTotal,
      };
    });

    const created = await tx.purchase.create({
      data: {
        businessId,
        supplierId,
        reference: reference?.trim() || `GRN-${Date.now().toString().slice(-6)}`,
        notes: notes?.trim() || null,
        total: roundCurrency(total),
        receivedById: req.user.id,
        items: { create: itemRows },
      },
      include: { supplier: { select: { id: true, name: true } }, items: true },
    });

    for (const row of itemRows) {
      await tx.product.update({
        where: { id: row.productId },
        data: {
          stockQuantity: { increment: row.quantity },
          costPrice: row.unitCost,
        },
      });

      await tx.inventoryTransaction.create({
        data: {
          businessId,
          productId: row.productId,
          type: 'PURCHASE',
          quantity: row.quantity,
          referenceType: 'PURCHASE',
          referenceId: created.id,
          note: `Stock received from ${supplier.name}`,
          createdById: req.user.id,
        },
      });
    }

    return created;
  });

  return ApiResponse.created(res, { ...purchase, total: Number(purchase.total) }, 'Stock received & invoice recorded');
});

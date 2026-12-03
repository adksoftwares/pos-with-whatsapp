import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';
import { roundCurrency } from '../utils/pricing';

export const listReturns = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const returns = await prisma.saleReturn.findMany({
    where: { businessId },
    orderBy: { createdAt: 'desc' },
    include: {
      order: {
        select: { id: true, orderNumber: true, grandTotal: true, completedAt: true },
      },
    },
  });

  return ApiResponse.success(
    res,
    returns.map((r) => ({
      ...r,
      amount: Number(r.amount),
      order: r.order ? { ...r.order, grandTotal: Number(r.order.grandTotal) } : null,
    }))
  );
});

export const createReturn = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { orderId, reason, amount, restocked } = req.body;

  const result = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: {
        businessId,
        OR: [{ id: orderId }, { orderNumber: orderId }],
      },
      include: { items: true, saleReturn: true },
    });

    if (!order) throw ApiError.notFound('Original invoice not found');
    if (order.saleReturn) throw ApiError.conflict('A return has already been recorded for this invoice.');

    const refundAmount = roundCurrency(
      amount != null ? Math.min(Number(amount), Number(order.grandTotal)) : Number(order.grandTotal)
    );

    const saleReturn = await tx.saleReturn.create({
      data: {
        businessId,
        orderId: order.id,
        amount: refundAmount,
        reason: reason.trim(),
        restocked: Boolean(restocked),
        processedById: req.user.id,
      },
      include: {
        order: { select: { id: true, orderNumber: true, grandTotal: true } },
      },
    });

    if (restocked) {
      for (const item of order.items) {
        if (!item.productId) continue;
        await tx.product.updateMany({
          where: { id: item.productId, businessId },
          data: { stockQuantity: { increment: Number(item.quantity) } },
        });
        await tx.inventoryTransaction.create({
          data: {
            businessId,
            productId: item.productId,
            type: 'RETURN',
            quantity: Number(item.quantity),
            referenceType: 'SALE_RETURN',
            referenceId: saleReturn.id,
            note: `Return for ${order.orderNumber}: ${reason.trim()}`,
            createdById: req.user.id,
          },
        });
      }
    }

    await tx.order.update({
      where: { id: order.id },
      data: { paymentStatus: 'REFUNDED', status: 'CANCELLED' },
    });

    await tx.auditLog.create({
      data: {
        businessId,
        userId: req.user.id,
        action: 'CREATE_SALE_RETURN',
        entityType: 'ORDER',
        entityId: order.id,
        details: { refundAmount, restocked, reason },
      },
    });

    return saleReturn;
  });

  return ApiResponse.created(res, { ...result, amount: Number(result.amount) }, 'Sales return processed');
});

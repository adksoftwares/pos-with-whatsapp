import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';

export const getMovements = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const type = typeof req.query.type === 'string' ? req.query.type : undefined;
  const productId = typeof req.query.productId === 'string' ? req.query.productId : undefined;

  const movements = await prisma.inventoryTransaction.findMany({
    where: {
      businessId,
      ...(type ? { type: type as any } : {}),
      ...(productId ? { productId } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
    include: {
      product: { select: { id: true, name: true, sku: true, barcode: true, unit: true } },
      createdBy: { select: { id: true, name: true } },
    },
  });

  return ApiResponse.success(
    res,
    movements.map((m) => ({
      ...m,
      quantity: Number(m.quantity),
    }))
  );
});

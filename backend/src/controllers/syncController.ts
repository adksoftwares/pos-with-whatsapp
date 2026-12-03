import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';
import { calculateLinePricing, calculateOrderSummary, roundCurrency } from '../utils/pricing';

export const bootstrapOfflineData = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;

  const [products, categories, customers, settings] = await Promise.all([
    prisma.product.findMany({ where: { businessId, status: 'ACTIVE' } }),
    prisma.category.findMany({ where: { businessId, status: 'ACTIVE' } }),
    prisma.customer.findMany({ where: { businessId } }),
    prisma.businessSettings.findUnique({ where: { businessId }, include: { business: true } }),
  ]);

  return ApiResponse.success(res, {
    products: products.map((p) => ({
      ...p,
      sellingPrice: Number(p.sellingPrice),
      costPrice: p.costPrice != null ? Number(p.costPrice) : null,
      stockQuantity: Number(p.stockQuantity),
      lowStockThreshold: Number(p.lowStockThreshold),
    })),
    categories,
    customers: customers.map((c) => ({ ...c, totalSpent: Number(c.totalSpent) })),
    settings,
    syncedAt: new Date().toISOString(),
  });
});

export const syncOfflineOrder = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { clientTransactionId, items, orderDiscountAmount, orderDiscountPercent, paymentMethod, amountTendered, referenceNumber, customerId, completedAt } = req.body;

  if (!clientTransactionId) {
    throw ApiError.badRequest('clientTransactionId is required for offline sync.');
  }

  const existing = await prisma.order.findUnique({ where: { clientTransactionId } });
  if (existing) {
    return ApiResponse.success(res, { id: existing.id, orderNumber: existing.orderNumber, status: 'ALREADY_SYNCED' });
  }

  const cashierId = req.user.id;
  const result = await prisma.$transaction(async (tx) => {
    const productIds = Array.from(new Set(items.map((i: any) => i.productId)));
    const products = await tx.product.findMany({ where: { id: { in: productIds as string[] }, businessId } });
    const productMap = new Map(products.map((p) => [p.id, p]));

    const validatedItems = items.map((item: any) => {
      const product = productMap.get(item.productId);
      if (!product) throw ApiError.badRequest(`Product ${item.productId} not found.`);
      if (product.status !== 'ACTIVE') throw ApiError.badRequest(`Product ${product.name} is inactive.`);

      const qty = Number(item.quantity);
      if (qty > Number(product.stockQuantity)) {
        throw ApiError.conflict(`Insufficient stock for ${product.name}. Available: ${Number(product.stockQuantity)}`);
      }

      const unitPrice = Number(product.sellingPrice);
      const pricing = calculateLinePricing({
        unitPrice,
        quantity: qty,
        lineDiscount: item.lineDiscount,
        lineDiscountPercent: item.lineDiscountPercent,
      });

      return { product, qty, unitPrice, ...pricing };
    });

    const summary = calculateOrderSummary(validatedItems, orderDiscountAmount, orderDiscountPercent);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const count = await tx.order.count({ where: { businessId, createdAt: { gte: todayStart } } });
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const orderNumber = `INV-${dateStr}-${String(count + 1).padStart(4, '0')}`;

    const order = await tx.order.create({
      data: {
        businessId,
        clientTransactionId,
        orderNumber,
        status: 'COMPLETED',
        subtotal: summary.subtotal,
        discountTotal: summary.orderDiscount,
        taxTotal: summary.tax,
        grandTotal: summary.grandTotal,
        paymentStatus: 'PAID',
        cashierId,
        customerId: customerId || null,
        completedAt: completedAt ? new Date(completedAt) : new Date(),
      },
    });

    await tx.orderItem.createMany({
      data: validatedItems.map((vi: any) => ({
        orderId: order.id,
        productId: vi.product.id,
        productName: vi.product.name,
        sku: vi.product.sku,
        barcode: vi.product.barcode,
        company: vi.product.company,
        unit: vi.product.unit,
        quantity: vi.qty,
        unitPrice: vi.unitPrice,
        costPrice: vi.product.costPrice ? Number(vi.product.costPrice) : null,
        lineDiscount: vi.lineDiscount,
        lineTotal: vi.netLineTotal,
      })),
    });

    const paid = paymentMethod === 'CASH' && amountTendered != null ? Number(amountTendered) : summary.grandTotal;
    const changeGiven = paymentMethod === 'CASH' ? roundCurrency(Math.max(0, paid - summary.grandTotal)) : null;

    await tx.payment.create({
      data: {
        businessId,
        orderId: order.id,
        method: paymentMethod || 'CASH',
        amount: summary.grandTotal,
        cashTendered: paymentMethod === 'CASH' ? paid : null,
        changeGiven,
        status: 'PAID',
        referenceNumber: referenceNumber || null,
        createdById: cashierId,
      },
    });

    for (const vi of validatedItems) {
      await tx.product.update({
        where: { id: vi.product.id },
        data: { stockQuantity: { decrement: vi.qty } },
      });
      await tx.inventoryTransaction.create({
        data: {
          businessId,
          productId: vi.product.id,
          type: 'SALE',
          quantity: -vi.qty,
          referenceType: 'OFFLINE_SYNC_ORDER',
          referenceId: order.id,
          note: `Offline Sync ${orderNumber}`,
          createdById: cashierId,
        },
      });
    }

    return order;
  });

  return ApiResponse.created(res, { id: result.id, orderNumber: result.orderNumber, status: 'SYNCED' });
});

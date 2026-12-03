import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';
import { calculateLinePricing, calculateOrderSummary, roundCurrency } from '../utils/pricing';
import { Prisma } from '@prisma/client';

async function validateAndPriceCart(
  tx: Prisma.TransactionClient | typeof prisma,
  businessId: string,
  items: any[],
  orderDiscountAmount = 0,
  orderDiscountPercent = 0,
  customerId?: string | null
) {
  if (!items || !Array.isArray(items) || items.length === 0) {
    throw ApiError.badRequest('Cart is empty or invalid.');
  }

  if (customerId) {
    const customer = await tx.customer.findFirst({ where: { id: customerId, businessId } });
    if (!customer) throw ApiError.badRequest('Selected customer does not belong to this store.');
  }

  const productIds = Array.from(new Set(items.map((i) => i.productId)));
  const products = await tx.product.findMany({
    where: { id: { in: productIds }, businessId },
  });
  const productMap = new Map(products.map((p) => [p.id, p]));

  // Aggregate requested quantities per product to enforce stock even if split across rows
  const requestedTotals = new Map<string, number>();
  for (const item of items) {
    const qty = Number(item.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw ApiError.badRequest('All item quantities must be positive numbers.');
    }
    requestedTotals.set(item.productId, (requestedTotals.get(item.productId) || 0) + qty);
  }

  for (const [productId, totalReq] of requestedTotals.entries()) {
    const product = productMap.get(productId);
    if (!product) throw ApiError.badRequest(`Product ${productId} not found.`);
    if (product.status !== 'ACTIVE') throw ApiError.badRequest(`${product.name} is inactive and cannot be sold.`);
    if (totalReq > Number(product.stockQuantity)) {
      throw ApiError.badRequest(
        `Insufficient stock for ${product.name}. Available: ${Number(product.stockQuantity)}, Requested: ${totalReq}`
      );
    }
  }

  let totalQuantity = 0;
  const validatedItems = items.map((item) => {
    const product = productMap.get(item.productId)!;
    const qty = Number(item.quantity);
    totalQuantity += qty;

    const unitPrice = Number(product.sellingPrice);
    const pricing = calculateLinePricing({
      unitPrice,
      quantity: qty,
      lineDiscount: item.lineDiscount,
      lineDiscountPercent: item.lineDiscountPercent,
    });

    return {
      productId: product.id,
      name: product.name,
      sku: product.sku,
      barcode: product.barcode,
      company: product.company,
      unit: product.unit,
      unitPrice,
      costPrice: product.costPrice != null ? Number(product.costPrice) : null,
      quantity: qty,
      grossTotal: pricing.grossTotal,
      lineDiscount: pricing.lineDiscount,
      netLineTotal: pricing.netLineTotal,
      lineTotal: pricing.netLineTotal,
      stockAvailable: Number(product.stockQuantity),
    };
  });

  const summary = calculateOrderSummary(validatedItems, orderDiscountAmount, orderDiscountPercent);

  return {
    validatedItems,
    totalItems: validatedItems.length,
    totalQuantity: roundCurrency(totalQuantity),
    ...summary,
  };
}

const serializeOrder = (o: any) => ({
  ...o,
  subtotal: Number(o.subtotal),
  discountTotal: Number(o.discountTotal),
  taxTotal: Number(o.taxTotal),
  grandTotal: Number(o.grandTotal),
  items: (o.items || []).map((it: any) => ({
    ...it,
    quantity: Number(it.quantity),
    unitPrice: Number(it.unitPrice),
    costPrice: it.costPrice != null ? Number(it.costPrice) : null,
    lineDiscount: Number(it.lineDiscount),
    lineTotal: Number(it.lineTotal),
  })),
  payments: (o.payments || []).map((p: any) => ({
    ...p,
    amount: Number(p.amount),
    cashTendered: p.cashTendered != null ? Number(p.cashTendered) : null,
    changeGiven: p.changeGiven != null ? Number(p.changeGiven) : null,
  })),
});

export const previewOrder = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { items, orderDiscountAmount, orderDiscountPercent, customerId } = req.body;

  const validated = await validateAndPriceCart(
    prisma,
    businessId,
    items,
    orderDiscountAmount,
    orderDiscountPercent,
    customerId
  );

  return ApiResponse.success(
    res,
    {
      items: validated.validatedItems,
      subtotal: validated.subtotal,
      orderDiscount: validated.orderDiscount,
      discountAmount: validated.orderDiscount,
      tax: validated.tax,
      grandTotal: validated.grandTotal,
      totalItems: validated.totalItems,
      totalQuantity: validated.totalQuantity,
      loyaltyPointsEarned: validated.loyaltyPointsEarned,
    },
    'Cart validated successfully'
  );
});

export const createOrder = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const cashierId = req.user.id;
  const clientTransactionId =
    (req.headers['x-idempotency-key'] as string) || req.body.clientTransactionId || undefined;

  if (clientTransactionId) {
    const existing = await prisma.order.findUnique({
      where: { clientTransactionId },
      include: { items: true, payments: true, business: true, cashier: { select: { id: true, name: true } }, customer: true },
    });
    if (existing) {
      return ApiResponse.success(res, serializeOrder(existing), 'Order already processed');
    }
  }

  const {
    items,
    orderDiscountAmount,
    orderDiscountPercent,
    paymentMethod,
    amountTendered,
    referenceNumber,
    customerId,
  } = req.body;

  const createdOrder = await prisma.$transaction(async (tx) => {
    const priced = await validateAndPriceCart(
      tx,
      businessId,
      items,
      orderDiscountAmount,
      orderDiscountPercent,
      customerId
    );

    const paidAmount = paymentMethod === 'CASH' && amountTendered != null
      ? Number(amountTendered)
      : priced.grandTotal;

    if (paymentMethod === 'CASH' && paidAmount < priced.grandTotal) {
      throw ApiError.badRequest(
        `Insufficient cash tendered. Due: ${priced.grandTotal.toFixed(2)}, Received: ${paidAmount.toFixed(2)}`
      );
    }

    const changeGiven = paymentMethod === 'CASH'
      ? roundCurrency(Math.max(0, paidAmount - priced.grandTotal))
      : 0;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayCount = await tx.order.count({
      where: { businessId, createdAt: { gte: todayStart } },
    });
    const dateStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const suffix = String(todayCount + 1).padStart(4, '0');
    const orderNumber = `INV-${dateStamp}-${suffix}`;

    const order = await tx.order.create({
      data: {
        businessId,
        clientTransactionId,
        orderNumber,
        status: 'COMPLETED',
        subtotal: priced.subtotal,
        discountTotal: priced.orderDiscount,
        taxTotal: priced.tax,
        grandTotal: priced.grandTotal,
        paymentStatus: 'PAID',
        cashierId,
        customerId: customerId || null,
        completedAt: new Date(),
      },
    });

    await tx.orderItem.createMany({
      data: priced.validatedItems.map((vi) => ({
        orderId: order.id,
        productId: vi.productId,
        productName: vi.name,
        sku: vi.sku,
        barcode: vi.barcode,
        company: vi.company,
        unit: vi.unit,
        quantity: vi.quantity,
        unitPrice: vi.unitPrice,
        costPrice: vi.costPrice,
        lineDiscount: vi.lineDiscount,
        lineTotal: vi.netLineTotal,
      })),
    });

    await tx.payment.create({
      data: {
        businessId,
        orderId: order.id,
        method: paymentMethod,
        amount: priced.grandTotal,
        cashTendered: paymentMethod === 'CASH' ? paidAmount : null,
        changeGiven: paymentMethod === 'CASH' ? changeGiven : null,
        status: 'PAID',
        referenceNumber: referenceNumber || null,
        createdById: cashierId,
      },
    });

    // Deduct stock atomically and log inventory ledger
    for (const vi of priced.validatedItems) {
      const updated = await tx.product.updateMany({
        where: {
          id: vi.productId,
          businessId,
          stockQuantity: { gte: vi.quantity },
        },
        data: {
          stockQuantity: { decrement: vi.quantity },
        },
      });
      if (updated.count === 0) {
        throw ApiError.conflict(`Concurrent stock depletion for ${vi.name}. Please retry.`);
      }

      await tx.inventoryTransaction.create({
        data: {
          businessId,
          productId: vi.productId,
          type: 'SALE',
          quantity: -vi.quantity,
          referenceType: 'ORDER',
          referenceId: order.id,
          note: `POS Sale ${orderNumber}`,
          createdById: cashierId,
        },
      });
    }

    if (customerId) {
      await tx.customer.update({
        where: { id: customerId },
        data: {
          totalSpent: { increment: priced.grandTotal },
          loyaltyPoints: { increment: priced.loyaltyPointsEarned },
        },
      });
    }

    await tx.auditLog.create({
      data: {
        businessId,
        userId: cashierId,
        action: 'CREATE_ORDER',
        entityType: 'ORDER',
        entityId: order.id,
        details: { orderNumber, grandTotal: priced.grandTotal, paymentMethod },
      },
    });

    return tx.order.findUnique({
      where: { id: order.id },
      include: {
        items: true,
        payments: true,
        business: true,
        cashier: { select: { id: true, name: true } },
        customer: true,
      },
    });
  });

  return ApiResponse.created(res, serializeOrder(createdOrder), 'Sale completed successfully');
});

export const getOrders = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.pageSize || req.query.limit) || 20));
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;

  const where: Prisma.OrderWhereInput = {
    businessId,
    ...(status ? { status: status as any } : {}),
    ...(search
      ? {
          OR: [
            { orderNumber: { contains: search, mode: 'insensitive' } },
            { customer: { name: { contains: search, mode: 'insensitive' } } },
            { customer: { phone: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        cashier: { select: { id: true, name: true } },
        customer: { select: { id: true, name: true, phone: true } },
        payments: { select: { method: true, amount: true, status: true, cashTendered: true, changeGiven: true } },
        _count: { select: { items: true } },
        saleReturn: { select: { id: true, amount: true } },
      },
    }),
    prisma.order.count({ where }),
  ]);

  return ApiResponse.success(
    res,
    {
      orders: orders.map(serializeOrder),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    },
    'Sales history loaded'
  );
});

export const getOrderById = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const order = await prisma.order.findFirst({
    where: { id: req.params.id, businessId },
    include: {
      items: true,
      payments: true,
      business: true,
      cashier: { select: { id: true, name: true, email: true } },
      customer: true,
      saleReturn: true,
    },
  });

  if (!order) throw ApiError.notFound('Order not found');
  return ApiResponse.success(res, serializeOrder(order));
});

export const getReceipt = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const order = await prisma.order.findFirst({
    where: {
      businessId,
      OR: [{ id: req.params.id }, { clientTransactionId: req.params.id }, { orderNumber: req.params.id }],
    },
    include: {
      items: true,
      payments: true,
      business: { include: { settings: true } },
      cashier: { select: { id: true, name: true } },
      customer: true,
    },
  });

  if (!order) throw ApiError.notFound('Receipt not found');
  return ApiResponse.success(res, serializeOrder(order));
});

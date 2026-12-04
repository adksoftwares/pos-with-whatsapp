import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../prisma';
import { ApiError, asyncHandler, created, ok, paramStr } from '../http';
import { authenticate, requireBusiness } from '../auth';
import { calcLine, calcOrderTotals, round2 } from '../pricing';

const router = Router();
router.use(authenticate, requireBusiness());

const orderItemSchema = z.object({
  productId: z.string().min(1),
  quantity: z.coerce.number().positive(),
  lineDiscount: z.coerce.number().min(0).default(0),
  lineDiscountPercent: z.coerce.number().min(0).max(100).optional(),
});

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

async function priceCart(
  tx: Prisma.TransactionClient | typeof prisma,
  businessId: string,
  items: z.infer<typeof orderItemSchema>[],
  discountAmount = 0,
  discountPercent = 0,
  customerId?: string | null
) {
  if (customerId) {
    const c = await tx.customer.findFirst({ where: { id: customerId, businessId } });
    if (!c) throw ApiError.badRequest('Invalid customer selection');
  }

  const productIds = Array.from(new Set(items.map((i) => i.productId)));
  const products = await tx.product.findMany({ where: { id: { in: productIds }, businessId } });
  const prodMap = new Map(products.map((p) => [p.id, p]));

  const qtyByProduct = new Map<string, number>();
  for (const it of items) {
    qtyByProduct.set(it.productId, (qtyByProduct.get(it.productId) || 0) + it.quantity);
  }

  for (const [pid, totalQty] of qtyByProduct.entries()) {
    const prod = prodMap.get(pid);
    if (!prod) throw ApiError.badRequest(`Product ${pid} not found`);
    if (prod.status !== 'ACTIVE') throw ApiError.badRequest(`${prod.name} is inactive`);
    if (totalQty > Number(prod.stockQuantity)) {
      throw ApiError.badRequest(`Insufficient stock for ${prod.name}. Available: ${Number(prod.stockQuantity)}`);
    }
  }

  let totalQuantity = 0;
  const validatedItems = items.map((it) => {
    const prod = prodMap.get(it.productId)!;
    totalQuantity += it.quantity;
    const unitPrice = Number(prod.sellingPrice);
    const line = calcLine(unitPrice, it.quantity, it.lineDiscount, it.lineDiscountPercent || 0);
    return {
      productId: prod.id,
      name: prod.name,
      sku: prod.sku,
      barcode: prod.barcode,
      company: prod.company,
      unit: prod.unit,
      unitPrice,
      costPrice: prod.costPrice != null ? Number(prod.costPrice) : null,
      quantity: it.quantity,
      lineDiscount: line.lineDiscount,
      netLineTotal: line.netLineTotal,
      lineTotal: line.netLineTotal,
    };
  });

  const totals = calcOrderTotals(validatedItems, discountAmount, discountPercent);
  return { validatedItems, totalItems: validatedItems.length, totalQuantity: round2(totalQuantity), ...totals };
}

router.post(
  '/preview',
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        items: z.array(orderItemSchema).min(1),
        orderDiscountAmount: z.coerce.number().min(0).default(0),
        orderDiscountPercent: z.coerce.number().min(0).max(100).default(0),
        customerId: z.string().optional().nullable(),
      })
      .parse(req.body);

    const priced = await priceCart(
      prisma,
      req.businessMembership.businessId,
      body.items,
      body.orderDiscountAmount,
      body.orderDiscountPercent,
      body.customerId
    );
    return ok(res, priced);
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const cashierId = req.user.id;
    const clientTxId = (req.headers['x-idempotency-key'] as string) || req.body.clientTransactionId || undefined;

    if (clientTxId) {
      const existing = await prisma.order.findUnique({
        where: { clientTransactionId: clientTxId },
        include: { items: true, payments: true, business: { include: { settings: true } }, cashier: { select: { id: true, name: true } }, customer: true },
      });
      if (existing) return ok(res, serializeOrder(existing), 'Order already completed');
    }

    const body = z
      .object({
        items: z.array(orderItemSchema).min(1),
        orderDiscountAmount: z.coerce.number().min(0).default(0),
        orderDiscountPercent: z.coerce.number().min(0).max(100).default(0),
        paymentMethod: z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'QR', 'OTHER']).default('CASH'),
        amountTendered: z.coerce.number().min(0).optional(),
        referenceNumber: z.string().optional().nullable(),
        customerId: z.string().optional().nullable(),
      })
      .parse(req.body);

    const order = await prisma.$transaction(async (tx) => {
      const priced = await priceCart(
        tx,
        businessId,
        body.items,
        body.orderDiscountAmount,
        body.orderDiscountPercent,
        body.customerId
      );

      const paid = body.paymentMethod === 'CASH' && body.amountTendered != null ? body.amountTendered : priced.grandTotal;
      if (body.paymentMethod === 'CASH' && paid < priced.grandTotal) {
        throw ApiError.badRequest(`Insufficient cash received. Due: ${priced.grandTotal.toFixed(2)}`);
      }
      const changeGiven = body.paymentMethod === 'CASH' ? round2(Math.max(0, paid - priced.grandTotal)) : 0;

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const countToday = await tx.order.count({ where: { businessId, createdAt: { gte: todayStart } } });
      const dateStamp = new Date().toISOString().slice(2, 10).replace(/-/g, '');
      const orderNumber = `INV-${dateStamp}-${String(countToday + 1).padStart(4, '0')}`;

      const createdOrder = await tx.order.create({
        data: {
          businessId,
          clientTransactionId: clientTxId,
          orderNumber,
          status: 'COMPLETED',
          subtotal: priced.subtotal,
          discountTotal: priced.orderDiscount,
          taxTotal: priced.tax,
          grandTotal: priced.grandTotal,
          paymentStatus: 'PAID',
          cashierId,
          customerId: body.customerId || null,
          completedAt: new Date(),
        },
      });

      await tx.orderItem.createMany({
        data: priced.validatedItems.map((vi) => ({
          orderId: createdOrder.id,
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
          orderId: createdOrder.id,
          method: body.paymentMethod,
          amount: priced.grandTotal,
          cashTendered: body.paymentMethod === 'CASH' ? paid : null,
          changeGiven: body.paymentMethod === 'CASH' ? changeGiven : null,
          status: 'PAID',
          referenceNumber: body.referenceNumber || null,
          createdById: cashierId,
        },
      });

      await Promise.all(
        priced.validatedItems.map(async (vi) => {
          const resCount = await tx.product.updateMany({
            where: { id: vi.productId, businessId, stockQuantity: { gte: vi.quantity } },
            data: { stockQuantity: { decrement: vi.quantity } },
          });
          if (resCount.count === 0) throw ApiError.conflict(`Concurrent stock depletion for ${vi.name}`);
        })
      );

      await tx.inventoryTransaction.createMany({
        data: priced.validatedItems.map((vi) => ({
          businessId,
          productId: vi.productId,
          type: 'SALE',
          quantity: -vi.quantity,
          referenceType: 'ORDER',
          referenceId: createdOrder.id,
          note: `POS Sale ${orderNumber}`,
          createdById: cashierId,
        })),
      });

      if (body.customerId) {
        await tx.customer.update({
          where: { id: body.customerId },
          data: {
            totalSpent: { increment: priced.grandTotal },
            loyaltyPoints: { increment: priced.loyaltyPointsEarned },
          },
        });
      }

      return tx.order.findUnique({
        where: { id: createdOrder.id },
        include: {
          items: true,
          payments: true,
          business: { include: { settings: true } },
          cashier: { select: { id: true, name: true } },
          customer: true,
        },
      });
    }, { maxWait: 10000, timeout: 20000 });

    return created(res, serializeOrder(order), 'Sale completed');
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.pageSize || req.query.limit) || 20));
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const where: Prisma.OrderWhereInput = {
      businessId,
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
        },
      }),
      prisma.order.count({ where }),
    ]);

    return ok(res, {
      orders: orders.map(serializeOrder),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  })
);

router.get(
  '/:id/receipt',
  asyncHandler(async (req, res) => {
    const idParam = paramStr(req.params.id);
    const order = await prisma.order.findFirst({
      where: {
        businessId: req.businessMembership.businessId,
        OR: [{ id: idParam }, { clientTransactionId: idParam }, { orderNumber: idParam }],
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
    return ok(res, serializeOrder(order));
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findFirst({
      where: { id: paramStr(req.params.id), businessId: req.businessMembership.businessId },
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
    return ok(res, serializeOrder(order));
  })
);

export default router;

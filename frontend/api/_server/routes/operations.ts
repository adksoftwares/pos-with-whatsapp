import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../prisma';
import { ApiError, asyncHandler, created, ok, paramStr } from '../http';
import { authenticate, requireBusiness } from '../auth';
import { round2 } from '../pricing';

// ─── Customers ───────────────────────────────────────────────────────────────
export const customersRouter = Router();
customersRouter.use(authenticate, requireBusiness());

const custSchema = z.object({
  name: z.string().min(1).max(120),
  phone: z.string().max(30).optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal('')),
  address: z.string().max(300).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

customersRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const rows = await prisma.customer.findMany({
      where: {
        businessId,
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { phone: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
    return ok(res, rows.map((c) => ({ ...c, totalSpent: Number(c.totalSpent || 0) })));
  })
);

customersRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = custSchema.parse(req.body);
    const createdCust = await prisma.customer.create({
      data: {
        businessId: req.businessMembership.businessId,
        name: body.name.trim(),
        phone: body.phone?.trim() || null,
        email: body.email?.trim() || null,
        address: body.address?.trim() || null,
        notes: body.notes?.trim() || null,
      },
    });
    return created(res, { ...createdCust, totalSpent: 0 }, 'Customer added');
  })
);

customersRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.customer.findFirst({
      where: { id: paramStr(req.params.id), businessId: req.businessMembership.businessId },
    });
    if (!existing) throw ApiError.notFound('Customer not found');
    const body = custSchema.partial().parse(req.body);
    const updated = await prisma.customer.update({
      where: { id: existing.id },
      data: {
        ...(body.name !== undefined && { name: body.name.trim() }),
        ...(body.phone !== undefined && { phone: body.phone?.trim() || null }),
        ...(body.email !== undefined && { email: body.email?.trim() || null }),
        ...(body.address !== undefined && { address: body.address?.trim() || null }),
        ...(body.notes !== undefined && { notes: body.notes?.trim() || null }),
      },
    });
    return ok(res, { ...updated, totalSpent: Number(updated.totalSpent || 0) }, 'Customer updated');
  })
);

customersRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.customer.findFirst({
      where: { id: paramStr(req.params.id), businessId: req.businessMembership.businessId },
    });
    if (!existing) throw ApiError.notFound('Customer not found');
    await prisma.customer.delete({ where: { id: existing.id } });
    return ok(res, { id: existing.id });
  })
);

// ─── Suppliers ───────────────────────────────────────────────────────────────
export const suppliersRouter = Router();
suppliersRouter.use(authenticate, requireBusiness());

const supplierSchema = z.object({
  name: z.string().min(1).max(120),
  phone: z.string().max(30).optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal('')),
  address: z.string().max(300).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

suppliersRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const rows = await prisma.supplier.findMany({
      where: { businessId: req.businessMembership.businessId },
      orderBy: { name: 'asc' },
    });
    return ok(res, rows);
  })
);

suppliersRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = supplierSchema.parse(req.body);
    const sup = await prisma.supplier.create({
      data: {
        businessId: req.businessMembership.businessId,
        name: body.name.trim(),
        phone: body.phone?.trim() || null,
        email: body.email?.trim() || null,
        address: body.address?.trim() || null,
        notes: body.notes?.trim() || null,
      },
    });
    return created(res, sup, 'Supplier added');
  })
);

suppliersRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.supplier.findFirst({
      where: { id: paramStr(req.params.id), businessId: req.businessMembership.businessId },
    });
    if (!existing) throw ApiError.notFound('Supplier not found');
    const body = supplierSchema.partial().parse(req.body);
    const updated = await prisma.supplier.update({ where: { id: existing.id }, data: body as any });
    return ok(res, updated);
  })
);

suppliersRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.supplier.findFirst({
      where: { id: paramStr(req.params.id), businessId: req.businessMembership.businessId },
    });
    if (!existing) throw ApiError.notFound('Supplier not found');
    await prisma.supplier.delete({ where: { id: existing.id } });
    return ok(res, { id: existing.id });
  })
);

// ─── Purchases ───────────────────────────────────────────────────────────────
export const purchasesRouter = Router();
purchasesRouter.use(authenticate, requireBusiness(['OWNER', 'ADMIN', 'MANAGER']));

purchasesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const rows = await prisma.purchase.findMany({
      where: { businessId: req.businessMembership.businessId },
      orderBy: { createdAt: 'desc' },
      include: { supplier: { select: { id: true, name: true } }, items: true },
    });
    return ok(
      res,
      rows.map((p) => ({
        ...p,
        total: Number(p.total),
        items: p.items.map((it) => ({
          ...it,
          quantity: Number(it.quantity),
          unitCost: Number(it.unitCost),
          lineTotal: Number(it.lineTotal),
        })),
      }))
    );
  })
);

purchasesRouter.post(
  '/receive',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const body = z
      .object({
        supplierId: z.string().min(1),
        reference: z.string().optional().nullable(),
        notes: z.string().optional().nullable(),
        items: z
          .array(
            z.object({
              productId: z.string().min(1),
              quantity: z.coerce.number().positive(),
              unitCost: z.coerce.number().min(0),
            })
          )
          .min(1),
      })
      .parse(req.body);

    const supplier = await prisma.supplier.findFirst({ where: { id: body.supplierId, businessId } });
    if (!supplier) throw ApiError.notFound('Supplier not found');

    const purchase = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: body.items.map((i) => i.productId) }, businessId },
      });
      const pMap = new Map(products.map((p) => [p.id, p]));

      let total = 0;
      const itemRows = body.items.map((it) => {
        const prod = pMap.get(it.productId);
        if (!prod) throw ApiError.badRequest(`Product ${it.productId} not found`);
        const lineTotal = round2(it.quantity * it.unitCost);
        total += lineTotal;
        return { productId: prod.id, productName: prod.name, quantity: it.quantity, unitCost: it.unitCost, lineTotal };
      });

      const createdPur = await tx.purchase.create({
        data: {
          businessId,
          supplierId: supplier.id,
          reference: body.reference?.trim() || `GRN-${Date.now().toString().slice(-6)}`,
          notes: body.notes?.trim() || null,
          total: round2(total),
          receivedById: req.user.id,
          items: { create: itemRows },
        },
        include: { supplier: { select: { id: true, name: true } }, items: true },
      });

      for (const r of itemRows) {
        await tx.product.update({
          where: { id: r.productId },
          data: { stockQuantity: { increment: r.quantity }, costPrice: r.unitCost },
        });
        await tx.inventoryTransaction.create({
          data: {
            businessId,
            productId: r.productId,
            type: 'PURCHASE',
            quantity: r.quantity,
            referenceType: 'PURCHASE',
            referenceId: createdPur.id,
            note: `Received from ${supplier.name}`,
            createdById: req.user.id,
          },
        });
      }
      return createdPur;
    });

    return created(res, { ...purchase, total: Number(purchase.total) }, 'Stock received');
  })
);

// ─── Expenses ────────────────────────────────────────────────────────────────
export const expensesRouter = Router();
expensesRouter.use(authenticate, requireBusiness(['OWNER', 'ADMIN', 'MANAGER']));

expensesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const rows = await prisma.expense.findMany({
      where: { businessId: req.businessMembership.businessId },
      orderBy: { expenseDate: 'desc' },
    });
    return ok(res, rows.map((e) => ({ ...e, amount: Number(e.amount) })));
  })
);

expensesRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        category: z.string().min(1),
        description: z.string().min(1),
        amount: z.coerce.number().positive(),
        paymentMethod: z.enum(['CASH', 'CARD', 'BANK_TRANSFER', 'QR', 'OTHER']).default('CASH'),
        expenseDate: z.string().optional(),
      })
      .parse(req.body);

    const exp = await prisma.expense.create({
      data: {
        businessId: req.businessMembership.businessId,
        createdById: req.user.id,
        category: body.category.trim(),
        description: body.description.trim(),
        amount: body.amount,
        paymentMethod: body.paymentMethod,
        expenseDate: body.expenseDate ? new Date(body.expenseDate) : new Date(),
      },
    });
    return created(res, { ...exp, amount: Number(exp.amount) }, 'Expense recorded');
  })
);

expensesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.expense.findFirst({
      where: { id: paramStr(req.params.id), businessId: req.businessMembership.businessId },
    });
    if (!existing) throw ApiError.notFound('Expense not found');
    await prisma.expense.delete({ where: { id: existing.id } });
    return ok(res, { id: existing.id });
  })
);

// ─── Shifts ──────────────────────────────────────────────────────────────────
export const shiftsRouter = Router();
shiftsRouter.use(authenticate, requireBusiness());

async function getShiftCashSales(businessId: string, cashierId: string, openedAt: Date, closedAt?: Date | null) {
  const agg = await prisma.payment.aggregate({
    where: {
      businessId,
      createdById: cashierId,
      method: 'CASH',
      status: 'PAID',
      receivedAt: { gte: openedAt, ...(closedAt ? { lte: closedAt } : {}) },
    },
    _sum: { amount: true },
  });
  return round2(Number(agg._sum.amount || 0));
}

shiftsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const rows = await prisma.cashShift.findMany({
      where: { businessId: req.businessMembership.businessId },
      orderBy: { openedAt: 'desc' },
      take: 30,
      include: { cashier: { select: { id: true, name: true } } },
    });
    return ok(
      res,
      rows.map((s) => ({
        ...s,
        openingCash: Number(s.openingCash),
        closingCash: s.closingCash != null ? Number(s.closingCash) : null,
        expectedCash: s.expectedCash != null ? Number(s.expectedCash) : null,
        variance: s.variance != null ? Number(s.variance) : null,
      }))
    );
  })
);

shiftsRouter.get(
  '/current',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const shift = await prisma.cashShift.findFirst({
      where: { businessId, cashierId: req.user.id, status: 'OPEN' },
      orderBy: { openedAt: 'desc' },
      include: { cashier: { select: { id: true, name: true } } },
    });
    if (!shift) return ok(res, null);

    const cashSales = await getShiftCashSales(businessId, req.user.id, shift.openedAt);
    const openingCash = Number(shift.openingCash);
    return ok(res, { ...shift, openingCash, cashSales, expectedCash: round2(openingCash + cashSales) });
  })
);

shiftsRouter.post(
  '/open',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const existing = await prisma.cashShift.findFirst({
      where: { businessId, cashierId: req.user.id, status: 'OPEN' },
    });
    if (existing) throw ApiError.conflict('You already have an open cash shift.');

    const { openingCash, notes } = z
      .object({ openingCash: z.coerce.number().min(0).default(0), notes: z.string().optional().nullable() })
      .parse(req.body);

    const shift = await prisma.cashShift.create({
      data: { businessId, cashierId: req.user.id, status: 'OPEN', openingCash: round2(openingCash), notes: notes || null },
      include: { cashier: { select: { id: true, name: true } } },
    });
    return created(
      res,
      { ...shift, openingCash: Number(shift.openingCash), cashSales: 0, expectedCash: Number(shift.openingCash) },
      'Shift opened'
    );
  })
);

shiftsRouter.post(
  '/:id/close',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const shift = await prisma.cashShift.findFirst({
      where: { id: paramStr(req.params.id), businessId, status: 'OPEN' },
    });
    if (!shift) throw ApiError.notFound('Open shift not found');

    const { closingCash, notes } = z
      .object({ closingCash: z.coerce.number().min(0), notes: z.string().optional().nullable() })
      .parse(req.body);

    const closedAt = new Date();
    const cashSales = await getShiftCashSales(businessId, shift.cashierId, shift.openedAt, closedAt);
    const expectedCash = round2(Number(shift.openingCash) + cashSales);
    const actualClosing = round2(closingCash);
    const variance = round2(actualClosing - expectedCash);

    const updated = await prisma.cashShift.update({
      where: { id: shift.id },
      data: { status: 'CLOSED', closingCash: actualClosing, expectedCash, variance, closedAt, ...(notes ? { notes } : {}) },
      include: { cashier: { select: { id: true, name: true } } },
    });

    return ok(
      res,
      {
        ...updated,
        openingCash: Number(updated.openingCash),
        closingCash: Number(updated.closingCash),
        expectedCash: Number(updated.expectedCash),
        variance: Number(updated.variance),
        cashSales,
      },
      'Shift closed'
    );
  })
);

// ─── Returns ─────────────────────────────────────────────────────────────────
export const returnsRouter = Router();
returnsRouter.use(authenticate, requireBusiness());

returnsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const rows = await prisma.saleReturn.findMany({
      where: { businessId: req.businessMembership.businessId },
      orderBy: { createdAt: 'desc' },
      include: { order: { select: { id: true, orderNumber: true, grandTotal: true } } },
    });
    return ok(
      res,
      rows.map((r) => ({
        ...r,
        amount: Number(r.amount),
        order: r.order ? { ...r.order, grandTotal: Number(r.order.grandTotal) } : null,
      }))
    );
  })
);

returnsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const body = z
      .object({
        orderId: z.string().min(1),
        reason: z.string().min(2),
        amount: z.coerce.number().positive().optional(),
        restocked: z.boolean().default(true),
      })
      .parse(req.body);

    const ret = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { businessId, OR: [{ id: body.orderId }, { orderNumber: body.orderId }] },
        include: { items: true, saleReturn: true },
      });
      if (!order) throw ApiError.notFound('Original invoice not found');
      if (order.saleReturn) throw ApiError.conflict('Return already processed for this invoice');

      const refundAmount = round2(body.amount != null ? Math.min(body.amount, Number(order.grandTotal)) : Number(order.grandTotal));
      const createdRet = await tx.saleReturn.create({
        data: {
          businessId,
          orderId: order.id,
          amount: refundAmount,
          reason: body.reason.trim(),
          restocked: body.restocked,
          processedById: req.user.id,
        },
        include: { order: { select: { id: true, orderNumber: true, grandTotal: true } } },
      });

      if (body.restocked) {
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
              referenceId: createdRet.id,
              note: `Return ${order.orderNumber}`,
              createdById: req.user.id,
            },
          });
        }
      }

      await tx.order.update({ where: { id: order.id }, data: { status: 'CANCELLED', paymentStatus: 'REFUNDED' } });
      return createdRet;
    });

    return created(res, { ...ret, amount: Number(ret.amount) }, 'Return processed');
  })
);

// ─── Inventory & WhatsApp ────────────────────────────────────────────────────
export const inventoryRouter = Router();
inventoryRouter.use(authenticate, requireBusiness(['OWNER', 'ADMIN', 'MANAGER']));

inventoryRouter.get(
  '/movements',
  asyncHandler(async (req, res) => {
    const type = typeof req.query.type === 'string' && req.query.type ? req.query.type : undefined;
    const rows = await prisma.inventoryTransaction.findMany({
      where: { businessId: req.businessMembership.businessId, ...(type ? { type: type as any } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: {
        product: { select: { id: true, name: true, sku: true, unit: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });
    return ok(res, rows.map((m) => ({ ...m, quantity: Number(m.quantity) })));
  })
);

export const whatsappRouter = Router();
whatsappRouter.use(authenticate, requireBusiness());

whatsappRouter.get(
  '/status',
  asyncHandler(async (_req, res) => {
    const configured = Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
    return ok(res, { cloudApiConfigured: configured, waMeSupported: true });
  })
);

whatsappRouter.post(
  '/receipt',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const { orderId, phoneNumber, customMessage } = z
      .object({ orderId: z.string().min(1), phoneNumber: z.string().min(7), customMessage: z.string().optional() })
      .parse(req.body);

    const order = await prisma.order.findFirst({
      where: { businessId, OR: [{ id: orderId }, { orderNumber: orderId }] },
      include: { business: { include: { settings: true } }, items: true, payments: true },
    });
    if (!order) throw ApiError.notFound('Order not found');

    const digits = phoneNumber.replace(/\D/g, '');
    const normalizedPhone = digits.startsWith('0') && digits.length === 10 ? `94${digits.slice(1)}` : digits;

    const fmt = (n: number) => `LKR ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const defaultMsg = [
      `*${order.business.name}*`,
      `Invoice: ${order.orderNumber}`,
      `Date: ${new Date(order.completedAt || order.createdAt).toLocaleString()}`,
      '---',
      ...order.items.map((it) => `• ${it.productName} × ${Number(it.quantity)} = ${fmt(Number(it.lineTotal))}`),
      '---',
      `*Grand Total: ${fmt(Number(order.grandTotal))}*`,
      '',
      order.business.settings?.receiptThankYouMessage || 'Thank you for shopping with us!',
    ].join('\n');

    const msg = customMessage?.trim() || defaultMsg;
    let sentViaCloudApi = false;

    if (process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
      const apiRes = await fetch(
        `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || 'v21.0'}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            recipient_type: 'individual',
            to: normalizedPhone,
            type: 'text',
            text: { preview_url: false, body: msg },
          }),
        }
      );
      if (apiRes.ok) sentViaCloudApi = true;
    }

    await prisma.auditLog.create({
      data: {
        businessId,
        userId: req.user.id,
        action: 'WHATSAPP_RECEIPT_SENT',
        entityType: 'ORDER',
        entityId: order.id,
        details: { recipient: normalizedPhone, sentViaCloudApi },
      },
    });

    return ok(res, {
      sent: true,
      sentViaCloudApi,
      shareLink: `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(msg)}`,
      message: msg,
    });
  })
);

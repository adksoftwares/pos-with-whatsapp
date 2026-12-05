import { Router } from 'express';
import { DateTime } from 'luxon';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../prisma';
import { ApiError, asyncHandler, created, ok, paramStr } from '../http';
import { authenticate, requireBusiness } from '../auth';

const getRange = (timezone: string, from?: any, to?: any) => ({
  startDate: from
    ? DateTime.fromISO(String(from), { zone: timezone }).startOf('day').toJSDate()
    : DateTime.now().setZone(timezone).minus({ days: 6 }).startOf('day').toJSDate(),
  endDate: to
    ? DateTime.fromISO(String(to), { zone: timezone }).endOf('day').toJSDate()
    : DateTime.now().setZone(timezone).endOf('day').toJSDate(),
});

// ─── Dashboard ───────────────────────────────────────────────────────────────
export const dashboardRouter = Router();
dashboardRouter.use(authenticate, requireBusiness());

dashboardRouter.get(
  '/summary',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const biz = await prisma.business.findUnique({ where: { id: businessId } });
    const tz = biz?.timezone || 'Asia/Colombo';
    const startDate = DateTime.now().setZone(tz).startOf('day').toJSDate();
    const endDate = DateTime.now().setZone(tz).endOf('day').toJSDate();

    const [salesAgg, itemsAgg, products, expensesAgg] = await Promise.all([
      prisma.order.aggregate({
        where: { businessId, status: 'COMPLETED', completedAt: { gte: startDate, lte: endDate } },
        _count: { id: true },
        _sum: { grandTotal: true },
      }),
      prisma.orderItem.aggregate({
        where: { order: { businessId, status: 'COMPLETED', completedAt: { gte: startDate, lte: endDate } } },
        _sum: { quantity: true },
      }),
      prisma.product.findMany({
        where: { businessId, status: 'ACTIVE' },
        select: { stockQuantity: true, lowStockThreshold: true, expiryDate: true },
      }),
      prisma.expense.aggregate({
        where: { businessId, expenseDate: { gte: startDate, lte: endDate } },
        _sum: { amount: true },
      }),
    ]);

    let lowStockCount = 0;
    let outOfStockCount = 0;
    let expiringSoonCount = 0;
    const in30Days = Date.now() + 30 * 86400_000;

    for (const p of products) {
      const qty = Number(p.stockQuantity);
      const th = Math.max(1, Number(p.lowStockThreshold || 5));
      if (qty <= 0) outOfStockCount++;
      else if (qty <= th) lowStockCount++;
      if (p.expiryDate && p.expiryDate.getTime() <= in30Days) expiringSoonCount++;
    }

    const todayOrders = salesAgg._count.id;
    const todaySales = Number(salesAgg._sum.grandTotal || 0);

    return ok(res, {
      todaySales,
      todayOrders,
      todayItemsSold: Number(itemsAgg._sum.quantity || 0),
      averageOrderValue: todayOrders > 0 ? Math.round((todaySales / todayOrders) * 100) / 100 : 0,
      todayExpenses: Number(expensesAgg._sum.amount || 0),
      lowStockCount,
      outOfStockCount,
      expiringSoonCount,
    });
  })
);

dashboardRouter.get(
  '/recent-sales',
  asyncHandler(async (req, res) => {
    const orders = await prisma.order.findMany({
      where: { businessId: req.businessMembership.businessId, status: 'COMPLETED' },
      orderBy: { completedAt: 'desc' },
      take: 8,
      include: {
        payments: { select: { method: true } },
        cashier: { select: { name: true } },
        customer: { select: { name: true } },
        _count: { select: { items: true } },
      },
    });
    return ok(
      res,
      orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        completedAt: o.completedAt,
        grandTotal: Number(o.grandTotal),
        status: o.status,
        itemCount: o._count.items,
        paymentMethod: o.payments[0]?.method || 'CASH',
        cashierName: o.cashier?.name || 'Cashier',
        customerName: o.customer?.name || 'Walk-in Customer',
      }))
    );
  })
);

dashboardRouter.get(
  '/low-stock',
  asyncHandler(async (req, res) => {
    const rows = await prisma.product.findMany({
      where: { businessId: req.businessMembership.businessId, status: 'ACTIVE' },
      orderBy: { stockQuantity: 'asc' },
      select: { id: true, name: true, sku: true, stockQuantity: true, lowStockThreshold: true, unit: true, expiryDate: true },
    });
    const serialized = rows.map((p) => ({
      ...p,
      stockQuantity: Number(p.stockQuantity),
      lowStockThreshold: Number(p.lowStockThreshold),
    }));
    return ok(res, {
      outOfStock: serialized.filter((p) => p.stockQuantity <= 0).slice(0, 10),
      lowStock: serialized.filter((p) => p.stockQuantity > 0 && p.stockQuantity <= Math.max(1, p.lowStockThreshold || 5)).slice(0, 10),
    });
  })
);

// ─── Reports ─────────────────────────────────────────────────────────────────
export const reportsRouter = Router();
reportsRouter.use(authenticate, requireBusiness(['OWNER', 'ADMIN', 'MANAGER']));

reportsRouter.get(
  '/sales-summary',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const biz = await prisma.business.findUnique({ where: { id: businessId } });
    const { startDate, endDate } = getRange(biz?.timezone || 'Asia/Colombo', req.query.from, req.query.to);

    const [ordersAgg, itemsAgg, expensesAgg] = await Promise.all([
      prisma.order.aggregate({
        where: { businessId, status: 'COMPLETED', completedAt: { gte: startDate, lte: endDate } },
        _count: { id: true },
        _sum: { grandTotal: true, discountTotal: true, taxTotal: true, subtotal: true },
      }),
      prisma.orderItem.aggregate({
        where: { order: { businessId, status: 'COMPLETED', completedAt: { gte: startDate, lte: endDate } } },
        _sum: { quantity: true },
      }),
      prisma.expense.aggregate({
        where: { businessId, expenseDate: { gte: startDate, lte: endDate } },
        _sum: { amount: true },
      }),
    ]);

    const orderCount = ordersAgg._count.id;
    const netSales = Number(ordersAgg._sum.grandTotal || 0);
    const totalExpenses = Number(expensesAgg._sum.amount || 0);

    return ok(res, {
      netSales,
      orderCount,
      itemsSold: Number(itemsAgg._sum.quantity || 0),
      discountTotal: Number(ordersAgg._sum.discountTotal || 0),
      taxTotal: Number(ordersAgg._sum.taxTotal || 0),
      subtotal: Number(ordersAgg._sum.subtotal || 0),
      totalExpenses,
      netOperatingCashflow: netSales - totalExpenses,
      averageOrderValue: orderCount > 0 ? netSales / orderCount : 0,
    });
  })
);

reportsRouter.get(
  '/payment-methods',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const biz = await prisma.business.findUnique({ where: { id: businessId } });
    const { startDate, endDate } = getRange(biz?.timezone || 'Asia/Colombo', req.query.from, req.query.to);

    const payments = await prisma.payment.groupBy({
      by: ['method'],
      where: { businessId, status: 'PAID', receivedAt: { gte: startDate, lte: endDate } },
      _sum: { amount: true },
      _count: { id: true },
    });

    return ok(
      res,
      payments.map((p) => ({ method: p.method, amount: Number(p._sum.amount || 0), count: p._count.id }))
    );
  })
);

reportsRouter.get(
  '/products',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const biz = await prisma.business.findUnique({ where: { id: businessId } });
    const { startDate, endDate } = getRange(biz?.timezone || 'Asia/Colombo', req.query.from, req.query.to);

    const items = await prisma.orderItem.findMany({
      where: { order: { businessId, status: 'COMPLETED', completedAt: { gte: startDate, lte: endDate } } },
      select: { productId: true, productName: true, sku: true, quantity: true, lineTotal: true, costPrice: true },
    });

    const map = new Map<string, any>();
    for (const it of items) {
      const key = it.productId || it.productName;
      const cur = map.get(key) || { productId: it.productId, productName: it.productName, sku: it.sku, quantitySold: 0, revenue: 0, estimatedCost: 0 };
      const qty = Number(it.quantity);
      cur.quantitySold += qty;
      cur.revenue += Number(it.lineTotal);
      cur.estimatedCost += (it.costPrice != null ? Number(it.costPrice) : 0) * qty;
      map.set(key, cur);
    }

    return ok(
      res,
      Array.from(map.values())
        .map((r) => ({ ...r, profit: r.estimatedCost > 0 ? r.revenue - r.estimatedCost : null }))
        .sort((a, b) => b.revenue - a.revenue)
    );
  })
);

reportsRouter.get(
  '/sales-by-date',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const biz = await prisma.business.findUnique({ where: { id: businessId } });
    const tz = biz?.timezone || 'Asia/Colombo';
    const { startDate, endDate } = getRange(tz, req.query.from, req.query.to);

    const orders = await prisma.order.findMany({
      where: { businessId, status: 'COMPLETED', completedAt: { gte: startDate, lte: endDate } },
      select: { completedAt: true, grandTotal: true },
      orderBy: { completedAt: 'asc' },
    });

    const daily = new Map<string, { date: string; sales: number; orders: number }>();
    for (const o of orders) {
      if (!o.completedAt) continue;
      const d = DateTime.fromJSDate(o.completedAt).setZone(tz).toISODate() || '';
      const entry = daily.get(d) || { date: d, sales: 0, orders: 0 };
      entry.sales += Number(o.grandTotal);
      entry.orders += 1;
      daily.set(d, entry);
    }
    return ok(res, Array.from(daily.values()));
  })
);

// ─── Settings & Staff Management ─────────────────────────────────────────────
export const settingsRouter = Router();
settingsRouter.use(authenticate);

settingsRouter.get(
  '/',
  requireBusiness(),
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    let settings = await prisma.businessSettings.findUnique({ where: { businessId }, include: { business: true } });
    if (!settings) {
      settings = await prisma.businessSettings.create({ data: { businessId }, include: { business: true } });
    }
    return ok(res, settings);
  })
);

settingsRouter.patch(
  '/',
  requireBusiness(['OWNER', 'ADMIN']),
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const { businessProfile, ...rest } = req.body;
    const allowedKeys = [
      'receiptPaperWidth', 'receiptShowLogo', 'receiptShowPhone', 'receiptShowEmail',
      'receiptShowAddress', 'receiptShowCustomer', 'receiptShowSku',
      'receiptFooterMessage', 'receiptThankYouMessage', 'posAutoPrint',
      'posConfirmClearCart', 'whatsappEnabled', 'whatsappMessageTemplate',
    ];
    const updateData: any = {};
    for (const k of allowedKeys) {
      if (rest[k] !== undefined) updateData[k] = rest[k];
    }

    await prisma.$transaction(async (tx) => {
      await tx.businessSettings.upsert({
        where: { businessId },
        create: { businessId, ...updateData },
        update: updateData,
      });
      if (businessProfile) {
        await tx.business.update({
          where: { id: businessId },
          data: {
            ...(businessProfile.name !== undefined && { name: businessProfile.name }),
            ...(businessProfile.phone !== undefined && { phone: businessProfile.phone }),
            ...(businessProfile.email !== undefined && { email: businessProfile.email }),
            ...(businessProfile.address !== undefined && { address: businessProfile.address }),
            ...(businessProfile.city !== undefined && { city: businessProfile.city }),
          },
        });
      }
    });

    const updated = await prisma.businessSettings.findUnique({ where: { businessId }, include: { business: true } });
    return ok(res, updated, 'Settings saved');
  })
);

settingsRouter.get(
  '/users',
  requireBusiness(['OWNER', 'ADMIN', 'MANAGER']),
  asyncHandler(async (req, res) => {
    const members = await prisma.businessMembership.findMany({
      where: { businessId: req.businessMembership.businessId },
      include: { user: { select: { id: true, name: true, email: true, status: true, lastLoginAt: true } } },
    });
    return ok(
      res,
      members.map((m) => ({
        membershipId: m.id,
        userId: m.userId,
        role: m.role,
        name: m.user.name,
        email: m.user.email,
        status: m.user.status,
        lastLoginAt: m.user.lastLoginAt,
      }))
    );
  })
);

settingsRouter.post(
  '/users',
  requireBusiness(['OWNER', 'ADMIN']),
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const body = z
      .object({
        name: z.string().min(2),
        email: z.string().email(),
        password: z.string().min(6),
        role: z.enum(['MANAGER', 'CASHIER', 'STAFF']),
      })
      .parse(req.body);

    const normalizedEmail = body.email.toLowerCase().trim();
    const passwordHash = await bcrypt.hash(body.password, 10);
    let user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (!user) {
      user = await prisma.user.create({
        data: { name: body.name.trim(), email: normalizedEmail, passwordHash, status: 'ACTIVE' },
      });
    } else {
      const existingMember = await prisma.businessMembership.findUnique({
        where: { userId_businessId: { userId: user.id, businessId } },
      });
      if (!existingMember) {
        throw ApiError.conflict('This email is already registered to another store account.');
      }
      user = await prisma.user.update({
        where: { id: user.id },
        data: { name: body.name.trim(), passwordHash, status: 'ACTIVE' },
      });
    }

    const membership = await prisma.businessMembership.upsert({
      where: { userId_businessId: { userId: user.id, businessId } },
      update: { role: body.role },
      create: { userId: user.id, businessId, role: body.role },
    });

    return created(res, { id: membership.id, userId: user.id, name: user.name, email: user.email, role: membership.role }, 'Staff account added');
  })
);

// ─── Printers & Subscriptions ────────────────────────────────────────────────
export const printersRouter = Router();
printersRouter.use(authenticate, requireBusiness());

printersRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const printers = await prisma.printerProfile.findMany({
      where: { businessId: req.businessMembership.businessId },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });
    return ok(res, printers);
  })
);

printersRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const { name, paperWidth, connectionType, vendor, model, isDefault } = req.body;
    const printer = await prisma.$transaction(async (tx) => {
      if (isDefault) await tx.printerProfile.updateMany({ where: { businessId }, data: { isDefault: false } });
      return tx.printerProfile.create({
        data: {
          businessId,
          name: String(name || 'Thermal Printer'),
          paperWidth: paperWidth || '80mm',
          connectionType: connectionType || 'BROWSER',
          vendor: vendor || null,
          model: model || null,
          isDefault: Boolean(isDefault),
        },
      });
    });
    return created(res, printer);
  })
);

printersRouter.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const existing = await prisma.printerProfile.findFirst({ where: { id: paramStr(req.params.id), businessId } });
    if (!existing) throw ApiError.notFound('Printer not found');
    const updated = await prisma.printerProfile.update({ where: { id: existing.id }, data: req.body });
    return ok(res, updated);
  })
);

printersRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const existing = await prisma.printerProfile.findFirst({
      where: { id: paramStr(req.params.id), businessId: req.businessMembership.businessId },
    });
    if (!existing) throw ApiError.notFound('Printer not found');
    await prisma.printerProfile.delete({ where: { id: existing.id } });
    return ok(res, { id: existing.id });
  })
);

export const subscriptionRouter = Router();
subscriptionRouter.use(authenticate);

const DEFAULT_PLANS = [
  {
    code: 'FREE',
    name: 'Free Starter',
    description: 'Core supermarket POS counter, weighted items, thermal printing & WhatsApp receipts for small shops.',
    price: 0,
    currency: 'LKR',
    billingDays: null,
    productLimit: 250,
  },
  {
    code: 'BASIC',
    name: 'Retail Basic',
    description: 'For growing mini-marts needing up to 1,500 SKUs, expiry alerts, loyalty points & 3 staff accounts.',
    price: 1950,
    currency: 'LKR',
    billingDays: 30,
    productLimit: 1500,
  },
  {
    code: 'PRO',
    name: 'Supermarket Pro',
    description: 'Full supermarket operations with up to 10,000 SKUs, supplier GRN purchases, profit analytics & 15 staff.',
    price: 3900,
    currency: 'LKR',
    billingDays: 30,
    productLimit: 10000,
  },
  {
    code: 'ENTERPRISE',
    name: 'Enterprise Chain',
    description: 'High-volume supermarkets with 100,000 SKUs, unlimited cashiers, shift audits & priority cloud SLA.',
    price: 8500,
    currency: 'LKR',
    billingDays: 30,
    productLimit: 100000,
  },
];

let plansEnsured = false;
async function ensurePlansSeeded() {
  if (plansEnsured) return;
  for (const plan of DEFAULT_PLANS) {
    await prisma.plan.upsert({
      where: { code: plan.code },
      update: {
        name: plan.name,
        description: plan.description,
        price: plan.price,
        currency: plan.currency,
        billingDays: plan.billingDays,
        productLimit: plan.productLimit,
        isActive: true,
      },
      create: {
        code: plan.code,
        name: plan.name,
        description: plan.description,
        price: plan.price,
        currency: plan.currency,
        billingDays: plan.billingDays,
        productLimit: plan.productLimit,
        isActive: true,
      },
    });
  }
  plansEnsured = true;
}

async function buildSubscriptionSummary(businessId: string) {
  await ensurePlansSeeded();
  const [sub, productCount, freePlan] = await Promise.all([
    prisma.subscription.findFirst({ where: { businessId }, include: { plan: true }, orderBy: { createdAt: 'desc' } }),
    prisma.product.count({ where: { businessId, status: 'ACTIVE' } }),
    prisma.plan.findUnique({ where: { code: 'FREE' } }),
  ]);

  const fallbackFree = freePlan || {
    code: 'FREE',
    name: 'Free Starter',
    description: 'Core supermarket POS billing',
    productLimit: 250,
    price: 0,
    currency: 'LKR',
    billingDays: null,
  };

  const isExpired = Boolean(sub?.expiresAt && new Date() >= sub.expiresAt && sub.plan.code !== 'FREE');
  const activePlan = isExpired ? fallbackFree : sub?.plan || fallbackFree;
  const isFree = activePlan.code === 'FREE';

  return {
    planCode: activePlan.code,
    planName: activePlan.name,
    description: activePlan.description,
    status: isExpired ? 'EXPIRED' : sub?.status || 'ACTIVE',
    productLimit: activePlan.productLimit,
    productCount,
    remaining: Math.max(0, activePlan.productLimit - productCount),
    startsAt: sub?.startsAt || null,
    expiresAt: sub?.expiresAt || null,
    isExpired,
    isPro: !isFree && !isExpired,
    isFree,
    price: Number(activePlan.price),
    currency: activePlan.currency,
    billingDays: activePlan.billingDays,
  };
}

subscriptionRouter.get(
  '/',
  requireBusiness(),
  asyncHandler(async (req, res) => {
    const summary = await buildSubscriptionSummary(req.businessMembership.businessId);
    return ok(res, summary);
  })
);

subscriptionRouter.get(
  '/plans',
  asyncHandler(async (_req, res) => {
    await ensurePlansSeeded();
    const plans = await prisma.plan.findMany({
      where: { isActive: true },
      orderBy: { price: 'asc' },
    });
    return ok(
      res,
      plans.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        description: p.description,
        price: Number(p.price),
        currency: p.currency,
        billingDays: p.billingDays,
        productLimit: p.productLimit,
      }))
    );
  })
);

subscriptionRouter.get(
  '/history',
  requireBusiness(),
  asyncHandler(async (req, res) => {
    const events = await prisma.subscriptionEvent.findMany({
      where: { businessId: req.businessMembership.businessId },
      include: { performedBy: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return ok(res, events);
  })
);

subscriptionRouter.post(
  '/change-plan',
  requireBusiness(['OWNER', 'ADMIN']),
  asyncHandler(async (req, res) => {
    const businessId = req.businessMembership.businessId;
    const { planCode } = z.object({ planCode: z.string().min(2).max(32) }).parse(req.body);

    const targetPlan = await prisma.plan.findUnique({ where: { code: planCode.toUpperCase() } });
    if (!targetPlan || !targetPlan.isActive) {
      throw ApiError.notFound('Selected subscription plan does not exist');
    }

    const activeProducts = await prisma.product.count({ where: { businessId, status: 'ACTIVE' } });
    if (activeProducts > targetPlan.productLimit) {
      throw ApiError.badRequest(
        `Cannot switch to ${targetPlan.name} (${targetPlan.productLimit} SKUs max) while you have ${activeProducts} active products.`
      );
    }

    const now = new Date();
    const expiresAt = targetPlan.billingDays
      ? new Date(now.getTime() + targetPlan.billingDays * 86400_000)
      : null;

    await prisma.$transaction(async (tx) => {
      const existing = await tx.subscription.findFirst({
        where: { businessId },
        orderBy: { createdAt: 'desc' },
      });

      const subscriptionRecord = existing
        ? await tx.subscription.update({
            where: { id: existing.id },
            data: {
              planId: targetPlan.id,
              status: 'ACTIVE',
              startsAt: now,
              expiresAt,
              activatedAt: now,
              activatedById: req.user.id,
              cancelledAt: null,
              cancellationReason: null,
            },
          })
        : await tx.subscription.create({
            data: {
              businessId,
              planId: targetPlan.id,
              status: 'ACTIVE',
              startsAt: now,
              expiresAt,
              activatedAt: now,
              activatedById: req.user.id,
            },
          });

      await tx.subscriptionEvent.create({
        data: {
          subscriptionId: subscriptionRecord.id,
          businessId,
          eventType: targetPlan.code === 'FREE' ? 'FREE_ASSIGNED' : 'PLAN_CHANGED',
          performedById: req.user.id,
          reason: `Switched to ${targetPlan.name} (${targetPlan.code})`,
        },
      });
    }, { maxWait: 10000, timeout: 20000 });

    const summary = await buildSubscriptionSummary(businessId);
    return ok(res, summary, `Subscribed to ${targetPlan.name}`);
  })
);

subscriptionRouter.get(
  '/plans',
  requireBusiness(),
  asyncHandler(async (_req, res) => {
    const plans = await prisma.plan.findMany({ where: { isActive: true }, orderBy: { price: 'asc' } });
    return ok(res, plans.map((p) => ({ ...p, price: Number(p.price) })));
  })
);

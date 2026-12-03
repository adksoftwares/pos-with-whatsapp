import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';
import { DateTime } from 'luxon';

const getRange = (timezone: string, from?: any, to?: any) => {
  const startDate = from
    ? DateTime.fromISO(String(from), { zone: timezone }).startOf('day').toJSDate()
    : DateTime.now().setZone(timezone).minus({ days: 6 }).startOf('day').toJSDate();

  const endDate = to
    ? DateTime.fromISO(String(to), { zone: timezone }).endOf('day').toJSDate()
    : DateTime.now().setZone(timezone).endOf('day').toJSDate();

  return { startDate, endDate };
};

export const getSalesSummary = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  const tz = business?.timezone || 'Asia/Colombo';
  const { startDate, endDate } = getRange(tz, req.query.from, req.query.to);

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

  return ApiResponse.success(res, {
    netSales,
    orderCount,
    itemsSold: Number(itemsAgg._sum.quantity || 0),
    discountTotal: Number(ordersAgg._sum.discountTotal || 0),
    taxTotal: Number(ordersAgg._sum.taxTotal || 0),
    subtotal: Number(ordersAgg._sum.subtotal || 0),
    totalExpenses,
    netOperatingCashflow: netSales - totalExpenses,
    averageOrderValue: orderCount > 0 ? netSales / orderCount : 0,
    period: { from: startDate, to: endDate },
  });
});

export const getPaymentMethodsReport = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  const tz = business?.timezone || 'Asia/Colombo';
  const { startDate, endDate } = getRange(tz, req.query.from, req.query.to);

  const payments = await prisma.payment.groupBy({
    by: ['method'],
    where: {
      businessId,
      status: 'PAID',
      receivedAt: { gte: startDate, lte: endDate },
    },
    _sum: { amount: true },
    _count: { id: true },
  });

  return ApiResponse.success(
    res,
    payments.map((p) => ({
      method: p.method,
      amount: Number(p._sum.amount || 0),
      count: p._count.id,
    }))
  );
});

export const getProductAnalytics = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  const tz = business?.timezone || 'Asia/Colombo';
  const { startDate, endDate } = getRange(tz, req.query.from, req.query.to);

  const items = await prisma.orderItem.findMany({
    where: {
      order: {
        businessId,
        status: 'COMPLETED',
        completedAt: { gte: startDate, lte: endDate },
      },
    },
    select: {
      productId: true,
      productName: true,
      sku: true,
      quantity: true,
      lineTotal: true,
      costPrice: true,
    },
  });

  const grouped = new Map<string, { productId: string | null; productName: string; sku: string | null; quantitySold: number; revenue: number; estimatedCost: number }>();

  for (const item of items) {
    const key = item.productId || item.productName;
    const prev = grouped.get(key) || {
      productId: item.productId,
      productName: item.productName,
      sku: item.sku,
      quantitySold: 0,
      revenue: 0,
      estimatedCost: 0,
    };
    const qty = Number(item.quantity);
    prev.quantitySold += qty;
    prev.revenue += Number(item.lineTotal);
    prev.estimatedCost += (item.costPrice != null ? Number(item.costPrice) : 0) * qty;
    grouped.set(key, prev);
  }

  const results = Array.from(grouped.values())
    .map((r) => ({
      ...r,
      profit: r.estimatedCost > 0 ? r.revenue - r.estimatedCost : null,
    }))
    .sort((a, b) => b.revenue - a.revenue);

  return ApiResponse.success(res, results);
});

export const getSalesByDate = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  const tz = business?.timezone || 'Asia/Colombo';
  const { startDate, endDate } = getRange(tz, req.query.from, req.query.to);

  const orders = await prisma.order.findMany({
    where: {
      businessId,
      status: 'COMPLETED',
      completedAt: { gte: startDate, lte: endDate },
    },
    select: { completedAt: true, grandTotal: true },
    orderBy: { completedAt: 'asc' },
  });

  const daily = new Map<string, { date: string; sales: number; orders: number }>();
  for (const o of orders) {
    if (!o.completedAt) continue;
    const dayKey = DateTime.fromJSDate(o.completedAt).setZone(tz).toISODate() || '';
    const entry = daily.get(dayKey) || { date: dayKey, sales: 0, orders: 0 };
    entry.sales += Number(o.grandTotal);
    entry.orders += 1;
    daily.set(dayKey, entry);
  }

  return ApiResponse.success(res, Array.from(daily.values()));
});

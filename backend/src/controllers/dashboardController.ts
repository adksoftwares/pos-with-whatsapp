import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';
import { DateTime } from 'luxon';

const getTodayBounds = (timezone: string) => {
  const now = DateTime.now().setZone(timezone);
  return {
    startDate: now.startOf('day').toJSDate(),
    endDate: now.endOf('day').toJSDate(),
  };
};

export const getDashboardSummary = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  const timezone = business?.timezone || 'Asia/Colombo';
  const { startDate, endDate } = getTodayBounds(timezone);

  const [salesAgg, itemsAgg, products, todayExpenses] = await Promise.all([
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
    const threshold = Math.max(1, Number(p.lowStockThreshold || 5));
    if (qty <= 0) outOfStockCount++;
    else if (qty <= threshold) lowStockCount++;

    if (p.expiryDate && p.expiryDate.getTime() <= in30Days) {
      expiringSoonCount++;
    }
  }

  const todayOrders = salesAgg._count.id;
  const todaySales = Number(salesAgg._sum.grandTotal || 0);

  return ApiResponse.success(res, {
    todaySales,
    todayOrders,
    todayItemsSold: Number(itemsAgg._sum.quantity || 0),
    averageOrderValue: todayOrders > 0 ? Math.round((todaySales / todayOrders) * 100) / 100 : 0,
    todayExpenses: Number(todayExpenses._sum.amount || 0),
    lowStockCount,
    outOfStockCount,
    expiringSoonCount,
  });
});

export const getDashboardRecentSales = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const recentOrders = await prisma.order.findMany({
    where: { businessId, status: 'COMPLETED' },
    orderBy: { completedAt: 'desc' },
    take: 8,
    include: {
      payments: { select: { method: true } },
      cashier: { select: { name: true } },
      customer: { select: { name: true } },
      _count: { select: { items: true } },
    },
  });

  const formatted = recentOrders.map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    completedAt: o.completedAt,
    grandTotal: Number(o.grandTotal),
    status: o.status,
    itemCount: o._count.items,
    paymentMethod: o.payments[0]?.method || 'CASH',
    cashierName: o.cashier?.name || 'Cashier',
    customerName: o.customer?.name || 'Walk-in Customer',
  }));

  return ApiResponse.success(res, formatted);
});

export const getDashboardLowStock = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const activeProducts = await prisma.product.findMany({
    where: { businessId, status: 'ACTIVE' },
    orderBy: { stockQuantity: 'asc' },
    select: {
      id: true,
      name: true,
      sku: true,
      barcode: true,
      stockQuantity: true,
      lowStockThreshold: true,
      unit: true,
      expiryDate: true,
    },
  });

  const serialized = activeProducts.map((p) => ({
    ...p,
    stockQuantity: Number(p.stockQuantity),
    lowStockThreshold: Number(p.lowStockThreshold),
  }));

  const outOfStock = serialized.filter((p) => p.stockQuantity <= 0).slice(0, 10);
  const lowStock = serialized
    .filter((p) => p.stockQuantity > 0 && p.stockQuantity <= Math.max(1, p.lowStockThreshold || 5))
    .slice(0, 10);

  return ApiResponse.success(res, { outOfStock, lowStock });
});

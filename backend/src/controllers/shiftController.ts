import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';
import { roundCurrency } from '../utils/pricing';

async function computeShiftCashSales(businessId: string, cashierId: string, openedAt: Date, closedAt?: Date | null) {
  const cashAgg = await prisma.payment.aggregate({
    where: {
      businessId,
      createdById: cashierId,
      method: 'CASH',
      status: 'PAID',
      receivedAt: {
        gte: openedAt,
        ...(closedAt ? { lte: closedAt } : {}),
      },
    },
    _sum: { amount: true },
  });
  return roundCurrency(Number(cashAgg._sum.amount || 0));
}

export const getCurrentShift = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const cashierId = req.user.id;

  const activeShift = await prisma.cashShift.findFirst({
    where: { businessId, cashierId, status: 'OPEN' },
    orderBy: { openedAt: 'desc' },
    include: { cashier: { select: { id: true, name: true } } },
  });

  if (!activeShift) {
    return ApiResponse.success(res, null, 'No active cash shift open');
  }

  const cashSales = await computeShiftCashSales(businessId, cashierId, activeShift.openedAt);
  const openingCash = Number(activeShift.openingCash);
  const expectedCash = roundCurrency(openingCash + cashSales);

  return ApiResponse.success(res, {
    ...activeShift,
    openingCash,
    cashSales,
    expectedCash,
  });
});

export const listShifts = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const shifts = await prisma.cashShift.findMany({
    where: { businessId },
    orderBy: { openedAt: 'desc' },
    take: 30,
    include: { cashier: { select: { id: true, name: true } } },
  });

  return ApiResponse.success(
    res,
    shifts.map((s) => ({
      ...s,
      openingCash: Number(s.openingCash),
      closingCash: s.closingCash != null ? Number(s.closingCash) : null,
      expectedCash: s.expectedCash != null ? Number(s.expectedCash) : null,
      variance: s.variance != null ? Number(s.variance) : null,
    }))
  );
});

export const openShift = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const cashierId = req.user.id;
  const { openingCash, notes } = req.body;

  const existingOpen = await prisma.cashShift.findFirst({
    where: { businessId, cashierId, status: 'OPEN' },
  });
  if (existingOpen) {
    throw ApiError.conflict('You already have an open shift. Please close it before opening a new one.');
  }

  const shift = await prisma.cashShift.create({
    data: {
      businessId,
      cashierId,
      status: 'OPEN',
      openingCash: roundCurrency(Number(openingCash || 0)),
      notes: notes?.trim() || null,
    },
    include: { cashier: { select: { id: true, name: true } } },
  });

  return ApiResponse.created(
    res,
    { ...shift, openingCash: Number(shift.openingCash), cashSales: 0, expectedCash: Number(shift.openingCash) },
    'Cash shift opened'
  );
});

export const closeShift = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { id } = req.params;
  const { closingCash, notes } = req.body;

  const shift = await prisma.cashShift.findFirst({
    where: { id, businessId, status: 'OPEN' },
  });
  if (!shift) throw ApiError.notFound('Open shift not found');

  const closedAt = new Date();
  const cashSales = await computeShiftCashSales(businessId, shift.cashierId, shift.openedAt, closedAt);
  const expectedCash = roundCurrency(Number(shift.openingCash) + cashSales);
  const actualClosing = roundCurrency(Number(closingCash));
  const variance = roundCurrency(actualClosing - expectedCash);

  const updated = await prisma.cashShift.update({
    where: { id },
    data: {
      status: 'CLOSED',
      closingCash: actualClosing,
      expectedCash,
      variance,
      closedAt,
      ...(notes ? { notes: notes.trim() } : {}),
    },
    include: { cashier: { select: { id: true, name: true } } },
  });

  return ApiResponse.success(
    res,
    {
      ...updated,
      openingCash: Number(updated.openingCash),
      closingCash: Number(updated.closingCash),
      expectedCash: Number(updated.expectedCash),
      variance: Number(updated.variance),
      cashSales,
    },
    'Shift closed and reconciled'
  );
});

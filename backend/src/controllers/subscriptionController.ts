import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';
import { getSubscriptionInfo } from '../services/entitlementService';

const assertSuperAdmin = (req: Request) => {
  if (!req.user?.isSuperAdmin) {
    throw ApiError.forbidden('Super Admin privileges required.');
  }
};

export const getMySubscription = asyncHandler(async (req: Request, res: Response) => {
  const info = await getSubscriptionInfo(req.businessMembership.businessId);
  return ApiResponse.success(res, info, 'Subscription info retrieved');
});

export const getPlans = asyncHandler(async (_req: Request, res: Response) => {
  const plans = await prisma.plan.findMany({
    where: { isActive: true },
    orderBy: { price: 'asc' },
  });
  return ApiResponse.success(
    res,
    plans.map((p) => ({ ...p, price: Number(p.price) })),
    'Plans retrieved'
  );
});

export const getSubscriptionHistory = asyncHandler(async (req: Request, res: Response) => {
  const events = await prisma.subscriptionEvent.findMany({
    where: { businessId: req.businessMembership.businessId },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: { performedBy: { select: { id: true, name: true } } },
  });
  return ApiResponse.success(res, events, 'Subscription history retrieved');
});

export const adminListSubscriptions = asyncHandler(async (req: Request, res: Response) => {
  assertSuperAdmin(req);
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20));
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  const where = search ? { name: { contains: search, mode: 'insensitive' as const } } : {};

  const [businesses, total] = await Promise.all([
    prisma.business.findMany({
      where,
      include: {
        subscriptions: { include: { plan: true }, orderBy: { createdAt: 'desc' }, take: 1 },
        _count: { select: { products: { where: { status: 'ACTIVE' } } } },
      },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { name: 'asc' },
    }),
    prisma.business.count({ where }),
  ]);

  const now = new Date();
  const result = businesses.map((b) => {
    const latest = b.subscriptions[0] || null;
    const isExpired = Boolean(latest?.plan.code !== 'FREE' && latest?.expiresAt && now >= latest.expiresAt);
    return {
      businessId: b.id,
      businessName: b.name,
      productCount: b._count.products,
      plan: latest
        ? { code: latest.plan.code, name: latest.plan.name, productLimit: latest.plan.productLimit }
        : { code: 'NONE', name: 'No Plan', productLimit: 100 },
      status: isExpired ? 'EXPIRED' : latest?.status || 'NONE',
      subscriptionId: latest?.id || null,
      startsAt: latest?.startsAt || null,
      expiresAt: latest?.expiresAt || null,
      activatedAt: latest?.activatedAt || null,
    };
  });

  return ApiResponse.success(res, {
    businesses: result,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
});

export const adminGetBusinessSubscription = asyncHandler(async (req: Request, res: Response) => {
  assertSuperAdmin(req);
  const { businessId } = req.params;

  const business = await prisma.business.findUnique({
    where: { id: businessId },
    include: { _count: { select: { products: { where: { status: 'ACTIVE' } } } } },
  });
  if (!business) throw ApiError.notFound('Business not found');

  const [info, history] = await Promise.all([
    getSubscriptionInfo(businessId),
    prisma.subscriptionEvent.findMany({
      where: { businessId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { performedBy: { select: { id: true, name: true } } },
    }),
  ]);

  return ApiResponse.success(res, {
    business: { id: business.id, name: business.name, productCount: business._count.products },
    subscription: info,
    history,
  });
});

async function activateProPlan(businessId: string, adminUserId: string, reason: string, isReactivation: boolean) {
  const business = await prisma.business.findUnique({ where: { id: businessId } });
  if (!business) throw ApiError.notFound('Business not found');

  const proPlan = await prisma.plan.findUnique({ where: { code: 'PRO' } });
  if (!proPlan) throw ApiError.internal('PRO plan not seeded');

  const now = new Date();
  const expiresAt = new Date(now);
  expiresAt.setDate(expiresAt.getDate() + (proPlan.billingDays || 30));

  await prisma.$transaction(async (tx) => {
    await tx.subscription.updateMany({
      where: { businessId, status: 'ACTIVE' },
      data: {
        status: 'CANCELLED',
        cancelledAt: now,
        cancellationReason: isReactivation ? 'Superseded by reactivation' : 'Superseded by PRO activation',
      },
    });

    const sub = await tx.subscription.create({
      data: {
        businessId,
        planId: proPlan.id,
        status: 'ACTIVE',
        startsAt: now,
        expiresAt,
        activatedAt: now,
        activatedById: adminUserId,
      },
    });

    await tx.subscriptionEvent.create({
      data: {
        subscriptionId: sub.id,
        businessId,
        eventType: isReactivation ? 'PRO_REACTIVATED' : 'PRO_ACTIVATED',
        performedById: adminUserId,
        reason,
        metadata: { startsAt: now.toISOString(), expiresAt: expiresAt.toISOString() },
      },
    });

    await tx.auditLog.create({
      data: {
        businessId,
        userId: adminUserId,
        action: isReactivation ? 'PRO_REACTIVATED' : 'PRO_ACTIVATED',
        entityType: 'SUBSCRIPTION',
        entityId: sub.id,
        details: { reason },
      },
    });
  });

  return getSubscriptionInfo(businessId);
}

export const adminActivatePro = asyncHandler(async (req: Request, res: Response) => {
  assertSuperAdmin(req);
  const { businessId } = req.params;
  const existing = await prisma.subscription.findFirst({
    where: { businessId, status: 'ACTIVE', plan: { code: 'PRO' } },
  });
  if (existing) throw ApiError.conflict('Business already has an active PRO subscription.');

  const info = await activateProPlan(businessId, req.user.id, req.body.reason || 'Super Admin activation', false);
  return ApiResponse.success(res, info, 'PRO plan activated');
});

export const adminReactivatePro = asyncHandler(async (req: Request, res: Response) => {
  assertSuperAdmin(req);
  const info = await activateProPlan(
    req.params.businessId,
    req.user.id,
    req.body.reason || 'Super Admin reactivation',
    true
  );
  return ApiResponse.success(res, info, 'PRO plan reactivated');
});

export const adminCancelSubscription = asyncHandler(async (req: Request, res: Response) => {
  assertSuperAdmin(req);
  const { businessId } = req.params;
  const { reason } = req.body;

  const activeSub = await prisma.subscription.findFirst({
    where: { businessId, status: 'ACTIVE' },
    include: { plan: true },
  });
  if (!activeSub) throw ApiError.notFound('No active subscription found');
  if (activeSub.plan.code === 'FREE') throw ApiError.badRequest('Cannot cancel Free plan');

  const now = new Date();
  await prisma.$transaction([
    prisma.subscription.update({
      where: { id: activeSub.id },
      data: { status: 'CANCELLED', cancelledAt: now, cancellationReason: reason || 'Cancelled by Super Admin' },
    }),
    prisma.subscriptionEvent.create({
      data: {
        subscriptionId: activeSub.id,
        businessId,
        eventType: 'PRO_CANCELLED',
        performedById: req.user.id,
        reason: reason || 'Cancelled by Super Admin',
      },
    }),
  ]);

  const info = await getSubscriptionInfo(businessId);
  return ApiResponse.success(res, info, 'Subscription cancelled');
});

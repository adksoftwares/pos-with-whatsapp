import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';

export interface SubscriptionInfo {
  planCode: string;
  planName: string;
  status: string;
  productLimit: number;
  productCount: number;
  remaining: number;
  startsAt: Date | null;
  expiresAt: Date | null;
  isExpired: boolean;
  isPro: boolean;
  isFree: boolean;
  price: number;
  currency: string;
  billingDays: number | null;
}

export const getActiveSubscription = async (businessId: string) => {
  return prisma.subscription.findFirst({
    where: { businessId },
    include: { plan: true },
    orderBy: { createdAt: 'desc' },
  });
};

export const getSubscriptionInfo = async (businessId: string): Promise<SubscriptionInfo> => {
  const [subscription, freePlan, productCount] = await Promise.all([
    getActiveSubscription(businessId),
    prisma.plan.findUnique({ where: { code: 'FREE' } }),
    prisma.product.count({ where: { businessId, status: 'ACTIVE' } }),
  ]);

  const defaultPlan = freePlan || {
    code: 'FREE',
    name: 'Free Plan',
    productLimit: 100,
    price: 0 as any,
    currency: 'LKR',
    billingDays: null,
  };

  if (!subscription) {
    return {
      planCode: defaultPlan.code,
      planName: defaultPlan.name,
      status: 'ACTIVE',
      productLimit: defaultPlan.productLimit,
      productCount,
      remaining: Math.max(0, defaultPlan.productLimit - productCount),
      startsAt: null,
      expiresAt: null,
      isExpired: false,
      isPro: false,
      isFree: true,
      price: Number(defaultPlan.price),
      currency: defaultPlan.currency,
      billingDays: defaultPlan.billingDays,
    };
  }

  const now = new Date();
  const isExpired =
    subscription.plan.code !== 'FREE' &&
    subscription.expiresAt !== null &&
    now >= subscription.expiresAt;

  if (isExpired && subscription.status === 'ACTIVE') {
    await prisma.$transaction([
      prisma.subscription.update({
        where: { id: subscription.id },
        data: { status: 'EXPIRED' },
      }),
      prisma.subscriptionEvent.create({
        data: {
          subscriptionId: subscription.id,
          businessId,
          eventType: 'PRO_EXPIRED',
          metadata: { autoExpiredAt: now.toISOString() },
        },
      }),
    ]);
    subscription.status = 'EXPIRED';
  }

  const effectiveStatus = isExpired ? 'EXPIRED' : subscription.status;
  const effectivePlan = isExpired ? defaultPlan : subscription.plan;
  const effectiveLimit = effectivePlan.productLimit;

  return {
    planCode: effectivePlan.code,
    planName: effectivePlan.name,
    status: effectiveStatus,
    productLimit: effectiveLimit,
    productCount,
    remaining: Math.max(0, effectiveLimit - productCount),
    startsAt: subscription.startsAt,
    expiresAt: subscription.expiresAt,
    isExpired,
    isPro: effectivePlan.code === 'PRO' && !isExpired && effectiveStatus === 'ACTIVE',
    isFree: effectivePlan.code === 'FREE' || isExpired,
    price: Number(subscription.plan.price),
    currency: subscription.plan.currency,
    billingDays: subscription.plan.billingDays,
  };
};

export const checkProductLimit = async (businessId: string): Promise<void> => {
  const info = await getSubscriptionInfo(businessId);
  if (info.productCount >= info.productLimit) {
    throw new ApiError(
      403,
      `Product limit reached (${info.productCount}/${info.productLimit}) on ${info.planName}. Upgrade to Pro for expanded capacity.`,
      'PLAN_LIMIT_REACHED',
      { current: info.productCount, limit: info.productLimit, plan: info.planCode }
    );
  }
};

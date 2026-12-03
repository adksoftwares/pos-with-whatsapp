import { Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';
import { generateToken } from '../utils/jwt';

const sanitizeUser = (user: any) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  status: user.status,
  isSuperAdmin: user.isSuperAdmin,
  memberships: user.memberships || [],
});

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, password, businessName, businessType, phone, address, city } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) {
    throw ApiError.conflict('An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name: name.trim(), email: normalizedEmail, passwordHash, status: 'ACTIVE' },
    });

    const business = await tx.business.create({
      data: {
        name: businessName.trim(),
        businessType: businessType?.trim() || 'Supermarket & Retail',
        phone: phone?.trim() || null,
        address: address?.trim() || null,
        city: city?.trim() || null,
        country: 'Sri Lanka',
        currency: 'LKR',
        timezone: 'Asia/Colombo',
        ownerId: user.id,
      },
    });

    await tx.businessMembership.create({
      data: { userId: user.id, businessId: business.id, role: 'OWNER' },
    });

    await tx.businessSettings.create({
      data: { businessId: business.id },
    });

    const freePlan = await tx.plan.findUnique({ where: { code: 'FREE' } });
    if (freePlan) {
      await tx.subscription.create({
        data: {
          businessId: business.id,
          planId: freePlan.id,
          status: 'ACTIVE',
          startsAt: new Date(),
        },
      });
    }

    return { user, business };
  });

  const userWithMemberships = await prisma.user.findUnique({
    where: { id: result.user.id },
    include: { memberships: { include: { business: true } } },
  });

  const token = generateToken({ userId: result.user.id });

  return ApiResponse.created(
    res,
    { token, user: sanitizeUser(userWithMemberships) },
    'Registration successful'
  );
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: { memberships: { include: { business: true } } },
  });

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw ApiError.unauthorized('Invalid email or password.');
  }

  if (user.status !== 'ACTIVE') {
    throw ApiError.forbidden('Your account is currently suspended or inactive.');
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const token = generateToken({ userId: user.id });

  return ApiResponse.success(res, { token, user: sanitizeUser(user) }, 'Login successful');
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: { memberships: { include: { business: true } } },
  });
  if (!user) throw ApiError.notFound('User not found');

  return ApiResponse.success(res, { user: sanitizeUser(user) });
});

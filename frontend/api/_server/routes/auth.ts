import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../prisma';
import { ApiError, asyncHandler, created, ok } from '../http';
import { authenticate, signToken } from '../auth';
import { seedStarterSupermarketCatalog } from '../starterCatalog';

const router = Router();

const registerSchema = z.object({
  name: z.string().min(2, 'Owner name must be at least 2 characters'),
  email: z.string().email('Valid email required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  businessName: z.string().min(2, 'Store name is required'),
  businessType: z.string().optional(),
  phone: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  seedStarterCatalog: z.boolean().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const serializeUser = (u: any) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  status: u.status,
  isSuperAdmin: u.isSuperAdmin,
  memberships: u.memberships || [],
});

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const data = registerSchema.parse(req.body);
    const normalizedEmail = data.email.toLowerCase().trim();

    const exists = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (exists) throw ApiError.conflict('An account with this email already exists.');

    const passwordHash = await bcrypt.hash(data.password, 10);

    const { user, business } = await prisma.$transaction(async (tx) => {
      const createdUser = await tx.user.create({
        data: { name: data.name.trim(), email: normalizedEmail, passwordHash, status: 'ACTIVE' },
      });

      const createdBiz = await tx.business.create({
        data: {
          name: data.businessName.trim(),
          businessType: data.businessType?.trim() || 'Supermarket / Grocery',
          phone: data.phone?.trim() || null,
          address: data.address?.trim() || null,
          city: data.city?.trim() || null,
          country: 'Sri Lanka',
          currency: 'LKR',
          timezone: 'Asia/Colombo',
          ownerId: createdUser.id,
        },
      });

      await tx.businessMembership.create({
        data: { userId: createdUser.id, businessId: createdBiz.id, role: 'OWNER' },
      });

      await tx.businessSettings.create({
        data: { businessId: createdBiz.id },
      });

      const freePlan = await tx.plan.findUnique({ where: { code: 'FREE' } });
      if (freePlan) {
        await tx.subscription.create({
          data: { businessId: createdBiz.id, planId: freePlan.id, status: 'ACTIVE', startsAt: new Date() },
        });
      }

      return { user: createdUser, business: createdBiz };
    }, { maxWait: 10000, timeout: 20000 });

    if (data.seedStarterCatalog) {
      await seedStarterSupermarketCatalog(business.id, user.id);
    }

    const fullUser = await prisma.user.findUnique({
      where: { id: user.id },
      include: { memberships: { include: { business: true } } },
    });

    const token = signToken(user.id);
    return created(res, { token, user: serializeUser(fullUser) }, 'Store registered successfully');
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const normalizedEmail = email.toLowerCase().trim();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: { memberships: { include: { business: true } } },
    });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw ApiError.unauthorized('Invalid email or password.');
    }
    if (user.status !== 'ACTIVE') {
      throw ApiError.forbidden('Account is inactive or suspended.');
    }

    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const token = signToken(user.id);
    return ok(res, { token, user: serializeUser(user) }, 'Login successful');
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { memberships: { include: { business: true } } },
    });
    if (!user) throw ApiError.notFound('User not found');
    return ok(res, { user: serializeUser(user) });
  })
);

export default router;

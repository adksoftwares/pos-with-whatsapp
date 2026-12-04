import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from './prisma';
import { ApiError } from './http';
import { Role } from '@prisma/client';

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET environment variable is missing');
  return secret;
};

export const signToken = (userId: string) =>
  jwt.sign({ userId }, getJwtSecret(), { expiresIn: '7d' });

export const verifyToken = (token: string) =>
  jwt.verify(token, getJwtSecret()) as { userId: string };

declare global {
  namespace Express {
    interface Request {
      user?: any;
      businessMembership?: any;
    }
  }
}

export const authenticate = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw ApiError.unauthorized('No session token provided');
    const token = header.split(' ')[1];
    const payload = verifyToken(token);

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      include: { memberships: { include: { business: true } } },
    });
    if (!user || user.status !== 'ACTIVE') throw ApiError.unauthorized('Account inactive or missing');

    req.user = user;
    next();
  } catch (err) {
    if (err instanceof ApiError) return next(err);
    next(ApiError.unauthorized('Invalid or expired session token'));
  }
};

export const requireBusiness = (allowedRoles?: Role[]) => {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw ApiError.unauthorized();
      let businessId = req.headers['x-business-id'] as string | undefined;
      if (!businessId && req.user.memberships?.length > 0) {
        businessId = req.user.memberships[0].businessId;
      }

      if (req.user.isSuperAdmin) {
        const business = businessId
          ? await prisma.business.findUnique({ where: { id: businessId } })
          : await prisma.business.findFirst();
        if (business) {
          req.businessMembership = {
            businessId: business.id,
            role: Role.OWNER,
            business,
          };
          return next();
        }
      }

      if (!businessId) throw ApiError.badRequest('Store context missing (X-Business-Id)');
      const membership = req.user.memberships?.find((m: any) => m.businessId === businessId);
      if (!membership) throw ApiError.forbidden('You do not have access to this store');
      if (allowedRoles && !allowedRoles.includes(membership.role)) {
        throw ApiError.forbidden('Insufficient permissions');
      }
      req.businessMembership = membership;
      next();
    } catch (err) {
      next(err);
    }
  };
};

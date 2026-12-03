import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../core/ApiError';
import { verifyToken } from '../utils/jwt';
import { prisma } from '../lib/prisma';
import { Role } from '@prisma/client';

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
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw ApiError.unauthorized('Authentication token required');
    }

    const token = authHeader.split(' ')[1];
    const payload = verifyToken(token);

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      include: {
        memberships: {
          include: { business: true },
        },
      },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw ApiError.unauthorized('User account is invalid or suspended');
    }

    req.user = user;
    next();
  } catch (err) {
    if (err instanceof ApiError) return next(err);
    next(ApiError.unauthorized('Invalid or expired session token'));
  }
};

export const requireBusinessAccess = (allowedRoles?: Role[]) => {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (!req.user) {
        throw ApiError.unauthorized();
      }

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
            id: `superadmin-virtual-${business.id}`,
            userId: req.user.id,
            businessId: business.id,
            role: Role.OWNER,
            business,
          };
          return next();
        }
      }

      if (!businessId) {
        throw ApiError.badRequest('Business context required (X-Business-Id header missing)');
      }

      const membership = req.user.memberships?.find((m: any) => m.businessId === businessId);
      if (!membership) {
        throw ApiError.forbidden('You do not have access to this store');
      }

      if (allowedRoles && !allowedRoles.includes(membership.role)) {
        throw ApiError.forbidden('Insufficient role permissions for this operation');
      }

      req.businessMembership = membership;
      next();
    } catch (err) {
      next(err);
    }
  };
};

export const requireSuperAdmin = (req: Request, _res: Response, next: NextFunction) => {
  if (!req.user) {
    return next(ApiError.unauthorized());
  }
  if (!req.user.isSuperAdmin) {
    return next(ApiError.forbidden('Super Admin privileges required'));
  }
  next();
};

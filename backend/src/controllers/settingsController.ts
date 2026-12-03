import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';

export const getSettings = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;

  let settings = await prisma.businessSettings.findUnique({
    where: { businessId },
    include: { business: true },
  });

  if (!settings) {
    settings = await prisma.businessSettings.create({
      data: { businessId },
      include: { business: true },
    });
  }

  return ApiResponse.success(res, settings, 'Settings retrieved successfully');
});

export const updateSettings = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const {
    receiptPaperWidth,
    receiptShowLogo,
    receiptShowPhone,
    receiptShowEmail,
    receiptShowAddress,
    receiptShowCustomer,
    receiptShowSku,
    receiptFooterMessage,
    receiptThankYouMessage,
    posAutoPrint,
    posConfirmClearCart,
    whatsappEnabled,
    whatsappMessageTemplate,
    businessProfile,
  } = req.body;

  const updateData: any = {};
  if (receiptPaperWidth !== undefined) updateData.receiptPaperWidth = receiptPaperWidth;
  if (receiptShowLogo !== undefined) updateData.receiptShowLogo = receiptShowLogo;
  if (receiptShowPhone !== undefined) updateData.receiptShowPhone = receiptShowPhone;
  if (receiptShowEmail !== undefined) updateData.receiptShowEmail = receiptShowEmail;
  if (receiptShowAddress !== undefined) updateData.receiptShowAddress = receiptShowAddress;
  if (receiptShowCustomer !== undefined) updateData.receiptShowCustomer = receiptShowCustomer;
  if (receiptShowSku !== undefined) updateData.receiptShowSku = receiptShowSku;
  if (receiptFooterMessage !== undefined) updateData.receiptFooterMessage = receiptFooterMessage;
  if (receiptThankYouMessage !== undefined) updateData.receiptThankYouMessage = receiptThankYouMessage;
  if (posAutoPrint !== undefined) updateData.posAutoPrint = posAutoPrint;
  if (posConfirmClearCart !== undefined) updateData.posConfirmClearCart = posConfirmClearCart;
  if (whatsappEnabled !== undefined) updateData.whatsappEnabled = whatsappEnabled;
  if (whatsappMessageTemplate !== undefined) updateData.whatsappMessageTemplate = whatsappMessageTemplate;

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
          ...(businessProfile.businessType !== undefined && { businessType: businessProfile.businessType }),
          ...(businessProfile.phone !== undefined && { phone: businessProfile.phone }),
          ...(businessProfile.email !== undefined && { email: businessProfile.email }),
          ...(businessProfile.address !== undefined && { address: businessProfile.address }),
          ...(businessProfile.city !== undefined && { city: businessProfile.city }),
          ...(businessProfile.country !== undefined && { country: businessProfile.country }),
          ...(businessProfile.currency !== undefined && { currency: businessProfile.currency }),
          ...(businessProfile.timezone !== undefined && { timezone: businessProfile.timezone }),
        },
      });
    }

    await tx.auditLog.create({
      data: {
        businessId,
        userId: req.user.id,
        action: 'UPDATE_SETTINGS',
        entityType: 'BUSINESS',
        entityId: businessId,
        details: { settingsUpdate: true },
      },
    });
  });

  const updated = await prisma.businessSettings.findUnique({
    where: { businessId },
    include: { business: true },
  });

  return ApiResponse.success(res, updated, 'Settings saved successfully');
});

export const getBusinessUsers = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const memberships = await prisma.businessMembership.findMany({
    where: { businessId },
    include: {
      user: { select: { id: true, name: true, email: true, status: true, lastLoginAt: true } },
    },
    orderBy: { createdAt: 'asc' },
  });

  return ApiResponse.success(
    res,
    memberships.map((m) => ({
      id: m.id,
      userId: m.userId,
      role: m.role,
      name: m.user.name,
      email: m.user.email,
      status: m.user.status,
      lastLoginAt: m.user.lastLoginAt,
    }))
  );
});

export const updateUserRole = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { userId, role } = req.body;

  const membership = await prisma.businessMembership.findFirst({
    where: { businessId, userId },
  });
  if (!membership) throw ApiError.notFound('Team member not found in this business');

  const updated = await prisma.businessMembership.update({
    where: { id: membership.id },
    data: { role },
  });

  return ApiResponse.success(res, updated, 'User role updated');
});

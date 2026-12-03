import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';

export const getPrinters = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const printers = await prisma.printerProfile.findMany({
    where: { businessId },
    orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
  });
  return ApiResponse.success(res, printers);
});

export const createPrinter = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { name, paperWidth, connectionType, vendor, model, enabled, isDefault } = req.body;

  if (!name?.trim()) throw ApiError.badRequest('Printer profile name is required');

  const printer = await prisma.$transaction(async (tx) => {
    if (isDefault) {
      await tx.printerProfile.updateMany({ where: { businessId }, data: { isDefault: false } });
    }
    return tx.printerProfile.create({
      data: {
        businessId,
        name: name.trim(),
        paperWidth: paperWidth || '80mm',
        connectionType: connectionType || 'BROWSER',
        vendor: vendor?.trim() || null,
        model: model?.trim() || null,
        enabled: enabled ?? true,
        isDefault: Boolean(isDefault),
      },
    });
  });

  return ApiResponse.created(res, printer, 'Printer profile created');
});

export const updatePrinter = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { id } = req.params;

  const existing = await prisma.printerProfile.findFirst({ where: { id, businessId } });
  if (!existing) throw ApiError.notFound('Printer profile not found');

  const { name, paperWidth, connectionType, vendor, model, enabled, isDefault } = req.body;

  const updated = await prisma.$transaction(async (tx) => {
    if (isDefault) {
      await tx.printerProfile.updateMany({ where: { businessId, id: { not: id } }, data: { isDefault: false } });
    }
    return tx.printerProfile.update({
      where: { id },
      data: {
        ...(name !== undefined && { name: name.trim() }),
        ...(paperWidth !== undefined && { paperWidth }),
        ...(connectionType !== undefined && { connectionType }),
        ...(vendor !== undefined && { vendor }),
        ...(model !== undefined && { model }),
        ...(enabled !== undefined && { enabled }),
        ...(isDefault !== undefined && { isDefault }),
      },
    });
  });

  return ApiResponse.success(res, updated, 'Printer profile updated');
});

export const deletePrinter = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { id } = req.params;

  const existing = await prisma.printerProfile.findFirst({ where: { id, businessId } });
  if (!existing) throw ApiError.notFound('Printer profile not found');

  await prisma.printerProfile.delete({ where: { id } });
  return ApiResponse.success(res, { id }, 'Printer profile removed');
});

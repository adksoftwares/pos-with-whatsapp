import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';

export const listSuppliers = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  const suppliers = await prisma.supplier.findMany({
    where: {
      businessId,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    orderBy: { name: 'asc' },
    include: { _count: { select: { purchases: true } } },
  });

  return ApiResponse.success(res, suppliers);
});

export const createSupplier = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { name, phone, email, address, notes } = req.body;

  const supplier = await prisma.supplier.create({
    data: {
      businessId,
      name: name.trim(),
      phone: phone?.trim() || null,
      email: email?.trim() || null,
      address: address?.trim() || null,
      notes: notes?.trim() || null,
    },
  });

  return ApiResponse.created(res, supplier, 'Supplier added');
});

export const updateSupplier = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { id } = req.params;

  const existing = await prisma.supplier.findFirst({ where: { id, businessId } });
  if (!existing) throw ApiError.notFound('Supplier not found');

  const { name, phone, email, address, notes } = req.body;
  const updated = await prisma.supplier.update({
    where: { id },
    data: {
      ...(name !== undefined && { name: name.trim() }),
      ...(phone !== undefined && { phone: phone?.trim() || null }),
      ...(email !== undefined && { email: email?.trim() || null }),
      ...(address !== undefined && { address: address?.trim() || null }),
      ...(notes !== undefined && { notes: notes?.trim() || null }),
    },
  });

  return ApiResponse.success(res, updated, 'Supplier updated');
});

export const deleteSupplier = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { id } = req.params;

  const existing = await prisma.supplier.findFirst({ where: { id, businessId } });
  if (!existing) throw ApiError.notFound('Supplier not found');

  await prisma.supplier.delete({ where: { id } });
  return ApiResponse.success(res, { id }, 'Supplier deleted');
});

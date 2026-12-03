import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';

const serializeCustomer = (c: any) => ({
  ...c,
  totalSpent: Number(c.totalSpent || 0),
});

export const listCustomers = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

  const customers = await prisma.customer.findMany({
    where: {
      businessId,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { orders: true } } },
  });

  return ApiResponse.success(res, customers.map(serializeCustomer));
});

export const createCustomer = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { name, phone, email, address, notes } = req.body;

  const customer = await prisma.customer.create({
    data: {
      businessId,
      name: name.trim(),
      phone: phone?.trim() || null,
      email: email?.trim() || null,
      address: address?.trim() || null,
      notes: notes?.trim() || null,
    },
  });

  return ApiResponse.created(res, serializeCustomer(customer), 'Customer added');
});

export const updateCustomer = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { id } = req.params;

  const existing = await prisma.customer.findFirst({ where: { id, businessId } });
  if (!existing) throw ApiError.notFound('Customer not found');

  const { name, phone, email, address, notes } = req.body;
  const updated = await prisma.customer.update({
    where: { id },
    data: {
      ...(name !== undefined && { name: name.trim() }),
      ...(phone !== undefined && { phone: phone?.trim() || null }),
      ...(email !== undefined && { email: email?.trim() || null }),
      ...(address !== undefined && { address: address?.trim() || null }),
      ...(notes !== undefined && { notes: notes?.trim() || null }),
    },
  });

  return ApiResponse.success(res, serializeCustomer(updated), 'Customer updated');
});

export const deleteCustomer = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { id } = req.params;

  const existing = await prisma.customer.findFirst({ where: { id, businessId } });
  if (!existing) throw ApiError.notFound('Customer not found');

  await prisma.customer.delete({ where: { id } });
  return ApiResponse.success(res, { id }, 'Customer removed');
});

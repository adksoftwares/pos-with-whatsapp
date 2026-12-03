import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';

export const getCategories = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const categories = await prisma.category.findMany({
    where: { businessId },
    orderBy: { name: 'asc' },
    include: {
      _count: { select: { products: true } },
    },
  });

  return ApiResponse.success(res, categories);
});

export const createCategory = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { name, description } = req.body;

  const category = await prisma.category.create({
    data: {
      businessId,
      name: name.trim(),
      description: description?.trim() || null,
    },
  });

  return ApiResponse.created(res, category, 'Category created');
});

export const updateCategory = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { id } = req.params;

  const existing = await prisma.category.findFirst({ where: { id, businessId } });
  if (!existing) throw ApiError.notFound('Category not found');

  const updated = await prisma.category.update({
    where: { id },
    data: {
      ...(req.body.name !== undefined && { name: req.body.name.trim() }),
      ...(req.body.description !== undefined && { description: req.body.description }),
      ...(req.body.status !== undefined && { status: req.body.status }),
    },
  });

  return ApiResponse.success(res, updated, 'Category updated');
});

export const deleteCategory = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { id } = req.params;

  const existing = await prisma.category.findFirst({ where: { id, businessId } });
  if (!existing) throw ApiError.notFound('Category not found');

  await prisma.category.delete({ where: { id } });
  return ApiResponse.success(res, { id }, 'Category deleted');
});

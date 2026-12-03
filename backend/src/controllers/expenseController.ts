import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';

export const listExpenses = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const expenses = await prisma.expense.findMany({
    where: { businessId },
    orderBy: { expenseDate: 'desc' },
  });

  const formatted = expenses.map((e) => ({
    ...e,
    amount: Number(e.amount),
  }));

  return ApiResponse.success(res, formatted);
});

export const createExpense = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { category, description, amount, paymentMethod, expenseDate, reference } = req.body;

  const expense = await prisma.expense.create({
    data: {
      businessId,
      createdById: req.user.id,
      category: category.trim(),
      description: description.trim(),
      amount,
      paymentMethod: paymentMethod || 'CASH',
      expenseDate: expenseDate ? new Date(expenseDate) : new Date(),
      reference: reference?.trim() || null,
    },
  });

  return ApiResponse.created(res, { ...expense, amount: Number(expense.amount) }, 'Expense recorded');
});

export const deleteExpense = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { id } = req.params;

  const existing = await prisma.expense.findFirst({ where: { id, businessId } });
  if (!existing) throw ApiError.notFound('Expense not found');

  await prisma.expense.delete({ where: { id } });
  return ApiResponse.success(res, { id }, 'Expense deleted');
});

import { Request, Response } from 'express';
import { prisma } from '../lib/prisma';
import { ApiError } from '../core/ApiError';
import { ApiResponse } from '../core/ApiResponse';
import { asyncHandler } from '../core/asyncHandler';
import { WhatsAppService } from '../services/whatsappService';

export const getWhatsAppStatus = asyncHandler(async (_req: Request, res: Response) => {
  return ApiResponse.success(res, {
    cloudApiConfigured: WhatsAppService.isCloudApiConfigured(),
    waMeSupported: true,
  });
});

export const sendReceipt = asyncHandler(async (req: Request, res: Response) => {
  const businessId = req.businessMembership.businessId;
  const { orderId, phoneNumber, customMessage } = req.body;

  const order = await prisma.order.findFirst({
    where: {
      businessId,
      OR: [{ id: orderId }, { orderNumber: orderId }],
    },
    include: {
      business: { include: { settings: true } },
      customer: true,
      items: true,
      payments: true,
    },
  });

  if (!order) throw ApiError.notFound('Order not found');

  const targetPhone = String(phoneNumber || order.customer?.phone || '').trim();
  if (!targetPhone) {
    throw ApiError.badRequest('Recipient WhatsApp phone number is required.');
  }

  const payment = order.payments[0];
  const message =
    customMessage?.trim() ||
    WhatsAppService.buildReceiptMessage({
      businessName: order.business.name,
      businessPhone: order.business.phone,
      orderNumber: order.orderNumber,
      dateStr: new Date(order.completedAt || order.createdAt).toLocaleString(),
      items: order.items.map((it) => ({
        name: it.productName,
        quantity: Number(it.quantity),
        unitPrice: Number(it.unitPrice),
        lineTotal: Number(it.lineTotal),
      })),
      subtotal: Number(order.subtotal),
      discountTotal: Number(order.discountTotal),
      grandTotal: Number(order.grandTotal),
      paymentMethod: payment?.method || 'CASH',
      cashTendered: payment?.cashTendered != null ? Number(payment.cashTendered) : null,
      changeGiven: payment?.changeGiven != null ? Number(payment.changeGiven) : null,
      thankYouMessage: order.business.settings?.receiptThankYouMessage,
    });

  const shareLink = WhatsAppService.generateShareLink(targetPhone, message);
  let sentViaCloudApi = false;

  if (WhatsAppService.isCloudApiConfigured()) {
    await WhatsAppService.sendViaAPI(targetPhone, message);
    sentViaCloudApi = true;
  }

  await prisma.auditLog.create({
    data: {
      businessId,
      userId: req.user.id,
      action: 'WHATSAPP_RECEIPT_SENT',
      entityType: 'ORDER',
      entityId: order.id,
      details: { recipient: targetPhone, sentViaCloudApi },
    },
  });

  return ApiResponse.success(
    res,
    {
      sent: true,
      sentViaCloudApi,
      shareLink,
      message,
    },
    sentViaCloudApi ? 'Receipt sent directly via WhatsApp Cloud API' : 'WhatsApp share link generated'
  );
});

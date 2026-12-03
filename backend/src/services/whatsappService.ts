import { env } from '../config/env';

export interface WhatsAppReceiptPayload {
  businessName: string;
  businessPhone?: string | null;
  orderNumber: string;
  dateStr: string;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
  }>;
  subtotal: number;
  discountTotal: number;
  grandTotal: number;
  paymentMethod: string;
  cashTendered?: number | null;
  changeGiven?: number | null;
  template?: string;
  thankYouMessage?: string;
}

export class WhatsAppService {
  static formatPhone(rawPhone: string): string {
    const digits = rawPhone.replace(/\D/g, '');
    // Normalize local Sri Lankan 07XXXXXXXX format -> 947XXXXXXXX
    if (digits.startsWith('0') && digits.length === 10) {
      return `94${digits.slice(1)}`;
    }
    return digits;
  }

  static buildReceiptMessage(payload: WhatsAppReceiptPayload): string {
    const fmt = (n: number) => `LKR ${n.toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const itemLines = payload.items
      .map((it) => `• ${it.name} × ${it.quantity} = ${fmt(it.lineTotal)}`)
      .join('\n');

    const header = `*${payload.businessName}*`;
    const meta = `Invoice: ${payload.orderNumber}\nDate: ${payload.dateStr}\nPayment: ${payload.paymentMethod}`;

    const summaryLines = [
      `Subtotal: ${fmt(payload.subtotal)}`,
      ...(payload.discountTotal > 0 ? [`Discount: -${fmt(payload.discountTotal)}`] : []),
      `*Grand Total: ${fmt(payload.grandTotal)}*`,
      ...(payload.cashTendered != null ? [`Cash Paid: ${fmt(payload.cashTendered)}`] : []),
      ...(payload.changeGiven != null && payload.changeGiven > 0 ? [`Change: ${fmt(payload.changeGiven)}`] : []),
    ].join('\n');

    const footer = payload.thankYouMessage || 'Thank you for shopping with us!';

    return [header, meta, '---', itemLines, '---', summaryLines, '', footer].join('\n');
  }

  static generateShareLink(phoneNumber: string, message: string): string {
    const clean = WhatsAppService.formatPhone(phoneNumber);
    return `https://wa.me/${clean}?text=${encodeURIComponent(message)}`;
  }

  static isCloudApiConfigured(): boolean {
    return Boolean(env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID);
  }

  static async sendViaAPI(phoneNumber: string, textMessage: string): Promise<boolean> {
    if (!env.WHATSAPP_ACCESS_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) {
      throw new Error('WhatsApp Cloud API credentials are not configured on the server.');
    }

    const phone = WhatsAppService.formatPhone(phoneNumber);
    if (phone.length < 10 || phone.length > 15) {
      throw new Error('Invalid WhatsApp recipient phone number.');
    }

    const response = await fetch(
      `https://graph.facebook.com/${env.WHATSAPP_API_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: phone,
          type: 'text',
          text: { preview_url: false, body: textMessage },
        }),
      }
    );

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(`WhatsApp API error (${response.status}): ${JSON.stringify(payload)}`);
    }

    return true;
  }
}

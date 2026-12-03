export class WhatsAppService {
  static normalizePhoneNumber(phone: string): string {
    let cleaned = phone.replace(/\D/g, '');
    if (!cleaned) return '';
    if (cleaned.startsWith('0') && cleaned.length === 10) {
      cleaned = '94' + cleaned.substring(1);
    }
    if (cleaned.length === 9) {
      cleaned = '94' + cleaned;
    }
    return cleaned;
  }

  static isValidPhoneNumber(phone: string): boolean {
    const cleaned = this.normalizePhoneNumber(phone);
    return cleaned.length >= 10 && cleaned.length <= 15;
  }

  static generateMessage(receiptData: any): string {
    const businessName = receiptData.business?.name || 'ADK Supermarket & Retail';
    const orderNumber = receiptData.orderNumber || '';
    const date = new Date(receiptData.completedAt || receiptData.createdAt || Date.now()).toLocaleString();
    const fmt = (n: number) => `LKR ${Number(n || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    const items = (receiptData.items || [])
      .map((it: any) => {
        const name = it.productName || it.name || 'Item';
        const qty = Number(it.quantity || 1);
        const total = Number(it.lineTotal ?? it.subtotal ?? qty * Number(it.unitPrice || 0));
        return `• ${name} × ${qty} = ${fmt(total)}`;
      })
      .join('\n');

    const payment = receiptData.payments?.[0];
    const method = payment?.method || receiptData.paymentMethod || 'CASH';
    const discount = Number(receiptData.discountTotal || 0);

    return [
      `*${businessName}*`,
      `Invoice: ${orderNumber}`,
      `Date: ${date}`,
      `Payment: ${method}`,
      '---',
      items,
      '---',
      `Subtotal: ${fmt(receiptData.subtotal ?? receiptData.grandTotal)}`,
      ...(discount > 0 ? [`Discount: -${fmt(discount)}`] : []),
      `*Grand Total: ${fmt(receiptData.grandTotal)}*`,
      '',
      receiptData.business?.settings?.receiptThankYouMessage || 'Thank you for shopping with us!',
    ].join('\n');
  }

  static getWhatsAppDeepLink(phone: string, message: string): string {
    const normalized = this.normalizePhoneNumber(phone);
    return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
  }
}

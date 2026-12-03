export const roundCurrency = (value: number): number => {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
};

export interface PricingLineInput {
  unitPrice: number;
  quantity: number;
  lineDiscount?: number;
  lineDiscountPercent?: number;
}

export interface PricingLineResult {
  grossTotal: number;
  lineDiscount: number;
  netLineTotal: number;
}

export const calculateLinePricing = (input: PricingLineInput): PricingLineResult => {
  const unitPrice = Math.max(0, Number(input.unitPrice) || 0);
  const quantity = Math.max(0, Number(input.quantity) || 0);
  const grossTotal = roundCurrency(unitPrice * quantity);

  let discount = Math.max(0, Number(input.lineDiscount) || 0);
  if (discount === 0 && input.lineDiscountPercent && input.lineDiscountPercent > 0) {
    const clampedPct = Math.min(100, Math.max(0, Number(input.lineDiscountPercent)));
    discount = roundCurrency((grossTotal * clampedPct) / 100);
  }

  const lineDiscount = Math.min(grossTotal, roundCurrency(discount));
  const netLineTotal = roundCurrency(Math.max(0, grossTotal - lineDiscount));

  return { grossTotal, lineDiscount, netLineTotal };
};

export interface OrderPricingSummary {
  subtotal: number;
  orderDiscount: number;
  tax: number;
  grandTotal: number;
  loyaltyPointsEarned: number;
}

export const calculateOrderSummary = (
  lines: PricingLineResult[],
  requestedDiscountAmount = 0,
  requestedDiscountPercent = 0,
  taxRate = 0
): OrderPricingSummary => {
  const subtotal = roundCurrency(lines.reduce((sum, l) => sum + l.netLineTotal, 0));

  let rawDiscount = Math.max(0, Number(requestedDiscountAmount) || 0);
  if (rawDiscount === 0 && requestedDiscountPercent > 0) {
    const pct = Math.min(100, Math.max(0, Number(requestedDiscountPercent)));
    rawDiscount = roundCurrency((subtotal * pct) / 100);
  }

  const orderDiscount = Math.min(subtotal, roundCurrency(rawDiscount));
  const taxableAmount = Math.max(0, subtotal - orderDiscount);
  const tax = roundCurrency((taxableAmount * Math.max(0, taxRate)) / 100);
  const grandTotal = roundCurrency(taxableAmount + tax);
  // Standard retail loyalty: 1 point per LKR 100 spent
  const loyaltyPointsEarned = Math.floor(grandTotal / 100);

  return { subtotal, orderDiscount, tax, grandTotal, loyaltyPointsEarned };
};

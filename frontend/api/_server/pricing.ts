export const round2 = (v: number) => {
  if (!Number.isFinite(v)) return 0;
  return Math.round((v + Number.EPSILON) * 100) / 100;
};

export const calcLine = (unitPrice: number, quantity: number, lineDiscount = 0, lineDiscountPercent = 0) => {
  const gross = round2(Math.max(0, unitPrice) * Math.max(0, quantity));
  let disc = Math.max(0, Number(lineDiscount) || 0);
  if (disc === 0 && lineDiscountPercent > 0) {
    disc = round2((gross * Math.min(100, Math.max(0, lineDiscountPercent))) / 100);
  }
  const capped = Math.min(gross, round2(disc));
  return {
    grossTotal: gross,
    lineDiscount: capped,
    netLineTotal: round2(Math.max(0, gross - capped)),
  };
};

export const calcOrderTotals = (
  lines: Array<{ netLineTotal: number }>,
  discountAmount = 0,
  discountPercent = 0
) => {
  const subtotal = round2(lines.reduce((s, l) => s + l.netLineTotal, 0));
  let disc = Math.max(0, Number(discountAmount) || 0);
  if (disc === 0 && discountPercent > 0) {
    disc = round2((subtotal * Math.min(100, Math.max(0, discountPercent))) / 100);
  }
  const orderDiscount = Math.min(subtotal, round2(disc));
  const grandTotal = round2(Math.max(0, subtotal - orderDiscount));
  const loyaltyPointsEarned = Math.floor(grandTotal / 100);
  return { subtotal, orderDiscount, tax: 0, grandTotal, loyaltyPointsEarned };
};

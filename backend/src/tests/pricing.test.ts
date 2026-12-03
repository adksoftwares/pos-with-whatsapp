import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateLinePricing, calculateOrderSummary, roundCurrency } from '../utils/pricing';
import { WhatsAppService } from '../services/whatsappService';

test('calculateLinePricing computes exact line net total with percentage discount', () => {
  const res = calculateLinePricing({
    unitPrice: 180,
    quantity: 4,
    lineDiscountPercent: 4,
  });
  assert.equal(res.grossTotal, 720);
  assert.equal(res.lineDiscount, 28.8);
  assert.equal(res.netLineTotal, 691.2);
});

test('calculateLinePricing handles decimal kg quantities and caps line discount at gross total', () => {
  const res = calculateLinePricing({
    unitPrice: 450,
    quantity: 1.25,
    lineDiscount: 9999,
  });
  assert.equal(res.grossTotal, 562.5);
  assert.equal(res.lineDiscount, 562.5);
  assert.equal(res.netLineTotal, 0);
});

test('calculateOrderSummary calculates order discount and loyalty points cleanly', () => {
  const lines = [
    calculateLinePricing({ unitPrice: 220, quantity: 2 }),
    calculateLinePricing({ unitPrice: 1150, quantity: 1 }),
  ];
  const summary = calculateOrderSummary(lines, 90);
  assert.equal(summary.subtotal, 1590);
  assert.equal(summary.orderDiscount, 90);
  assert.equal(summary.grandTotal, 1500);
  assert.equal(summary.loyaltyPointsEarned, 15);
});

test('calculateOrderSummary supports percent discount and floating-point safety', () => {
  const lines = [calculateLinePricing({ unitPrice: 333.33, quantity: 3 })];
  const summary = calculateOrderSummary(lines, 0, 10);
  assert.equal(roundCurrency(summary.subtotal), 999.99);
  assert.equal(summary.orderDiscount, 100);
  assert.equal(summary.grandTotal, 899.99);
});

test('WhatsAppService normalizes Sri Lankan local numbers and generates deep links', () => {
  assert.equal(WhatsAppService.formatPhone('0771234567'), '94771234567');
  assert.equal(WhatsAppService.formatPhone('+94 77 123 4567'), '94771234567');
  const msg = WhatsAppService.buildReceiptMessage({
    businessName: 'ADK Supermarket',
    orderNumber: 'INV-001',
    dateStr: '2026-12-03',
    items: [{ name: 'Ginger Beer', quantity: 1, unitPrice: 220, lineTotal: 220 }],
    subtotal: 220,
    discountTotal: 0,
    grandTotal: 220,
    paymentMethod: 'CASH',
    cashTendered: 500,
    changeGiven: 280,
  });
  assert.match(msg, /ADK Supermarket/);
  assert.match(msg, /Ginger Beer × 1 = LKR 220\.00/);
  assert.match(msg, /Change: LKR 280\.00/);
  const url = WhatsAppService.generateShareLink('0771234567', msg);
  assert.ok(url.startsWith('https://wa.me/94771234567?text='));
});

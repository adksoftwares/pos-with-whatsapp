import React from 'react';
import { CreditCard, UserPlus, User, ChevronDown } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { formatLKR } from '../../utils/currency';
import type { Customer } from './types';

interface PosCheckoutPanelProps {
  cashierName: string;
  lineCount: number;
  totalItems: number;
  subtotal: number;
  orderDiscount: number;
  grandTotal: number;
  discount: number;
  discountMode: 'AMOUNT' | 'PERCENT';
  onChangeDiscountMode: (mode: 'AMOUNT' | 'PERCENT') => void;
  onChangeDiscount: (val: number) => void;
  cashTendered: string;
  onChangeCashTendered: (val: string) => void;
  customers: Customer[];
  selectedCustomerId: string;
  onSelectCustomer: (id: string) => void;
  onOpenNewCustomer: () => void;
  isCheckingOut: boolean;
  onCheckout: () => void;
}

export const PosCheckoutPanel: React.FC<PosCheckoutPanelProps> = ({
  cashierName,
  lineCount,
  totalItems,
  subtotal,
  orderDiscount,
  grandTotal,
  discount,
  discountMode,
  onChangeDiscountMode,
  onChangeDiscount,
  cashTendered,
  onChangeCashTendered,
  customers,
  selectedCustomerId,
  onSelectCustomer,
  onOpenNewCustomer,
  isCheckingOut,
  onCheckout,
}) => {
  const parsedTendered = parseFloat(cashTendered) || 0;
  const changeDue = parsedTendered > 0 ? parsedTendered - grandTotal : 0;
  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);

  return (
    <aside className="w-full lg:w-[345px] xl:w-[375px] shrink-0 bg-white rounded-2xl border border-slate-200/90 shadow-xs flex flex-col overflow-hidden h-full">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between shrink-0">
        <div className="min-w-0">
          <h2 className="font-bold text-slate-900 text-sm">Bill Summary</h2>
          <p className="text-[11px] text-slate-400 truncate">Counter 01 • {cashierName}</p>
        </div>
        <span className="text-[11px] font-bold text-[#0b1f3a] bg-blue-50 border border-blue-200/70 px-2.5 py-0.5 rounded-full shrink-0">
          {lineCount} lines ({totalItems} qty)
        </span>
      </div>

      {/* Body */}
      <div className="p-3.5 flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto">
        {/* Interactive Customer Selector */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="relative flex-1 min-w-0">
            <User size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
            <select
              aria-label="Select Customer"
              value={selectedCustomerId}
              onChange={(e) => onSelectCustomer(e.target.value)}
              className="w-full h-9 appearance-none pl-8 pr-8 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 outline-none focus:border-[#12315c]"
            >
              <option value="">Walk-in Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.phone ? `(${c.phone})` : ''}
                </option>
              ))}
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
          </div>
          <button
            type="button"
            onClick={onOpenNewCustomer}
            title="Quick Add Customer (F4)"
            className="h-9 w-9 shrink-0 rounded-xl border border-slate-200 bg-white hover:bg-blue-50 text-[#12315c] flex items-center justify-center transition-colors cursor-pointer"
          >
            <UserPlus size={15} />
          </button>
        </div>
        {selectedCustomer && (
          <div className="px-2.5 py-1 rounded-lg bg-emerald-50/70 border border-emerald-200/70 text-[11px] font-semibold text-emerald-800 flex justify-between">
            <span>Loyalty Balance</span>
            <span>{selectedCustomer.loyaltyPoints || 0} pts</span>
          </div>
        )}

        {/* Subtotal & Bill Discount */}
        <div className="space-y-2 text-xs shrink-0">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-bold tabular-nums text-slate-900">{formatLKR(subtotal)}</span>
          </div>

          <div className="flex justify-between items-center gap-2">
            <label htmlFor="order-discount" className="font-semibold text-slate-600">Bill Discount</label>
            <div className="flex items-center gap-1">
              <div className="flex border border-slate-200 rounded-lg bg-slate-100 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => onChangeDiscountMode('AMOUNT')}
                  className={`px-2 py-0.5 rounded font-bold cursor-pointer ${discountMode === 'AMOUNT' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'}`}
                >
                  LKR
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDiscountMode('PERCENT')}
                  className={`px-2 py-0.5 rounded font-bold cursor-pointer ${discountMode === 'PERCENT' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500'}`}
                >
                  %
                </button>
              </div>
              <input
                id="order-discount"
                type="number"
                min="0"
                max={discountMode === 'PERCENT' ? 100 : subtotal}
                value={discount || ''}
                onChange={(e) =>
                  onChangeDiscount(
                    Math.min(discountMode === 'PERCENT' ? 100 : subtotal, Math.max(0, parseFloat(e.target.value) || 0))
                  )
                }
                placeholder="0"
                className="w-18 h-7 text-right border border-slate-200 rounded-lg px-2 text-xs font-bold text-slate-900 outline-none focus:border-[#12315c] hide-arrows"
              />
            </div>
          </div>

          {orderDiscount > 0 && (
            <div className="flex justify-between text-rose-600 font-bold">
              <span>Discount Applied</span>
              <span className="tabular-nums">-{formatLKR(orderDiscount)}</span>
            </div>
          )}
        </div>

        {/* High-Contrast Food City Total Display */}
        <div className="rounded-2xl bg-[#0b1f3a] text-white p-4 shadow-inner shrink-0">
          <div className="flex justify-between items-center text-[10px] uppercase tracking-widest text-blue-200 font-bold">
            <span>Total Amount Due</span>
            <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-1.5 py-0.5 rounded text-[9px]">
              LKR
            </span>
          </div>
          <div className="mt-1.5 text-3xl font-black tracking-tight tabular-nums text-white">
            {formatLKR(grandTotal)}
          </div>
        </div>

        {/* Quick Cash Tender */}
        <div className="border border-slate-200 rounded-xl p-3 space-y-2 bg-slate-50/70 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="cash-tendered" className="text-xs font-bold text-slate-700">Cash Received</label>
            <input
              id="cash-tendered"
              type="number"
              min="0"
              step="any"
              value={cashTendered}
              onChange={(e) => onChangeCashTendered(e.target.value)}
              placeholder={grandTotal > 0 ? grandTotal.toFixed(2) : '0.00'}
              className="w-32 h-8 border border-slate-300 rounded-lg px-2.5 text-right text-sm font-black text-slate-900 outline-none focus:border-[#12315c] bg-white hide-arrows"
            />
          </div>

          <div className="grid grid-cols-5 gap-1">
            {['Exact', '500', '1000', '2000', '5000'].map((amt, i) => (
              <button
                key={amt}
                type="button"
                onClick={() => onChangeCashTendered(i === 0 ? grandTotal.toString() : amt)}
                className="py-1 rounded-md border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-300 text-[10px] font-bold text-slate-700 transition-colors cursor-pointer"
              >
                {i === 0 ? 'Exact' : Number(amt) >= 1000 ? `${Number(amt) / 1000}K` : amt}
              </button>
            ))}
          </div>

          <div
            className={`rounded-lg px-3 py-1.5 flex items-center justify-between border text-xs ${
              parsedTendered >= grandTotal && parsedTendered > 0
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : parsedTendered > 0
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-white text-slate-500 border-slate-200'
            }`}
          >
            <span className="font-bold">
              {parsedTendered >= grandTotal ? 'Change Due' : parsedTendered > 0 ? 'Short Amount' : 'Change'}
            </span>
            <strong className="text-sm tabular-nums font-black">{formatLKR(Math.abs(changeDue))}</strong>
          </div>
        </div>
      </div>

      {/* Permanently Pinned Footer Complete Sale CTA */}
      <div className="p-3.5 border-t border-slate-200 bg-white shrink-0 space-y-1">
        <Button
          variant="success"
          size="lg"
          className="w-full h-12 text-base font-black shadow-md"
          disabled={lineCount === 0 || isCheckingOut}
          isLoading={isCheckingOut}
          onClick={onCheckout}
        >
          <CreditCard size={19} />
          <span>Complete Sale (F12)</span>
        </Button>
        <p className="text-[10px] text-center text-slate-400 font-medium">
          Cash, Card, Bank Transfer, QR • Instant Thermal & WhatsApp Bill
        </p>
      </div>
    </aside>
  );
};

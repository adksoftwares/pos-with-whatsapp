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
    <aside className="w-full lg:w-[340px] xl:w-[370px] shrink-0 bg-white rounded-xl border border-zinc-200 flex flex-col overflow-hidden h-full">
      <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between shrink-0">
        <div className="min-w-0">
          <h2 className="font-semibold text-zinc-950 text-sm">Order Ticket</h2>
          <p className="text-[11px] text-zinc-400 truncate">{cashierName}</p>
        </div>
        <span className="text-xs font-medium text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded-md shrink-0 tabular-nums">
          {lineCount} lines · {totalItems} qty
        </span>
      </div>

      <div className="p-3.5 flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto">
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="relative flex-1 min-w-0">
            <User size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
            <select
              aria-label="Select Customer"
              value={selectedCustomerId}
              onChange={(e) => onSelectCustomer(e.target.value)}
              className="w-full h-9 appearance-none pl-8 pr-8 rounded-lg border border-zinc-200 bg-zinc-50 text-xs font-medium text-zinc-800 outline-none focus:border-zinc-900"
            >
              <option value="">Walk-in Customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.phone ? `(${c.phone})` : ''}
                </option>
              ))}
            </select>
            <ChevronDown size={13} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
          </div>
          <button
            type="button"
            onClick={onOpenNewCustomer}
            title="New Customer (F4)"
            className="h-9 w-9 shrink-0 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 flex items-center justify-center cursor-pointer"
          >
            <UserPlus size={14} />
          </button>
        </div>

        {selectedCustomer && (
          <div className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200/70 text-[11px] font-medium text-emerald-800 flex justify-between">
            <span>Loyalty Balance</span>
            <span className="tabular-nums">{selectedCustomer.loyaltyPoints || 0} pts</span>
          </div>
        )}

        <div className="space-y-2 text-xs shrink-0">
          <div className="flex justify-between text-zinc-600">
            <span>Subtotal</span>
            <span className="font-medium tabular-nums text-zinc-950">{formatLKR(subtotal)}</span>
          </div>

          <div className="flex justify-between items-center gap-2">
            <label htmlFor="order-discount" className="text-zinc-600">Discount</label>
            <div className="flex items-center gap-1">
              <div className="flex border border-zinc-200 rounded-md bg-zinc-100 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => onChangeDiscountMode('AMOUNT')}
                  className={`px-2 py-0.5 rounded font-medium cursor-pointer ${discountMode === 'AMOUNT' ? 'bg-white text-zinc-950 shadow-2xs' : 'text-zinc-500'}`}
                >
                  LKR
                </button>
                <button
                  type="button"
                  onClick={() => onChangeDiscountMode('PERCENT')}
                  className={`px-2 py-0.5 rounded font-medium cursor-pointer ${discountMode === 'PERCENT' ? 'bg-white text-zinc-950 shadow-2xs' : 'text-zinc-500'}`}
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
                className="w-18 h-7 text-right border border-zinc-200 rounded-md px-2 text-xs font-medium text-zinc-950 outline-none focus:border-zinc-900 hide-arrows"
              />
            </div>
          </div>

          {orderDiscount > 0 && (
            <div className="flex justify-between text-rose-600 font-medium">
              <span>Discount Applied</span>
              <span className="tabular-nums">-{formatLKR(orderDiscount)}</span>
            </div>
          )}
        </div>

        {/* Obsidian High-Contrast Total Readout */}
        <div className="rounded-xl bg-zinc-950 text-white p-4 shrink-0">
          <div className="flex justify-between items-center text-[10px] uppercase tracking-wider text-zinc-400 font-medium">
            <span>Total Due</span>
            <span>LKR</span>
          </div>
          <div className="mt-1 text-3xl font-bold tracking-[-0.02em] tabular-nums text-white">
            {formatLKR(grandTotal)}
          </div>
        </div>

        {/* Cash Tender */}
        <div className="border border-zinc-200 rounded-xl p-3 space-y-2 bg-zinc-50/60 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="cash-tendered" className="text-xs font-medium text-zinc-700">Cash Tendered</label>
            <input
              id="cash-tendered"
              type="number"
              min="0"
              step="any"
              value={cashTendered}
              onChange={(e) => onChangeCashTendered(e.target.value)}
              placeholder={grandTotal > 0 ? grandTotal.toFixed(2) : '0.00'}
              className="w-32 h-8 border border-zinc-200 rounded-lg px-2.5 text-right text-sm font-semibold text-zinc-950 outline-none focus:border-zinc-900 bg-white hide-arrows"
            />
          </div>

          <div className="grid grid-cols-5 gap-1">
            {['Exact', '500', '1000', '2000', '5000'].map((amt, i) => (
              <button
                key={amt}
                type="button"
                onClick={() => onChangeCashTendered(i === 0 ? grandTotal.toString() : amt)}
                className="py-1 rounded border border-zinc-200 bg-white hover:border-zinc-900 text-[10px] font-medium text-zinc-700 cursor-pointer"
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
                : 'bg-white text-zinc-500 border-zinc-200'
            }`}
          >
            <span className="font-medium">
              {parsedTendered >= grandTotal ? 'Change Due' : parsedTendered > 0 ? 'Short' : 'Change'}
            </span>
            <strong className="text-sm tabular-nums font-semibold">{formatLKR(Math.abs(changeDue))}</strong>
          </div>
        </div>
      </div>

      {/* Pinned Charge Action */}
      <div className="p-3.5 border-t border-zinc-200 bg-white shrink-0">
        <Button
          variant="success"
          size="lg"
          className="w-full h-11 text-sm font-semibold"
          disabled={lineCount === 0 || isCheckingOut}
          isLoading={isCheckingOut}
          onClick={onCheckout}
        >
          <CreditCard size={16} />
          <span>Charge {grandTotal > 0 ? formatLKR(grandTotal) : ''} · F12</span>
        </Button>
      </div>
    </aside>
  );
};

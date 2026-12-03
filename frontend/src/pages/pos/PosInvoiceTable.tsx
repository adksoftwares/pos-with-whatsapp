import React from 'react';
import { Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import type { CartItem, Product } from './types';
import { formatLKR } from '../../utils/currency';

interface PosInvoiceTableProps {
  cart: CartItem[];
  catalog: Product[];
  onQuickAdd: (prod: Product) => void;
  onUpdateQty: (cartItemId: string, nextQty: number) => void;
  onUpdateQtyDirect: (cartItemId: string, raw: string) => void;
  onUpdateLineDiscountPercent: (cartItemId: string, raw: string) => void;
  onRemoveItem: (cartItemId: string) => void;
}

export const PosInvoiceTable: React.FC<PosInvoiceTableProps> = ({
  cart,
  catalog,
  onQuickAdd,
  onUpdateQty,
  onUpdateQtyDirect,
  onUpdateLineDiscountPercent,
  onRemoveItem,
}) => (
  <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
    {/* Table area - ZERO horizontal overflow at 1366x768 */}
    <div className="flex-1 min-h-0 overflow-y-auto">
      <table className="w-full text-sm border-collapse text-left table-fixed">
        <thead className="sticky top-0 z-10 bg-[#0b1f3a] text-white text-[10px] uppercase tracking-wider font-bold">
          <tr>
            <th className="py-2.5 pl-3 pr-1 w-9 text-center">#</th>
            <th className="py-2.5 px-2">Item Description</th>
            <th className="py-2.5 px-2 text-right w-24">Price</th>
            <th className="py-2.5 px-2 text-center w-28">Qty</th>
            <th className="py-2.5 px-2 text-right w-20">Disc %</th>
            <th className="py-2.5 px-2 text-right w-28">Amount</th>
            <th className="py-2.5 pl-1 pr-2 w-10 text-center"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 bg-white">
          {cart.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-16 text-center">
                <div className="mx-auto mb-3 h-14 w-14 rounded-2xl bg-blue-50 text-[#12315c] flex items-center justify-center">
                  <ShoppingCart size={26} />
                </div>
                <div className="text-sm font-bold text-slate-800">Food City Billing Counter Ready</div>
                <p className="text-xs text-slate-400 mt-1 max-w-xs mx-auto">
                  Scan product barcode, click Fast Add chips below, or toggle the Product Grid view.
                </p>
              </td>
            </tr>
          ) : (
            cart.map((item, idx) => {
              const stepAmount = item.unit.toLowerCase() === 'kg' ? 0.5 : 1;
              return (
                <tr key={item.cartItemId} className="hover:bg-blue-50/35 transition-colors group">
                  <td className="py-2.5 pl-3 pr-1 text-center text-xs font-bold text-slate-400">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-2 min-w-0">
                    <div className="font-bold text-slate-900 text-xs sm:text-sm truncate" title={item.name}>
                      {item.name}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mt-0.5 truncate">
                      <span className="font-mono text-slate-500">{item.barcode || item.sku || 'No code'}</span>
                      <span>• {item.unit}</span>
                      {item.company && <span className="hidden sm:inline truncate">• {item.company}</span>}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-right font-semibold text-slate-700 text-xs sm:text-sm tabular-nums whitespace-nowrap">
                    {formatLKR(item.sellingPrice)}
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="flex items-center justify-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.cartItemId, Math.round((item.quantity - stepAmount) * 1000) / 1000)}
                        className="h-7 w-6 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                        aria-label={`Decrease quantity for ${item.name}`}
                      >
                        <Minus size={11} />
                      </button>
                      <input
                        type="number"
                        min="0.001"
                        step="any"
                        aria-label={`Quantity for ${item.name}`}
                        value={item.quantity}
                        onChange={(e) => onUpdateQtyDirect(item.cartItemId, e.target.value)}
                        className="w-12 h-7 text-center border border-slate-200 rounded-md font-bold text-xs text-slate-900 outline-none focus:border-blue-600 hide-arrows"
                      />
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.cartItemId, Math.round((item.quantity + stepAmount) * 1000) / 1000)}
                        className="h-7 w-6 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer"
                        aria-label={`Increase quantity for ${item.name}`}
                      >
                        <Plus size={11} />
                      </button>
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-right">
                    <input
                      aria-label={`Discount percentage for ${item.name}`}
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={item.lineDiscountPercent || ''}
                      onChange={(e) => onUpdateLineDiscountPercent(item.cartItemId, e.target.value)}
                      placeholder="0"
                      className="w-14 h-7 text-right border border-slate-200 rounded-md px-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-blue-600 hide-arrows"
                    />
                    {item.lineDiscount > 0 && (
                      <div className="text-[10px] text-rose-600 font-bold tabular-nums">
                        -{formatLKR(item.lineDiscount)}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-right font-black text-slate-900 text-xs sm:text-sm tabular-nums whitespace-nowrap">
                    {formatLKR(item.lineSubtotal)}
                  </td>
                  <td className="py-2.5 pl-1 pr-2 text-center">
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.cartItemId)}
                      title="Remove item"
                      className="h-7 w-7 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>

    {/* Fast Add Strip + Keyboard Hints */}
    <div className="border-t border-slate-200 bg-slate-50 px-3 py-2 shrink-0 flex items-center justify-between gap-3">
      <div className="flex items-center gap-1.5 overflow-x-auto min-w-0 py-0.5">
        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 shrink-0 mr-0.5">Fast Add:</span>
        {catalog.slice(0, 6).map((prod) => (
          <button
            type="button"
            key={prod.id}
            onClick={() => onQuickAdd(prod)}
            className="shrink-0 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:border-[#12315c] hover:bg-blue-50/50 text-xs font-semibold text-slate-700 transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <span className="truncate max-w-[115px]">{prod.name.split(' ').slice(0, 2).join(' ')}</span>
            <span className="text-[11px] font-bold text-emerald-700 tabular-nums">{formatLKR(prod.sellingPrice)}</span>
          </button>
        ))}
      </div>

      <div className="hidden 2xl:flex items-center gap-2.5 text-[10px] text-slate-400 font-semibold shrink-0">
        <span><kbd className="bg-white border border-slate-200 px-1 rounded text-slate-600">F2</kbd> Search</span>
        <span><kbd className="bg-white border border-slate-200 px-1 rounded text-slate-600">F8</kbd> Hold</span>
        <span><kbd className="bg-white border border-slate-200 px-1 rounded text-slate-600">F9</kbd> Recall</span>
        <span><kbd className="bg-white border border-slate-200 px-1 rounded text-slate-600">F12</kbd> Pay</span>
      </div>
    </div>
  </div>
);

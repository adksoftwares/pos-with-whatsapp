import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import type { CartItem, Product } from './types';
import { formatLKR } from '../../utils/currency';

interface PosInvoiceTableProps {
  cart: CartItem[];
  catalog: Product[];
  showQuickAdd?: boolean;
  onQuickAdd: (prod: Product) => void;
  onUpdateQty: (cartItemId: string, nextQty: number) => void;
  onUpdateQtyDirect: (cartItemId: string, raw: string) => void;
  onUpdateLineDiscountPercent: (cartItemId: string, raw: string) => void;
  onRemoveItem: (cartItemId: string) => void;
}

export const PosInvoiceTable: React.FC<PosInvoiceTableProps> = ({
  cart,
  catalog,
  showQuickAdd = true,
  onQuickAdd,
  onUpdateQty,
  onUpdateQtyDirect,
  onUpdateLineDiscountPercent,
  onRemoveItem,
}) => (
  <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
    <div className="flex-1 min-h-0 overflow-y-auto">
      <table className="w-full text-sm border-collapse text-left table-fixed">
        <thead className="sticky top-0 z-10 bg-zinc-50 border-b border-zinc-200 text-zinc-500 text-[11px] uppercase tracking-wider font-semibold">
          <tr>
            <th className="py-2.5 pl-3 pr-1 w-9 text-center">#</th>
            <th className="py-2.5 px-2">Item</th>
            <th className="py-2.5 px-2 text-right w-24">Price</th>
            <th className="py-2.5 px-2 text-center w-28">Qty</th>
            <th className="py-2.5 px-2 text-right w-20">Disc %</th>
            <th className="py-2.5 px-2 text-right w-28">Total</th>
            <th className="py-2.5 pl-1 pr-2 w-9"></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-zinc-100 bg-white">
          {cart.length === 0 ? (
            <tr>
              <td colSpan={7} className="py-7 text-center">
                <div className="mx-auto mb-2.5 h-10 w-10 rounded-xl bg-zinc-100 text-zinc-500 flex items-center justify-center">
                  <ShoppingBag size={18} />
                </div>
                <div className="text-sm font-medium text-zinc-900">Register Ready</div>
                <p className="text-xs text-zinc-400 mt-1 max-w-xs mx-auto">
                  Scan barcode, search item name above, or toggle the product catalog below.
                </p>
              </td>
            </tr>
          ) : (
            cart.map((item, idx) => {
              const stepAmount = item.unit?.toLowerCase() === 'kg' ? 0.5 : 1;
              return (
                <tr key={item.cartItemId} className="hover:bg-zinc-50/80 transition-colors">
                  <td className="py-2.5 pl-3 pr-1 text-center text-xs text-zinc-400 font-mono">
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-2 min-w-0">
                    <div className="font-medium text-zinc-950 text-xs sm:text-sm truncate" title={item.name}>
                      {item.name}
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                      <span className="font-mono">{item.barcode || item.sku || 'No SKU'}</span>
                      <span> · {item.unit}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-right text-zinc-600 text-xs sm:text-sm tabular-nums whitespace-nowrap">
                    {formatLKR(item.sellingPrice)}
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="flex items-center justify-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.cartItemId, Math.round((item.quantity - stepAmount) * 1000) / 1000)}
                        className="h-7 w-6 rounded border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 flex items-center justify-center cursor-pointer"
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
                        className="w-12 h-7 text-center border border-zinc-200 rounded font-medium text-xs text-zinc-950 outline-none focus:border-zinc-900 hide-arrows"
                      />
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.cartItemId, Math.round((item.quantity + stepAmount) * 1000) / 1000)}
                        className="h-7 w-6 rounded border border-zinc-200 bg-white hover:bg-zinc-100 text-zinc-700 flex items-center justify-center cursor-pointer"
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
                      className="w-14 h-7 text-right border border-zinc-200 rounded px-1.5 text-xs text-zinc-800 outline-none focus:border-zinc-900 hide-arrows"
                    />
                    {item.lineDiscount > 0 && (
                      <div className="text-[10px] text-rose-600 font-medium tabular-nums">
                        -{formatLKR(item.lineDiscount)}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-2 text-right font-semibold text-zinc-950 text-xs sm:text-sm tabular-nums whitespace-nowrap">
                    {formatLKR(item.lineSubtotal)}
                  </td>
                  <td className="py-2.5 pl-1 pr-2 text-center">
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.cartItemId)}
                      title="Remove item"
                      className="h-7 w-7 rounded-md text-zinc-400 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>

    {showQuickAdd && catalog.length > 0 && (
      <div className="border-t border-zinc-200 bg-zinc-50/70 px-3 py-2 shrink-0 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto min-w-0 py-0.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 shrink-0 mr-1">Quick Add</span>
          {catalog.slice(0, 6).map((prod) => (
            <button
              type="button"
              key={prod.id}
              onClick={() => onQuickAdd(prod)}
              className="shrink-0 px-2.5 py-1 rounded-md border border-zinc-200 bg-white hover:border-zinc-900 text-xs font-medium text-zinc-800 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span className="truncate max-w-[115px]">{prod.name.split(' ').slice(0, 2).join(' ')}</span>
              <span className="text-[11px] text-zinc-500 tabular-nums">{formatLKR(prod.sellingPrice)}</span>
            </button>
          ))}
        </div>

        <div className="hidden 2xl:flex items-center gap-2.5 text-[10px] text-zinc-400 font-medium shrink-0">
          <span><kbd className="bg-white border border-zinc-200 px-1 rounded text-zinc-600">F2</kbd> Search</span>
          <span><kbd className="bg-white border border-zinc-200 px-1 rounded text-zinc-600">F8</kbd> Hold</span>
          <span><kbd className="bg-white border border-zinc-200 px-1 rounded text-zinc-600">F9</kbd> Recall</span>
          <span><kbd className="bg-white border border-zinc-200 px-1 rounded text-zinc-600">F12</kbd> Charge</span>
        </div>
      </div>
    )}
  </div>
);

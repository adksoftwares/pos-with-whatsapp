import React from 'react';
import { ScanLine, Search, PauseCircle, PlayCircle, Trash2, LayoutGrid, List } from 'lucide-react';
import type { Product } from './types';
import { formatLKR } from '../../utils/currency';

interface PosScanBarProps {
  searchInput: string;
  onSearchChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  searchResults: Product[];
  isSearching: boolean;
  onSelectProduct: (p: Product) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onOpenScanner: () => void;
  viewMode: 'LEDGER' | 'SPLIT';
  onToggleViewMode: (mode: 'LEDGER' | 'SPLIT') => void;
  cartCount: number;
  heldCount: number;
  onHoldBill: () => void;
  onOpenRecall: () => void;
  onRequestVoid: () => void;
}

export const PosScanBar: React.FC<PosScanBarProps> = ({
  searchInput,
  onSearchChange,
  onSubmit,
  searchResults,
  isSearching,
  onSelectProduct,
  searchInputRef,
  onOpenScanner,
  viewMode,
  onToggleViewMode,
  cartCount,
  heldCount,
  onHoldBill,
  onOpenRecall,
  onRequestVoid,
}) => (
  <div className="p-3 border-b border-zinc-200 bg-white flex flex-wrap items-center gap-2 shrink-0">
    <form onSubmit={onSubmit} aria-busy={isSearching} className="flex-1 min-w-[240px] relative">
      <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
      <input
        ref={searchInputRef}
        value={searchInput}
        onChange={(e) => onSearchChange(e.target.value)}
        autoComplete="off"
        placeholder="Scan barcode, SKU, or search item... (F2)"
        className="h-10 w-full pl-9 pr-20 rounded-lg border border-zinc-200 bg-zinc-50/70 focus:bg-white text-sm outline-none transition-all focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 placeholder:text-zinc-400"
      />
      <button
        type="button"
        onClick={onOpenScanner}
        title="Camera Barcode Scanner"
        className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 px-2.5 rounded-md bg-white border border-zinc-200 hover:bg-zinc-100 text-zinc-700 font-medium text-xs flex items-center gap-1 cursor-pointer"
      >
        <ScanLine size={13} />
        <span className="hidden sm:inline">Scan</span>
      </button>

      {searchResults.length > 0 && (
        <div className="absolute z-40 top-full left-0 right-0 mt-1 bg-white border border-zinc-200 rounded-xl shadow-lg max-h-72 overflow-y-auto divide-y divide-zinc-100">
          {searchResults.map((prod) => (
            <button
              type="button"
              key={prod.id}
              onClick={() => onSelectProduct(prod)}
              className="w-full text-left px-3.5 py-2.5 hover:bg-zinc-50 flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-sm font-medium text-zinc-950 truncate">{prod.name}</div>
                <div className="flex items-center gap-2 text-[11px] text-zinc-400 mt-0.5">
                  <span className="font-mono text-zinc-500">{prod.barcode || prod.sku || 'No SKU'}</span>
                  <span>• {prod.stockQuantity} {prod.unit} in stock</span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-semibold text-sm text-zinc-950 tabular-nums">{formatLKR(prod.sellingPrice)}</div>
                <div className="text-[10px] text-zinc-400">/{prod.unit}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </form>

    <div className="flex items-center bg-zinc-100 p-0.5 rounded-lg border border-zinc-200/80 shrink-0">
      <button
        type="button"
        title="Ledger View"
        onClick={() => onToggleViewMode('LEDGER')}
        className={`h-8 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
          viewMode === 'LEDGER' ? 'bg-white text-zinc-950 shadow-2xs' : 'text-zinc-500 hover:text-zinc-900'
        }`}
      >
        <List size={13} />
        <span className="hidden xl:inline">Ledger</span>
      </button>
      <button
        type="button"
        title="Catalog Grid"
        onClick={() => onToggleViewMode('SPLIT')}
        className={`h-8 px-2.5 rounded-md text-xs font-medium flex items-center gap-1.5 cursor-pointer ${
          viewMode === 'SPLIT' ? 'bg-white text-zinc-950 shadow-2xs' : 'text-zinc-500 hover:text-zinc-900'
        }`}
      >
        <LayoutGrid size={13} />
        <span className="hidden xl:inline">Catalog</span>
      </button>
    </div>

    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={onHoldBill}
        disabled={cartCount === 0}
        title="Hold / Park Sale (F8)"
        className="h-9 px-2.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 font-medium text-xs flex items-center gap-1.5 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
      >
        <PauseCircle size={14} className="text-amber-600" />
        <span>Hold</span>
      </button>

      <button
        type="button"
        onClick={onOpenRecall}
        title="Parked Sales (F9)"
        className="h-9 px-2.5 rounded-lg border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 font-medium text-xs flex items-center gap-1.5 cursor-pointer"
      >
        <PlayCircle size={14} className="text-zinc-700" />
        <span>Held</span>
        {heldCount > 0 && (
          <span className="px-1.5 rounded-full bg-zinc-900 text-white text-[10px] font-semibold">
            {heldCount}
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={onRequestVoid}
        disabled={cartCount === 0}
        title="Clear Register"
        className="h-9 px-2.5 rounded-lg border border-zinc-200 bg-white hover:bg-rose-50 hover:border-rose-200 text-zinc-500 hover:text-rose-600 font-medium text-xs flex items-center gap-1 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
      >
        <Trash2 size={14} />
        <span className="hidden sm:inline">Clear</span>
      </button>
    </div>
  </div>
);

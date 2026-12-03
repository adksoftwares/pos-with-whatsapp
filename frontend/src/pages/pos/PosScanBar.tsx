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
  <div className="p-3 border-b border-slate-200 bg-white flex flex-wrap items-center gap-2.5 shrink-0">
    {/* Primary Search / Barcode Scanner Input */}
    <form onSubmit={onSubmit} aria-busy={isSearching} className="flex-1 min-w-[260px] relative">
      <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
      <input
        ref={searchInputRef}
        value={searchInput}
        onChange={(e) => onSearchChange(e.target.value)}
        autoComplete="off"
        placeholder="Scan barcode or search item by name / SKU... (Ctrl+K)"
        className="h-11 w-full pl-10 pr-24 rounded-xl border-2 border-slate-200 bg-slate-50/70 focus:bg-white text-sm font-medium outline-none transition-all focus:border-[#12315c] focus:ring-4 focus:ring-blue-100/60 placeholder:text-slate-400"
      />
      <button
        type="button"
        onClick={onOpenScanner}
        title="Scan with Camera"
        className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 px-2.5 rounded-lg bg-[#0b1f3a]/8 hover:bg-[#0b1f3a]/15 text-[#0b1f3a] font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
      >
        <ScanLine size={15} />
        <span className="hidden sm:inline">Scan</span>
      </button>

      {searchResults.length > 0 && (
        <div className="absolute z-40 top-full left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-2xl max-h-72 overflow-y-auto divide-y divide-slate-100">
          {searchResults.map((prod) => (
            <button
              type="button"
              key={prod.id}
              onClick={() => onSelectProduct(prod)}
              className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50/70 flex items-center justify-between gap-3 transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 truncate">{prod.name}</div>
                <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                  <span className="font-mono bg-slate-100 px-1.5 py-0 rounded text-slate-600">
                    {prod.barcode || prod.sku || 'No SKU'}
                  </span>
                  <span>
                    Stock: <strong className={Number(prod.stockQuantity) <= 5 ? 'text-rose-600' : 'text-slate-700'}>{prod.stockQuantity} {prod.unit}</strong>
                  </span>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-black text-sm text-[#0b1f3a] tabular-nums">{formatLKR(prod.sellingPrice)}</div>
                <div className="text-[10px] text-slate-400">per {prod.unit}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </form>

    {/* View Switcher: Ledger vs Split Grid */}
    <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 shrink-0">
      <button
        type="button"
        onClick={() => onToggleViewMode('LEDGER')}
        className={`h-8 px-2.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
          viewMode === 'LEDGER' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
        }`}
        title="Full Invoice Table"
      >
        <List size={14} />
        <span className="hidden xl:inline">Ledger</span>
      </button>
      <button
        type="button"
        onClick={() => onToggleViewMode('SPLIT')}
        className={`h-8 px-2.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
          viewMode === 'SPLIT' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-500 hover:text-slate-800'
        }`}
        title="Ledger + Quick Product Grid"
      >
        <LayoutGrid size={14} />
        <span className="hidden xl:inline">Grid</span>
      </button>
    </div>

    {/* Bill Actions */}
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        type="button"
        onClick={onHoldBill}
        disabled={cartCount === 0}
        title="Park / Hold Bill (F8)"
        className="h-10 px-3 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-amber-900 font-bold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
      >
        <PauseCircle size={15} className="text-amber-600" />
        <span>Hold</span>
      </button>

      <button
        type="button"
        onClick={onOpenRecall}
        title="Resume Parked Bills (F9)"
        className="h-10 px-3 rounded-xl border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-300 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
      >
        <PlayCircle size={15} className="text-blue-600" />
        <span>Held</span>
        {heldCount > 0 && (
          <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px] font-black">
            {heldCount}
          </span>
        )}
      </button>

      <button
        type="button"
        onClick={onRequestVoid}
        disabled={cartCount === 0}
        title="Clear / Void Bill"
        className="h-10 px-2.5 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:border-rose-300 text-slate-500 hover:text-rose-700 font-bold text-xs flex items-center gap-1 transition-colors disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
      >
        <Trash2 size={15} className="text-rose-500" />
        <span className="hidden sm:inline">Void</span>
      </button>
    </div>
  </div>
);

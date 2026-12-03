import React, { useState } from 'react';
import type { Category, Product } from './types';
import { formatLKR } from '../../utils/currency';
import { Package } from 'lucide-react';

interface PosProductGridProps {
  products: Product[];
  categories: Category[];
  onSelectProduct: (prod: Product) => void;
}

export const PosProductGrid: React.FC<PosProductGridProps> = ({ products, categories, onSelectProduct }) => {
  const [selectedCat, setSelectedCat] = useState<string>('ALL');

  const filtered = selectedCat === 'ALL'
    ? products
    : products.filter((p) => p.categoryId === selectedCat || p.category?.id === selectedCat);

  return (
    <div className="border-t border-slate-200 bg-slate-50/90 flex flex-col h-[240px] sm:h-[260px] shrink-0">
      {/* Category Tabs */}
      <div className="px-3 py-2 border-b border-slate-200/80 flex items-center gap-1.5 overflow-x-auto bg-white shrink-0">
        <button
          type="button"
          onClick={() => setSelectedCat('ALL')}
          className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 transition-colors cursor-pointer ${
            selectedCat === 'ALL' ? 'bg-[#0b1f3a] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          All Items ({products.length})
        </button>
        {categories.map((cat) => (
          <button
            type="button"
            key={cat.id}
            onClick={() => setSelectedCat(cat.id)}
            className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 transition-colors cursor-pointer ${
              selectedCat === cat.id ? 'bg-[#0b1f3a] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Product Tiles */}
      <div className="flex-1 overflow-y-auto p-2.5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 content-start">
        {filtered.map((prod) => {
          const outOfStock = Number(prod.stockQuantity) <= 0;
          return (
            <button
              type="button"
              key={prod.id}
              disabled={outOfStock}
              onClick={() => onSelectProduct(prod)}
              className="p-2.5 rounded-xl border border-slate-200 bg-white hover:border-[#12315c] hover:shadow-xs text-left transition-all flex flex-col justify-between gap-1.5 disabled:opacity-45 cursor-pointer"
            >
              <div className="flex items-start justify-between gap-1">
                <span className="text-xs font-bold text-slate-900 line-clamp-2 leading-snug">{prod.name}</span>
                <Package size={13} className="text-slate-300 shrink-0 mt-0.5" />
              </div>
              <div className="flex items-end justify-between gap-1 pt-1">
                <span className="text-xs font-black text-emerald-700 tabular-nums">
                  {formatLKR(prod.sellingPrice)}
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0 rounded ${outOfStock ? 'bg-rose-50 text-rose-600' : 'bg-slate-100 text-slate-600'}`}>
                  {prod.stockQuantity} {prod.unit}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

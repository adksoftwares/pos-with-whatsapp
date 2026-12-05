import React, { useState } from 'react';
import type { Category, Product } from './types';
import { formatLKR } from '../../utils/currency';

interface PosProductGridProps {
  products: Product[];
  categories: Category[];
  isLoading?: boolean;
  onSelectProduct: (prod: Product) => void;
}

export const PosProductGrid: React.FC<PosProductGridProps> = ({ products, categories, isLoading = false, onSelectProduct }) => {
  const [selectedCat, setSelectedCat] = useState<string>('ALL');

  const filtered =
    selectedCat === 'ALL'
      ? products
      : products.filter((p) => p.categoryId === selectedCat || p.category?.id === selectedCat);

  return (
    <div className="border-t border-zinc-200 bg-zinc-50 flex flex-col h-[185px] sm:h-[200px] shrink-0">
      <div className="px-3 py-2 border-b border-zinc-200 flex items-center gap-1.5 overflow-x-auto bg-white shrink-0">
        <button
          type="button"
          onClick={() => setSelectedCat('ALL')}
          className={`px-2.5 py-1 rounded-md text-xs font-medium shrink-0 cursor-pointer ${
            selectedCat === 'ALL' ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
          }`}
        >
          All ({products.length})
        </button>
        {categories.map((cat) => (
          <button
            type="button"
            key={cat.id}
            onClick={() => setSelectedCat(cat.id)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium shrink-0 cursor-pointer ${
              selectedCat === cat.id ? 'bg-zinc-900 text-white' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 content-start">
        {isLoading && products.length === 0 ? (
          <div className="col-span-full py-8 text-center text-xs text-zinc-400 font-medium">
            Loading products from cloud...
          </div>
        ) : filtered.map((prod) => {
          const outOfStock = Number(prod.stockQuantity) <= 0;
          return (
            <button
              type="button"
              key={prod.id}
              disabled={outOfStock}
              onClick={() => onSelectProduct(prod)}
              className="p-2.5 rounded-lg border border-zinc-200 bg-white hover:border-zinc-900 text-left transition-colors flex flex-col justify-between gap-1.5 disabled:opacity-45 cursor-pointer"
            >
              <span className="text-xs font-medium text-zinc-950 line-clamp-2 leading-snug">{prod.name}</span>
              <div className="flex items-end justify-between gap-1 pt-1">
                <span className="text-xs font-semibold text-zinc-950 tabular-nums">
                  {formatLKR(prod.sellingPrice)}
                </span>
                <span className={`text-[10px] font-medium px-1.5 rounded ${outOfStock ? 'bg-rose-50 text-rose-600' : 'bg-zinc-100 text-zinc-500'}`}>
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

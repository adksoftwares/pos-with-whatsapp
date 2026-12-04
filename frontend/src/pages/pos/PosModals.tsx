import React, { useState } from 'react';
import { Clock, PauseCircle, PlayCircle, Trash2 } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { formatLKR } from '../../utils/currency';
import type { HeldBill, Product } from './types';

export const QuantityWeightModal: React.FC<{
  product: Product | null;
  quantityDraft: string;
  onChangeQuantity: (v: string) => void;
  quantityInputRef: React.RefObject<HTMLInputElement | null>;
  onClose: () => void;
  onConfirm: () => void;
}> = ({ product, quantityDraft, onChangeQuantity, quantityInputRef, onClose, onConfirm }) => {
  if (!product) return null;
  const isKg = product.unit?.toLowerCase() === 'kg';

  return (
    <Modal isOpen={!!product} onClose={onClose} title="Add Item to Bill" maxWidth="sm">
      <div className="space-y-4">
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3.5">
          <div className="font-semibold text-zinc-900 text-sm">{product.name}</div>
          <div className="mt-1 flex justify-between text-xs text-zinc-500">
            <span className="font-mono">{product.barcode || product.sku || 'No SKU'}</span>
            <span>
              Available: <strong className="text-zinc-900 tabular-nums">{product.stockQuantity} {product.unit}</strong>
            </span>
          </div>
          <div className="mt-2 text-lg font-semibold text-zinc-950 tabular-nums">
            {formatLKR(product.sellingPrice)} <span className="text-xs font-normal text-zinc-500">/ {product.unit}</span>
          </div>
        </div>

        <div>
          <label htmlFor="product-quantity" className="mb-1.5 block text-xs font-medium text-zinc-600">
            {isKg ? 'Weight (kg)' : 'Quantity'}
          </label>
          <input
            ref={quantityInputRef}
            id="product-quantity"
            type="number"
            min="0.001"
            step="any"
            inputMode="decimal"
            autoFocus
            value={quantityDraft}
            onChange={(e) => onChangeQuantity(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onConfirm();
              }
            }}
            className="h-12 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xl font-semibold text-zinc-950 text-center tabular-nums outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10"
          />
          <div className="grid grid-cols-5 gap-1.5 mt-2">
            {(isKg ? ['0.25', '0.5', '1', '2', '5'] : ['1', '2', '3', '5', '10']).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onChangeQuantity(preset)}
                className="py-1.5 rounded-md border border-zinc-200 bg-white hover:bg-zinc-100 text-xs font-medium text-zinc-800 tabular-nums cursor-pointer transition-colors"
              >
                {preset}{isKg ? 'kg' : ''}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button variant="success" className="flex-1" onClick={onConfirm}>Add to Bill</Button>
        </div>
      </div>
    </Modal>
  );
};

export const QuickCustomerModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onCreate: (data: { name: string; phone: string }) => Promise<void>;
}> = ({ isOpen, onClose, onCreate }) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onCreate({ name: name.trim(), phone: phone.trim() });
      setName('');
      setPhone('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Quick Add Customer" maxWidth="sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="Customer Name" placeholder="e.g. Suresh Kumar" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
        <Input label="WhatsApp / Mobile Number" placeholder="e.g. 0771234567" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
          <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" isLoading={saving}>Save Customer</Button>
        </div>
      </form>
    </Modal>
  );
};

export const HeldBillsModal: React.FC<{
  isOpen: boolean;
  heldBills: HeldBill[];
  onClose: () => void;
  onRecall: (bill: HeldBill) => void;
  onDelete: (id: string) => void;
}> = ({ isOpen, heldBills, onClose, onRecall, onDelete }) => (
  <Modal isOpen={isOpen} onClose={onClose} title={`Parked Bills (${heldBills.length})`} maxWidth="xl">
    <div className="space-y-4">
      {heldBills.length === 0 ? (
        <div className="py-10 text-center bg-zinc-50 rounded-lg border border-dashed border-zinc-200">
          <div className="w-10 h-10 bg-zinc-100 text-zinc-600 rounded-lg flex items-center justify-center mx-auto mb-2.5">
            <PauseCircle size={20} />
          </div>
          <p className="font-medium text-zinc-800 text-sm">No parked bills in queue</p>
          <p className="text-xs text-zinc-500 mt-1">Press Hold (F8) to suspend an active customer bill.</p>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[58vh] overflow-y-auto pr-1">
          {heldBills.map((bill) => (
            <div key={bill.id} className="p-3.5 bg-white border border-zinc-200 hover:border-zinc-400 rounded-lg space-y-2.5 transition-colors">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="bg-amber-50 text-amber-800 border border-amber-200 font-semibold text-xs px-2 py-0.5 rounded-md font-mono">
                    {bill.billNumber}
                  </span>
                  <span className="text-xs text-zinc-500 flex items-center gap-1">
                    <Clock size={12} /> {new Date(bill.heldAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="text-xs font-medium text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded-md tabular-nums">
                    {bill.totalItems} items
                  </span>
                </div>
                <span className="text-base font-semibold text-zinc-950 tabular-nums">{formatLKR(bill.total)}</span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {bill.items.map((it, idx) => (
                  <span key={idx} className="bg-zinc-50 border border-zinc-200 px-2 py-0.5 rounded text-xs text-zinc-700">
                    {it.name} <strong className="text-zinc-950 font-semibold tabular-nums">×{it.quantity}</strong>
                  </span>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100">
                <Button variant="ghost" size="xs" onClick={() => onDelete(bill.id)} className="text-rose-600 hover:text-rose-700">
                  <Trash2 size={13} /> Discard
                </Button>
                <Button variant="primary" size="xs" onClick={() => onRecall(bill)}>
                  <PlayCircle size={13} /> Resume Bill
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  </Modal>
);

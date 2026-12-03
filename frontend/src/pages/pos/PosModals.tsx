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
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="font-bold text-slate-900 text-base">{product.name}</div>
          <div className="mt-1 flex justify-between text-xs text-slate-500">
            <span className="font-mono">{product.barcode || product.sku || 'No code'}</span>
            <span>Available: <strong className="text-slate-800">{product.stockQuantity} {product.unit}</strong></span>
          </div>
          <div className="mt-2 text-lg font-black text-[#0b1f3a]">
            {formatLKR(product.sellingPrice)} <span className="text-xs font-medium text-slate-500">/ {product.unit}</span>
          </div>
        </div>

        <div>
          <label htmlFor="product-quantity" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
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
            className="h-12 w-full rounded-xl border-2 border-[#12315c] px-3 text-xl font-black text-center outline-none focus:ring-4 focus:ring-blue-100"
          />
          <div className="grid grid-cols-5 gap-1.5 mt-2">
            {(isKg ? ['0.25', '0.5', '1', '2', '5'] : ['1', '2', '3', '5', '10']).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onChangeQuantity(preset)}
                className="py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 text-xs font-bold text-slate-700 cursor-pointer"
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
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" type="button" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" isLoading={saving}>Save & Select</Button>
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
  <Modal isOpen={isOpen} onClose={onClose} title={`Parked / Held Bills (${heldBills.length})`} maxWidth="xl">
    <div className="space-y-4">
      {heldBills.length === 0 ? (
        <div className="py-10 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
          <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center mx-auto mb-2.5">
            <PauseCircle size={24} />
          </div>
          <p className="font-bold text-slate-700 text-sm">No parked bills in queue</p>
          <p className="text-xs text-slate-400 mt-1">Press Hold (F8) to suspend an active customer bill.</p>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[58vh] overflow-y-auto pr-1">
          {heldBills.map((bill) => (
            <div key={bill.id} className="p-3.5 bg-white border border-slate-200 hover:border-blue-400 rounded-2xl space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="bg-amber-100 text-amber-900 border border-amber-300 font-black text-xs px-2.5 py-0.5 rounded-lg">
                    {bill.billNumber}
                  </span>
                  <span className="text-xs text-slate-500 flex items-center gap-1">
                    <Clock size={12} /> {new Date(bill.heldAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span className="text-xs font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                    {bill.totalItems} items
                  </span>
                </div>
                <span className="text-base font-black text-slate-900 tabular-nums">{formatLKR(bill.total)}</span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {bill.items.map((it, idx) => (
                  <span key={idx} className="bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md text-xs text-slate-700">
                    {it.name} <strong className="text-blue-700">×{it.quantity}</strong>
                  </span>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-1.5 border-t border-slate-100">
                <Button variant="ghost" size="xs" onClick={() => onDelete(bill.id)} className="text-rose-600">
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

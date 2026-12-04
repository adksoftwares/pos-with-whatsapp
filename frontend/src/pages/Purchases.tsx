import React, { useState, useEffect } from 'react';
import { PackagePlus, Plus, Trash2 } from 'lucide-react';
import { apiClient } from '../api/client';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingState } from '../components/ui/LoadingState';
import { formatLKR } from '../utils/currency';
import toast from 'react-hot-toast';

export const Purchases: React.FC = () => {
  const [purchases, setPurchases] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [supplierId, setSupplierId] = useState('');
  const [reference, setReference] = useState('');
  const [items, setItems] = useState<Array<{ productId: string; quantity: string; unitCost: string }>>([
    { productId: '', quantity: '10', unitCost: '100' },
  ]);
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [purRes, supRes, prodRes] = await Promise.all([
        apiClient.get('/purchases'),
        apiClient.get('/suppliers'),
        apiClient.get('/products', { params: { limit: 100 } }),
      ]);
      setPurchases(Array.isArray(purRes.data) ? purRes.data : []);
      setSuppliers(Array.isArray(supRes.data) ? supRes.data : []);
      setProducts(prodRes.data?.products || []);
    } catch {
      toast.error('Failed to load purchase history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  const handleReceive = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = items.filter((i) => i.productId && Number(i.quantity) > 0);
    if (!supplierId || validItems.length === 0) {
      return toast.error('Select a supplier and at least one valid product');
    }
    setSaving(true);
    try {
      await apiClient.post('/purchases/receive', {
        supplierId,
        reference,
        items: validItems.map((i) => ({
          productId: i.productId,
          quantity: Number(i.quantity),
          unitCost: Number(i.unitCost),
        })),
      });
      toast.success('Stock received & added to inventory!');
      setIsModalOpen(false);
      setReference('');
      setItems([{ productId: '', quantity: '10', unitCost: '100' }]);
      loadAll();
    } catch (err: any) {
      toast.error(err.message || 'Purchase receive failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Receive Stock Purchase (GRN)" maxWidth="2xl">
        <form onSubmit={handleReceive} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Supplier"
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              options={[
                { value: '', label: 'Select Supplier...' },
                ...suppliers.map((s) => ({ value: s.id, label: s.name })),
              ]}
              required
            />
            <Input label="Supplier Invoice / GRN #" placeholder="Optional" value={reference} onChange={(e) => setReference(e.target.value)} />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-600">Received Items</label>
              <Button type="button" variant="secondary" size="xs" onClick={() => setItems([...items, { productId: '', quantity: '10', unitCost: '100' }])}>
                <Plus size={13} /> Add Row
              </Button>
            </div>
            {items.map((row, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-6">
                  <Select
                    value={row.productId}
                    onChange={(e) => {
                      const next = [...items];
                      const p = products.find((pr) => pr.id === e.target.value);
                      next[idx].productId = e.target.value;
                      if (p?.costPrice) next[idx].unitCost = String(p.costPrice);
                      setItems(next);
                    }}
                    options={[
                      { value: '', label: 'Select product...' },
                      ...products.map((p) => ({ value: p.id, label: `${p.name} (${p.unit})` })),
                    ]}
                  />
                </div>
                <div className="col-span-2">
                  <Input
                    type="number"
                    step="any"
                    placeholder="Qty"
                    value={row.quantity}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx].quantity = e.target.value;
                      setItems(next);
                    }}
                  />
                </div>
                <div className="col-span-3">
                  <Input
                    type="number"
                    step="any"
                    placeholder="Unit Cost"
                    value={row.unitCost}
                    onChange={(e) => {
                      const next = [...items];
                      next[idx].unitCost = e.target.value;
                      setItems(next);
                    }}
                  />
                </div>
                <div className="col-span-1 text-right">
                  {items.length > 1 && (
                    <Button type="button" variant="ghost" size="xs" onClick={() => setItems(items.filter((_, i) => i !== idx))}>
                      <Trash2 size={14} className="text-rose-500" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button variant="success" type="submit" isLoading={saving}>Receive Stock & Save GRN</Button>
          </div>
        </form>
      </Modal>

      <PageHeader
        title="Purchase Invoices (GRN)"
        subtitle="Receive supplier deliveries and automatically restock inventory"
        actions={<Button variant="success" size="sm" onClick={() => setIsModalOpen(true)}><Plus size={15} /> Receive Stock</Button>}
      />

      {loading ? (
        <LoadingState text="Loading purchase invoices..." />
      ) : purchases.length === 0 ? (
        <EmptyState icon={PackagePlus} title="No purchases received yet" description="Record supplier stock deliveries to automatically increment product quantities and update cost prices." actionLabel="Receive First Delivery" onAction={() => setIsModalOpen(true)} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>GRN Reference</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Supplier</TableHead>
              <TableHead>Items</TableHead>
              <TableHead className="text-right">Total Cost</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {purchases.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="font-semibold text-zinc-950 font-mono text-xs">{p.reference || 'GRN'}</TableCell>
                <TableCell className="text-xs text-slate-500">{new Date(p.createdAt).toLocaleString()}</TableCell>
                <TableCell className="font-semibold text-slate-800">{p.supplier?.name || 'Supplier'}</TableCell>
                <TableCell className="text-xs text-slate-600">{p.items?.length || 0} products</TableCell>
                <TableCell className="text-right font-black tabular-nums">{formatLKR(p.total)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
};

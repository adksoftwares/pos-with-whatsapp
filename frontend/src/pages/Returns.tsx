import React, { useState, useEffect } from 'react';
import { RotateCcw, Plus } from 'lucide-react';
import { apiClient } from '../api/client';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingState } from '../components/ui/LoadingState';
import { formatLKR } from '../utils/currency';
import toast from 'react-hot-toast';

export const Returns: React.FC = () => {
  const [returns, setReturns] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [reason, setReason] = useState('');
  const [restocked, setRestocked] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/returns');
      setReturns(Array.isArray(res.data) ? res.data : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiClient.post('/returns', { orderId: orderId.trim(), reason: reason.trim(), restocked });
      toast.success('Return & refund recorded!');
      setIsModalOpen(false);
      setOrderId('');
      setReason('');
      load();
    } catch (err: any) {
      toast.error(err.message || 'Could not process return');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Process Sales Return" maxWidth="sm">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input label="Invoice Number (e.g. INV-...)" value={orderId} onChange={(e) => setOrderId(e.target.value)} required />
          <Input label="Return Reason" placeholder="Damaged item, wrong size, etc." value={reason} onChange={(e) => setReason(e.target.value)} required />
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input type="checkbox" checked={restocked} onChange={(e) => setRestocked(e.target.checked)} className="rounded" />
            Restock returned items back into active inventory
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button variant="danger" type="submit" isLoading={saving}>Confirm Refund</Button>
          </div>
        </form>
      </Modal>

      <PageHeader
        title="Sales Returns & Refunds"
        subtitle="Handle customer returns and automatically restock returned items"
        actions={<Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}><Plus size={15} /> New Return</Button>}
      />

      {loading ? (
        <LoadingState text="Loading returns..." />
      ) : returns.length === 0 ? (
        <EmptyState icon={RotateCcw} title="No returns processed" description="Enter an invoice number to refund a sale and optionally return stock to inventory." actionLabel="Process Return" onAction={() => setIsModalOpen(true)} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Invoice #</TableHead>
              <TableHead>Reason</TableHead>
              <TableHead>Restocked</TableHead>
              <TableHead className="text-right">Refund Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {returns.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="text-xs text-slate-500">{new Date(r.createdAt).toLocaleString()}</TableCell>
                <TableCell className="font-semibold text-zinc-950 font-mono text-xs">{r.order?.orderNumber || r.orderId}</TableCell>
                <TableCell className="text-sm text-slate-700">{r.reason}</TableCell>
                <TableCell><Badge variant={r.restocked ? 'success' : 'warning'}>{r.restocked ? 'Restocked' : 'Damaged'}</Badge></TableCell>
                <TableCell className="text-right font-black text-rose-600 tabular-nums">{formatLKR(r.amount)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { Plus, Truck, Edit, Trash2, Phone, Mail } from 'lucide-react';
import { apiClient } from '../api/client';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { PageHeader } from '../components/ui/PageHeader';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingState } from '../components/ui/LoadingState';
import toast from 'react-hot-toast';

export const Suppliers: React.FC = () => {
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', notes: '' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/suppliers');
      setSuppliers(Array.isArray(res.data) ? res.data : []);
    } catch {
      toast.error('Failed to load suppliers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openModal = (s?: any) => {
    if (s) {
      setEditing(s);
      setForm({ name: s.name || '', phone: s.phone || '', email: s.email || '', address: s.address || '', notes: s.notes || '' });
    } else {
      setEditing(null);
      setForm({ name: '', phone: '', email: '', address: '', notes: '' });
    }
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await apiClient.patch(`/suppliers/${editing.id}`, form);
        toast.success('Supplier updated');
      } else {
        await apiClient.post('/suppliers', form);
        toast.success('Supplier added');
      }
      setIsModalOpen(false);
      load();
    } catch (err: any) {
      toast.error(err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiClient.delete(`/suppliers/${id}`);
      toast.success('Supplier removed');
      load();
    } catch {
      toast.error('Cannot delete supplier');
    }
  };

  return (
    <div className="space-y-5 pb-10">
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editing ? 'Edit Supplier' : 'Add Supplier'}>
        <form onSubmit={handleSave} className="space-y-3.5">
          <Input label="Supplier / Distributor Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <Input label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <Input label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Save Supplier</Button>
          </div>
        </form>
      </Modal>

      <PageHeader
        title="Suppliers Directory"
        subtitle="Manage wholesalers, distributors & purchase vendors"
        actions={<Button variant="success" size="sm" onClick={() => openModal()}><Plus size={15} /> Add Supplier</Button>}
      />

      {loading ? (
        <LoadingState text="Loading suppliers..." />
      ) : suppliers.length === 0 ? (
        <EmptyState icon={Truck} title="No suppliers yet" description="Add distributors so you can receive stock purchases directly into inventory." actionLabel="Add Supplier" onAction={() => openModal()} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Supplier</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Address</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {suppliers.map((s) => (
              <TableRow key={s.id}>
                <TableCell>
                  <div className="font-bold text-slate-900">{s.name}</div>
                  {s.notes && <div className="text-xs text-slate-400">{s.notes}</div>}
                </TableCell>
                <TableCell className="text-xs text-slate-600 space-y-0.5">
                  {s.phone && <div className="flex items-center gap-1"><Phone size={11} /> {s.phone}</div>}
                  {s.email && <div className="flex items-center gap-1"><Mail size={11} /> {s.email}</div>}
                </TableCell>
                <TableCell className="text-xs text-slate-500">{s.address || '—'}</TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex gap-1">
                    <Button variant="ghost" size="xs" onClick={() => openModal(s)}><Edit size={14} /></Button>
                    <Button variant="ghost" size="xs" onClick={() => handleDelete(s.id)} className="text-rose-600"><Trash2 size={14} /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
};

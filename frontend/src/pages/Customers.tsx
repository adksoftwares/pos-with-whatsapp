import React, { useState, useEffect } from 'react';
import { Plus, Search, Users, Edit, Trash2, Award, Phone } from 'lucide-react';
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

export const Customers: React.FC = () => {
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', notes: '' });
  const [saving, setSaving] = useState(false);

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/customers', { params: { search: search.trim() || undefined } });
      setCustomers(Array.isArray(res.data) ? res.data : []);
    } catch {
      toast.error('Failed to load customers');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadCustomers, 200);
    return () => clearTimeout(t);
  }, [search]);

  const openModal = (cust?: any) => {
    if (cust) {
      setEditing(cust);
      setForm({
        name: cust.name || '',
        phone: cust.phone || '',
        email: cust.email || '',
        address: cust.address || '',
        notes: cust.notes || '',
      });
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
        await apiClient.patch(`/customers/${editing.id}`, form);
        toast.success('Customer updated');
      } else {
        await apiClient.post('/customers', form);
        toast.success('Customer added');
      }
      setIsModalOpen(false);
      loadCustomers();
    } catch (err: any) {
      toast.error(err.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiClient.delete(`/customers/${id}`);
      toast.success('Customer removed');
      loadCustomers();
    } catch {
      toast.error('Failed to delete customer');
    }
  };

  return (
    <div className="space-y-5 pb-10">
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editing ? 'Edit Customer' : 'Add Customer'}>
        <form onSubmit={handleSave} className="space-y-3.5">
          <Input label="Customer Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input label="WhatsApp / Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+94 77 123 4567" />
            <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <Input label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          <Input label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Save Customer</Button>
          </div>
        </form>
      </Modal>

      <PageHeader
        title="Customers & Loyalty"
        subtitle="Manage customer profiles, WhatsApp numbers & loyalty rewards"
        actions={
          <Button variant="success" size="sm" onClick={() => openModal()}>
            <Plus size={15} /> Add Customer
          </Button>
        }
      />

      <div className="bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-2xs">
        <div className="max-w-md">
          <Input placeholder="Search by name or phone..." leftIcon={<Search size={16} />} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>

      {loading ? (
        <LoadingState text="Loading customer directory..." />
      ) : customers.length === 0 ? (
        <EmptyState icon={Users} title="No customers yet" description="Add loyal customers to track points and send 1-click WhatsApp receipts." actionLabel="Add Customer" onAction={() => openModal()} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Customer</TableHead>
              <TableHead>Phone / WhatsApp</TableHead>
              <TableHead>Loyalty Points</TableHead>
              <TableHead className="text-right">Total Spent</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {customers.map((c) => (
              <TableRow key={c.id}>
                <TableCell>
                  <div className="font-bold text-slate-900">{c.name}</div>
                  {c.address && <div className="text-xs text-slate-400">{c.address}</div>}
                </TableCell>
                <TableCell className="text-xs font-medium text-slate-600">
                  {c.phone ? <span className="inline-flex items-center gap-1"><Phone size={12} className="text-emerald-600" /> {c.phone}</span> : '—'}
                </TableCell>
                <TableCell>
                  <Badge variant="purple"><Award size={11} /> {c.loyaltyPoints || 0} pts</Badge>
                </TableCell>
                <TableCell className="text-right font-black tabular-nums">{formatLKR(c.totalSpent || 0)}</TableCell>
                <TableCell className="text-right">
                  <div className="inline-flex gap-1">
                    <Button variant="ghost" size="xs" onClick={() => openModal(c)}><Edit size={14} /></Button>
                    <Button variant="ghost" size="xs" onClick={() => handleDelete(c.id)} className="text-rose-600"><Trash2 size={14} /></Button>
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

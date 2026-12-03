import React, { useState, useEffect } from 'react';
import { Wallet, Plus, Trash2 } from 'lucide-react';
import { apiClient } from '../api/client';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import { PageHeader, StatCard } from '../components/ui/PageHeader';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingState } from '../components/ui/LoadingState';
import { formatLKR } from '../utils/currency';
import toast from 'react-hot-toast';

export const Expenses: React.FC = () => {
  const [expenses, setExpenses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState({ category: 'Utilities', description: '', amount: '', paymentMethod: 'CASH' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/expenses');
      setExpenses(Array.isArray(res.data) ? res.data : []);
    } catch {
      toast.error('Failed to load expenses');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiClient.post('/expenses', { ...form, amount: Number(form.amount) });
      toast.success('Expense logged');
      setIsModalOpen(false);
      setForm({ category: 'Utilities', description: '', amount: '', paymentMethod: 'CASH' });
      load();
    } catch (err: any) {
      toast.error(err.message || 'Failed to record expense');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiClient.delete(`/expenses/${id}`);
      toast.success('Expense deleted');
      load();
    } catch {
      toast.error('Delete failed');
    }
  };

  const totalSpent = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);

  return (
    <div className="space-y-5 pb-10">
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Record Operating Expense" maxWidth="sm">
        <form onSubmit={handleCreate} className="space-y-3.5">
          <Select
            label="Category"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            options={[
              { value: 'Utilities', label: 'Utilities (Electricity / Water)' },
              { value: 'Rent', label: 'Shop Rent' },
              { value: 'Salaries', label: 'Staff Salaries' },
              { value: 'Packaging', label: 'Packaging & Bags' },
              { value: 'Telecom & Internet', label: 'Telecom & Internet' },
              { value: 'Maintenance', label: 'Maintenance & Repairs' },
            ]}
          />
          <Input label="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Amount (LKR)" type="number" step="any" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            <Select
              label="Method"
              value={form.paymentMethod}
              onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
              options={[
                { value: 'CASH', label: 'Cash' },
                { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
                { value: 'CARD', label: 'Card' },
              ]}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" isLoading={saving}>Save Expense</Button>
          </div>
        </form>
      </Modal>

      <PageHeader
        title="Operating Expenses"
        subtitle="Track electricity, rent, bags, salaries & daily store overheads"
        actions={<Button variant="primary" size="sm" onClick={() => setIsModalOpen(true)}><Plus size={15} /> Log Expense</Button>}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard label="Total Recorded Expenses" value={formatLKR(totalSpent)} sublabel={`${expenses.length} expense entries`} icon={<Wallet size={19} />} tone="rose" />
      </div>

      {loading ? (
        <LoadingState text="Loading expenses..." />
      ) : expenses.length === 0 ? (
        <EmptyState icon={Wallet} title="No expenses recorded" description="Track your store operating expenses to calculate net operating profit." actionLabel="Log Expense" onAction={() => setIsModalOpen(true)} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Category</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Method</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {expenses.map((exp) => (
              <TableRow key={exp.id}>
                <TableCell className="text-xs text-slate-500">{new Date(exp.expenseDate || exp.createdAt).toLocaleDateString()}</TableCell>
                <TableCell><Badge variant="default">{exp.category}</Badge></TableCell>
                <TableCell className="font-semibold text-slate-900">{exp.description}</TableCell>
                <TableCell className="text-xs">{exp.paymentMethod}</TableCell>
                <TableCell className="text-right font-black text-rose-700 tabular-nums">{formatLKR(exp.amount)}</TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="xs" onClick={() => handleDelete(exp.id)} className="text-rose-600"><Trash2 size={14} /></Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
};

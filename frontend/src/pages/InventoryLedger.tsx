import React, { useState, useEffect } from 'react';
import { History } from 'lucide-react';
import { apiClient } from '../api/client';
import { Badge } from '../components/ui/Badge';
import { Select } from '../components/ui/Select';
import { PageHeader } from '../components/ui/PageHeader';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { EmptyState } from '../components/ui/EmptyState';
import { LoadingState } from '../components/ui/LoadingState';

export const InventoryLedger: React.FC = () => {
  const [movements, setMovements] = useState<any[]>([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient
      .get('/inventory/movements', { params: { type: typeFilter || undefined } })
      .then((res) => setMovements(Array.isArray(res.data) ? res.data : []))
      .catch(() => setMovements([]))
      .finally(() => setLoading(false));
  }, [typeFilter]);

  return (
    <div className="space-y-5 pb-10">
      <PageHeader
        title="Inventory Stock Ledger"
        subtitle="Audit trail of every sale, purchase, return, and manual stock adjustment"
        actions={
          <div className="w-48">
            <Select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              options={[
                { value: '', label: 'All Movement Types' },
                { value: 'SALE', label: 'POS Sales' },
                { value: 'PURCHASE', label: 'Supplier Purchases' },
                { value: 'RETURN', label: 'Sales Returns' },
                { value: 'ADJUSTMENT', label: 'Adjustments' },
                { value: 'DAMAGE', label: 'Damaged / Spoilage' },
              ]}
            />
          </div>
        }
      />

      {loading ? (
        <LoadingState text="Loading stock ledger..." />
      ) : movements.length === 0 ? (
        <EmptyState icon={History} title="No stock movements recorded yet" description="POS sales, purchase deliveries, and manual stock adjustments appear here automatically." />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Timestamp</TableHead>
              <TableHead>Product</TableHead>
              <TableHead>Type</TableHead>
              <TableHead className="text-right">Qty Change</TableHead>
              <TableHead>Note</TableHead>
              <TableHead>Staff</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {movements.map((m) => {
              const qty = Number(m.quantity);
              return (
                <TableRow key={m.id}>
                  <TableCell className="text-xs text-slate-500">{new Date(m.createdAt).toLocaleString()}</TableCell>
                  <TableCell className="font-bold text-slate-900">{m.product?.name || 'Product'}</TableCell>
                  <TableCell>
                    <Badge variant={m.type === 'SALE' ? 'info' : m.type === 'PURCHASE' || m.type === 'RETURN' ? 'success' : 'warning'}>
                      {m.type}
                    </Badge>
                  </TableCell>
                  <TableCell className={`text-right font-black tabular-nums ${qty >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                    {qty >= 0 ? `+${qty}` : qty} {m.product?.unit || ''}
                  </TableCell>
                  <TableCell className="text-xs text-slate-600">{m.note || '—'}</TableCell>
                  <TableCell className="text-xs text-slate-500">{m.createdBy?.name || 'System'}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </div>
  );
};

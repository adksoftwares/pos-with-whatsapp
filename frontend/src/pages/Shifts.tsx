import React, { useState, useEffect } from 'react';
import { Clock, Lock, Unlock } from 'lucide-react';
import { apiClient } from '../api/client';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { PageHeader, StatCard } from '../components/ui/PageHeader';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/Table';
import { LoadingState } from '../components/ui/LoadingState';
import { formatLKR } from '../utils/currency';
import toast from 'react-hot-toast';

export const Shifts: React.FC = () => {
  const [currentShift, setCurrentShift] = useState<any>(null);
  const [shifts, setShifts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [openingCash, setOpeningCash] = useState('5000');
  const [closingCash, setClosingCash] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [curRes, listRes] = await Promise.all([
        apiClient.get('/shifts/current'),
        apiClient.get('/shifts').catch(() => ({ data: [] })),
      ]);
      setCurrentShift(curRes.data);
      setShifts(Array.isArray(listRes.data) ? listRes.data : []);
      if (curRes.data?.expectedCash != null) {
        setClosingCash(String(curRes.data.expectedCash));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiClient.post('/shifts/open', { openingCash: Number(openingCash || 0) });
      toast.success('Cashier shift opened!');
      load();
    } catch (err: any) {
      toast.error(err.message || 'Could not open shift');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentShift) return;
    setSubmitting(true);
    try {
      await apiClient.post(`/shifts/${currentShift.id}/close`, { closingCash: Number(closingCash || 0) });
      toast.success('Shift closed & reconciled!');
      load();
    } catch (err: any) {
      toast.error(err.message || 'Could not close shift');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingState text="Loading shift register..." />;

  return (
    <div className="space-y-5 pb-10">
      <PageHeader title="Cashier Shifts & Drawer Register" subtitle="Open counter floats, monitor cash sales & reconcile closing drawers" />

      {currentShift ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Opening Float" value={formatLKR(currentShift.openingCash)} icon={<Unlock size={18} />} tone="blue" />
            <StatCard label="Cash Sales (Shift)" value={formatLKR(currentShift.cashSales || 0)} icon={<Clock size={18} />} tone="emerald" />
            <StatCard label="Expected Drawer Cash" value={formatLKR(currentShift.expectedCash)} icon={<Lock size={18} />} tone="navy" />
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                Active Shift <Badge variant="success">OPEN</Badge>
              </CardTitle>
              <span className="text-xs text-slate-400">Started {new Date(currentShift.openedAt).toLocaleString()}</span>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCloseShift} className="flex flex-col sm:flex-row sm:items-end gap-3 max-w-lg">
                <Input
                  label="Actual Counted Closing Cash (LKR)"
                  type="number"
                  step="any"
                  value={closingCash}
                  onChange={(e) => setClosingCash(e.target.value)}
                  required
                />
                <Button variant="danger" type="submit" isLoading={submitting} className="shrink-0">
                  <Lock size={15} /> Close & Reconcile Shift
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardHeader><CardTitle>Open New Cashier Shift</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleOpenShift} className="flex flex-col sm:flex-row sm:items-end gap-3 max-w-lg">
              <Input
                label="Opening Cash Float (LKR)"
                type="number"
                step="any"
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                required
              />
              <Button variant="success" type="submit" isLoading={submitting} className="shrink-0">
                <Unlock size={15} /> Open Counter Shift
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {shifts.length > 0 && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Cashier</TableHead>
              <TableHead>Opened</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Opening</TableHead>
              <TableHead className="text-right">Expected</TableHead>
              <TableHead className="text-right">Closing</TableHead>
              <TableHead className="text-right">Variance</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shifts.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-bold">{s.cashier?.name || 'Cashier'}</TableCell>
                <TableCell className="text-xs text-slate-500">{new Date(s.openedAt).toLocaleString()}</TableCell>
                <TableCell><Badge variant={s.status === 'OPEN' ? 'success' : 'default'}>{s.status}</Badge></TableCell>
                <TableCell className="text-right tabular-nums">{formatLKR(s.openingCash)}</TableCell>
                <TableCell className="text-right tabular-nums">{s.expectedCash != null ? formatLKR(s.expectedCash) : '—'}</TableCell>
                <TableCell className="text-right tabular-nums">{s.closingCash != null ? formatLKR(s.closingCash) : '—'}</TableCell>
                <TableCell className={`text-right font-bold tabular-nums ${Number(s.variance) < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  {s.variance != null ? formatLKR(s.variance) : '—'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
};

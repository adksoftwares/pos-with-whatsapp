import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { PageHeader } from '../../components/ui/PageHeader';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/Table';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingState } from '../../components/ui/LoadingState';
import { Search, Eye, Receipt, ChevronLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import { apiClient } from '../../api/client';
import { formatLKR } from '../../utils/currency';
import { ReceiptPreviewModal } from '../../components/ReceiptPreviewModal';

export const SalesHistory: React.FC = () => {
  const navigate = useNavigate();
  const [sales, setSales] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [receiptOrderId, setReceiptOrderId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    loadSales();
  }, [page, debouncedSearch]);

  const loadSales = async () => {
    setIsLoading(true);
    try {
      const res = await apiClient.get('/orders', {
        params: { page, pageSize: 15, search: debouncedSearch || undefined },
      });
      const list = res.data?.orders || res.data?.data || (Array.isArray(res.data) ? res.data : []);
      setSales(list);
      setTotalPages(res.data?.pagination?.totalPages || 1);
    } catch {
      setSales([]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {receiptOrderId && (
        <ReceiptPreviewModal isOpen={!!receiptOrderId} onClose={() => setReceiptOrderId(null)} orderId={receiptOrderId} />
      )}

      <PageHeader
        title="Sales History"
        subtitle="Browse completed bills, reprint receipts, or inspect returns"
        actions={
          <Button variant="success" size="sm" onClick={() => navigate('/pos')}>
            New Sale
          </Button>
        }
      />

      <div className="bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-2xs flex items-center gap-3">
        <div className="flex-1 max-w-md">
          <Input
            placeholder="Search by invoice number or customer..."
            leftIcon={<Search size={16} />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {isLoading ? (
        <LoadingState text="Loading invoices..." />
      ) : sales.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No invoices found"
          description="Completed sales at the POS counter will appear here automatically."
          actionLabel="Go to POS Counter"
          onAction={() => navigate('/pos')}
        />
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice #</TableHead>
                <TableHead>Date & Time</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Grand Total</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sales.map((sale) => (
                <TableRow key={sale.id}>
                  <TableCell className="font-semibold text-zinc-950 font-mono text-xs">{sale.orderNumber}</TableCell>
                  <TableCell className="text-xs text-slate-500">
                    {new Date(sale.completedAt || sale.createdAt).toLocaleString()}
                  </TableCell>
                  <TableCell className="text-xs font-semibold text-slate-700">
                    {sale.customer?.name || 'Walk-in Customer'}
                  </TableCell>
                  <TableCell>
                    <Badge variant="info">{sale.payments?.[0]?.method || sale.paymentMethod || 'CASH'}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge variant={sale.status === 'COMPLETED' ? 'success' : 'danger'}>{sale.status}</Badge>
                  </TableCell>
                  <TableCell className="text-right font-black tabular-nums">{formatLKR(sale.grandTotal)}</TableCell>
                  <TableCell className="text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button variant="secondary" size="xs" onClick={() => setReceiptOrderId(sale.id)}>
                        <Receipt size={13} /> Receipt
                      </Button>
                      <Button variant="ghost" size="xs" onClick={() => navigate(`/sales/${sale.id}`)}>
                        <Eye size={13} /> Details
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {totalPages > 1 && (
            <div className="flex justify-end items-center gap-2 pt-2">
              <Button variant="secondary" size="xs" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft size={14} /> Prev
              </Button>
              <span className="text-xs font-bold text-slate-600">Page {page} of {totalPages}</span>
              <Button variant="secondary" size="xs" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next <ChevronRight size={14} />
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

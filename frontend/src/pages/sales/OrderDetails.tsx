import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../../components/ui/Table';
import { LoadingState } from '../../components/ui/LoadingState';
import { ArrowLeft, Receipt, RotateCcw } from 'lucide-react';
import { apiClient } from '../../api/client';
import { formatLKR } from '../../utils/currency';
import { ReceiptPreviewModal } from '../../components/ReceiptPreviewModal';

export const OrderDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    apiClient
      .get(`/orders/${id}`)
      .then((res) => setOrder(res.data))
      .catch(() => apiClient.get(`/orders/${id}/receipt`).then((r) => setOrder(r.data)).catch(() => setOrder(null)))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <LoadingState text="Loading invoice details..." />;
  if (!order) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-slate-600 font-bold">Invoice not found.</p>
        <Button variant="secondary" onClick={() => navigate('/sales')}>Back to Sales History</Button>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-10">
      <ReceiptPreviewModal isOpen={isReceiptOpen} onClose={() => setIsReceiptOpen(false)} orderId={order.id} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" onClick={() => navigate('/sales')}>
            <ArrowLeft size={15} /> Back
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-slate-900">{order.orderNumber}</h1>
              <Badge variant={order.status === 'COMPLETED' ? 'success' : 'danger'}>{order.status}</Badge>
            </div>
            <p className="text-xs text-slate-500">{new Date(order.completedAt || order.createdAt).toLocaleString()}</p>
          </div>
        </div>

        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => navigate('/returns')}>
            <RotateCcw size={14} /> Process Return
          </Button>
          <Button variant="success" size="sm" onClick={() => setIsReceiptOpen(true)}>
            <Receipt size={14} /> Print / WhatsApp Receipt
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead className="text-center">Qty</TableHead>
                <TableHead className="text-right">Unit Price</TableHead>
                <TableHead className="text-right">Discount</TableHead>
                <TableHead className="text-right">Line Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(order.items || []).map((item: any, idx: number) => (
                <TableRow key={item.id || idx}>
                  <TableCell className="font-bold">{item.productName || item.name}</TableCell>
                  <TableCell className="text-center tabular-nums">{item.quantity}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatLKR(item.unitPrice)}</TableCell>
                  <TableCell className="text-right text-rose-600 tabular-nums">
                    {Number(item.lineDiscount || 0) > 0 ? `-${formatLKR(item.lineDiscount)}` : '—'}
                  </TableCell>
                  <TableCell className="text-right font-black tabular-nums">{formatLKR(item.lineTotal)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <Card>
          <CardHeader><CardTitle>Payment Summary</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex justify-between text-slate-600"><span>Cashier</span><strong className="text-slate-900">{order.cashier?.name || 'Cashier'}</strong></div>
            <div className="flex justify-between text-slate-600"><span>Customer</span><strong className="text-slate-900">{order.customer?.name || 'Walk-in'}</strong></div>
            <div className="flex justify-between text-slate-600"><span>Subtotal</span><strong className="tabular-nums">{formatLKR(order.subtotal)}</strong></div>
            <div className="flex justify-between text-rose-600"><span>Discount</span><strong className="tabular-nums">-{formatLKR(order.discountTotal || 0)}</strong></div>
            <div className="pt-3 border-t border-zinc-100 flex justify-between text-base font-semibold text-zinc-950">
              <span>Grand Total</span>
              <span className="tabular-nums">{formatLKR(order.grandTotal)}</span>
            </div>
            <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 flex justify-between">
              <span>Method</span>
              <Badge variant="info">{order.payments?.[0]?.method || order.paymentMethod || 'CASH'}</Badge>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

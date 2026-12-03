import React, { useState, useEffect } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { CreditCard, Banknote, QrCode, Landmark, ChevronDown } from 'lucide-react';
import { apiClient } from '../../api/client';
import { formatLKR } from '../../utils/currency';
import toast from 'react-hot-toast';
import { useNetwork } from '../../state/NetworkContext';
import { SyncService } from '../../services/syncService';
import { useAuth } from '../../state/AuthContext';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: any[];
  orderDiscount: number;
  initialCustomerId?: string;
  initialAmountTendered?: string;
  onSuccess: (orderData: any) => void;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  cartItems,
  orderDiscount,
  initialCustomerId = '',
  initialAmountTendered = '',
  onSuccess,
}) => {
  const [step, setStep] = useState<'VALIDATING' | 'PAYMENT'>('VALIDATING');
  const [serverTotals, setServerTotals] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [amountTendered, setAmountTendered] = useState<string>('');
  const [reference, setReference] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [customers, setCustomers] = useState<any[]>([]);
  const [customerId, setCustomerId] = useState(initialCustomerId);
  const [idempotencyKey] = useState(() => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`);

  const { isOnline } = useNetwork();
  const { activeBusiness } = useAuth();

  useEffect(() => {
    if (!isOpen) return;
    setStep('VALIDATING');
    setCustomerId(initialCustomerId || '');
    setAmountTendered(initialAmountTendered || '');
    setIsProcessing(false);
    apiClient.get('/customers').then((r: any) => setCustomers(Array.isArray(r.data) ? r.data : [])).catch(() => setCustomers([]));
    validateCart();
  }, [isOpen]);

  const validateCart = async () => {
    setStep('VALIDATING');
    const localSubtotal = cartItems.reduce(
      (sum, item) => sum + (Number(item.sellingPrice) * Number(item.quantity) - (Number(item.lineDiscount) || 0)),
      0
    );
    const localGrandTotal = Math.max(0, localSubtotal - Number(orderDiscount || 0));
    const localTotals = {
      items: cartItems,
      subtotal: localSubtotal,
      orderDiscount: Number(orderDiscount || 0),
      tax: 0,
      grandTotal: localGrandTotal,
      totalItems: cartItems.length,
    };

    try {
      const payload = {
        items: cartItems.map((item) => ({
          productId: item.id,
          quantity: item.quantity,
          lineDiscount: item.lineDiscount || 0,
        })),
        orderDiscountAmount: orderDiscount || 0,
        customerId: customerId || undefined,
      };
      const res = await apiClient.post('/orders/preview', payload);
      const data = res.data;
      if (data && (Number(data.grandTotal) > 0 || localGrandTotal === 0)) {
        setServerTotals({
          ...data,
          totalItems: data.totalItems ?? cartItems.length,
          subtotal: data.subtotal ?? localSubtotal,
          grandTotal: data.grandTotal ?? localGrandTotal,
          orderDiscount: data.orderDiscount ?? orderDiscount,
        });
      } else {
        setServerTotals(localTotals);
      }
    } catch {
      setServerTotals(localTotals);
    } finally {
      setStep('PAYMENT');
    }
  };

  const handleCheckout = async () => {
    if (!serverTotals) return;
    const grandTotal = Number(serverTotals.grandTotal);
    const tendered = amountTendered ? Number(amountTendered) : grandTotal;

    if (paymentMethod === 'CASH' && (isNaN(tendered) || tendered < grandTotal)) {
      toast.error('Insufficient cash received.');
      return;
    }

    setIsProcessing(true);
    const payload = {
      clientTransactionId: idempotencyKey,
      items: cartItems.map((item) => ({
        productId: item.id,
        name: item.name,
        sku: item.sku,
        barcode: item.barcode,
        sellingPrice: Number(item.sellingPrice),
        unitPrice: Number(item.sellingPrice),
        quantity: item.quantity,
        lineDiscount: Number(item.lineDiscount) || 0,
      })),
      subtotal: Number(serverTotals.subtotal),
      grandTotal,
      orderDiscountAmount: Number(orderDiscount || 0),
      paymentMethod,
      amountTendered: paymentMethod === 'CASH' ? tendered : grandTotal,
      referenceNumber: reference || undefined,
      customerId: customerId || undefined,
    };

    try {
      if (isOnline) {
        const res = await apiClient.post('/orders', payload, {
          headers: { 'X-Idempotency-Key': idempotencyKey },
        });
        toast.success('Sale completed!');
        onSuccess({ id: res.data?.id || res.data?.clientTransactionId || idempotencyKey });
        return;
      }
    } catch (err: any) {
      if (err.response && err.response.status < 500) {
        toast.error(err.message || 'Checkout rejected');
        setIsProcessing(false);
        return;
      }
    }

    // Offline fallback
    const bId = activeBusiness?.id || '1bc28f4b-42e6-40a1-86da-aa9173052762';
    const snapshot = {
      id: idempotencyKey,
      clientTransactionId: idempotencyKey,
      business: activeBusiness || { name: 'ADK Supermarket & Retail', currency: 'LKR' },
      orderNumber: `OFF-${idempotencyKey.slice(-6).toUpperCase()}`,
      completedAt: new Date().toISOString(),
      subtotal: serverTotals.subtotal,
      discountTotal: serverTotals.orderDiscount,
      taxTotal: 0,
      grandTotal,
      items: cartItems.map((it) => ({
        id: it.id,
        productName: it.name,
        quantity: it.quantity,
        unitPrice: Number(it.sellingPrice),
        lineDiscount: Number(it.lineDiscount || 0),
        lineTotal: Number(it.lineSubtotal),
      })),
      payments: [
        {
          method: paymentMethod,
          amount: grandTotal,
          cashTendered: paymentMethod === 'CASH' ? tendered : null,
          changeGiven: paymentMethod === 'CASH' ? Math.max(0, tendered - grandTotal) : 0,
          status: 'PAID',
        },
      ],
      offline: true,
    };

    await SyncService.queueOrder(bId, payload, snapshot);
    toast.success('Sale saved offline (will sync automatically).');
    onSuccess({ id: idempotencyKey });
  };

  const effectiveTendered = amountTendered ? Number(amountTendered) : Number(serverTotals?.grandTotal || 0);
  const change = serverTotals && paymentMethod === 'CASH' ? Math.max(0, effectiveTendered - serverTotals.grandTotal) : 0;

  return (
    <Modal isOpen={isOpen} onClose={() => !isProcessing && onClose()} title="Complete Payment" maxWidth="3xl">
      {step === 'VALIDATING' || !serverTotals ? (
        <div className="py-12 flex flex-col items-center gap-3">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#0b1f3a]" />
          <p className="text-sm font-semibold text-slate-500">Verifying stock & totals...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Left: Bill Summary */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 flex flex-col justify-between">
            <div className="space-y-3 text-sm">
              <h3 className="font-bold text-slate-900">Invoice Summary</h3>
              <div className="flex justify-between text-slate-600">
                <span>Items ({serverTotals.totalItems})</span>
                <span className="font-bold tabular-nums">{formatLKR(serverTotals.subtotal)}</span>
              </div>
              {serverTotals.orderDiscount > 0 && (
                <div className="flex justify-between text-rose-600 font-semibold">
                  <span>Bill Discount</span>
                  <span className="tabular-nums">-{formatLKR(serverTotals.orderDiscount)}</span>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-[#0b1f3a] text-white p-4 mt-4">
              <div className="text-[10px] uppercase tracking-widest text-blue-200 font-bold">Total to Pay</div>
              <div className="text-3xl font-black tabular-nums mt-1">{formatLKR(serverTotals.grandTotal)}</div>
            </div>
          </div>

          {/* Right: Payment */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1">Customer</label>
              <div className="relative">
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full h-10 appearance-none px-3 pr-8 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-800"
                >
                  <option value="">Walk-in Customer</option>
                  {customers.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.phone ? `(${c.phone})` : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">Payment Method</label>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: 'CASH', label: 'Cash', icon: Banknote },
                  { id: 'CARD', label: 'Card', icon: CreditCard },
                  { id: 'BANK_TRANSFER', label: 'Bank', icon: Landmark },
                  { id: 'QR', label: 'QR Pay', icon: QrCode },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentMethod(m.id)}
                    className={`p-2.5 rounded-xl border flex items-center gap-2 text-xs font-bold transition-all cursor-pointer ${
                      paymentMethod === m.id
                        ? 'border-[#0b1f3a] bg-[#0b1f3a] text-white shadow-xs'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <m.icon size={16} />
                    <span>{m.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {paymentMethod === 'CASH' ? (
              <div className="space-y-2.5">
                <Input
                  label="Cash Received (LKR)"
                  type="number"
                  step="any"
                  value={amountTendered}
                  onChange={(e) => setAmountTendered(e.target.value)}
                  placeholder={serverTotals.grandTotal.toFixed(2)}
                  autoFocus
                  className="text-lg font-black text-right"
                />
                <div className="grid grid-cols-4 gap-1.5">
                  <Button variant="secondary" size="xs" onClick={() => setAmountTendered(serverTotals.grandTotal.toString())}>
                    Exact
                  </Button>
                  <Button variant="secondary" size="xs" onClick={() => setAmountTendered('1000')}>1,000</Button>
                  <Button variant="secondary" size="xs" onClick={() => setAmountTendered('2000')}>2,000</Button>
                  <Button variant="secondary" size="xs" onClick={() => setAmountTendered('5000')}>5,000</Button>
                </div>
                <div className="flex justify-between items-center p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                  <span className="font-bold text-emerald-900">Change Due</span>
                  <div className="flex items-center gap-2">
                    {effectiveTendered === serverTotals.grandTotal && <Badge variant="success">Exact</Badge>}
                    <span className="text-lg font-black text-emerald-800 tabular-nums">{formatLKR(change)}</span>
                  </div>
                </div>
              </div>
            ) : (
              <Input
                label="Transaction / Slip Reference"
                placeholder="Optional reference number"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
              />
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button variant="secondary" onClick={onClose} disabled={isProcessing}>Cancel</Button>
              <Button
                variant="success"
                size="lg"
                onClick={handleCheckout}
                isLoading={isProcessing}
                disabled={paymentMethod === 'CASH' && effectiveTendered < serverTotals.grandTotal}
              >
                Confirm & Print Bill
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};

import { useState, useEffect, useRef } from 'react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Printer, Download, Receipt, MessageCircle, X } from 'lucide-react';
import { WhatsAppShareModal } from './WhatsAppShareModal';
import { apiClient } from '../api/client';
import { db } from '../db/offlineDb';

interface ReceiptPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderId: string;
}

export function ReceiptPreviewModal({ isOpen, onClose, orderId }: ReceiptPreviewModalProps) {
  const [invoice, setInvoice] = useState<any>(null);
  const [rawReceipt, setRawReceipt] = useState<any>(null);
  const [isWhatsAppOpen, setIsWhatsAppOpen] = useState(false);
  const [storeInfo, setStoreInfo] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [paperSize, setPaperSize] = useState<'80mm' | '58mm'>('80mm');
  const receiptRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen || !orderId) return;
    const loadData = async () => {
      setIsLoading(true);
      let data: any = null;

      try {
        const res = await apiClient.get(`/orders/${orderId}/receipt`);
        data = res.data?.id ? res.data : res.data;
      } catch {}

      if (!data) {
        try {
          const allLocal = await db.localOrders.toArray();
          const match = allLocal.find(
            (l) => l.serverOrderId === orderId || l.clientTransactionId === orderId || l.tempOrderNumber === orderId
          );
          if (match?.snapshot) data = match.snapshot;
        } catch {}
      }

      if (data) {
        setRawReceipt(data);
        setStoreInfo({
          shopName: data.business?.name || 'SwiftPOS Supermarket',
          shopAddress: [data.business?.address, data.business?.city].filter(Boolean).join(', '),
          shopPhone: data.business?.phone || '',
          cashierName: data.cashier?.name || 'Cashier',
          customerName: data.customer?.name || null,
          thankYouMessage: data.business?.settings?.receiptThankYouMessage || 'Thank you for shopping with us!',
          footerMessage: data.business?.settings?.receiptFooterMessage || '',
        });

        const payment = data.payments?.[0] || null;
        const grandTotal = Number(data.grandTotal || 0);
        const amountReceived = payment?.cashTendered != null
          ? Number(payment.cashTendered)
          : Number(payment?.amount ?? data.cashTendered ?? grandTotal);
        const changeGiven = payment?.changeGiven != null
          ? Number(payment.changeGiven)
          : Math.max(0, amountReceived - grandTotal);

        setInvoice({
          invoiceNumber: data.orderNumber,
          createdAt: data.completedAt || data.createdAt,
          paymentMethod: payment?.method || data.paymentMethod || 'CASH',
          status: payment?.status || data.paymentStatus || 'PAID',
          items: (data.items || []).map((i: any) => {
            const qty = Number(i.quantity) || 1;
            const price = Number(i.unitPrice ?? i.price ?? 0);
            const disc = Number(i.lineDiscount ?? i.discount ?? 0);
            const fallback = Math.max(0, qty * price - disc);
            const finalTotal = Number(i.lineTotal ?? i.finalTotal ?? i.netLineTotal ?? i.subtotal ?? fallback);
            return {
              id: i.id || i.productId || Math.random().toString(36),
              productName: i.productName || i.name || 'Product',
              code: i.sku || i.barcode || '',
              unit: i.unit || '',
              discount: disc,
              quantity: qty,
              unitPrice: price,
              finalTotal: isNaN(finalTotal) ? fallback : finalTotal,
            };
          }),
          subtotal: isNaN(Number(data.subtotal)) ? grandTotal : Number(data.subtotal),
          totalDiscount: Number(data.discountTotal || data.orderDiscount || 0),
          grandTotal,
          amountReceived,
          balance: changeGiven,
        });
      }
      setIsLoading(false);
    };
    loadData();
  }, [isOpen, orderId]);

  if (!isOpen) return null;
  if (isLoading) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center">
        <div className="bg-white px-6 py-4 rounded-2xl shadow-xl font-bold text-slate-800">Loading receipt...</div>
      </div>
    );
  }
  if (!invoice) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center">
        <div className="bg-white px-6 py-4 rounded-2xl shadow-xl text-slate-800 flex items-center gap-3">
          <span>Receipt not found.</span>
          <button onClick={onClose} className="text-blue-600 font-bold">Close</button>
        </div>
      </div>
    );
  }

  const handleOpenWhatsApp = async () => {
    try {
      if (receiptRef.current) {
        const canvas = await html2canvas(receiptRef.current, { scale: 2, useCORS: true, backgroundColor: '#ffffff' });
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (blob) setRawReceipt((prev: any) => ({ ...prev, imageBlob: blob }));
      }
    } catch {}
    setIsWhatsAppOpen(true);
  };

  const generatePDF = () => {
    const width = paperSize === '80mm' ? 80 : 58;
    const margin = width === 80 ? 4 : 2;
    const center = width / 2;
    const doc = new jsPDF({ format: [width, 200], unit: 'mm' });

    doc.setFontSize(width === 80 ? 12 : 10);
    doc.setFont('helvetica', 'bold');
    doc.text(storeInfo.shopName, center, 10, { align: 'center' });
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');
    doc.text(storeInfo.shopAddress, center, 15, { align: 'center' });
    if (storeInfo.shopPhone) doc.text(`Tel: ${storeInfo.shopPhone}`, center, 19, { align: 'center' });

    doc.text(`Inv: ${invoice.invoiceNumber}`, margin, 26);
    doc.text(`Cashier: ${storeInfo.cashierName}`, margin, 30);
    doc.text(`Date: ${new Date(invoice.createdAt).toLocaleString()}`, margin, 34);

    autoTable(doc, {
      startY: 38,
      margin: { left: margin, right: margin },
      head: [['Item', 'Qty', 'Price', 'Total']],
      body: invoice.items.map((it: any) => [
        it.productName,
        String(it.quantity),
        it.unitPrice.toFixed(2),
        it.finalTotal.toFixed(2),
      ]),
      theme: 'plain',
      styles: { fontSize: 7, cellPadding: 1 },
    });

    const y = (doc as any).lastAutoTable.finalY + 5;
    doc.setFont('helvetica', 'bold');
    doc.text(`GRAND TOTAL: Rs. ${invoice.grandTotal.toFixed(2)}`, margin, y);
    doc.save(`Receipt_${invoice.invoiceNumber}.pdf`);
  };

  const previewWidthClass = paperSize === '80mm' ? 'w-[310px]' : 'w-[225px]';

  return (
    <>
      <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/55 backdrop-blur-xs flex justify-center p-4 thermal-print-wrapper">
        <div className="flex flex-col h-fit my-auto items-center thermal-print-wrapper">
          {/* Toolbar */}
          <div className="bg-white rounded-2xl shadow-xl p-3 border border-slate-200 flex flex-wrap justify-between items-center gap-2 print:hidden w-full max-w-xl mb-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-zinc-900" /> Invoice Receipt
            </h2>
            <div className="flex items-center gap-1.5 flex-wrap">
              <select
                value={paperSize}
                onChange={(e) => setPaperSize(e.target.value as '80mm' | '58mm')}
                className="bg-slate-100 border border-slate-200 rounded-lg text-xs font-bold px-2 py-1.5"
              >
                <option value="80mm">80mm Roll</option>
                <option value="58mm">58mm Roll</option>
              </select>
              <button
                type="button"
                onClick={handleOpenWhatsApp}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg flex items-center gap-1 text-xs font-bold cursor-pointer"
              >
                <MessageCircle size={14} /> WhatsApp
              </button>
              <button
                type="button"
                onClick={generatePDF}
                className="bg-rose-600 hover:bg-rose-700 text-white px-3 py-1.5 rounded-lg flex items-center gap-1 text-xs font-bold cursor-pointer"
              >
                <Download size={14} /> PDF
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="bg-zinc-900 hover:bg-zinc-800 text-white px-3 py-1.5 rounded-lg flex items-center gap-1 text-xs font-semibold cursor-pointer"
              >
                <Printer size={14} /> Print
              </button>
              <button
                type="button"
                onClick={onClose}
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 p-1.5 rounded-lg cursor-pointer"
                aria-label="Close receipt"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Thermal Receipt Paper */}
          <div
            ref={receiptRef}
            className={`bg-white shadow-2xl print:shadow-none text-black mx-auto ${previewWidthClass}`}
            style={{ fontFamily: "'Courier New', Courier, monospace", fontSize: paperSize === '80mm' ? '11px' : '9px' }}
          >
            <div style={{ padding: '4mm' }}>
              <div style={{ textAlign: 'center', marginBottom: '3mm', borderBottom: '1px dashed #000', paddingBottom: '2mm' }}>
                <div style={{ fontWeight: 'bold', textTransform: 'uppercase', fontSize: paperSize === '80mm' ? '14px' : '12px' }}>
                  {storeInfo.shopName}
                </div>
                <div>{storeInfo.shopAddress}</div>
                {storeInfo.shopPhone && <div>Tel: {storeInfo.shopPhone}</div>}
              </div>

              <div style={{ borderBottom: '1px dashed #000', paddingBottom: '2mm', marginBottom: '2mm', lineHeight: 1.45 }}>
                <div>Inv: <strong>{invoice.invoiceNumber}</strong></div>
                <div>Cashier: {storeInfo.cashierName}</div>
                {storeInfo.customerName && <div>Customer: {storeInfo.customerName}</div>}
                <div>Date: {new Date(invoice.createdAt).toLocaleDateString()} {new Date(invoice.createdAt).toLocaleTimeString()}</div>
              </div>

              <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed', marginBottom: '2mm' }}>
                <colgroup>
                  <col style={{ width: '46%' }} />
                  <col style={{ width: '14%' }} />
                  <col style={{ width: '20%' }} />
                  <col style={{ width: '20%' }} />
                </colgroup>
                <thead>
                  <tr style={{ borderBottom: '1px dashed #000' }}>
                    <th style={{ textAlign: 'left', paddingBottom: '2px' }}>Item</th>
                    <th style={{ textAlign: 'center', paddingBottom: '2px' }}>Qty</th>
                    <th style={{ textAlign: 'right', paddingBottom: '2px' }}>Price</th>
                    <th style={{ textAlign: 'right', paddingBottom: '2px' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.items.map((item: any) => (
                    <tr key={item.id} style={{ borderBottom: '1px solid #f0f0f0' }}>
                      <td style={{ padding: '2px 2px 2px 0', verticalAlign: 'top', wordBreak: 'break-word' }}>
                        <div style={{ fontWeight: 'bold' }}>{item.productName}</div>
                        {item.discount > 0 && <div style={{ fontSize: '9px' }}>Disc: -Rs.{item.discount.toFixed(2)}</div>}
                      </td>
                      <td style={{ textAlign: 'center', verticalAlign: 'top', padding: '2px 0' }}>{item.quantity}</td>
                      <td style={{ textAlign: 'right', verticalAlign: 'top', padding: '2px 0' }}>{item.unitPrice.toFixed(2)}</td>
                      <td style={{ textAlign: 'right', verticalAlign: 'top', padding: '2px 0', fontWeight: 'bold' }}>{item.finalTotal.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{ borderTop: '1px dashed #000', paddingTop: '2mm', lineHeight: 1.55 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Subtotal:</span>
                  <span>Rs. {invoice.subtotal.toFixed(2)}</span>
                </div>
                {invoice.totalDiscount > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Total Discount:</span>
                    <span>- Rs. {invoice.totalDiscount.toFixed(2)}</span>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '12px', borderTop: '1px solid #ccc', paddingTop: '2px', marginTop: '2px' }}>
                  <span>GRAND TOTAL:</span>
                  <span>Rs. {invoice.grandTotal.toFixed(2)}</span>
                </div>
              </div>

              <div style={{ borderTop: '1px dashed #000', paddingTop: '2mm', marginTop: '2mm', lineHeight: 1.5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Payment:</span>
                  <strong>{invoice.paymentMethod} ({invoice.status})</strong>
                </div>
                {invoice.paymentMethod === 'CASH' && (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>Cash Tendered:</span>
                      <span>Rs. {invoice.amountReceived.toFixed(2)}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                      <span>Change Due:</span>
                      <span>Rs. {invoice.balance.toFixed(2)}</span>
                    </div>
                  </>
                )}
              </div>

              <div style={{ textAlign: 'center', marginTop: '4mm', paddingTop: '2mm', borderTop: '1px dashed #000' }}>
                <p style={{ fontWeight: 'bold' }}>{storeInfo.thankYouMessage}</p>
                {storeInfo.footerMessage && <p style={{ fontSize: '9px', marginTop: '2px' }}>{storeInfo.footerMessage}</p>}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mounted OUTSIDE CASH-only block so ALL payment methods can send WhatsApp receipts */}
      <WhatsAppShareModal isOpen={isWhatsAppOpen} onClose={() => setIsWhatsAppOpen(false)} receiptData={rawReceipt} />
    </>
  );
}

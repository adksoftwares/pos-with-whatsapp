import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import {
  BarChart3, Receipt, CreditCard, Package, Wallet,
  List, AlertTriangle, Clock, Activity, Truck, FileText, ArrowLeft
} from 'lucide-react';
import { SalesSummaryReport } from './components/SalesSummaryReport';
import { ProductSalesReports } from './components/ProductSalesReports';
import { PaymentMethodsReport } from './components/PaymentMethodsReport';

export const ReportsDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [activeReportId, setActiveReportId] = useState<string | null>(null);

  const reportSections = [
    {
      title: '1. Sales & Revenue',
      description: 'Track turnover, discounts & payment splits',
      reports: [
        { id: 'sales_summary', title: 'Sales Summary & Cashflow', desc: 'Net sales, discounts & expenses', icon: BarChart3, component: SalesSummaryReport },
        { id: 'payment_methods', title: 'Payment Methods', desc: 'Cash, Card, Bank Transfer & QR breakdown', icon: CreditCard, component: PaymentMethodsReport },
        { id: 'product_sales', title: 'Product-wise Revenue', desc: 'Top-selling SKUs & estimated margin', icon: Package, component: ProductSalesReports },
        { id: 'invoice_sales', title: 'Invoice / Bill History', desc: 'Inspect individual customer bills', icon: Receipt, link: '/sales' },
      ],
    },
    {
      title: '2. Inventory & Expiry',
      description: 'Stock valuation, movements & alerts',
      reports: [
        { id: 'stock_value', title: 'Stock Valuation', desc: 'Total retail & cost inventory value', icon: Wallet, link: '/products' },
        { id: 'expiring_products', title: 'Expiring Products', desc: 'Items expiring within 30 days', icon: Clock, link: '/products?filter=expiring' },
        { id: 'out_of_stock', title: 'Product Catalog', desc: 'Full stock count & thresholds', icon: List, link: '/products' },
        { id: 'stock_ledger', title: 'Stock Movement Ledger', desc: 'Sales, GRN purchases & adjustments', icon: Activity, link: '/inventory-ledger' },
      ],
    },
    {
      title: '3. Operations & Costs',
      description: 'Purchases, expenses, shifts & returns',
      reports: [
        { id: 'purchase_summary', title: 'Purchase Invoices (GRN)', desc: 'Supplier restocking receipts', icon: Truck, link: '/purchases' },
        { id: 'expenses_report', title: 'Operating Expenses', desc: 'Store electricity, rent & bills', icon: FileText, link: '/expenses' },
        { id: 'returns_report', title: 'Sales Returns', desc: 'Refunded invoices & restocks', icon: AlertTriangle, link: '/returns' },
      ],
    },
  ];

  let activeReport: any = null;
  for (const s of reportSections) {
    const found = s.reports.find((r) => r.id === activeReportId);
    if (found) {
      activeReport = found;
      break;
    }
  }

  if (activeReport && activeReport.component) {
    const ActiveComp = activeReport.component;
    return (
      <div className="space-y-5 pb-10">
        <div className="flex items-center gap-3">
          <Button variant="secondary" size="sm" onClick={() => setActiveReportId(null)}>
            <ArrowLeft size={15} /> Back to Reports
          </Button>
          <h1 className="text-xl font-black text-slate-900">{activeReport.title}</h1>
        </div>
        <ActiveComp />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      <PageHeader title="Analytics & Reports" subtitle="Real-time retail revenue, product performance & inventory audits" />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {reportSections.map((section, idx) => (
          <div key={idx} className="space-y-3">
            <div className="pb-2 border-b border-slate-200">
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">{section.title}</h2>
              <p className="text-xs text-slate-500 mt-0.5">{section.description}</p>
            </div>
            <div className="space-y-2.5">
              {section.reports.map((report) => {
                const Icon = report.icon;
                return (
                  <Card
                    key={report.id}
                    className="cursor-pointer hover:border-blue-400 hover:shadow-sm transition-all"
                    onClick={() => (report.link ? navigate(report.link) : setActiveReportId(report.id))}
                  >
                    <CardContent className="p-4 flex items-start gap-3.5">
                      <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#12315c] flex items-center justify-center shrink-0">
                        <Icon size={18} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-sm text-slate-900">{report.title}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">{report.desc}</p>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

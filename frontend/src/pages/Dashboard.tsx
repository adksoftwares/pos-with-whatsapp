import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { PageHeader, StatCard } from '../components/ui/PageHeader';
import { LoadingState } from '../components/ui/LoadingState';
import { Package, ShoppingCart, TrendingUp, AlertTriangle, ArrowRight, Activity, Plus, Receipt, Clock } from 'lucide-react';
import { apiClient } from '../api/client';
import { formatLKR } from '../utils/currency';
import { useAuth } from '../state/AuthContext';
import { ReceiptPreviewModal } from '../components/ReceiptPreviewModal';

export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { activeRole } = useAuth();

  const [summary, setSummary] = useState<any>(null);
  const [recentSales, setRecentSales] = useState<any[]>([]);
  const [lowStock, setLowStock] = useState<{ outOfStock: any[]; lowStock: any[] }>({ outOfStock: [], lowStock: [] });
  const [trend, setTrend] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [receiptOrderId, setReceiptOrderId] = useState<string | null>(null);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    setIsLoading(true);
    try {
      const [sumRes, recentRes, stockRes, trendRes] = await Promise.all([
        apiClient.get('/dashboard/summary'),
        apiClient.get('/dashboard/recent-sales'),
        apiClient.get('/dashboard/low-stock'),
        apiClient.get('/reports/sales-by-date').catch(() => ({ data: [] })),
      ]);

      setSummary(sumRes.data);
      setRecentSales(Array.isArray(recentRes.data) ? recentRes.data : []);
      setLowStock(stockRes.data || { outOfStock: [], lowStock: [] });
      setTrend(Array.isArray(trendRes.data) ? trendRes.data : []);
    } catch {
      setSummary({
        todaySales: 0,
        todayOrders: 0,
        todayItemsSold: 0,
        averageOrderValue: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
        expiringSoonCount: 0,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const isManagerOrAbove = ['OWNER', 'ADMIN', 'MANAGER'].includes(activeRole || '');
  const maxTrendSale = Math.max(1000, ...trend.map((t) => Number(t.sales || 0)));

  if (isLoading) return <LoadingState text="Loading store overview..." />;
  if (!summary) return null;

  return (
    <div className="space-y-6 pb-10">
      {receiptOrderId && (
        <ReceiptPreviewModal isOpen={!!receiptOrderId} onClose={() => setReceiptOrderId(null)} orderId={receiptOrderId} />
      )}

      <PageHeader
        title="Store Overview"
        subtitle="Live retail counter activity, revenue & stock health"
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => navigate('/products')}>
              <Package size={15} /> Inventory
            </Button>
            {isManagerOrAbove && (
              <Button variant="secondary" size="sm" onClick={() => navigate('/reports')}>
                Analytics
              </Button>
            )}
            <Button variant="success" size="sm" onClick={() => navigate('/pos')}>
              <Plus size={15} /> Open Billing Counter
            </Button>
          </>
        }
      />

      {/* 4 Primary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Today's Revenue"
          value={formatLKR(summary.todaySales)}
          sublabel={`${summary.todayOrders} completed bills`}
          icon={<TrendingUp size={19} />}
          tone="emerald"
        />
        <StatCard
          label="Orders Today"
          value={summary.todayOrders}
          sublabel="Invoices processed"
          icon={<ShoppingCart size={19} />}
          tone="blue"
        />
        <StatCard
          label="Items Sold"
          value={summary.todayItemsSold}
          sublabel="Total units / kg checked out"
          icon={<Package size={19} />}
          tone="purple"
        />
        <StatCard
          label="Avg Bill Value"
          value={formatLKR(summary.averageOrderValue)}
          sublabel="Per customer basket"
          icon={<Activity size={19} />}
          tone="amber"
        />
      </div>

      {/* Main Split: Recent Invoices & Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Recent Sales */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent Invoices</CardTitle>
            <Button variant="ghost" size="xs" onClick={() => navigate('/sales')}>
              View All <ArrowRight size={13} />
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {recentSales.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm">
                No sales completed yet today. Open the POS counter to make your first sale!
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentSales.map((order: any) => (
                  <div
                    key={order.id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900">{order.orderNumber}</span>
                        <Badge variant={order.status === 'COMPLETED' ? 'success' : 'danger'}>{order.status}</Badge>
                        <Badge variant="info">{order.paymentMethod}</Badge>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                        <span>{order.customerName || 'Walk-in'}</span>
                        <span>• {order.itemCount} items</span>
                        <span>• {new Date(order.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-black text-sm text-slate-900 tabular-nums">{formatLKR(order.grandTotal)}</span>
                      <Button variant="secondary" size="xs" onClick={() => setReceiptOrderId(order.id)}>
                        <Receipt size={13} /> Receipt
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Stock & Expiry Watchlist */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle size={16} className="text-amber-500" /> Stock Alerts
              </CardTitle>
              <Badge variant={(lowStock.outOfStock?.length || 0) > 0 ? 'danger' : 'warning'}>
                {(lowStock.outOfStock?.length || 0) + (lowStock.lowStock?.length || 0)}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {[...(lowStock.outOfStock || []), ...(lowStock.lowStock || [])].slice(0, 6).map((item: any) => (
                <div key={item.id} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                  <span className="font-semibold text-slate-800 truncate pr-2">{item.name}</span>
                  <Badge variant={Number(item.stockQuantity) <= 0 ? 'danger' : 'warning'}>
                    {item.stockQuantity} {item.unit}
                  </Badge>
                </div>
              ))}
              {(lowStock.outOfStock?.length || 0) + (lowStock.lowStock?.length || 0) === 0 && (
                <p className="text-xs text-emerald-700 bg-emerald-50 p-3 rounded-xl font-semibold text-center">
                  All products have healthy stock levels!
                </p>
              )}
              {summary.expiringSoonCount > 0 && (
                <button
                  type="button"
                  onClick={() => navigate('/products?filter=expiring')}
                  className="w-full p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-center justify-between hover:bg-amber-100 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5"><Clock size={14} /> Expiring Within 30 Days</span>
                  <span>{summary.expiringSoonCount} items →</span>
                </button>
              )}
            </CardContent>
          </Card>

          {/* Compact Sales Trend */}
          <Card>
            <CardHeader>
              <CardTitle>Daily Sales Trend</CardTitle>
            </CardHeader>
            <CardContent>
              {trend.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">Complete orders to view revenue bars.</p>
              ) : (
                <div className="space-y-2">
                  {trend.slice(-5).map((day: any) => (
                    <div key={day.date} className="space-y-1">
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span className="text-slate-500">{day.date}</span>
                        <span className="text-slate-900 tabular-nums">{formatLKR(day.sales)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-[#12315c] rounded-full"
                          style={{ width: `${Math.min(100, Math.round((Number(day.sales) / maxTrendSale) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

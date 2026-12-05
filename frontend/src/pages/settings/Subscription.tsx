import React, { useEffect, useState } from 'react';
import { Crown, CheckCircle2, AlertCircle, Clock, Check, Sparkles } from 'lucide-react';
import { DateTime } from 'luxon';
import toast from 'react-hot-toast';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { LoadingState } from '../../components/ui/LoadingState';
import { useSubscription } from '../../state/SubscriptionContext';
import { apiClient } from '../../api/client';

const PLAN_FEATURES: Record<string, string[]> = {
  FREE: [
    'Up to 250 active SKUs',
    'Barcode & weighted kg billing',
    '58mm / 80mm thermal & PDF receipts',
    '1 Cashier / Owner login',
  ],
  BASIC: [
    'Up to 1,500 active SKUs',
    '1-Click WhatsApp digital bills',
    'Expiry alerts & customer loyalty',
    'Up to 3 team accounts',
  ],
  PRO: [
    'Up to 10,000 active SKUs',
    'Supplier GRN purchases & stock ledger',
    'Profit, margin & category analytics',
    'Up to 15 team accounts',
  ],
  ENTERPRISE: [
    'Up to 100,000 active SKUs',
    'Unlimited cashiers & managers',
    'Full cashier shift drawer auditing',
    'Priority cloud backup & SLA support',
  ],
};

export const SubscriptionPage: React.FC = () => {
  const { subscription, isLoading, refresh } = useSubscription();
  const [plans, setPlans] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [switchingCode, setSwitchingCode] = useState<string | null>(null);

  const loadBillingData = async () => {
    setLoadingPlans(true);
    try {
      const [plansRes, histRes] = await Promise.all([
        apiClient.get('/subscription/plans'),
        apiClient.get('/subscription/history'),
      ]);
      setPlans(Array.isArray(plansRes.data) ? plansRes.data : []);
      setHistory(Array.isArray(histRes.data) ? histRes.data : []);
    } catch {
      toast.error('Failed to load subscription plans');
    } finally {
      setLoadingPlans(false);
    }
  };

  useEffect(() => {
    loadBillingData();
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectPlan = async (plan: any) => {
    setSwitchingCode(plan.code);
    try {
      await apiClient.post('/subscription/change-plan', { planCode: plan.code });
      await Promise.all([refresh(), loadBillingData()]);
      toast.success(`Switched to ${plan.name}`);
    } catch (err: any) {
      toast.error(err.message || 'Unable to change subscription plan');
    } finally {
      setSwitchingCode(null);
    }
  };

  if ((isLoading && !subscription) || (loadingPlans && plans.length === 0)) {
    return <LoadingState text="Loading subscription plans..." />;
  }

  const sub = subscription!;
  const usagePct = sub.productLimit > 0 ? Math.min(100, Math.round((sub.productCount / sub.productLimit) * 100)) : 0;
  const usageColor = usagePct >= 95 ? 'bg-rose-600' : usagePct >= 75 ? 'bg-amber-500' : 'bg-zinc-900';

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        title="Plans & Subscription"
        subtitle="Start on Free Starter or upgrade across Retail Basic, Supermarket Pro, and Enterprise Chain."
      />

      {/* Current Subscription Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-zinc-100 text-zinc-900 flex items-center justify-center shrink-0">
                <Crown size={17} />
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Current Plan</p>
                <p className="text-base font-semibold text-zinc-950">{sub.planName}</p>
              </div>
            </div>
            <Badge variant={sub.planCode === 'FREE' ? 'neutral' : 'success'}>{sub.planCode}</Badge>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-zinc-100 flex items-center justify-center shrink-0">
              {sub.isExpired ? (
                <AlertCircle size={17} className="text-rose-600" />
              ) : (
                <CheckCircle2 size={17} className="text-emerald-600" />
              )}
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Billing Status</p>
              <p className="text-base font-semibold text-zinc-950">
                {sub.isExpired ? 'Expired' : sub.status}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-zinc-100 text-zinc-700 flex items-center justify-center shrink-0">
              <Clock size={17} />
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Renewal Date</p>
              <p className="text-base font-semibold text-zinc-950 tabular-nums">
                {sub.expiresAt ? DateTime.fromISO(sub.expiresAt).toFormat('dd MMM yyyy') : 'Lifetime Free'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* SKU Usage Bar */}
      <Card>
        <CardContent className="p-4 space-y-2.5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-zinc-700">Active Product Catalog Usage</span>
            <span className="font-semibold text-zinc-950 tabular-nums">
              {sub.productCount.toLocaleString()} / {sub.productLimit.toLocaleString()} SKUs ({usagePct}%)
            </span>
          </div>
          <div className="w-full bg-zinc-100 rounded-full h-2 overflow-hidden">
            <div className={`h-full rounded-full transition-all ${usageColor}`} style={{ width: `${usagePct}%` }} />
          </div>
          {sub.productCount >= sub.productLimit && (
            <p className="text-xs font-medium text-rose-600">
              Catalog SKU limit reached. Select a higher plan below to unlock more inventory items.
            </p>
          )}
        </CardContent>
      </Card>

      {/* 1 Free + 3 Paid Plans Grid */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-900">Available Subscription Plans ({plans.length})</h2>
          <span className="text-xs text-zinc-500">All prices in LKR · instant cloud activation</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {plans.map((plan) => {
            const isCurrent = sub.planCode === plan.code && !sub.isExpired;
            const isRecommended = plan.code === 'PRO';
            const features = PLAN_FEATURES[plan.code] || [
              `Up to ${Number(plan.productLimit).toLocaleString()} active SKUs`,
            ];

            return (
              <div
                key={plan.id}
                className={`rounded-xl border bg-white p-5 flex flex-col justify-between transition-all ${
                  isCurrent
                    ? 'border-zinc-950 ring-1 ring-zinc-950'
                    : isRecommended
                      ? 'border-zinc-400 shadow-xs'
                      : 'border-zinc-200'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-zinc-500">
                        {plan.code === 'FREE' ? 'Free Tier' : `Paid Tier`}
                      </span>
                      <h3 className="text-base font-semibold text-zinc-950 mt-0.5">{plan.name}</h3>
                    </div>
                    {isCurrent ? (
                      <Badge variant="success">Active</Badge>
                    ) : isRecommended ? (
                      <Badge variant="default" className="bg-zinc-950 text-white border-zinc-950">
                        <Sparkles size={10} className="mr-1" /> Popular
                      </Badge>
                    ) : null}
                  </div>

                  <div>
                    <div className="text-2xl font-semibold text-zinc-950 tabular-nums tracking-tight">
                      {Number(plan.price) === 0 ? 'LKR 0' : `LKR ${Number(plan.price).toLocaleString()}`}
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {plan.billingDays ? `per ${plan.billingDays} days` : 'Free forever · no card required'}
                    </p>
                  </div>

                  <p className="text-xs text-zinc-600 leading-relaxed min-h-[42px]">{plan.description}</p>

                  <ul className="space-y-2 pt-2 border-t border-zinc-100">
                    {features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-zinc-700">
                        <Check size={14} className="text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-5">
                  <Button
                    type="button"
                    variant={isCurrent ? 'secondary' : isRecommended ? 'primary' : 'secondary'}
                    className="w-full"
                    disabled={isCurrent || switchingCode !== null}
                    isLoading={switchingCode === plan.code}
                    onClick={() => handleSelectPlan(plan)}
                  >
                    {isCurrent
                      ? 'Current Plan'
                      : plan.code === 'FREE'
                        ? 'Switch to Free'
                        : `Choose ${plan.name}`}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Billing & Plan Activity History */}
      {history.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Subscription History</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-zinc-100">
            {history.slice(0, 8).map((event) => (
              <div key={event.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <p className="font-medium text-zinc-900">{event.reason || event.eventType.replace(/_/g, ' ')}</p>
                  {event.performedBy?.name && (
                    <p className="text-xs text-zinc-500">Updated by {event.performedBy.name}</p>
                  )}
                </div>
                <span className="text-xs text-zinc-400 tabular-nums shrink-0 ml-4">
                  {DateTime.fromISO(event.createdAt).toFormat('dd MMM yyyy, HH:mm')}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
};

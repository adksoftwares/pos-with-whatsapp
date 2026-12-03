import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { LoadingState } from '../components/ui/LoadingState';
import { useAuth } from '../state/AuthContext';
import { apiClient } from '../api/client';
import toast from 'react-hot-toast';
import { getLanguage, setLanguage, supportedLanguages, type Language } from '../utils/i18n';

export const Settings = () => {
  const navigate = useNavigate();
  const { activeBusiness } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [language, setSelectedLanguage] = useState<Language>(getLanguage());

  const [businessForm, setBusinessForm] = useState({
    name: '',
    businessType: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    country: 'Sri Lanka',
    currency: 'LKR',
    timezone: 'Asia/Colombo',
  });

  const [settingsForm, setSettingsForm] = useState({
    receiptPaperWidth: '80mm',
    receiptShowLogo: true,
    receiptShowPhone: true,
    receiptShowEmail: false,
    receiptShowAddress: true,
    receiptShowCustomer: true,
    receiptShowSku: false,
    receiptFooterMessage: '',
    receiptThankYouMessage: 'Thank you for shopping at ADK Supermarket!',
    posAutoPrint: false,
    whatsappEnabled: true,
    whatsappMessageTemplate: 'Hello {business_name} customer, your bill for {date} is {total}. Thank you!',
  });

  useEffect(() => {
    if (!activeBusiness) return;
    const fetchSettings = async () => {
      try {
        setIsFetching(true);
        const res = await apiClient.get('/settings');
        const s = res.data;
        const b = s.business || activeBusiness;

        setBusinessForm({
          name: b.name || '',
          businessType: b.businessType || 'Supermarket / Grocery',
          phone: b.phone || '',
          email: b.email || '',
          address: b.address || '',
          city: b.city || '',
          country: b.country || 'Sri Lanka',
          currency: b.currency || 'LKR',
          timezone: b.timezone || 'Asia/Colombo',
        });

        setSettingsForm({
          receiptPaperWidth: s.receiptPaperWidth || '80mm',
          receiptShowLogo: s.receiptShowLogo ?? true,
          receiptShowPhone: s.receiptShowPhone ?? true,
          receiptShowEmail: s.receiptShowEmail ?? false,
          receiptShowAddress: s.receiptShowAddress ?? true,
          receiptShowCustomer: s.receiptShowCustomer ?? true,
          receiptShowSku: s.receiptShowSku ?? false,
          receiptFooterMessage: s.receiptFooterMessage || '',
          receiptThankYouMessage: s.receiptThankYouMessage || 'Thank you for shopping with us!',
          posAutoPrint: s.posAutoPrint ?? false,
          whatsappEnabled: s.whatsappEnabled ?? true,
          whatsappMessageTemplate: s.whatsappMessageTemplate || 'Hello {business_name} customer, your bill is {total}.',
        });
      } catch {
        toast.error('Failed to load settings');
      } finally {
        setIsFetching(false);
      }
    };
    fetchSettings();
  }, [activeBusiness]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await apiClient.patch('/settings', { ...settingsForm, businessProfile: businessForm });
      toast.success('Store settings saved!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save settings');
    } finally {
      setIsLoading(false);
    }
  };

  if (isFetching) return <LoadingState text="Loading store settings..." />;

  return (
    <div className="space-y-5 pb-10">
      <PageHeader title="Store Settings" subtitle="Configure store details, thermal receipts & WhatsApp bill sharing" />

      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card>
          <CardHeader><CardTitle>Store Profile</CardTitle></CardHeader>
          <CardContent className="space-y-3.5">
            <Input label="Store Name" value={businessForm.name} onChange={(e) => setBusinessForm({ ...businessForm, name: e.target.value })} required />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="Phone" value={businessForm.phone} onChange={(e) => setBusinessForm({ ...businessForm, phone: e.target.value })} />
              <Input label="Email" type="email" value={businessForm.email} onChange={(e) => setBusinessForm({ ...businessForm, email: e.target.value })} />
            </div>
            <Input label="Street Address" value={businessForm.address} onChange={(e) => setBusinessForm({ ...businessForm, address: e.target.value })} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="City" value={businessForm.city} onChange={(e) => setBusinessForm({ ...businessForm, city: e.target.value })} />
              <Select label="Currency" options={[{ value: 'LKR', label: 'Sri Lankan Rupee (LKR)' }]} value={businessForm.currency} onChange={(e) => setBusinessForm({ ...businessForm, currency: e.target.value })} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Thermal Receipt & Printer</CardTitle></CardHeader>
          <CardContent className="space-y-3.5">
            <Select
              label="Default Thermal Paper Width"
              options={[
                { value: '80mm', label: '80mm Thermal Roll' },
                { value: '58mm', label: '58mm Compact Thermal' },
              ]}
              value={settingsForm.receiptPaperWidth}
              onChange={(e) => setSettingsForm({ ...settingsForm, receiptPaperWidth: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settingsForm.posAutoPrint} onChange={(e) => setSettingsForm({ ...settingsForm, posAutoPrint: e.target.checked })} />
                Auto-print after sale
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settingsForm.receiptShowPhone} onChange={(e) => setSettingsForm({ ...settingsForm, receiptShowPhone: e.target.checked })} />
                Show Store Phone
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settingsForm.receiptShowAddress} onChange={(e) => setSettingsForm({ ...settingsForm, receiptShowAddress: e.target.checked })} />
                Show Address
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settingsForm.receiptShowCustomer} onChange={(e) => setSettingsForm({ ...settingsForm, receiptShowCustomer: e.target.checked })} />
                Show Customer
              </label>
            </div>
            <Input label="Thank You Message" value={settingsForm.receiptThankYouMessage} onChange={(e) => setSettingsForm({ ...settingsForm, receiptThankYouMessage: e.target.value })} />
            <Input label="Receipt Footer Policy" value={settingsForm.receiptFooterMessage} onChange={(e) => setSettingsForm({ ...settingsForm, receiptFooterMessage: e.target.value })} />
            <Button variant="secondary" size="sm" type="button" onClick={() => navigate('/settings/printers')}>
              Manage Thermal Printers
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>WhatsApp Bill Integration</CardTitle></CardHeader>
          <CardContent className="space-y-3.5">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-800 cursor-pointer">
              <input type="checkbox" checked={settingsForm.whatsappEnabled} onChange={(e) => setSettingsForm({ ...settingsForm, whatsappEnabled: e.target.checked })} />
              Enable 1-Click WhatsApp Receipt Sending
            </label>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">Default Message Header</label>
              <textarea
                rows={3}
                value={settingsForm.whatsappMessageTemplate}
                onChange={(e) => setSettingsForm({ ...settingsForm, whatsappMessageTemplate: e.target.value })}
                className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-blue-600"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Language / மொழி / භාෂාව</CardTitle></CardHeader>
          <CardContent>
            <Select
              label="Interface Language"
              value={language}
              onChange={(e) => {
                const v = e.target.value as Language;
                setSelectedLanguage(v);
                setLanguage(v);
                toast.success('Language preference updated');
              }}
              options={supportedLanguages.map((l) => ({ value: l.value, label: l.label }))}
            />
          </CardContent>
        </Card>

        <div className="lg:col-span-2 flex justify-end">
          <Button type="submit" variant="success" size="lg" isLoading={isLoading}>
            Save All Settings
          </Button>
        </div>
      </form>
    </div>
  );
};

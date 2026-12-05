import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus, Users, Crown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { PageHeader } from '../components/ui/PageHeader';
import { LoadingState } from '../components/ui/LoadingState';
import { useAuth } from '../state/AuthContext';
import { apiClient } from '../api/client';
import toast from 'react-hot-toast';
import { getLanguage, setLanguage, supportedLanguages, type Language } from '../utils/i18n';

interface StaffMember {
  membershipId?: string;
  id?: string;
  userId?: string;
  role: string;
  name?: string;
  email?: string;
  status?: string;
  user?: {
    id: string;
    name: string;
    email: string;
    phone?: string;
  };
}

export const Settings = () => {
  const navigate = useNavigate();
  const { activeBusiness } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const [language, setSelectedLanguage] = useState<Language>(getLanguage());

  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [staffForm, setStaffForm] = useState({ name: '', email: '', password: '', role: 'CASHIER' });
  const [addingStaff, setAddingStaff] = useState(false);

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
    receiptThankYouMessage: 'Thank you for shopping with us!',
    posAutoPrint: false,
    whatsappEnabled: true,
    whatsappMessageTemplate: 'Hello {business_name} customer, your bill for {date} is {total}. Thank you!',
  });

  const loadSettingsAndStaff = async () => {
    try {
      setIsFetching(true);
      const [settingsRes, usersRes] = await Promise.allSettled([
        apiClient.get('/settings'),
        apiClient.get('/settings/users'),
      ]);

      if (settingsRes.status === 'fulfilled') {
        const s = settingsRes.value.data;
        const b = s.business || activeBusiness;
        setBusinessForm({
          name: b?.name || '',
          businessType: b?.businessType || 'Supermarket / Grocery',
          phone: b?.phone || '',
          email: b?.email || '',
          address: b?.address || '',
          city: b?.city || '',
          country: b?.country || 'Sri Lanka',
          currency: b?.currency || 'LKR',
          timezone: b?.timezone || 'Asia/Colombo',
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
      }

      if (usersRes.status === 'fulfilled' && Array.isArray(usersRes.value.data)) {
        setStaff(usersRes.value.data);
      }
    } catch {
      toast.error('Failed to load settings');
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    if (!activeBusiness) return;
    loadSettingsAndStaff();
  }, [activeBusiness]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      await apiClient.patch('/settings', { ...settingsForm, businessProfile: businessForm });
      toast.success('Store settings saved to cloud database');
    } catch (err: any) {
      toast.error(err.message || 'Failed to save settings');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffForm.name.trim() || !staffForm.email.trim() || staffForm.password.length < 6) {
      toast.error('Enter name, valid email, and password (6+ chars)');
      return;
    }
    setAddingStaff(true);
    try {
      await apiClient.post('/settings/users', staffForm);
      toast.success(`Added ${staffForm.name} as ${staffForm.role}`);
      setStaffForm({ name: '', email: '', password: '', role: 'CASHIER' });
      const res = await apiClient.get('/settings/users');
      setStaff(Array.isArray(res.data) ? res.data : []);
    } catch (err: any) {
      toast.error(err.message || 'Could not add staff member');
    } finally {
      setAddingStaff(false);
    }
  };

  if (isFetching) return <LoadingState text="Loading store settings..." />;

  return (
    <div className="space-y-5 pb-10">
      <PageHeader
        title="Store Settings"
        subtitle="Configure store profile, receipts, WhatsApp & staff access"
        actions={
          <Button variant="secondary" size="sm" onClick={() => navigate('/settings/subscription')}>
            <Crown size={14} /> Plans & Billing
          </Button>
        }
      />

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
            <div className="grid grid-cols-2 gap-2 text-xs font-medium text-zinc-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settingsForm.posAutoPrint} onChange={(e) => setSettingsForm({ ...settingsForm, posAutoPrint: e.target.checked })} className="accent-zinc-900" />
                Auto-print after sale
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settingsForm.receiptShowPhone} onChange={(e) => setSettingsForm({ ...settingsForm, receiptShowPhone: e.target.checked })} className="accent-zinc-900" />
                Show Store Phone
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settingsForm.receiptShowAddress} onChange={(e) => setSettingsForm({ ...settingsForm, receiptShowAddress: e.target.checked })} className="accent-zinc-900" />
                Show Address
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={settingsForm.receiptShowCustomer} onChange={(e) => setSettingsForm({ ...settingsForm, receiptShowCustomer: e.target.checked })} className="accent-zinc-900" />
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
            <label className="flex items-center gap-2 text-sm font-medium text-zinc-800 cursor-pointer">
              <input type="checkbox" checked={settingsForm.whatsappEnabled} onChange={(e) => setSettingsForm({ ...settingsForm, whatsappEnabled: e.target.checked })} className="accent-zinc-900" />
              Enable 1-Click WhatsApp Receipt Sending
            </label>
            <div>
              <label className="block text-xs font-medium text-zinc-600 mb-1.5">Default Message Template</label>
              <textarea
                rows={3}
                value={settingsForm.whatsappMessageTemplate}
                onChange={(e) => setSettingsForm({ ...settingsForm, whatsappMessageTemplate: e.target.value })}
                className="w-full rounded-lg border border-zinc-200 bg-white p-3 text-sm text-zinc-900 outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10"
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
          <Button type="submit" variant="primary" size="lg" isLoading={isLoading}>
            Save Store Settings
          </Button>
        </div>
      </form>

      {/* Staff Accounts Management */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Users size={16} /> Staff & Cashier Accounts ({staff.length})
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-2">
            {staff.map((m) => (
              <div key={m.membershipId || m.id || m.userId || m.email} className="flex items-center justify-between p-3 rounded-lg border border-zinc-200 bg-zinc-50">
                <div>
                  <div className="text-sm font-medium text-zinc-900">{m.name ?? m.user?.name ?? 'Staff'}</div>
                  <div className="text-xs text-zinc-500">{m.email ?? m.user?.email ?? ''}</div>
                </div>
                <Badge variant={m.role === 'OWNER' ? 'default' : m.role === 'MANAGER' ? 'info' : 'neutral'}>
                  {m.role}
                </Badge>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddStaff} className="space-y-3 p-4 rounded-lg border border-zinc-200 bg-white">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 flex items-center gap-1.5">
              <UserPlus size={14} /> Add Team Member
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Full Name"
                placeholder="e.g. Nimal Perera"
                value={staffForm.name}
                onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                required
              />
              <Select
                label="Role"
                value={staffForm.role}
                onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                options={[
                  { value: 'CASHIER', label: 'Cashier (Billing)' },
                  { value: 'MANAGER', label: 'Manager (Stock & Reports)' },
                ]}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Login Email"
                type="email"
                placeholder="cashier@store.lk"
                value={staffForm.email}
                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                required
              />
              <Input
                label="Password"
                type="password"
                placeholder="Min 6 characters"
                value={staffForm.password}
                onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                required
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="primary" size="sm" isLoading={addingStaff}>
                <UserPlus size={14} /> Create Staff Login
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};

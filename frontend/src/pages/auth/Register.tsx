import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../state/AuthContext';
import { apiClient } from '../../api/client';
import toast from 'react-hot-toast';
import { seedDemoDataToDexie } from '../../utils/offlineDemoSeed';

export const Register = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    businessName: '',
    phone: '',
    city: 'Batticaloa',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const res = await apiClient.post('/auth/register', form);
      login(res.data.token, res.data.user);
      const bId = res.data.user?.memberships?.[0]?.businessId;
      if (bId) await seedDemoDataToDexie(bId);
      toast.success('Store account created!');
      navigate('/pos', { replace: true });
    } catch (err: any) {
      toast.error(err.message || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-100 via-blue-50/40 to-emerald-50/40">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="text-center">
          <div className="w-12 h-12 bg-[#0b1f3a] rounded-2xl text-white font-black flex items-center justify-center mx-auto mb-2">
            POS
          </div>
          <h1 className="text-xl font-black text-slate-900">Register Your Store</h1>
          <p className="text-xs text-slate-500 mt-0.5">Start billing with Food City POS & WhatsApp receipts</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input label="Store / Supermarket Name" value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} placeholder="e.g. City Mart Batticaloa" required />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Owner Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Your full name" required />
            <Input label="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Batticaloa" />
          </div>
          <Input label="WhatsApp / Store Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+94 77 123 4567" />
          <Input label="Email Address" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="owner@store.lk" required />
          <Input label="Password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Min 6 characters" minLength={6} required />
          <Button type="submit" variant="success" size="lg" className="w-full" isLoading={isLoading}>
            Create Store & Launch POS
          </Button>
          <p className="text-center text-xs text-slate-500">
            Already registered?{' '}
            <Link to="/login" className="font-bold text-blue-600 hover:underline">Sign In</Link>
          </p>
        </form>
      </div>
    </div>
  );
};

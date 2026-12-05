import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { apiClient } from '../../api/client';
import toast from 'react-hot-toast';
import { Store, ArrowRight, Eye, EyeOff } from 'lucide-react';

export const Register = () => {
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    businessName: '',
    name: '',
    phone: '',
    city: '',
    email: '',
    password: '',
    seedStarterCatalog: true,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const cleanEmail = form.email.trim().toLowerCase();
      await apiClient.post('/auth/register', {
        ...form,
        email: cleanEmail,
      });
      localStorage.removeItem('token');
      localStorage.removeItem('cached_user');
      localStorage.removeItem('activeBusinessId');
      toast.success('Account created! Please sign in to continue.');
      navigate('/login', {
        replace: true,
        state: {
          registeredEmail: cleanEmail,
          justRegistered: true,
        },
      });
    } catch (err: any) {
      toast.error(err.message || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#fafafa]">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="w-11 h-11 bg-zinc-950 rounded-xl flex items-center justify-center text-white mx-auto shadow-xs">
            <Store size={20} />
          </div>
          <h1 className="text-xl font-semibold text-zinc-950 tracking-[-0.02em]">Create your store</h1>
          <p className="text-zinc-500 text-xs">Register your store account, then sign in to open POS</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-zinc-200 p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-3.5">
          <Input
            label="Store / Supermarket Name"
            value={form.businessName}
            onChange={(e) => setForm({ ...form, businessName: e.target.value })}
            placeholder="e.g. City Mart Grocery"
            required
            autoFocus
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Owner Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Full name"
              required
            />
            <Input
              label="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="e.g. Colombo"
            />
          </div>

          <Input
            label="Store Phone / WhatsApp"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="+94 77 123 4567"
          />

          <Input
            label="Email Address"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="owner@yourstore.lk"
            required
          />

          <div className="relative">
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Minimum 6 characters"
              minLength={6}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2.5 top-7.5 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-lg bg-zinc-50 border border-zinc-200 text-xs text-zinc-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.seedStarterCatalog}
              onChange={(e) => setForm({ ...form, seedStarterCatalog: e.target.checked })}
              className="mt-0.5 rounded accent-zinc-900"
            />
            <span>
              <strong className="block text-zinc-900">Include starter grocery items (10 products)</strong>
              <span className="text-zinc-500">Pre-loads common beverages, dairy & weighted produce so you can test billing immediately.</span>
            </span>
          </label>

          <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={isLoading}>
            <span>Create Store Account</span>
            <ArrowRight size={15} />
          </Button>

          <div className="pt-2 border-t border-zinc-100 text-center text-xs text-zinc-500">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-zinc-950 hover:underline">Sign In</Link>
          </div>
        </form>
      </div>
    </div>
  );
};

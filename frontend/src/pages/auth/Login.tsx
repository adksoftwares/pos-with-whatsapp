import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../state/AuthContext';
import { apiClient } from '../../api/client';
import toast from 'react-hot-toast';
import { Eye, EyeOff, Shield, Crown, Briefcase, CreditCard, Sparkles, ArrowRight } from 'lucide-react';
import { DEMO_USERS, DEMO_BUSINESS, seedDemoDataToDexie } from '../../utils/offlineDemoSeed';

export const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const from = (location.state as any)?.from?.pathname || '/dashboard';

  const routeAfterLogin = (user: any) => {
    const isCashier = !user.isSuperAdmin && user.memberships?.some((m: any) => m.role === 'CASHIER');
    if (user.isSuperAdmin) return navigate('/admin/subscriptions', { replace: true });
    if (isCashier) return navigate('/pos', { replace: true });
    if (from && from !== '/' && from !== '/dashboard') return navigate(from, { replace: true });
    return navigate('/dashboard', { replace: true });
  };

  const performLogin = async (loginEmail: string, loginPass: string) => {
    setIsLoading(true);
    try {
      const response = await apiClient.post('/auth/login', { email: loginEmail, password: loginPass });
      login(response.data.token, response.data.user);
      await seedDemoDataToDexie(response.data.user?.memberships?.[0]?.businessId || DEMO_BUSINESS.id);
      toast.success(`Welcome back, ${response.data.user.name}`);
      routeAfterLogin(response.data.user);
    } catch (error: any) {
      const isNetworkError = !error.response || error.code === 'ERR_NETWORK' || error.message?.includes('Network');
      const normalizedEmail = loginEmail.trim().toLowerCase();
      const fallbackUser = DEMO_USERS[normalizedEmail];

      if (isNetworkError && fallbackUser) {
        login(`offline-jwt-${Date.now()}`, fallbackUser);
        await seedDemoDataToDexie(DEMO_BUSINESS.id);
        toast.success(`Signed in as ${fallbackUser.name} (Offline Mode)`);
        routeAfterLogin(fallbackUser);
        return;
      }
      toast.error(error.message || 'Invalid credentials');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await performLogin(email, password);
  };

  const handleQuickDemo = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Password123!');
    performLogin(demoEmail, 'Password123!');
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-100 via-blue-50/40 to-emerald-50/40">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <div className="w-14 h-14 bg-[#0b1f3a] rounded-2xl shadow-lg flex items-center justify-center text-white font-black text-xl mx-auto mb-3 tracking-wider">
            POS
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">ADK Supermarket POS</h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-1">Fast Food-City Style Billing, Inventory & WhatsApp Receipts</p>
        </div>

        {/* 1-Click Role Switcher */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#12315c] uppercase tracking-wider mb-3">
            <Sparkles size={13} className="text-amber-500" /> Instant 1-Click Access
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { email: 'owner@pos.lk', title: 'Store Owner', desc: 'Full Access', icon: Crown, tone: 'bg-amber-50 text-amber-700' },
              { email: 'manager@pos.lk', title: 'Manager', desc: 'Stock & Reports', icon: Briefcase, tone: 'bg-blue-50 text-blue-700' },
              { email: 'cashier@pos.lk', title: 'Cashier', desc: 'Billing Counter', icon: CreditCard, tone: 'bg-emerald-50 text-emerald-700' },
              { email: 'superadmin@pos.lk', title: 'Super Admin', desc: 'Platform Plans', icon: Shield, tone: 'bg-purple-50 text-purple-700' },
            ].map((item) => (
              <button
                key={item.email}
                type="button"
                disabled={isLoading}
                onClick={() => handleQuickDemo(item.email)}
                className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:border-blue-500 hover:bg-blue-50/40 text-left transition-all cursor-pointer"
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${item.tone}`}>
                  <item.icon size={16} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{item.title}</div>
                  <div className="text-[10px] text-slate-400 truncate">{item.desc}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Email & Password Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-sm space-y-4">
          <Input
            label="Email Address"
            type="email"
            placeholder="owner@pos.lk"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <div className="relative">
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-8 text-slate-400 hover:text-slate-600"
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={isLoading}>
            <span>Sign In</span>
            <ArrowRight size={16} />
          </Button>
          <p className="text-center text-xs text-slate-500 pt-1">
            New store?{' '}
            <Link to="/register" className="font-bold text-blue-600 hover:underline">
              Create your store account
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};

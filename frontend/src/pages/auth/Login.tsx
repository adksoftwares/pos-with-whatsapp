import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../state/AuthContext';
import { apiClient } from '../../api/client';
import toast from 'react-hot-toast';
import { Eye, EyeOff, ArrowRight, Store, CheckCircle2 } from 'lucide-react';

export const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const routeState = (location.state as any) || {};
  const [email, setEmail] = useState<string>(routeState.registeredEmail || '');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const from = routeState?.from?.pathname || '/pos';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const response = await apiClient.post('/auth/login', {
        email: email.trim().toLowerCase(),
        password,
      });
      const { token, user } = response.data;
      login(token, user);
      toast.success(`Signed in as ${user.name}`);

      const isCashier = !user.isSuperAdmin && user.memberships?.some((m: any) => m.role === 'CASHIER');
      if (isCashier) navigate('/pos', { replace: true });
      else if (from && from !== '/' && from !== '/login') navigate(from, { replace: true });
      else navigate('/pos', { replace: true });
    } catch (error: any) {
      toast.error(error.message || 'Invalid email or password');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#fafafa]">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="w-11 h-11 bg-zinc-950 rounded-xl flex items-center justify-center text-white mx-auto shadow-xs">
            <Store size={20} />
          </div>
          <h1 className="text-xl font-semibold text-zinc-950 tracking-[-0.02em]">Sign in to SwiftPOS</h1>
          <p className="text-zinc-500 text-xs">Supermarket billing, inventory & WhatsApp receipts</p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-zinc-200 p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4">
          {routeState.justRegistered && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <CheckCircle2 size={15} className="shrink-0 mt-0.5 text-emerald-600" />
              <span>Account created in cloud database. Enter your password to sign in.</span>
            </div>
          )}

          <Input
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@store.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus={!routeState.registeredEmail}
          />

          <div className="relative">
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoFocus={!!routeState.registeredEmail}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2.5 top-7.5 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              aria-label="Toggle password"
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>

          <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={isLoading}>
            <span>Sign In</span>
            <ArrowRight size={15} />
          </Button>

          <div className="pt-2 border-t border-zinc-100 text-center text-xs text-zinc-500">
            Don&apos;t have a store account?{' '}
            <Link to="/register" className="font-semibold text-zinc-950 hover:underline">
              Create your store
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
};

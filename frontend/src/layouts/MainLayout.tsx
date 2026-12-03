import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Menu, X, LayoutDashboard, ShoppingCart, Package, Users, BarChart3, Settings,
  LogOut, Cloud, Crown, Shield, Wallet, Truck, PackagePlus, RotateCcw,
  Clock, History, Sparkles, Briefcase, CreditCard, Wifi, WifiOff,
  PanelLeftClose, PanelLeftOpen
} from 'lucide-react';
import { cn } from '../utils/cn';
import { useAuth } from '../state/AuthContext';
import { useNetwork } from '../state/NetworkContext';
import { apiClient } from '../api/client';
import toast from 'react-hot-toast';
import { ConfirmDialog } from '../components/ui/Modal';

interface NavSection {
  title: string;
  items: Array<{
    to: string;
    label: string;
    icon: any;
    roles?: string[];
  }>;
}

const navSections: NavSection[] = [
  {
    title: 'Billing Counter',
    items: [
      { to: '/pos', label: 'POS Counter', icon: ShoppingCart },
      { to: '/shifts', label: 'Cashier Shifts', icon: Clock },
      { to: '/sales', label: 'Sales History', icon: BarChart3 },
      { to: '/returns', label: 'Sales Returns', icon: RotateCcw },
    ],
  },
  {
    title: 'Inventory',
    items: [
      { to: '/products', label: 'Products & Stock', icon: Package, roles: ['OWNER', 'ADMIN', 'MANAGER'] },
      { to: '/inventory-ledger', label: 'Stock Ledger', icon: History, roles: ['OWNER', 'ADMIN', 'MANAGER'] },
      { to: '/purchases', label: 'Purchases (GRN)', icon: PackagePlus, roles: ['OWNER', 'ADMIN', 'MANAGER'] },
      { to: '/suppliers', label: 'Suppliers', icon: Truck, roles: ['OWNER', 'ADMIN', 'MANAGER'] },
    ],
  },
  {
    title: 'Store & Finance',
    items: [
      { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, roles: ['OWNER', 'ADMIN', 'MANAGER'] },
      { to: '/customers', label: 'Customers', icon: Users },
      { to: '/expenses', label: 'Expenses', icon: Wallet, roles: ['OWNER', 'ADMIN', 'MANAGER'] },
      { to: '/reports', label: 'Analytics', icon: BarChart3, roles: ['OWNER', 'ADMIN', 'MANAGER'] },
    ],
  },
  {
    title: 'System',
    items: [
      { to: '/sync', label: 'Offline Sync', icon: Cloud },
      { to: '/settings', label: 'Store Settings', icon: Settings, roles: ['OWNER', 'ADMIN'] },
      { to: '/settings/printers', label: 'Printers', icon: CreditCard, roles: ['OWNER', 'ADMIN', 'MANAGER'] },
      { to: '/settings/subscription', label: 'Plan & Billing', icon: Crown, roles: ['OWNER', 'ADMIN'] },
    ],
  },
];

export const MainLayout = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('sidebar_collapsed') === 'true';
  });
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [isSwitching, setIsSwitching] = useState(false);
  const { user, activeBusiness, logout, login, activeRole } = useAuth();
  const { isOnline } = useNetwork();
  const navigate = useNavigate();
  const location = useLocation();
  const isPosPage = location.pathname === '/pos';

  // Auto-compact sidebar on POS counter for maximum billing workspace on 1366x768 screens
  const effectiveCollapsed = isPosPage ? true : isSidebarCollapsed;

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  const toggleSidebarCollapse = () => {
    if (isPosPage) {
      toast('Sidebar auto-compacts on POS for full counter view');
      return;
    }
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('sidebar_collapsed', String(next));
      return next;
    });
  };

  const handleLogout = () => {
    logout();
    setIsLogoutOpen(false);
    navigate('/login');
  };

  const handleSwitchAccount = async (targetEmail: string, roleName: string) => {
    if (user?.email === targetEmail) return;
    setIsSwitching(true);
    const toastId = toast.loading(`Switching to ${roleName}...`);
    try {
      const response = await apiClient.post('/auth/login', {
        email: targetEmail,
        password: 'Password123!',
      });
      login(response.data.token, response.data.user);
      toast.success(`Signed in as ${roleName}`, { id: toastId });
      if (roleName === 'Cashier') navigate('/pos');
      else if (roleName === 'Super Admin') navigate('/admin/subscriptions');
      else navigate('/dashboard');
    } catch (err: any) {
      toast.error(err.message || 'Role switch failed', { id: toastId });
    } finally {
      setIsSwitching(false);
    }
  };

  const roleBadgeClass = (user as any)?.isSuperAdmin
    ? 'bg-purple-100 text-purple-700 border-purple-200'
    : activeRole === 'OWNER'
    ? 'bg-amber-100 text-amber-800 border-amber-200'
    : activeRole === 'MANAGER'
    ? 'bg-blue-100 text-blue-700 border-blue-200'
    : 'bg-emerald-100 text-emerald-800 border-emerald-200';

  const roleLabel = (user as any)?.isSuperAdmin ? 'SUPER ADMIN' : activeRole || 'STAFF';

  return (
    <div className="min-h-screen flex flex-col bg-slate-100 text-slate-900 font-sans antialiased">
      <ConfirmDialog
        isOpen={isLogoutOpen}
        onClose={() => setIsLogoutOpen(false)}
        onConfirm={handleLogout}
        title="Sign Out"
        description="Are you sure you want to end your current session?"
        confirmText="Sign Out"
        isDanger
      />

      {/* Unified Compact Header (h-14) */}
      <header className="bg-white border-b border-slate-200 h-14 flex items-center justify-between px-3 lg:px-5 sticky top-0 z-30 shadow-2xs shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            className="lg:hidden p-1.5 text-slate-600 hover:bg-slate-100 rounded-lg"
            onClick={() => setIsMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation"
          >
            {isMobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          {!isPosPage && (
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              className="hidden lg:flex p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              title={effectiveCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {effectiveCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            </button>
          )}

          <div className="w-8 h-8 rounded-xl bg-[#0b1f3a] text-white font-black text-xs flex items-center justify-center tracking-wider shadow-xs shrink-0">
            POS
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm text-slate-900 leading-tight truncate max-w-[190px] sm:max-w-[260px]">
              {activeBusiness?.name || 'ADK Supermarket & Retail'}
            </div>
            <div className="text-[10px] text-slate-400 font-medium hidden sm:block truncate">
              Supermarket POS • Sri Lanka (LKR)
            </div>
          </div>
        </div>

        {/* Center Demo Switcher */}
        <div className="hidden md:flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200/80">
          <span className="text-[10px] font-bold text-slate-400 px-1.5 flex items-center gap-1 uppercase tracking-wider">
            <Sparkles size={11} className="text-amber-500" /> Demo
          </span>
          {[
            { email: 'owner@pos.lk', label: 'Owner', icon: Crown, color: 'text-amber-600', active: user?.email === 'owner@pos.lk' },
            { email: 'manager@pos.lk', label: 'Manager', icon: Briefcase, color: 'text-blue-600', active: user?.email === 'manager@pos.lk' },
            { email: 'cashier@pos.lk', label: 'Cashier', icon: CreditCard, color: 'text-emerald-600', active: user?.email === 'cashier@pos.lk' },
            { email: 'superadmin@pos.lk', label: 'Admin', icon: Shield, color: 'text-purple-600', active: Boolean((user as any)?.isSuperAdmin) },
          ].map((role) => (
            <button
              key={role.email}
              type="button"
              disabled={isSwitching}
              onClick={() => handleSwitchAccount(role.email, role.label === 'Admin' ? 'Super Admin' : role.label)}
              className={cn(
                'px-2.5 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer',
                role.active ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600 hover:text-slate-900'
              )}
            >
              <role.icon size={12} className={role.color} />
              <span>{role.label}</span>
            </button>
          ))}
        </div>

        {/* Right: Network + User */}
        <div className="flex items-center gap-2.5">
          <div
            className={cn(
              'hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border',
              isOnline
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            )}
          >
            {isOnline ? <Wifi size={12} className="text-emerald-600" /> : <WifiOff size={12} className="text-amber-600" />}
            <span>{isOnline ? 'Online' : 'Offline'}</span>
          </div>

          <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-bold text-slate-900 leading-tight max-w-[150px] truncate">{user?.name}</div>
              <span className={cn('inline-block px-1.5 py-0 rounded text-[9px] font-black border mt-0.5', roleBadgeClass)}>
                {roleLabel}
              </span>
            </div>
            <div className="w-8 h-8 rounded-xl bg-[#0b1f3a] text-white flex items-center justify-center font-bold text-xs shrink-0">
              {user?.name?.charAt(0).toUpperCase() || 'U'}
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="flex flex-1 min-h-0 relative">
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-30 lg:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        <aside
          className={cn(
            'fixed inset-y-0 left-0 top-14 bg-white border-r border-slate-200 z-40 transform transition-all duration-200 lg:translate-x-0 lg:static flex flex-col shrink-0',
            isMobileMenuOpen ? 'translate-x-0 w-60' : '-translate-x-full',
            effectiveCollapsed ? 'lg:w-16' : 'lg:w-58'
          )}
        >
          <nav className={cn('flex-1 overflow-y-auto space-y-3', effectiveCollapsed ? 'p-2' : 'p-3')}>
            {navSections.map((section, idx) => {
              const visibleItems = section.items.filter((item) => {
                if (!item.roles) return true;
                if ((user as any)?.isSuperAdmin) return true;
                return activeRole && item.roles.includes(activeRole);
              });
              if (visibleItems.length === 0) return null;

              return (
                <div key={idx} className="space-y-1">
                  {effectiveCollapsed ? (
                    idx > 0 && <div className="my-2 border-t border-slate-100 mx-1" />
                  ) : (
                    <p className="px-2.5 pt-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      {section.title}
                    </p>
                  )}
                  {visibleItems.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      title={item.label}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center rounded-xl text-xs font-semibold transition-all',
                          effectiveCollapsed ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2',
                          isActive
                            ? 'bg-[#0b1f3a] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                        )
                      }
                    >
                      <item.icon size={18} className="shrink-0" />
                      {!effectiveCollapsed && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  ))}
                </div>
              );
            })}

            {(user as any)?.isSuperAdmin && (
              <div className="pt-2 border-t border-purple-100 space-y-1">
                {!effectiveCollapsed && (
                  <p className="px-2.5 text-[10px] font-bold text-purple-600 uppercase tracking-wider">Platform Admin</p>
                )}
                <NavLink
                  to="/admin/subscriptions"
                  title="Tenant Subscriptions"
                  className={({ isActive }) =>
                    cn(
                      'flex items-center rounded-xl text-xs font-semibold transition-all',
                      effectiveCollapsed ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2',
                      isActive ? 'bg-purple-700 text-white' : 'text-purple-700 hover:bg-purple-50'
                    )
                  }
                >
                  <Shield size={18} className="shrink-0" />
                  {!effectiveCollapsed && <span className="truncate">Tenant Plans</span>}
                </NavLink>
              </div>
            )}
          </nav>

          <div className="p-2 border-t border-slate-100 bg-slate-50/70">
            <button
              type="button"
              onClick={() => setIsLogoutOpen(true)}
              title="Sign Out"
              className={cn(
                'flex items-center w-full rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer',
                effectiveCollapsed ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2'
              )}
            >
              <LogOut size={16} className="shrink-0" />
              {!effectiveCollapsed && <span>Sign Out</span>}
            </button>
          </div>
        </aside>

        <main className={cn('flex-1 min-w-0', isPosPage ? 'overflow-hidden p-0' : 'overflow-y-auto p-4 sm:p-6')}>
          {isPosPage ? <Outlet /> : <div className="mx-auto max-w-7xl"><Outlet /></div>}
        </main>
      </div>
    </div>
  );
};

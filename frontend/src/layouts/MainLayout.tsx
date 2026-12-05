import { useState, useEffect } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Menu, X, LayoutDashboard, ShoppingCart, Package, Users, BarChart3, Settings,
  LogOut, Clock, Truck, Wallet, PanelLeftClose, PanelLeftOpen, Store, Crown
} from 'lucide-react';
import { cn } from '../utils/cn';
import { useAuth } from '../state/AuthContext';
import { useNetwork } from '../state/NetworkContext';
import { ConfirmDialog } from '../components/ui/Modal';

interface NavItem {
  to: string;
  label: string;
  icon: any;
  roles?: string[];
}

const navItems: NavItem[] = [
  { to: '/pos', label: 'POS Register', icon: ShoppingCart },
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, roles: ['OWNER', 'ADMIN', 'MANAGER'] },
  { to: '/sales', label: 'Sales & Returns', icon: BarChart3 },
  { to: '/products', label: 'Products & Expiry', icon: Package, roles: ['OWNER', 'ADMIN', 'MANAGER'] },
  { to: '/customers', label: 'Customers', icon: Users },
  { to: '/purchases', label: 'Purchases & Stock', icon: Truck, roles: ['OWNER', 'ADMIN', 'MANAGER'] },
  { to: '/shifts', label: 'Cashier Shifts', icon: Clock },
  { to: '/expenses', label: 'Expenses', icon: Wallet, roles: ['OWNER', 'ADMIN', 'MANAGER'] },
  { to: '/settings/subscription', label: 'Plans & Billing', icon: Crown, roles: ['OWNER', 'ADMIN'] },
  { to: '/settings', label: 'Settings', icon: Settings, roles: ['OWNER', 'ADMIN'] },
];

export const MainLayout = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(
    () => localStorage.getItem('sidebar_collapsed') === 'true'
  );
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const { user, activeBusiness, logout, activeRole } = useAuth();
  const { isOnline } = useNetwork();
  const navigate = useNavigate();
  const location = useLocation();
  const isPosPage = location.pathname === '/pos';

  const effectiveCollapsed = isPosPage ? true : isSidebarCollapsed;

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [location.pathname]);

  const toggleSidebarCollapse = () => {
    if (isPosPage) return;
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

  const visibleItems = navItems.filter((item) => {
    if (!item.roles) return true;
    if ((user as any)?.isSuperAdmin) return true;
    return activeRole && item.roles.includes(activeRole);
  });

  return (
    <div className="min-h-screen flex flex-col bg-[#fafafa] text-zinc-900 font-sans antialiased">
      <ConfirmDialog
        isOpen={isLogoutOpen}
        onClose={() => setIsLogoutOpen(false)}
        onConfirm={handleLogout}
        title="Sign Out"
        description="Are you sure you want to end this register session?"
        confirmText="Sign Out"
        isDanger
      />

      {/* Minimal Commercial Top Bar */}
      <header className="bg-white border-b border-zinc-200 h-13 flex items-center justify-between px-3 lg:px-5 sticky top-0 z-30 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            className="lg:hidden p-1.5 text-zinc-600 hover:bg-zinc-100 rounded-lg"
            onClick={() => setIsMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation"
          >
            {isMobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>

          {!isPosPage && (
            <button
              type="button"
              onClick={toggleSidebarCollapse}
              className="hidden lg:flex p-1.5 text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
              title={effectiveCollapsed ? 'Expand navigation' : 'Collapse navigation'}
            >
              {effectiveCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
            </button>
          )}

          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-zinc-950 text-white flex items-center justify-center shrink-0">
              <Store size={14} />
            </div>
            <span className="font-semibold text-sm text-zinc-950 tracking-[-0.01em] truncate max-w-[200px] sm:max-w-[280px]">
              {activeBusiness?.name || 'SwiftPOS'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-zinc-500 font-medium">
            <span className={cn('w-2 h-2 rounded-full', isOnline ? 'bg-emerald-500' : 'bg-amber-500')} />
            <span>{isOnline ? 'Cloud Synced' : 'Offline Mode'}</span>
          </div>

          <div className="h-4 w-px bg-zinc-200 hidden sm:block" />

          <div className="flex items-center gap-2">
            <div className="text-right hidden sm:block leading-tight">
              <div className="text-xs font-medium text-zinc-900 max-w-[140px] truncate">{user?.name}</div>
              <div className="text-[10px] text-zinc-400 uppercase tracking-wider font-medium">
                {activeRole || 'STAFF'}
              </div>
            </div>
            <div className="w-7 h-7 rounded-full bg-zinc-900 text-white flex items-center justify-center font-semibold text-xs shrink-0">
              {user?.name?.charAt(0).toUpperCase() || 'U'}
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-1 min-h-0 relative">
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 bg-zinc-950/30 backdrop-blur-[1px] z-30 lg:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        {/* Hairline Sidebar */}
        <aside
          className={cn(
            'fixed inset-y-0 left-0 top-13 bg-white border-r border-zinc-200 z-40 transform transition-all duration-150 lg:translate-x-0 lg:static flex flex-col shrink-0',
            isMobileMenuOpen ? 'translate-x-0 w-56' : '-translate-x-full',
            effectiveCollapsed ? 'lg:w-14' : 'lg:w-52'
          )}
        >
          <nav className={cn('flex-1 overflow-y-auto space-y-0.5', effectiveCollapsed ? 'p-1.5' : 'p-2.5')}>
            {visibleItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                title={item.label}
                className={({ isActive }) =>
                  cn(
                    'flex items-center rounded-lg text-[13px] font-medium transition-colors',
                    effectiveCollapsed ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2',
                    isActive
                      ? 'bg-zinc-900 text-white'
                      : 'text-zinc-600 hover:text-zinc-950 hover:bg-zinc-100/80'
                  )
                }
              >
                <item.icon size={16} className="shrink-0" />
                {!effectiveCollapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            ))}
          </nav>

          <div className="p-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => setIsLogoutOpen(true)}
              title="Sign Out"
              className={cn(
                'flex items-center w-full rounded-lg text-xs font-medium text-zinc-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer',
                effectiveCollapsed ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2'
              )}
            >
              <LogOut size={15} className="shrink-0" />
              {!effectiveCollapsed && <span>Sign Out</span>}
            </button>
          </div>
        </aside>

        <main className={cn('flex-1 min-w-0', isPosPage ? 'overflow-hidden p-0' : 'overflow-y-auto p-5 sm:p-7')}>
          {isPosPage ? <Outlet /> : <div className="mx-auto max-w-6xl"><Outlet /></div>}
        </main>
      </div>
    </div>
  );
};

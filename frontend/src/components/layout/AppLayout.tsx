import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ArrowLeftRight,
  PiggyBank,
  BarChart3,
  Target,
  Users,
  HandCoins,
  Settings,
  LogOut,
  Menu,
  X,
  Sun,
  Moon,
  MailWarning,
} from 'lucide-react';
import { authApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/savings', label: 'Savings Goals', icon: Target },
  { to: '/shared', label: 'Shared Expenses', icon: Users },
  { to: '/loans', label: 'Lend & Borrow', icon: HandCoins },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const MOBILE_BOTTOM_ITEMS = [
  { to: '/', label: 'Home', icon: LayoutDashboard },
  { to: '/transactions', label: 'History', icon: ArrowLeftRight },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank },
  { to: '/loans', label: 'Lend', icon: HandCoins },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export function AppLayout() {
  const { user, logout, applyTheme } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sendingVerify, setSendingVerify] = useState(false);

  const isDark = document.documentElement.classList.contains('dark');

  const toggleTheme = async () => {
    const next = isDark ? 'light' : 'dark';
    applyTheme(next);
    try {
      await authApi.updateProfile({ themePreference: next });
    } catch {
      // ignore if offline
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleResendVerify = async () => {
    setSendingVerify(true);
    try {
      await authApi.resendVerification();
      showToast('Verification email sent. Please check your inbox.');
    } catch {
      showToast('Could not send verification email.', 'error');
    } finally {
      setSendingVerify(false);
    }
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center gap-3 px-4 py-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8B1E3F] text-white font-bold text-lg shadow-sm">
            ₹
          </div>
          <div>
            <span className="text-base font-bold tracking-tight text-stone-900 dark:text-stone-100">
              nammaLedger
            </span>
            <p className="text-[11px] text-stone-500 dark:text-stone-400">Private Family Finance</p>
          </div>
        </div>

        <nav className="mt-2 space-y-1 px-3" aria-label="Main navigation">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E3F]/50 ${
                  isActive
                    ? 'bg-[#8B1E3F] text-white shadow-sm'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-stone-800/70 dark:hover:text-stone-100'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-stone-200/80 dark:border-stone-800 p-3 space-y-2">
        <div className="flex items-center gap-3 rounded-xl px-3 py-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#8B1E3F]/10 text-[#8B1E3F] dark:bg-[#8B1E3F]/25 dark:text-rose-200 font-semibold text-sm">
            {user?.name?.charAt(0).toUpperCase() ?? 'U'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-stone-900 dark:text-stone-100">
              {user?.name}
            </p>
            <p className="truncate text-xs text-stone-500 dark:text-stone-400">{user?.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-stone-200 dark:border-stone-800 px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E3F]/50"
          >
            {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{isDark ? 'Light' : 'Dark'}</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-stone-200 dark:border-stone-800 px-3 py-2 text-xs font-medium text-stone-600 hover:bg-red-50 hover:text-red-700 hover:border-red-200 dark:text-stone-300 dark:hover:bg-red-950/40 dark:hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B1E3F]/50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#141416] flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-[#8B1E3F] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-stone-200/80 dark:border-stone-800 bg-white dark:bg-[#1C1C20] sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 bg-white dark:bg-[#1C1C20] h-full border-r border-stone-200 dark:border-stone-800">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute top-4 right-3 rounded-lg p-2 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-stone-200/80 dark:border-stone-800 bg-white/95 dark:bg-[#1C1C20]/95 backdrop-blur px-4 py-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-bold text-stone-900 dark:text-stone-100">nammaLedger</span>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-lg p-2 text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800"
            aria-label="Toggle theme"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        {/* Email verification notice */}
        {user && !user.emailVerified && (
          <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <MailWarning className="h-4 w-4 shrink-0" />
              <span>Please verify your email address to secure your account recovery.</span>
            </div>
            <button
              type="button"
              disabled={sendingVerify}
              onClick={handleResendVerify}
              className="font-semibold underline hover:no-underline disabled:opacity-50"
            >
              {sendingVerify ? 'Sending...' : 'Resend verification link'}
            </button>
          </div>
        )}

        <main
          id="main-content"
          className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto pb-24 lg:pb-8"
        >
          <Outlet />
        </main>

        {/* Mobile Bottom Navigation */}
        <nav
          aria-label="Mobile quick navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-stone-200/90 dark:border-stone-800 bg-white/95 dark:bg-[#1C1C20]/95 backdrop-blur grid grid-cols-5 px-1 py-1.5"
        >
          {MOBILE_BOTTOM_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'text-[#8B1E3F] dark:text-rose-300'
                    : 'text-stone-500 dark:text-stone-400'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}

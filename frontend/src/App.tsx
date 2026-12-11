import { useState } from 'react';
import {
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  Zap,
} from 'lucide-react';
import { PersonalExpenseFab } from './components/PersonalExpenseFab';
import { BillingPage } from './pages/BillingPage';
import { DashboardPage } from './pages/DashboardPage';
import { SettingsPage } from './pages/SettingsPage';
import { TransactionsPage } from './pages/TransactionsPage';

type NavKey = 'dashboard' | 'billing' | 'transactions' | 'settings';

const NAV_ITEMS: Array<{
  key: NavKey;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { key: 'dashboard', label: 'Tổng quan', shortLabel: 'Tổng quan', icon: LayoutDashboard },
  { key: 'billing', label: 'Chốt Điện Nước & QR', shortLabel: 'Điện nước', icon: Zap },
  { key: 'transactions', label: 'Thu Chi & Cố định', shortLabel: 'Thu chi', icon: Receipt },
  { key: 'settings', label: 'Cài đặt Tòa nhà', shortLabel: 'Cài đặt', icon: Settings },
];

export function App() {
  const [activeNav, setActiveNav] = useState<NavKey>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className="relative min-h-screen text-slate-900">
      {/* 3D Building Background with Soft Light Glass Overlay for High Readability */}
      <div
        className="pointer-events-none fixed inset-0 -z-20 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/bg-building-3d.jpg')" }}
      />
      <div className="pointer-events-none fixed inset-0 -z-10 bg-gradient-to-b from-white/88 via-sky-50/84 to-white/92 backdrop-blur-[4px]" />

      {/* Mobile iOS Compact Header */}
      <header className="ios-safe-top sticky top-0 z-30 border-b border-sky-100/90 bg-white/88 px-4 pb-3 backdrop-blur-xl lg:hidden">
        <div className="flex items-center gap-3">
          <img
            src="/app-icon.png"
            alt="Family"
            className="h-10 w-10 rounded-xl object-cover shadow-md shadow-sky-600/20"
          />
          <div>
            <p className="text-base font-extrabold tracking-tight text-slate-900">Family</p>
            <p className="text-xs font-medium text-sky-700">Tòa Nhà 793/43 Trần Xuân Soạn</p>
          </div>
        </div>
      </header>

      <div className="flex min-h-screen">
        {/* Desktop Collapsible Left Sidebar */}
        <aside
          className={`sticky top-0 hidden h-screen shrink-0 flex-col border-r border-sky-100/90 bg-white/88 backdrop-blur-xl transition-all duration-300 lg:flex ${
            sidebarCollapsed ? 'w-20' : 'w-68'
          }`}
        >
          <div className="flex items-center justify-between border-b border-sky-100/80 px-4 py-4">
            <div
              className={`flex items-center gap-3 overflow-hidden ${sidebarCollapsed ? 'mx-auto' : ''}`}
            >
              <img
                src="/app-icon.png"
                alt="Family"
                className="h-11 w-11 shrink-0 rounded-2xl object-cover shadow-md shadow-sky-600/20"
              />
              {!sidebarCollapsed && (
                <div className="min-w-0">
                  <p className="truncate text-base font-extrabold tracking-tight text-slate-900">
                    Family
                  </p>
                  <p className="truncate text-xs font-medium text-sky-700">Tòa Nhà 793/43</p>
                </div>
              )}
            </div>
            {!sidebarCollapsed && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                title="Thu gọn thanh bên"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-sky-50 hover:text-sky-700"
              >
                <PanelLeftClose className="h-5 w-5" />
              </button>
            )}
          </div>

          <nav className="flex-1 space-y-2 p-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveNav(item.key)}
                  title={sidebarCollapsed ? item.label : undefined}
                  className={`flex min-h-12 w-full items-center gap-3 rounded-2xl px-3.5 text-[15px] font-semibold transition-all ${
                    sidebarCollapsed ? 'justify-center px-0' : ''
                  } ${
                    active
                      ? 'bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-md shadow-sky-600/25'
                      : 'text-slate-700 hover:bg-sky-50 hover:text-sky-700'
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-sky-100/80 p-3">
            {sidebarCollapsed ? (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(false)}
                title="Mở rộng thanh bên"
                className="flex h-11 w-full items-center justify-center rounded-xl bg-sky-50 text-sky-700 hover:bg-sky-100"
              >
                <PanelLeftOpen className="h-5 w-5" />
              </button>
            ) : (
              <div className="rounded-2xl bg-sky-50/90 px-3.5 py-3 text-xs text-sky-900 ring-1 ring-sky-100">
                <p className="font-bold text-sky-800">793/43 Trần Xuân Soạn</p>
                <p className="mt-0.5 text-[11px] text-sky-700/80">Quản lý thu chi thông minh</p>
              </div>
            )}
          </div>
        </aside>

        {/* Main Content (extra bottom padding on mobile for iOS Bottom Tab Bar) */}
        <main className="min-w-0 flex-1 px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pb-8">
          <div className="mx-auto max-w-6xl">
            {activeNav === 'dashboard' && <DashboardPage />}
            {activeNav === 'billing' && <BillingPage />}
            {activeNav === 'transactions' && <TransactionsPage />}
            {activeNav === 'settings' && <SettingsPage />}
          </div>
        </main>
      </div>

      {/* Mobile iOS Bottom Tab Bar (Large, High-Contrast, Senior-Friendly) */}
      <nav
        aria-label="Điều hướng chính"
        className="ios-safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-sky-200/80 bg-white/94 px-2 pt-1.5 shadow-[0_-6px_24px_rgba(2,132,199,0.08)] backdrop-blur-xl lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-4 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveNav(item.key)}
                className={`flex min-h-[58px] flex-col items-center justify-center gap-1 rounded-2xl px-1 py-1.5 transition ${
                  active
                    ? 'bg-sky-600 text-white shadow-sm shadow-sky-600/30'
                    : 'text-slate-600 hover:bg-sky-50'
                }`}
              >
                <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 2} />
                <span className="text-[12px] leading-tight font-bold">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <PersonalExpenseFab />
    </div>
  );
}

export default App;

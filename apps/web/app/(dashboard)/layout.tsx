'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ErrorNotice } from '@/components/ErrorNotice';
import { MobileHeader, MobileTabs } from '@/components/MobileNav';
import { useAuth } from '@/lib/auth-context';

// ── Icons ─────────────────────────────────────────────────────────────────────

const Icon = {
  Agenda: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
      <line x1="8" y1="14" x2="8.01" y2="14" strokeWidth="2.5" />
      <line x1="12" y1="14" x2="12.01" y2="14" strokeWidth="2.5" />
      <line x1="8" y1="18" x2="8.01" y2="18" strokeWidth="2.5" />
      <line x1="12" y1="18" x2="12.01" y2="18" strokeWidth="2.5" />
      <line x1="16" y1="18" x2="16.01" y2="18" strokeWidth="2.5" />
    </svg>
  ),
  Calendar: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  BookingsList: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
      <rect x="9" y="3" width="6" height="4" rx="1" />
      <line x1="9" y1="12" x2="15" y2="12" />
      <line x1="9" y1="16" x2="13" y2="16" />
    </svg>
  ),
  Plus: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="8" x2="12" y2="16" />
      <line x1="8" y1="12" x2="16" y2="12" />
    </svg>
  ),
  Users: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 00-3-3.87" />
      <path d="M16 3.13a4 4 0 010 7.75" />
    </svg>
  ),
  Activity: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
    </svg>
  ),
  Scissors: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="6" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <line x1="20" y1="4" x2="8.12" y2="15.88" />
      <line x1="14.47" y1="14.48" x2="20" y2="20" />
      <line x1="8.12" y1="8.12" x2="12" y2="12" />
    </svg>
  ),
  UserCheck: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
      <circle cx="8.5" cy="7" r="4" />
      <polyline points="17 11 19 13 23 9" />
    </svg>
  ),
  Clock: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <polyline points="12 7 12 12 15 15" />
    </svg>
  ),
  BarChart: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10" />
      <line x1="12" y1="20" x2="12" y2="4" />
      <line x1="6" y1="20" x2="6" y2="14" />
      <line x1="2" y1="20" x2="22" y2="20" />
    </svg>
  ),
  Finance: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
      <circle cx="12" cy="15" r="1.5" fill="currentColor" />
    </svg>
  ),
  Shield: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <polyline points="9 12 11 14 15 10" />
    </svg>
  ),
  Chevron: ({ open }: { open: boolean }) => (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`transition-transform duration-200 ${open ? 'rotate-90' : ''}`}
    >
      <polyline points="9 18 15 12 9 6" />
    </svg>
  ),
  Menu: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
      <line x1="4" y1="7" x2="20" y2="7" />
      <line x1="4" y1="12" x2="20" y2="12" />
      <line x1="4" y1="17" x2="20" y2="17" />
    </svg>
  ),
  Logout: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  ),
};

// ── Nav structure ─────────────────────────────────────────────────────────────

// roles: who sees the item (omitted = everyone). Studio finances are ADMIN only; STAFF sees her own income (#33).
type NavItem = { href: string; label: string; icon: React.ReactNode; exact?: boolean; roles?: string[] };
type NavGroup = { label: string; items: NavItem[] };

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Principal',
    items: [
      { href: '/agenda', label: 'Agenda', icon: <Icon.Agenda />, exact: true },
      { href: '/stats', label: 'Estadísticas', icon: <Icon.BarChart /> },
      { href: '/finances', label: 'Finanzas', icon: <Icon.Finance />, roles: ['ADMIN'] },
      { href: '/my-income', label: 'Mis ingresos', icon: <Icon.Finance />, roles: ['STAFF'] },
    ],
  },
  {
    label: 'Citas',
    items: [
      { href: '/calendar', label: 'Calendario', icon: <Icon.Calendar /> },
      { href: '/bookings', label: 'Lista de citas', icon: <Icon.BookingsList />, exact: true },
      { href: '/bookings/new', label: 'Nueva cita', icon: <Icon.Plus /> },
    ],
  },
  {
    label: 'Clientes',
    items: [
      { href: '/clients', label: 'Clientes', icon: <Icon.Users /> },
      { href: '/clients/activity', label: 'Actividad', icon: <Icon.Activity /> },
    ],
  },
  {
    label: 'Estudio',
    items: [
      { href: '/services', label: 'Servicios', icon: <Icon.Scissors /> },
      { href: '/staff', label: 'Equipo', icon: <Icon.UserCheck />, roles: ['ADMIN'] },
      { href: '/availability', label: 'Disponibilidad', icon: <Icon.Clock /> },
      { href: '/audit', label: 'Registro', icon: <Icon.Shield />, roles: ['ADMIN'] },
    ],
  },
];

const MOBILE_TABS: NavItem[] = [
  { href: '/agenda', label: 'Agenda', icon: <Icon.Agenda /> },
  { href: '/calendar', label: 'Semana', icon: <Icon.Calendar /> },
  { href: '/bookings/new', label: 'Nueva cita', icon: <Icon.Plus /> },
  { href: '/clients', label: 'Clientes', icon: <Icon.Users /> },
];

function matches(pathname: string, item: NavItem) {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(item.href + '/');
}

// The most specific matching item wins, so /clients/activity doesn't also light up /clients
function isActive(pathname: string, item: NavItem) {
  if (!matches(pathname, item)) return false;
  return !NAV_GROUPS.some((g) =>
    g.items.some((other) => other.href.startsWith(item.href + '/') && matches(pathname, other)),
  );
}

function groupHasActive(pathname: string, group: NavGroup) {
  return group.items.some((item) => isActive(pathname, item));
}

// ── Layout ────────────────────────────────────────────────────────────────────

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, initializing, offline, retry, logout } = useAuth();

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(NAV_GROUPS.map((g) => [g.label, groupHasActive(pathname, g)])),
  );

  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    const close = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, []);

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-6 h-6 border-2 border-brand-brown border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user && offline) {
    return (
      <main className="min-h-screen bg-brand-cream text-brand-brown flex flex-col items-center justify-center text-center px-6">
        <h1 className="text-2xl font-bold">No hay conexión con la app</h1>
        <p className="mt-2">Revisa tu internet e intenta de nuevo. Tu sesión sigue abierta.</p>
        <button
          onClick={retry}
          className="mt-6 bg-brand-brown text-brand-white rounded-lg px-5 py-2.5 text-sm font-medium"
        >
          Intentar de nuevo
        </button>
      </main>
    );
  }

  if (!user) {
    router.replace('/login');
    return null;
  }

  // A professional has no access to the studio's finances: send her to her own income.
  if (user.role !== 'ADMIN' && pathname.startsWith('/finances')) {
    router.replace('/my-income');
    return null;
  }

  if (user.role !== 'ADMIN' && (pathname.startsWith('/staff') || pathname.startsWith('/audit'))) {
    router.replace('/agenda');
    return null;
  }

  const navGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.roles || i.roles.includes(user.role)),
  })).filter((g) => g.items.length > 0);

  const handleLogout = async () => {
    await logout();
    router.push('/login');
  };

  const toggleGroup = (label: string) => {
    setOpenGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  return (
    <div className="flex flex-col md:flex-row h-dvh bg-brand-cream/20">
      <MobileHeader />

      {menuOpen && <div className="md:hidden fixed inset-0 z-40 bg-brand-black/40" onClick={() => setMenuOpen(false)} />}

      {/* Sidebar: on a phone it slides in from the menu button */}
      <aside
        className={`w-64 md:w-60 bg-brand-white border-r border-brand-brown/15 flex flex-col shrink-0 fixed inset-y-0 left-0 z-50 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] transition-[transform,visibility] duration-200 motion-reduce:transition-none md:static md:z-auto md:visible md:translate-x-0 md:p-0 ${
          menuOpen ? 'translate-x-0 visible' : '-translate-x-full invisible'
        }`}
      >
        {/* Logo */}
        <div className="px-5 py-5 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <Image
              src="/brand/logo-monogram-brown.png"
              alt="Natalia Vasquez Studio"
              width={31}
              height={28}
              className="shrink-0"
            />
            <div>
              <p className="text-sm text-gray-900 leading-tight">Natalia Vasquez</p>
              <p className="text-sm font-firma text-gray-400 leading-tight">Studio</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto space-y-1">
          {navGroups.map((group) => {
            const open = openGroups[group.label] ?? true;
            const hasActive = groupHasActive(pathname, group);
            const isSingle = group.items.length === 1;

            if (isSingle) {
              const item = group.items[0];
              const active = isActive(pathname, item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  className={`flex items-center gap-3 px-3 py-2.5 md:py-2 rounded-lg text-sm transition-colors ${
                    active
                      ? 'bg-brand-cream text-brand-brown font-medium'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                >
                  <span className={active ? 'text-brand-brown' : 'text-gray-400'}>{item.icon}</span>
                  {item.label}
                </Link>
              );
            }

            return (
              <div key={group.label}>
                <button
                  onClick={() => toggleGroup(group.label)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors ${
                    hasActive && !open
                      ? 'text-brand-brown bg-brand-cream'
                      : 'text-gray-400 hover:text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {group.label}
                  <Icon.Chevron open={open} />
                </button>

                {open && (
                  <div className="mt-0.5 space-y-0.5">
                    {group.items.map((item) => {
                      const active = isActive(pathname, item);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          prefetch
                          className={`flex items-center gap-3 pl-4 pr-3 py-2.5 md:py-2 rounded-lg text-sm transition-colors ${
                            active
                              ? 'bg-brand-cream text-brand-brown font-medium'
                              : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                          }`}
                        >
                          <span className={active ? 'text-brand-brown' : 'text-gray-400'}>{item.icon}</span>
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* User footer */}
        <div className="px-3 py-3 border-t border-gray-100">
          <div className="flex items-center gap-3 px-2 py-2 rounded-lg">
            <div className="w-7 h-7 bg-brand-cream rounded-full flex items-center justify-center text-brand-brown text-xs font-bold shrink-0">
              {user.fullName.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-gray-900 truncate">{user.fullName}</p>
              <p className="text-xs text-brand-black/50 truncate">{user.role === 'ADMIN' ? 'Administración' : 'Profesional'}</p>
            </div>
            <button
              onClick={handleLogout}
              title="Cerrar sesión"
              className="text-gray-400 hover:text-brand-brown transition-colors shrink-0"
            >
              <Icon.Logout />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 min-h-0 min-w-0 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-4 py-4 md:px-6 md:py-6">{children}</div>
      </main>

      <MobileTabs
        tabs={MOBILE_TABS.map((tab) => ({ ...tab, active: isActive(pathname, tab) }))}
        menuIcon={<Icon.Menu />}
        menuOpen={menuOpen}
        onMenu={() => setMenuOpen(true)}
      />

      <ErrorNotice />
    </div>
  );
}

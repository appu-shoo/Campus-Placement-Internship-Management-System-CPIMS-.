/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Award,
  Bell,
  Briefcase,
  Building2,
  CalendarClock,
  ClipboardList,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { apiFetch, setAuthToken } from './api.ts';
import type { SafeUser } from '../shared/types.ts';
import { AdminPortal } from './components/AdminPortal.tsx';
import { AuthScreen } from './components/AuthScreen.tsx';
import { BrandLogo } from './components/BrandLogo.tsx';
import { CompanyPortal } from './components/CompanyPortal.tsx';
import { DbmsLab } from './components/DbmsLab.tsx';
import { NotificationsDrawer } from './components/NotificationsDrawer.tsx';
import { StudentPortal } from './components/StudentPortal.tsx';

interface NavItem {
  id: string;
  label: string;
  icon: typeof LayoutDashboard;
}

const STUDENT_NAV: NavItem[] = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'jobs', label: 'Opportunities', icon: Briefcase },
  { id: 'applications', label: 'Applications', icon: ClipboardList },
  { id: 'interviews', label: 'Interviews', icon: CalendarClock },
  { id: 'offers', label: 'Offers', icon: Award },
  { id: 'profile', label: 'Profile & Skills', icon: UserCircle },
];

const COMPANY_NAV: NavItem[] = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'jobs', label: 'Postings', icon: Briefcase },
  { id: 'applicants', label: 'Applicants', icon: Users },
  { id: 'interviews', label: 'Interviews', icon: CalendarClock },
  { id: 'offers', label: 'Offers', icon: Award },
  { id: 'profile', label: 'Company Profile', icon: Building2 },
];

const ADMIN_NAV: NavItem[] = [
  { id: 'overview', label: 'Analytics', icon: LayoutDashboard },
  { id: 'companies', label: 'Companies', icon: Building2 },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'jobs', label: 'Postings', icon: Briefcase },
  { id: 'applications', label: 'Applications', icon: ClipboardList },
  { id: 'placements', label: 'Placements', icon: Award },
  { id: 'logs', label: 'Settings & Logs', icon: ScrollText },
  { id: 'dbms', label: 'DBMS Lab & Audit', icon: Database },
];

export default function App() {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [section, setSection] = useState('overview');
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  async function refreshUnread() {
    try {
      const data = await apiFetch<{ unreadNotifications: number }>('/api/auth/me');
      setUnreadCount(data.unreadNotifications);
    } catch {
      // ignore
    }
  }

  function handleAuthenticated(authenticatedUser: SafeUser) {
    setUser(authenticatedUser);
    setSection('overview');
    setTimeout(refreshUnread, 50);
  }

  async function handleLogout() {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setAuthToken(null);
    setUser(null);
    setUnreadCount(0);
    setSection('overview');
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const navItems = user.role === 'admin' ? ADMIN_NAV : user.role === 'company' ? COMPANY_NAV : STUDENT_NAV;
  const activeNav = navItems.find((n) => n.id === section) ?? navItems[0];
  const roleLabel =
    user.role === 'admin' ? 'Placement Officer' : user.role === 'company' ? 'Company Recruiter' : 'Student';

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="px-5 py-4 border-b border-slate-200">
        <BrandLogo variant="dark" size="md" />
        <div className="text-[11px] font-medium text-slate-500 mt-1.5 pl-0.5">{roleLabel} Workspace</div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                setSection(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-blue-50 text-blue-800'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 space-y-3">
        <div className="px-2">
          <div className="text-xs font-semibold text-slate-900 truncate">{user.name}</div>
          <div className="font-mono text-[11px] text-slate-500 truncate">{user.email}</div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex bg-slate-900/40">
          <div className="w-64 h-full relative">
            <button
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation"
              className="absolute right-3 top-4 z-10 p-1.5 text-slate-500 hover:text-slate-900"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </div>
          <div className="flex-1" onClick={() => setMobileNavOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-slate-500 truncate">
              <span>{roleLabel}</span>
              <span className="mx-2 text-slate-300">/</span>
              <span className="font-semibold text-slate-900">{activeNav.label}</span>
            </div>
          </div>

          <button
            onClick={() => setNotifOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5" />
            <span>Notifications</span>
            {unreadCount > 0 && (
              <span className="font-mono font-semibold text-blue-800 tabular-nums">({unreadCount})</span>
            )}
          </button>
        </header>

        <main key={`${user.role}-${section}`} className="flex-1 p-4 sm:p-8 max-w-[1360px] w-full mx-auto animate-fade-up">
          {user.role === 'student' && (
            <StudentPortal activeSection={section} onNavigate={setSection} onNotifyRefresh={refreshUnread} />
          )}
          {user.role === 'company' && <CompanyPortal user={user} activeSection={section} />}
          {user.role === 'admin' && section !== 'dbms' && <AdminPortal activeSection={section} />}
          {user.role === 'admin' && section === 'dbms' && <DbmsLab onResetLogout={handleLogout} />}
        </main>
      </div>

      <NotificationsDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        onUnreadChange={setUnreadCount}
      />
    </div>
  );
}

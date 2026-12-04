import {
  Activity,
  ArrowRightLeft,
  BedDouble,
  Bell,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FileCheck2,
  FolderHeart,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { STAFF_PROFILES, useStaff } from '../../context/StaffContext';
import { fetchDashboardSummary } from '../../services/dashboardApi';
import { fetchPatients } from '../../services/patientsApi';
import type { DashboardSummary, Patient } from '../../types/hms';

interface AppShellProps {
  children: ReactNode;
}

const HOSPITAL_ID = (import.meta.env.VITE_HOSPITAL_ID as string | undefined) || 'HOSP-001';
const HOSPITAL_NAME =
  (import.meta.env.VITE_HOSPITAL_NAME as string | undefined) || 'Metro General Hospital';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/patients', label: 'Patients', icon: Users, end: false },
  { to: '/admissions', label: 'Admissions', icon: BedDouble, end: false },
  { to: '/records', label: 'Medical Records', icon: FolderHeart, end: false },
  { to: '/discharges', label: 'Discharge Management', icon: FileCheck2, end: false },
  { to: '/transfers', label: 'DischargeBridge Transfers', icon: ArrowRightLeft, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
];

function getRouteMeta(pathname: string): { title: string; breadcrumbs: Array<{ label: string; to?: string }> } {
  if (pathname === '/') {
    return { title: 'Hospital Operations Overview', breadcrumbs: [{ label: 'Overview' }] };
  }
  if (pathname === '/patients') {
    return {
      title: 'Patient Directory',
      breadcrumbs: [{ label: 'Overview', to: '/' }, { label: 'Patients' }],
    };
  }
  if (pathname.startsWith('/patients/')) {
    return {
      title: 'Patient Medical Chart',
      breadcrumbs: [
        { label: 'Overview', to: '/' },
        { label: 'Patients', to: '/patients' },
        { label: 'Patient Profile' },
      ],
    };
  }
  if (pathname === '/admissions') {
    return {
      title: 'Admissions & Encounters',
      breadcrumbs: [{ label: 'Overview', to: '/' }, { label: 'Admissions' }],
    };
  }
  if (pathname === '/records') {
    return {
      title: 'Medical Records Registry',
      breadcrumbs: [{ label: 'Overview', to: '/' }, { label: 'Medical Records' }],
    };
  }
  if (pathname === '/discharges') {
    return {
      title: 'Discharge Management',
      breadcrumbs: [{ label: 'Overview', to: '/' }, { label: 'Discharge Management' }],
    };
  }
  if (pathname === '/transfers') {
    return {
      title: 'DischargeBridge Transfers',
      breadcrumbs: [{ label: 'Overview', to: '/' }, { label: 'DischargeBridge Transfers' }],
    };
  }
  if (pathname === '/settings') {
    return {
      title: 'Hospital & Integration Settings',
      breadcrumbs: [{ label: 'Overview', to: '/' }, { label: 'Settings' }],
    };
  }
  return { title: 'Hospital Administration', breadcrumbs: [{ label: 'Overview', to: '/' }] };
}

export function AppShell({ children }: AppShellProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { staff, setStaffById } = useStaff();

  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hms_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  // Global patient search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Patient[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  // Notifications & staff menus
  const [notifOpen, setNotifOpen] = useState(false);
  const [staffOpen, setStaffOpen] = useState(false);
  const [dashSummary, setDashSummary] = useState<DashboardSummary | null>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const staffRef = useRef<HTMLDivElement>(null);

  const routeMeta = getRouteMeta(location.pathname);
  const todayLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

  function toggleSidebar() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('hms_sidebar_collapsed', String(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  useEffect(() => {
    let active = true;
    fetchDashboardSummary()
      .then((summary) => {
        if (active) setDashSummary(summary);
      })
      .catch(() => {
        // Silently skip notification badge if offline
      });
    return () => {
      active = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetchPatients({ search: searchQuery.trim() });
        setSearchResults(res.slice(0, 6));
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (staffRef.current && !staffRef.current.contains(e.target as Node)) {
        setStaffOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const notifications: Array<{
    id: string;
    tone: 'critical' | 'warning' | 'info';
    title: string;
    detail: string;
    to: string;
  }> = [];

  if (dashSummary) {
    if (dashSummary.metrics.dischargebridge_failed > 0) {
      notifications.push({
        id: 'failed-transfers',
        tone: 'critical',
        title: `${dashSummary.metrics.dischargebridge_failed} failed DischargeBridge transfer(s)`,
        detail: 'Review error details and retry delivery.',
        to: '/transfers',
      });
    }
    if (dashSummary.metrics.ready_for_discharge > 0) {
      notifications.push({
        id: 'ready-discharge',
        tone: 'warning',
        title: `${dashSummary.metrics.ready_for_discharge} patient(s) ready for discharge`,
        detail: 'Complete verification and transmit discharge summary.',
        to: '/discharges',
      });
    }
    if (!dashSummary.system.dischargebridge_secret_configured) {
      notifications.push({
        id: 'secret-missing',
        tone: 'warning',
        title: 'Integration secret not configured',
        detail: 'Check server/.env DISCHARGEBRIDGE_INTEGRATION_SECRET.',
        to: '/settings',
      });
    }
  }

  return (
    <div className="flex min-h-screen bg-[#F4F6F9]">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex flex-col border-r border-slate-800/80 bg-[#0F2942] text-slate-200 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {/* Hospital Brand */}
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <Link to="/" className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-teal-500/20 border border-teal-400/30 text-teal-300">
              <Activity className="h-5 w-5" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold tracking-tight text-white">
                  {HOSPITAL_NAME}
                </p>
                <p className="truncate text-[11px] font-medium text-slate-300/80">
                  {HOSPITAL_ID} · Clinical Admin
                </p>
              </div>
            )}
          </Link>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                title={collapsed ? item.label : undefined}
                className={({ isActive }) =>
                  `group flex items-center gap-3 rounded-md px-3 py-2 text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-white/12 text-white shadow-2xs ring-1 ring-white/15'
                      : 'text-slate-300 hover:bg-white/6 hover:text-white'
                  } ${collapsed ? 'justify-center px-2' : ''}`
                }
              >
                <Icon className="h-4 w-4 shrink-0 text-teal-300" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom Environment & Collapse Control */}
        <div className="border-t border-white/10 p-3 space-y-2.5">
          {!collapsed && (
            <div className="rounded-md border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-slate-300">
              <p className="font-semibold text-teal-300">Simulation Environment</p>
              <p className="mt-0.5 leading-snug text-slate-300/80">
                Synthetic hospital records for DischargeBridge integration.
              </p>
            </div>
          )}

          <button
            type="button"
            onClick={toggleSidebar}
            className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/8 hover:text-white ${
              collapsed ? 'justify-center' : ''
            }`}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div
        className={`flex flex-1 flex-col transition-all duration-200 ${
          collapsed ? 'pl-[72px]' : 'pl-64'
        }`}
      >
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6">
          {/* Left: Breadcrumbs + Page Title */}
          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-[11px] text-slate-500">
              {routeMeta.breadcrumbs.map((crumb, idx) => (
                <span key={crumb.label} className="inline-flex items-center gap-1">
                  {idx > 0 && <ChevronRight className="h-3 w-3 text-slate-400" />}
                  {crumb.to ? (
                    <Link to={crumb.to} className="hover:text-slate-800">
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="font-medium text-slate-700">{crumb.label}</span>
                  )}
                </span>
              ))}
            </nav>
            <h1 className="truncate text-base font-semibold text-slate-900">{routeMeta.title}</h1>
          </div>

          {/* Right: Global Patient Search + Date + Notifications + Staff Profile */}
          <div className="flex items-center gap-3">
            {/* Global Patient Search */}
            <div ref={searchRef} className="relative hidden md:block w-72">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search patient name or ID (PAT-001)..."
                className="w-full rounded-md border border-slate-300 bg-slate-50 py-1.5 pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#0F2942] focus:bg-white focus:outline-none"
              />

              {searchOpen && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg">
                  {searching ? (
                    <div className="px-3 py-2.5 text-xs text-slate-500">Searching registry...</div>
                  ) : searchResults.length === 0 ? (
                    <div className="px-3 py-2.5 text-xs text-slate-500">
                      No matching patients for &ldquo;{searchQuery}&rdquo;
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100">
                      {searchResults.map((p) => (
                        <li key={p.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSearchOpen(false);
                              setSearchQuery('');
                              navigate(`/patients/${p.id}`);
                            }}
                            className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-slate-50"
                          >
                            <div>
                              <p className="font-medium text-slate-900">{p.full_name}</p>
                              <p className="text-[11px] text-slate-500">
                                {p.patient_code} · {p.age ?? '—'} yrs · {p.gender}
                              </p>
                            </div>
                            <span className="text-[11px] font-medium text-teal-700">
                              {p.latest_admission?.encounter_code || 'No encounter'}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {/* Current Date */}
            <div className="hidden xl:flex items-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-600">
              {todayLabel}
            </div>

            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-600 px-1 text-[10px] font-semibold text-white">
                    {notifications.length}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 rounded-lg border border-slate-200 bg-white shadow-xl">
                  <div className="border-b border-slate-200 px-4 py-2.5">
                    <p className="text-xs font-semibold text-slate-900">Clinical & Sync Alerts</p>
                  </div>
                  {notifications.length === 0 ? (
                    <div className="px-4 py-5 text-center text-xs text-slate-500">
                      All discharge workflows and integrations are up to date.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            navigate(n.to);
                          }}
                          className="flex w-full items-start gap-2.5 px-4 py-3 text-left hover:bg-slate-50"
                        >
                          {n.tone === 'critical' ? (
                            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                          ) : (
                            <ClipboardList className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                          )}
                          <div>
                            <p className="text-xs font-semibold text-slate-900">{n.title}</p>
                            <p className="mt-0.5 text-[11px] text-slate-500">{n.detail}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Staff Profile & Role Switcher */}
            <div ref={staffRef} className="relative">
              <button
                type="button"
                onClick={() => setStaffOpen((o) => !o)}
                className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-left hover:bg-slate-50"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded bg-[#0F2942] text-[11px] font-semibold text-white">
                  {staff.initials}
                </div>
                <div className="hidden sm:block leading-tight">
                  <p className="text-xs font-semibold text-slate-800">{staff.name}</p>
                  <p className="text-[10px] text-slate-500">{staff.role}</p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {staffOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 rounded-lg border border-slate-200 bg-white shadow-xl">
                  <div className="border-b border-slate-200 px-3.5 py-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      Active Demo Staff Profile
                    </p>
                  </div>
                  <div className="p-1.5">
                    {STAFF_PROFILES.map((member) => (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => {
                          setStaffById(member.id);
                          setStaffOpen(false);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-xs ${
                          member.id === staff.id
                            ? 'bg-slate-100 font-semibold text-slate-900'
                            : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-200 text-[10px] font-semibold text-slate-800">
                          {member.initials}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate">{member.name}</p>
                          <p className="truncate text-[11px] font-normal text-slate-500">
                            {member.role} · {member.department}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}

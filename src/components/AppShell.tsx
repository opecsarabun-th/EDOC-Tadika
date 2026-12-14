import { asset } from '../lib/assets';
import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  FolderOpen,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  MessageCircle,
  Newspaper,
  Search,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { showAlert } from '../lib/swal';
import { ROLE_LABELS } from '../lib/utils';
import { AppModule, TadikaNotification } from '../types/etadika';
import { OPEC_LOGO_URL, SystemWatermark } from './ui/SystemWatermark';

interface NavItem {
  id: AppModule;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
  iconColor: string;
  activeBg: string;
  mobileAccent: string;
  roles: string[];
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard ภาพรวม',
    shortLabel: 'ภาพรวม',
    icon: LayoutDashboard,
    iconBg: 'bg-emerald-100',
    iconColor: 'text-emerald-700',
    activeBg: 'bg-gradient-to-r from-emerald-700 to-teal-600 text-white shadow-sm',
    mobileAccent: 'text-emerald-700',
    roles: ['super_admin', 'agency_admin', 'center_admin', 'user'],
  },
  {
    id: 'centers',
    label: 'ข้อมูลศูนย์ตาดีกา',
    shortLabel: 'ศูนย์ตาดีกา',
    icon: Building2,
    iconBg: 'bg-teal-100',
    iconColor: 'text-teal-700',
    activeBg: 'bg-gradient-to-r from-teal-700 to-emerald-600 text-white shadow-sm',
    mobileAccent: 'text-teal-700',
    roles: ['super_admin', 'agency_admin', 'center_admin', 'user'],
  },
  {
    id: 'documents',
    label: 'ระบบจัดการเอกสาร',
    shortLabel: 'เอกสาร',
    icon: FolderOpen,
    iconBg: 'bg-amber-100',
    iconColor: 'text-amber-700',
    activeBg: 'bg-gradient-to-r from-amber-600 to-orange-600 text-white shadow-sm',
    mobileAccent: 'text-amber-700',
    roles: ['super_admin', 'agency_admin', 'center_admin', 'user'],
  },
  {
    id: 'news',
    label: 'ข่าวสารประชาสัมพันธ์',
    shortLabel: 'ข่าวสาร',
    icon: Newspaper,
    iconBg: 'bg-sky-100',
    iconColor: 'text-sky-700',
    activeBg: 'bg-gradient-to-r from-sky-700 to-blue-600 text-white shadow-sm',
    mobileAccent: 'text-sky-700',
    roles: ['super_admin', 'agency_admin', 'center_admin', 'user'],
  },
  {
    id: 'activities',
    label: 'กิจกรรมและโครงการ',
    shortLabel: 'กิจกรรม',
    icon: CalendarDays,
    iconBg: 'bg-rose-100',
    iconColor: 'text-rose-700',
    activeBg: 'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-sm',
    mobileAccent: 'text-rose-700',
    roles: ['super_admin', 'agency_admin', 'center_admin', 'user'],
  },
  {
    id: 'chat',
    label: 'แชทติดต่อเจ้าหน้าที่',
    shortLabel: 'แชท',
    icon: MessageCircle,
    iconBg: 'bg-sky-100',
    iconColor: 'text-blue-700',
    activeBg: 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-sm',
    mobileAccent: 'text-blue-700',
    roles: ['super_admin', 'agency_admin', 'center_admin', 'user'],
  },
  {
    id: 'reports',
    label: 'รายงานและสถิติ',
    shortLabel: 'รายงาน',
    icon: BarChart3,
    iconBg: 'bg-violet-100',
    iconColor: 'text-violet-700',
    activeBg: 'bg-gradient-to-r from-violet-700 to-purple-600 text-white shadow-sm',
    mobileAccent: 'text-violet-700',
    roles: ['super_admin', 'agency_admin', 'center_admin', 'user'],
  },
  {
    id: 'users',
    label: 'จัดการผู้ใช้งาน',
    shortLabel: 'ผู้ใช้งาน',
    icon: Users,
    iconBg: 'bg-indigo-100',
    iconColor: 'text-indigo-700',
    activeBg: 'bg-gradient-to-r from-indigo-700 to-blue-600 text-white shadow-sm',
    mobileAccent: 'text-indigo-700',
    roles: ['super_admin', 'agency_admin'],
  },
  {
    id: 'settings',
    label: 'ตั้งค่าระบบ',
    shortLabel: 'ตั้งค่า',
    icon: Settings,
    iconBg: 'bg-cyan-100',
    iconColor: 'text-cyan-700',
    activeBg: 'bg-gradient-to-r from-cyan-700 to-teal-600 text-white shadow-sm',
    mobileAccent: 'text-cyan-700',
    roles: ['super_admin'],
  },
];

const PRIMARY_BOTTOM_IDS: AppModule[] = ['dashboard', 'centers', 'documents', 'chat'];

export function AppShell({
  activeModule,
  onNavigate,
  children,
}: {
  activeModule: AppModule;
  onNavigate: (module: AppModule) => void;
  children: React.ReactNode;
}) {
  const { user, bootstrap, apiFetch, logout } = useAuth();
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<TadikaNotification[]>([]);
  const [chatUnread, setChatUnread] = useState(0);
  const [quickQuery, setQuickQuery] = useState('');

  const visibleNav = NAV_ITEMS.filter((item) => !user || item.roles.includes(user.role));
  const currentNav = visibleNav.find((n) => n.id === activeModule) || visibleNav[0];
  const primaryBottomItems = PRIMARY_BOTTOM_IDS.map((id) =>
    visibleNav.find((n) => n.id === id)
  ).filter((item): item is NavItem => Boolean(item));
  const isMoreTabActive = !PRIMARY_BOTTOM_IDS.includes(activeModule);

  const systemName = bootstrap?.settings?.systemName || 'E-TADIKA';
  const agencyName =
    bootstrap?.settings?.agencyName || 'สำนักงานการศึกษาเอกชนจังหวัดชายแดนภาคใต้';
  const logoUrl = bootstrap?.settings?.logoUrl || OPEC_LOGO_URL;

  useEffect(() => {
    const loadNotifs = async () => {
      try {
        const [dashRes, chatRes] = await Promise.all([
          apiFetch('/api/dashboard'),
          apiFetch('/api/chat/unread-count'),
        ]);
        if (dashRes.ok) {
          const d = await dashRes.json();
          setNotifications(d.notifications || []);
        }
        if (chatRes.ok) {
          const c = await chatRes.json();
          setChatUnread(c.unreadCount || 0);
        }
      } catch {
        // ignore silent background refresh
      }
    };
    loadNotifs();
  }, [activeModule]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAllRead = async () => {
    try {
      const res = await apiFetch('/api/notifications/mark-all-read', { method: 'POST' });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        showAlert.toastSuccess('อ่านการแจ้งเตือนทั้งหมดแล้ว');
      }
    } catch {
      showAlert.toastError('ไม่สามารถอัปเดตการแจ้งเตือนได้');
    }
  };

  const handleConfirmLogout = async () => {
    setMoreMenuOpen(false);
    const ok = await showAlert.confirmLogout();
    if (ok) {
      await logout();
      showAlert.toastInfo('ออกจากระบบเรียบร้อยแล้ว');
    }
  };

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim().toLowerCase();
    if (!q) return;
    if (q.includes('เอกสาร') || q.includes('หนังสือ') || q.includes('คำสั่ง')) {
      onNavigate('documents');
    } else if (q.includes('ข่าว') || q.includes('ประกาศ')) {
      onNavigate('news');
    } else if (q.includes('กิจกรรม') || q.includes('โครงการ') || q.includes('อบรม')) {
      onNavigate('activities');
    } else if (q.includes('แชท') || q.includes('ติดต่อ') || q.includes('ข้อความ')) {
      onNavigate('chat');
    } else if (q.includes('รายงาน') || q.includes('สถิติ') || q.includes('excel')) {
      onNavigate('reports');
    } else if (q.includes('ผู้ใช้') || q.includes('บัญชี') || q.includes('สิทธิ์')) {
      if (user?.role === 'super_admin' || user?.role === 'agency_admin') {
        onNavigate('users');
      }
    } else if (q.includes('ตั้งค่า') || q.includes('สำรอง')) {
      if (user?.role === 'super_admin') {
        onNavigate('settings');
      }
    } else {
      onNavigate('centers');
    }
    setQuickQuery('');
    setMoreMenuOpen(false);
  };

  const handleNavClick = (id: AppModule) => {
    onNavigate(id);
    setMoreMenuOpen(false);
    setNotifOpen(false);
  };

  return (
    <div className="min-h-screen relative flex">
      {/* Ambient Blurred Scenic Background & Colorful Atmospheric Wash */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-gradient-to-br from-emerald-50 via-sky-50 to-amber-50">
        <img
          src={asset('/src/assets/images/etadika_hero_banner_1796801019513.jpg')}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover blur-2xl scale-110 opacity-20 saturate-150"
        />
        <div className="absolute -top-28 -left-24 h-96 w-96 rounded-full bg-emerald-300/25 blur-3xl" />
        <div className="absolute top-1/3 -right-24 h-96 w-96 rounded-full bg-sky-300/25 blur-3xl" />
        <div className="absolute -bottom-24 left-1/3 h-80 w-80 rounded-full bg-amber-300/25 blur-3xl" />
        <SystemWatermark variant="ambient" />
      </div>

      {/* Desktop Left Sidebar (lg and above) */}
      <aside className="hidden lg:flex lg:static inset-y-0 left-0 z-40 w-64 bg-white/92 backdrop-blur-md border-r border-slate-200/90 flex-col shrink-0">
        <div className="h-16 px-4 border-b border-slate-200/80 flex items-center justify-between gap-2.5 shrink-0 bg-gradient-to-r from-emerald-50/80 to-white">
          <button
            type="button"
            onClick={() => handleNavClick('dashboard')}
            className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
          >
            <img
              src={logoUrl}
              alt="โลโก้ สช. E-TADIKA"
              referrerPolicy="no-referrer"
              className="h-10 w-10 rounded-full object-contain border border-amber-200 bg-white p-0.5 shrink-0 shadow-xs"
            />
            <div className="min-w-0">
              <span className="font-display text-base font-bold tracking-tight text-emerald-900 block whitespace-nowrap truncate">
                {systemName}
              </span>
              <span className="text-[10px] font-medium text-rose-800 block whitespace-nowrap truncate">
                สช. · E-TADIKA
              </span>
            </div>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap cursor-pointer ${
                  active
                    ? item.activeBg
                    : 'text-slate-700 hover:bg-white hover:shadow-xs hover:text-slate-900'
                }`}
              >
                <span
                  className={`h-7 w-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                    active ? 'bg-white/20 text-white' : `${item.iconBg} ${item.iconColor}`
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="truncate flex-1 text-left">{item.label}</span>
                {item.id === 'chat' && chatUnread > 0 && (
                  <span
                    className={`min-w-[20px] h-5 px-1.5 rounded-full text-[10px] font-bold flex items-center justify-center ${
                      active ? 'bg-white text-blue-700' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {chatUnread}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200/80 bg-gradient-to-r from-emerald-50/60 to-sky-50/50 flex items-center gap-2.5">
          <img
            src={OPEC_LOGO_URL}
            alt="ตราสัญลักษณ์ สช."
            className="h-8 w-8 rounded-full bg-white p-0.5 border border-amber-200 object-contain shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-800 truncate">{agencyName}</p>
            <p className="text-[11px] text-emerald-700 font-medium mt-0.5">
              ปีการศึกษา {bootstrap?.settings?.academicYear || '2569'}
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top App Bar (Compact on smartphone <=52px, standard on desktop) */}
        <header className="sticky top-0 z-30 h-[52px] sm:h-14 lg:h-16 bg-white/92 backdrop-blur-md border-b border-slate-200/80 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            {/* Mobile Brand Crest button */}
            <button
              type="button"
              onClick={() => handleNavClick('dashboard')}
              className="lg:hidden h-9 w-9 rounded-full bg-white border border-amber-200 p-0.5 shrink-0 flex items-center justify-center shadow-xs cursor-pointer"
              aria-label="กลับหน้าหลัก"
            >
              <img
                src={logoUrl}
                alt="สช. E-TADIKA"
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              {currentNav && (
                <span
                  className={`hidden sm:inline-flex h-7 w-7 rounded-lg items-center justify-center shrink-0 ${currentNav.iconBg} ${currentNav.iconColor}`}
                >
                  <currentNav.icon className="h-4 w-4" />
                </span>
              )}
              <span className="hidden md:inline text-slate-400 font-medium whitespace-nowrap">
                {systemName}
              </span>
              <span className="hidden md:inline text-slate-300">/</span>
              <div className="min-w-0">
                <span className="font-display text-sm sm:text-base font-semibold text-slate-900 truncate block leading-tight">
                  <span className="sm:hidden">{currentNav?.shortLabel || systemName}</span>
                  <span className="hidden sm:inline">{currentNav?.label}</span>
                </span>
                <span className="lg:hidden text-[10px] text-emerald-700 font-medium block truncate leading-tight">
                  {systemName} · {user ? ROLE_LABELS[user.role] || user.role : ''}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Search Jump Box (Desktop) */}
            <form onSubmit={handleQuickSearchSubmit} className="hidden md:block relative w-56 xl:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-600" />
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="ค้นหาเมนู เช่น เอกสาร, ศูนย์..."
                className="w-full h-9 rounded-lg border border-slate-200 bg-white/90 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-600 focus:outline-none"
              />
            </form>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="การแจ้งเตือน"
                className="relative h-9 w-9 sm:h-9 sm:w-9 rounded-lg border border-amber-200 bg-amber-50 flex items-center justify-center text-amber-600 hover:bg-amber-100 transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-red-600 text-[10px] font-mono font-bold text-white flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40 sm:hidden"
                    onClick={() => setNotifOpen(false)}
                  />
                  <div className="fixed left-3 right-3 top-14 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80 rounded-2xl border border-slate-200 bg-white shadow-xl p-3 z-50">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                      <span className="font-display text-xs font-semibold text-slate-900">
                        การแจ้งเตือนล่าสุด
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-[11px] font-medium text-emerald-700 hover:underline cursor-pointer"
                        >
                          อ่านทั้งหมด
                        </button>
                      )}
                    </div>
                    <div className="mt-2 max-h-72 overflow-y-auto space-y-2">
                      {notifications.length === 0 ? (
                        <p className="py-4 text-center text-xs text-slate-400">
                          ไม่มีการแจ้งเตือน
                        </p>
                      ) : (
                        notifications.slice(0, 6).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (n.linkModule) handleNavClick(n.linkModule);
                              setNotifOpen(false);
                            }}
                            className={`w-full text-left rounded-lg p-2.5 text-xs transition-colors cursor-pointer ${
                              n.isRead
                                ? 'bg-slate-50 text-slate-500 hover:bg-slate-100'
                                : 'bg-amber-50/80 text-slate-800 hover:bg-amber-100/70'
                            }`}
                          >
                            <p className="font-semibold text-slate-900">{n.title}</p>
                            <p className="mt-0.5 text-slate-600 line-clamp-2">{n.message}</p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* User Profile + Logout */}
            <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
              <div className="hidden sm:block text-right">
                <p className="text-xs font-semibold text-slate-900 leading-tight max-w-[150px] truncate">
                  {user?.fullName}
                </p>
                <p className="text-[11px] text-emerald-700 font-medium">
                  {user ? ROLE_LABELS[user.role] || user.role : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={handleConfirmLogout}
                title="ออกจากระบบ"
                aria-label="ออกจากระบบ"
                className="h-9 px-2.5 rounded-lg border border-rose-200 bg-rose-50 text-xs font-medium text-rose-700 hover:bg-rose-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogOut className="h-3.5 w-3.5 text-rose-600" />
                <span className="hidden md:inline">ออกจากระบบ</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Viewport (with extra bottom clearance for smartphone bottom tab bar) */}
        <main className="flex-1 px-3 py-3.5 sm:p-6 lg:p-8 pb-[84px] lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile App Bottom Sheet Drawer ("เมนูทั้งหมด") */}
      {moreMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex flex-col justify-end bg-slate-900/50 backdrop-blur-[2px]"
          onClick={() => setMoreMenuOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl bg-white border-t border-slate-200 shadow-2xl px-4 pt-3 pb-6 pb-safe max-h-[85dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <div className="w-10 h-1.5 rounded-full bg-slate-300 mx-auto mb-3" />

            <div className="flex items-center justify-between gap-3 mb-3.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={logoUrl}
                  alt="สช."
                  referrerPolicy="no-referrer"
                  className="h-10 w-10 rounded-full border border-amber-200 bg-white p-0.5 object-contain shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-slate-900 truncate">
                    เมนูระบบ {systemName}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {user?.fullName} · {user ? ROLE_LABELS[user.role] || user.role : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreMenuOpen(false)}
                aria-label="ปิดเมนู"
                className="h-10 w-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Mobile Quick Search */}
            <form onSubmit={handleQuickSearchSubmit} className="relative mb-4">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-600" />
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="ค้นหาเมนู เช่น ข่าวสาร, กิจกรรม, รายงาน..."
                className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-600 focus:outline-none"
              />
            </form>

            {/* Full App Launcher Grid */}
            <div className="grid grid-cols-3 gap-2.5">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`relative flex flex-col items-center justify-center gap-1.5 rounded-2xl p-3 min-h-[82px] border text-center transition-all cursor-pointer active:scale-[0.97] ${
                      active
                        ? `${item.activeBg} border-transparent`
                        : 'bg-slate-50/75 border-slate-200/80 text-slate-800 hover:bg-white'
                    }`}
                  >
                    <span
                      className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                        active ? 'bg-white/20 text-white' : `${item.iconBg} ${item.iconColor}`
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-[11px] font-semibold leading-tight line-clamp-1">
                      {item.shortLabel}
                    </span>
                    {item.id === 'chat' && chatUnread > 0 && (
                      <span className="absolute top-2 right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                        {chatUnread}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
              <span className="truncate">{agencyName}</span>
              <button
                type="button"
                onClick={handleConfirmLogout}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 text-rose-700 font-semibold shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                ออกจากระบบ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Native Smartphone Fixed Bottom Tab Navigation Bar (< lg) */}
      <nav
        aria-label="แถบเมนูหลักบนสมาร์ทโฟน"
        className="mobile-bottom-nav lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-6px_24px_-8px_rgba(15,23,42,0.12)] pb-safe no-print"
      >
        <div className="grid grid-cols-5 items-center h-[58px] px-1 max-w-xl mx-auto">
          {primaryBottomItems.map((item) => {
            const Icon = item.icon;
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative flex flex-col items-center justify-center h-full min-h-[48px] px-1 transition-all cursor-pointer active:scale-95 ${
                  active ? item.mobileAccent : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span
                  className={`h-7 w-11 rounded-full flex items-center justify-center transition-colors ${
                    active ? `${item.iconBg} ${item.iconColor}` : 'bg-transparent'
                  }`}
                >
                  <Icon className="h-[19px] w-[19px]" />
                </span>
                <span
                  className={`text-[10px] leading-tight mt-0.5 whitespace-nowrap truncate max-w-full ${
                    active ? 'font-bold' : 'font-medium'
                  }`}
                >
                  {item.shortLabel}
                </span>
                {item.id === 'chat' && chatUnread > 0 && (
                  <span className="absolute top-1 right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center ring-2 ring-white">
                    {chatUnread}
                  </span>
                )}
              </button>
            );
          })}

          {/* 5th Tab: More / All App Menus Sheet */}
          <button
            type="button"
            onClick={() => setMoreMenuOpen((v) => !v)}
            className={`relative flex flex-col items-center justify-center h-full min-h-[48px] px-1 transition-all cursor-pointer active:scale-95 ${
              moreMenuOpen || isMoreTabActive
                ? 'text-emerald-700'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <span
              className={`h-7 w-11 rounded-full flex items-center justify-center transition-colors ${
                moreMenuOpen || isMoreTabActive
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-transparent'
              }`}
            >
              <LayoutGrid className="h-[19px] w-[19px]" />
            </span>
            <span
              className={`text-[10px] leading-tight mt-0.5 whitespace-nowrap ${
                moreMenuOpen || isMoreTabActive ? 'font-bold' : 'font-medium'
              }`}
            >
              {isMoreTabActive && currentNav ? currentNav.shortLabel : 'เมนูทั้งหมด'}
            </span>
          </button>
        </div>
      </nav>
    </div>
  );
}

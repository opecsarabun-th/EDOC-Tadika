import { asset } from '../lib/assets';
import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  FileCheck2,
  FilePlus2,
  FileText,
  FolderKanban,
  FolderOpen,
  LayoutDashboard,
  MapPin,
  MessageCircle,
  Newspaper,
  Settings,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext';
import { showAlert } from '../lib/swal';
import { formatThaiDate } from '../lib/utils';
import { AppModule, TadikaActivity, TadikaNews, TadikaNotification } from '../types/etadika';
import { Button } from './ui/Primitives';
import { OPEC_LOGO_URL, SystemWatermark } from './ui/SystemWatermark';

interface DashboardData {
  stats: {
    totalCenters: number;
    activeCenters: number;
    submittedCenters: number;
    pendingSubmissionCenters: number;
    totalStudents: number;
    totalTeachers: number;
    totalDocuments: number;
  };
  documentStats: {
    totalDocuments: number;
    newDocuments30Days: number;
    totalCategories: number;
    topDownloads: number;
    totalDownloads: number;
    topDocumentTitle: string;
  };
  moduleSummary: {
    newsTotal: number;
    activitiesTotal: number;
    activitiesOngoing: number;
    unreadChatCount: number;
    usersTotal: number | null;
  };
  recentDocuments: {
    id: number;
    docNumber: string;
    title: string;
    category: string;
    academicYear: string;
    documentDate: string;
    downloads: number;
  }[];
  byDistrict: { district: string; province: string; total: number; active: number; students: number }[];
  bySubdistrict: { subdistrict: string; district: string; count: number }[];
  recentActivities: TadikaActivity[];
  dashboardNews: TadikaNews[];
  notifications: TadikaNotification[];
}

export function DashboardView({
  onNavigate,
}: {
  onNavigate: (module: AppModule) => void;
}) {
  const { user, bootstrap, apiFetch } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api/dashboard');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'ไม่สามารถโหลดข้อมูลได้');
      setData(json);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการโหลดข้อมูล');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [bootstrap?.locations]);

  const handleMarkNotificationRead = async (id: number) => {
    try {
      const res = await apiFetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
      if (res.ok && data) {
        setData({
          ...data,
          notifications: data.notifications.map((n) =>
            n.id === id ? { ...n, isRead: true } : n
          ),
        });
        showAlert.toastSuccess('รับทราบการแจ้งเตือนแล้ว');
      }
    } catch {
      showAlert.toastError('ไม่สามารถอัปเดตสถานะการแจ้งเตือนได้');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl border border-slate-200 bg-white/80 animate-pulse" />
          ))}
        </div>
        <div className="h-72 rounded-2xl border border-slate-200 bg-white/80 animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white/95 p-8 text-center">
        <AlertCircle className="h-8 w-8 text-red-600 mx-auto mb-2" />
        <p className="text-sm text-slate-700 font-medium">{error || 'ไม่พบข้อมูล'}</p>
        <Button variant="outline" size="sm" onClick={loadDashboard} className="mt-4">
          ลองโหลดใหม่อีกครั้ง
        </Button>
      </div>
    );
  }

  type QuickMenuCard = {
    id: AppModule;
    title: string;
    desc: string;
    metricLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    cardGradient: string;
    iconCircle: string;
    badgeColor: string;
    watermarkTone: 'emerald' | 'sky' | 'amber' | 'rose' | 'violet' | 'indigo' | 'teal';
    roles: string[];
  };

  const docStats = data.documentStats || {
    totalDocuments: data.stats.totalDocuments || 0,
    newDocuments30Days: 0,
    totalCategories: 0,
    topDownloads: 0,
    totalDownloads: 0,
    topDocumentTitle: '',
  };

  const modSummary = data.moduleSummary || {
    newsTotal: data.dashboardNews.length,
    activitiesTotal: data.recentActivities.length,
    activitiesOngoing: 0,
    unreadChatCount: 0,
    usersTotal: null,
  };

  const enabledProvincesList = (bootstrap?.locations?.provinces || []).filter(
    (p) => p.enabled !== false
  );
  const enabledDistrictsCount = enabledProvincesList.reduce(
    (acc, p) => acc + (p.districts || []).filter((d) => d.enabled !== false).length,
    0
  );

  const allMenuCards: QuickMenuCard[] = [
    {
      id: 'centers',
      title: 'ข้อมูลศูนย์ตาดีกา',
      desc: 'ทะเบียนศูนย์ มัสยิด ผู้รับผิดชอบ และสถานะการส่งข้อมูล',
      metricLabel: `${data.stats.totalCenters} ศูนย์ในพื้นที่`,
      icon: Building2,
      cardGradient: 'bg-gradient-to-br from-emerald-50 via-white to-teal-100/80 border-emerald-200',
      iconCircle: 'bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-sm',
      badgeColor: 'bg-emerald-100 text-emerald-800',
      watermarkTone: 'emerald',
      roles: ['super_admin', 'agency_admin', 'center_admin', 'user'],
    },
    {
      id: 'documents',
      title: 'ระบบจัดการเอกสาร',
      desc: 'หนังสือรับเข้า-ส่งออก คำสั่งแต่งตั้ง และเอกสารประจำศูนย์',
      metricLabel: `${docStats.totalDocuments} ฉบับ · ${docStats.totalCategories} หมวด`,
      icon: FolderOpen,
      cardGradient: 'bg-gradient-to-br from-amber-50 via-white to-orange-100/80 border-amber-200',
      iconCircle: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm',
      badgeColor: 'bg-amber-100 text-amber-800',
      watermarkTone: 'amber',
      roles: ['super_admin', 'agency_admin', 'center_admin', 'user'],
    },
    {
      id: 'news',
      title: 'ข่าวสารและประชาสัมพันธ์',
      desc: 'ประกาศหน่วยงาน กำหนดการ และข่าวสารสำคัญประจำวัน',
      metricLabel: `${modSummary.newsTotal} ข่าวเผยแพร่`,
      icon: Newspaper,
      cardGradient: 'bg-gradient-to-br from-sky-50 via-white to-cyan-100/80 border-sky-200',
      iconCircle: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sm',
      badgeColor: 'bg-sky-100 text-sky-800',
      watermarkTone: 'sky',
      roles: ['super_admin', 'agency_admin', 'center_admin', 'user'],
    },
    {
      id: 'activities',
      title: 'กิจกรรมและโครงการ',
      desc: 'ตาดีกาสัมพันธ์ อบรม ประชุม และรายงานผลการดำเนินงาน',
      metricLabel: `${modSummary.activitiesTotal} รายการ`,
      icon: CalendarDays,
      cardGradient: 'bg-gradient-to-br from-rose-50 via-white to-pink-100/80 border-rose-200',
      iconCircle: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-sm',
      badgeColor: 'bg-rose-100 text-rose-800',
      watermarkTone: 'rose',
      roles: ['super_admin', 'agency_admin', 'center_admin', 'user'],
    },
    {
      id: 'chat',
      title: 'แชทติดต่อเจ้าหน้าที่',
      desc: 'สอบถามข้อสงสัยและประสานงานระหว่างศูนย์ตาดีกากับ สช.อ.',
      metricLabel:
        modSummary.unreadChatCount > 0
          ? `${modSummary.unreadChatCount} ข้อความใหม่`
          : 'พร้อมให้บริการ',
      icon: MessageCircle,
      cardGradient: 'bg-gradient-to-br from-cyan-50 via-white to-blue-100/80 border-cyan-200',
      iconCircle: 'bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-sm',
      badgeColor: 'bg-cyan-100 text-cyan-800',
      watermarkTone: 'sky',
      roles: ['super_admin', 'agency_admin', 'center_admin', 'user'],
    },
    {
      id: 'reports',
      title: 'รายงานและสถิติ',
      desc: 'สรุปสถิติรายอำเภอ/ตำบล ส่งออก Excel และพิมพ์ PDF',
      metricLabel: '8 หมวดรายงาน',
      icon: BarChart3,
      cardGradient: 'bg-gradient-to-br from-violet-50 via-white to-purple-100/80 border-violet-200',
      iconCircle: 'bg-gradient-to-br from-violet-600 to-purple-600 text-white shadow-sm',
      badgeColor: 'bg-violet-100 text-violet-800',
      watermarkTone: 'violet',
      roles: ['super_admin', 'agency_admin', 'center_admin', 'user'],
    },
    {
      id: 'users',
      title: 'จัดการข้อมูลผู้ใช้งาน',
      desc: 'บัญชีผู้ใช้ บทบาทสิทธิ์การเข้าถึง และประวัติการเข้าสู่ระบบ',
      metricLabel:
        modSummary.usersTotal !== null ? `${modSummary.usersTotal} บัญชีผู้ใช้` : 'จัดการบัญชี',
      icon: Users,
      cardGradient: 'bg-gradient-to-br from-indigo-50 via-white to-blue-100/80 border-indigo-200',
      iconCircle: 'bg-gradient-to-br from-indigo-600 to-blue-600 text-white shadow-sm',
      badgeColor: 'bg-indigo-100 text-indigo-800',
      watermarkTone: 'indigo',
      roles: ['super_admin', 'agency_admin'],
    },
    {
      id: 'settings',
      title: 'ตั้งค่าระบบ',
      desc: 'ข้อมูลหน่วยงาน พื้นที่จังหวัด/อำเภอ และสำรองข้อมูลระบบ',
      metricLabel: `ปีการศึกษา ${bootstrap?.settings?.academicYear || '2569'}`,
      icon: Settings,
      cardGradient: 'bg-gradient-to-br from-cyan-50 via-white to-teal-100/80 border-cyan-200',
      iconCircle: 'bg-gradient-to-br from-cyan-600 to-teal-600 text-white shadow-sm',
      badgeColor: 'bg-teal-100 text-teal-800',
      watermarkTone: 'teal',
      roles: ['super_admin'],
    },
  ];

  const quickMenuCards = allMenuCards.filter((c) => !user || c.roles.includes(user.role));
  const maxSubdistrictCount = Math.max(1, ...data.bySubdistrict.map((s) => s.count));
  const logoUrl = bootstrap?.settings?.logoUrl || OPEC_LOGO_URL;

  return (
    <div className="space-y-5 sm:space-y-8">
      {/* Institutional Welcome Banner (Official สช. Emblem + Icon Watermark) */}
      <section className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-r from-emerald-900 via-teal-800 to-sky-900 p-4 sm:p-6 text-white shadow-sm">
        <SystemWatermark variant="header" tone="white" icon={LayoutDashboard} className="-right-2 -bottom-4 h-28 w-28 sm:h-36 sm:w-36" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4">
          <div className="flex items-start sm:items-center gap-3 sm:gap-4">
            <div className="h-12 w-12 sm:h-16 sm:w-16 rounded-full bg-white p-1 sm:p-1.5 shadow-md ring-2 ring-amber-300/65 shrink-0 flex items-center justify-center">
              <img
                src={logoUrl}
                alt="ตราสัญลักษณ์ สช."
                referrerPolicy="no-referrer"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-xs font-medium text-emerald-100 truncate">
                {bootstrap?.settings?.agencyName || 'สำนักงานการศึกษาเอกชนจังหวัดชายแดนภาคใต้'} · ปีการศึกษา{' '}
                {bootstrap?.settings?.academicYear || '2569'}
              </p>
              <h1 className="font-display fluid-h1 font-bold text-white mt-0.5 text-balance">
                {bootstrap?.settings?.systemSubtitle || 'ระบบสารสนเทศศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)'}
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] sm:text-xs text-emerald-100/90">
                <span>สวัสดีคุณ {user?.fullName}</span>
                {enabledProvincesList.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-[10px] sm:text-[11px] font-medium text-white">
                    <MapPin className="h-3 w-3 text-amber-300 shrink-0" />
                    <span className="truncate max-w-[230px] sm:max-w-none">
                      พื้นที่: {enabledProvincesList.map((p) => `จ.${p.name}`).join(', ')} ({enabledDistrictsCount} อำเภอ)
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {user?.role === 'super_admin' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate('settings')}
                className="bg-white/15 text-white border-white/30 hover:bg-white/25 text-xs"
              >
                <MapPin className="h-3.5 w-3.5" />
                ปรับพื้นที่จังหวัด/อำเภอ
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => onNavigate('centers')}
              className="bg-white/95 text-emerald-900 border-white/60 hover:bg-white text-xs"
            >
              ทะเบียนศูนย์ตาดีกา
            </Button>
          </div>
        </div>
      </section>

      {/* Section 1: Tadika Centers Summary (Filtered by Enabled Provinces & Districts) */}
      <section aria-label="สรุปข้อมูลศูนย์ตาดีกา">
        <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
          <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-emerald-700 shrink-0" />
            สรุปข้อมูลศูนย์ตาดีกาในระบบ
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('centers')}
            className="text-[11px] sm:text-xs font-medium text-emerald-700 hover:underline cursor-pointer whitespace-nowrap"
          >
            ดูรายชื่อทั้งหมด
          </button>
        </div>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-700 via-emerald-600 to-teal-600 p-3.5 sm:p-5 text-white shadow-sm">
            <SystemWatermark variant="card" tone="white" icon={Building2} />
            <div className="relative z-10 flex items-center justify-between gap-1.5">
              <span className="text-xs sm:text-sm font-medium text-emerald-50 leading-tight">ศูนย์ตาดีกาทั้งหมด</span>
              <span className="h-7 w-7 sm:h-9 sm:w-9 rounded-lg sm:rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <Building2 className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              </span>
            </div>
            <div className="relative z-10 mt-2 sm:mt-3 flex items-baseline gap-1.5">
              <span className="font-mono fluid-kpi font-bold tabular-nums">
                {data.stats.totalCenters}
              </span>
              <span className="text-[11px] sm:text-xs text-emerald-100">แห่ง</span>
            </div>
            <p className="relative z-10 mt-1.5 text-[10px] sm:text-xs text-emerald-100/95 tabular-nums truncate">
              {data.byDistrict.length} อำเภอ · {data.bySubdistrict.length} ตำบล
            </p>
          </div>

          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-sky-700 via-blue-600 to-indigo-600 p-3.5 sm:p-5 text-white shadow-sm">
            <SystemWatermark variant="card" tone="white" icon={CheckCircle2} />
            <div className="relative z-10 flex items-center justify-between gap-1.5">
              <span className="text-xs sm:text-sm font-medium text-sky-50 leading-tight">ศูนย์ที่เปิดใช้งาน</span>
              <span className="h-7 w-7 sm:h-9 sm:w-9 rounded-lg sm:rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              </span>
            </div>
            <div className="relative z-10 mt-2 sm:mt-3 flex items-baseline gap-1.5">
              <span className="font-mono fluid-kpi font-bold tabular-nums">
                {data.stats.activeCenters}
              </span>
              <span className="text-[11px] sm:text-xs text-sky-100">
                / {data.stats.totalCenters}
              </span>
            </div>
            <p className="relative z-10 mt-1.5 text-[10px] sm:text-xs text-sky-100/95 tabular-nums truncate">
              คิดเป็น{' '}
              {data.stats.totalCenters > 0
                ? Math.round((data.stats.activeCenters / data.stats.totalCenters) * 100)
                : 0}
              % ดำเนินงานปกติ
            </p>
          </div>

          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-teal-600 via-cyan-600 to-sky-600 p-3.5 sm:p-5 text-white shadow-sm">
            <SystemWatermark variant="card" tone="white" icon={FileCheck2} />
            <div className="relative z-10 flex items-center justify-between gap-1.5">
              <span className="text-xs sm:text-sm font-medium text-teal-50 leading-tight">ส่งข้อมูลแล้ว</span>
              <span className="h-7 w-7 sm:h-9 sm:w-9 rounded-lg sm:rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <FileCheck2 className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              </span>
            </div>
            <div className="relative z-10 mt-2 sm:mt-3 flex items-baseline gap-1.5">
              <span className="font-mono fluid-kpi font-bold tabular-nums">
                {data.stats.submittedCenters}
              </span>
              <span className="text-[11px] sm:text-xs text-teal-100">
                / {data.stats.totalCenters}
              </span>
            </div>
            <p className="relative z-10 mt-1.5 text-[10px] sm:text-xs text-teal-100/95 tabular-nums truncate">
              ครบถ้วน{' '}
              {data.stats.totalCenters > 0
                ? Math.round((data.stats.submittedCenters / data.stats.totalCenters) * 100)
                : 0}
              % ในพื้นที่
            </p>
          </div>

          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-600 via-orange-500 to-rose-500 p-3.5 sm:p-5 text-white shadow-sm">
            <SystemWatermark variant="card" tone="white" icon={AlertCircle} />
            <div className="relative z-10 flex items-center justify-between gap-1.5">
              <span className="text-xs sm:text-sm font-medium text-amber-50 leading-tight">ยังไม่ส่งข้อมูล</span>
              <span className="h-7 w-7 sm:h-9 sm:w-9 rounded-lg sm:rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <AlertCircle className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
              </span>
            </div>
            <div className="relative z-10 mt-2 sm:mt-3 flex items-baseline gap-1.5">
              <span className="font-mono fluid-kpi font-bold tabular-nums">
                {data.stats.pendingSubmissionCenters}
              </span>
              <span className="text-[11px] sm:text-xs text-amber-100">แห่ง</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('centers')}
              className="relative z-10 mt-1.5 inline-flex items-center gap-1 text-[10px] sm:text-xs font-medium text-white hover:underline cursor-pointer"
            >
              ตรวจสอบรายชื่อ
              <ArrowUpRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Section 2: Document Management System Summary */}
      <section aria-label="สรุปข้อมูลระบบจัดการเอกสาร">
        <div className="flex items-center justify-between gap-2 mb-2.5 sm:mb-3">
          <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-indigo-600 shrink-0" />
            สรุปข้อมูลระบบจัดการเอกสาร
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('documents')}
            className="text-[11px] sm:text-xs font-medium text-indigo-700 hover:underline cursor-pointer whitespace-nowrap"
          >
            เปิดคลังเอกสาร
          </button>
        </div>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-2.5 sm:gap-4">
          <button
            type="button"
            onClick={() => onNavigate('documents')}
            className="relative overflow-hidden text-left rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 via-white to-indigo-50/70 p-3.5 sm:p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            <SystemWatermark variant="card" tone="sky" icon={FileText} />
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
              <span className="h-9 w-9 sm:h-12 sm:w-12 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <FileText className="h-4 w-4 sm:h-6 sm:w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">เอกสารทั้งหมด</p>
                <p className="font-mono text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
                  {docStats.totalDocuments} <span className="text-[11px] sm:text-xs font-sans font-normal text-slate-500">ฉบับ</span>
                </p>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('documents')}
            className="relative overflow-hidden text-left rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50/70 p-3.5 sm:p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            <SystemWatermark variant="card" tone="emerald" icon={FilePlus2} />
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
              <span className="h-9 w-9 sm:h-12 sm:w-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <FilePlus2 className="h-4 w-4 sm:h-6 sm:w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">เอกสารใหม่ (30 วัน)</p>
                <p className="font-mono text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
                  {docStats.newDocuments30Days}{' '}
                  <span className="text-[11px] sm:text-xs font-sans font-normal text-slate-500">ฉบับ</span>
                </p>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('documents')}
            className="relative overflow-hidden text-left rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50/70 p-3.5 sm:p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            <SystemWatermark variant="card" tone="amber" icon={FolderKanban} />
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
              <span className="h-9 w-9 sm:h-12 sm:w-12 rounded-xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                <FolderKanban className="h-4 w-4 sm:h-6 sm:w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">หมวดหมู่ทั้งหมด</p>
                <p className="font-mono text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
                  {docStats.totalCategories}{' '}
                  <span className="text-[11px] sm:text-xs font-sans font-normal text-slate-500">หมวดหมู่</span>
                </p>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('documents')}
            className="relative overflow-hidden text-left rounded-2xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-indigo-50/70 p-3.5 sm:p-5 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all cursor-pointer"
          >
            <SystemWatermark variant="card" tone="violet" icon={TrendingUp} />
            <div className="relative z-10 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
              <span className="h-9 w-9 sm:h-12 sm:w-12 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <TrendingUp className="h-4 w-4 sm:h-6 sm:w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">ดาวน์โหลดบ่อย</p>
                <p className="font-mono text-xl sm:text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
                  {docStats.topDownloads}{' '}
                  <span className="text-[10px] sm:text-xs font-sans font-normal text-slate-500">
                    ครั้ง · รวม {docStats.totalDownloads}
                  </span>
                </p>
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Section 3: Quick-Access System Menu Cards with Matching Icon Watermarks & Real System Counts */}
      <section aria-label="เมนูหลักของระบบ">
        <div className="flex items-center justify-between mb-2.5 sm:mb-4">
          <div>
            <h2 className="font-display fluid-h2 font-semibold text-slate-900">
              เมนูหลักบริหารจัดการระบบ E-TADIKA
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              แตะที่การ์ดเมนูเพื่อเข้าสู่หน้าจัดการข้อมูลแต่ละส่วนในระบบ
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-4">
          {quickMenuCards.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.id)}
                className={`group relative overflow-hidden text-left rounded-2xl border p-3.5 sm:p-5 transition-all duration-150 hover:-translate-y-1 hover:shadow-md active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${card.cardGradient}`}
              >
                <SystemWatermark variant="card" tone={card.watermarkTone} icon={card.icon} />
                <div className="relative z-10 flex items-start justify-between gap-2">
                  <div
                    className={`h-9 w-9 sm:h-11 sm:w-11 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-110 ${card.iconCircle}`}
                  >
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                  </div>
                  <span className={`inline-flex items-center rounded-md px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-semibold truncate max-w-[100px] sm:max-w-none ${card.badgeColor}`}>
                    {card.metricLabel}
                  </span>
                </div>
                <h3 className="relative z-10 mt-2.5 sm:mt-4 font-display text-xs sm:text-base font-semibold text-slate-900 flex items-center justify-between gap-1.5">
                  <span className="line-clamp-1">{card.title}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-slate-400 group-hover:text-slate-700 transition-colors shrink-0" />
                </h3>
                <p className="relative z-10 mt-1 text-[11px] sm:text-xs leading-relaxed text-slate-600 line-clamp-2">
                  {card.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 4: Charts + Subdistrict Breakdown (Enabled Provinces & Districts Only) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        <div className="relative overflow-hidden lg:col-span-8 rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-xs p-4 sm:p-6 shadow-xs">
          <SystemWatermark variant="emblem" tone="violet" icon={BarChart3} className="-right-6 -bottom-6 opacity-60" />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 sm:mb-6">
            <div className="flex items-center gap-3">
              <span className="h-9 w-9 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
                <BarChart3 className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900">
                  สถิติจำนวนศูนย์ตาดีกาแยกตามอำเภอ
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                  แสดงเฉพาะจังหวัดและอำเภอที่เปิดแสดงผล ({data.byDistrict.length} อำเภอ)
                </p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => onNavigate('reports')} className="self-start sm:self-auto">
              ดูรายงานฉบับเต็ม
            </Button>
          </div>
          {data.byDistrict.length === 0 ? (
            <div className="h-56 sm:h-64 flex flex-col items-center justify-center text-center text-slate-400 text-sm">
              <MapPin className="h-8 w-8 mb-2 text-slate-300" />
              ไม่พบข้อมูลศูนย์ในจังหวัดหรืออำเภอที่เลือกแสดงผล
            </div>
          ) : (
            <div className="h-56 sm:h-72 w-full relative z-10">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.byDistrict} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="district"
                    tick={{ fill: '#475569', fontSize: 11 }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: '#475569', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="total" name="ศูนย์ทั้งหมด (แห่ง)" fill="#047857" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="active" name="เปิดใช้งาน (แห่ง)" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-xs p-4 sm:p-6 shadow-xs flex flex-col">
          <div className="flex items-center gap-3 mb-4 sm:mb-5">
            <span className="h-9 w-9 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
              <MapPin className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900">
                จำนวนศูนย์แยกตามตำบล
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5">
                สรุปรายพื้นที่ตำบลในอำเภอที่เปิดแสดง
              </p>
            </div>
          </div>
          <div className="space-y-3.5 overflow-y-auto max-h-64 pr-1">
            {data.bySubdistrict.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-400">
                ไม่มีข้อมูลพื้นที่ตำบลในขอบเขตที่เลือก
              </p>
            ) : (
              data.bySubdistrict.map((item, idx) => {
                const barColors = [
                  'bg-emerald-600',
                  'bg-sky-600',
                  'bg-violet-600',
                  'bg-amber-500',
                  'bg-rose-500',
                  'bg-teal-600',
                ];
                return (
                  <div key={`${item.district}-${item.subdistrict}`}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-700">
                        ต.{item.subdistrict} <span className="text-slate-400">· อ.{item.district}</span>
                      </span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {item.count} ศูนย์
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColors[idx % barColors.length]}`}
                        style={{ width: `${Math.round((item.count / maxSubdistrictCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* Section 5: News, Recent Documents, Activities, and Notifications */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        {/* News Announcements */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-xs p-4 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center">
                <Newspaper className="h-4 w-4" />
              </span>
              <h3 className="font-display text-base font-semibold text-slate-900">
                ข่าวประชาสัมพันธ์ล่าสุด
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('news')}
              className="text-xs font-medium text-sky-700 hover:underline cursor-pointer"
            >
              ดูทั้งหมด
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {data.dashboardNews.map((item) => (
              <article
                key={item.id}
                onClick={() => onNavigate('news')}
                className="py-3 first:pt-0 last:pb-0 flex gap-3 cursor-pointer group"
              >
                <div className="h-14 w-18 rounded-lg overflow-hidden bg-slate-100 shrink-0 border border-slate-200">
                  <img
                    src={item.imageUrl || asset('/src/assets/images/etadika_hero_banner_1796801019513.jpg')}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-150"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-medium text-sky-700">{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatThaiDate(item.publishDate)}</span>
                  </div>
                  <h4 className="mt-1 text-sm font-semibold text-slate-900 line-clamp-2 group-hover:text-emerald-800">
                    {item.title}
                  </h4>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* Recent Documents */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-xs p-4 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <span className="h-8 w-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <FileText className="h-4 w-4" />
              </span>
              <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900">
                เอกสารอัปโหลดล่าสุด
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('documents')}
              className="text-xs font-medium text-indigo-700 hover:underline cursor-pointer"
            >
              ดูทั้งหมด
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {(data.recentDocuments || []).length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-400">ยังไม่มีเอกสารในระบบ</p>
            ) : (
              (data.recentDocuments || []).slice(0, 4).map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => onNavigate('documents')}
                  className="py-3 first:pt-0 last:pb-0 cursor-pointer group"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-indigo-700">{doc.docNumber}</span>
                    <span className="tabular-nums">{formatThaiDate(doc.documentDate)}</span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-slate-900 line-clamp-1 group-hover:text-indigo-700">
                    {doc.title}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {doc.category} · ดาวน์โหลด {doc.downloads || 0} ครั้ง
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Activities + Notifications */}
        <div className="lg:col-span-4 space-y-4 sm:space-y-6">
          <div className="rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-xs p-4 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <span className="h-8 w-8 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center">
                  <CalendarDays className="h-4 w-4" />
                </span>
                <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900">
                  รายการกิจกรรมล่าสุด
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('activities')}
                className="text-xs font-medium text-rose-700 hover:underline cursor-pointer"
              >
                จัดการกิจกรรม
              </button>
            </div>
            <div className="divide-y divide-slate-100">
              {data.recentActivities.slice(0, 3).map((act) => (
                <div key={act.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-medium text-rose-700">
                      {act.type} · {act.category}
                    </span>
                    <span className="tabular-nums">{formatThaiDate(act.startDate)}</span>
                  </div>
                  <p className="mt-0.5 text-sm font-medium text-slate-900 line-clamp-1">
                    {act.title}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200/90 bg-white/95 backdrop-blur-xs p-4 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="h-8 w-8 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center">
                  <Bell className="h-4 w-4" />
                </span>
                <h3 className="font-display text-base font-semibold text-slate-900">
                  การแจ้งเตือน
                </h3>
              </div>
              <span className="font-mono text-xs font-semibold text-amber-700 tabular-nums">
                {data.notifications.filter((n) => !n.isRead).length} ใหม่
              </span>
            </div>
            <div className="space-y-2.5">
              {data.notifications.slice(0, 3).map((notif) => (
                <div
                  key={notif.id}
                  className={`rounded-xl border p-3 text-xs ${
                    notif.isRead
                      ? 'border-slate-100 bg-slate-50/70 text-slate-500'
                      : 'border-amber-200 bg-amber-50/60 text-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-slate-900">{notif.title}</p>
                    {!notif.isRead && (
                      <Activity className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                    )}
                  </div>
                  <p className="mt-1 leading-relaxed text-slate-600">{notif.message}</p>
                  {!notif.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkNotificationRead(notif.id)}
                      className="mt-1.5 text-[11px] font-medium text-emerald-700 hover:underline cursor-pointer"
                    >
                      ทำเครื่องหมายว่าอ่านแล้ว
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

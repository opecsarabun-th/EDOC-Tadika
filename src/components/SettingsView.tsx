import React, { useEffect, useState } from 'react';
import {
  Building,
  DatabaseBackup,
  FolderKanban,
  History,
  MapPin,
  Plus,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { showAlert } from '../lib/swal';
import { AuditLogEntry, GeneralSettings } from '../types/etadika';
import { Button, Input, Select } from './ui/Primitives';
import { OPEC_LOGO_URL, SystemWatermark } from './ui/SystemWatermark';
import { resolveAssetUrl } from '../lib/utils';

type SettingsTab = 'general' | 'categories' | 'locations' | 'roles' | 'backup' | 'audit';

interface DistrictEntry {
  name: string;
  enabled?: boolean;
  subdistricts: string[];
}

interface ProvinceEntry {
  name: string;
  enabled?: boolean;
  districts: DistrictEntry[];
}

interface RoleConfigItem {
  role: string;
  label: string;
  description: string;
  modules: string[];
}

const DEFAULT_ROLES: RoleConfigItem[] = [
  {
    role: 'super_admin',
    label: 'ผู้ดูแลระบบหลัก (Super Admin)',
    description: 'เข้าถึงและจัดการข้อมูลทุกส่วน ผู้ใช้งาน ระบบตั้งค่า และสำรองฐานข้อมูล',
    modules: ['dashboard', 'centers', 'documents', 'news', 'activities', 'chat', 'reports', 'users', 'settings'],
  },
  {
    role: 'agency_admin',
    label: 'ผู้ดูแลระดับหน่วยงาน (Agency Admin)',
    description: 'บริหารจัดการศูนย์ตาดีกา เอกสาร ข่าวสาร กิจกรรม ตอบแชทศูนย์ และรายงานภายในเขตพื้นที่',
    modules: ['dashboard', 'centers', 'documents', 'news', 'activities', 'chat', 'reports', 'users'],
  },
  {
    role: 'center_admin',
    label: 'ผู้รับผิดชอบศูนย์ตาดีกา (Center Admin)',
    description: 'ปรับปรุงข้อมูลศูนย์ของตนเอง อัปโหลดเอกสารประจำศูนย์ กิจกรรม และแชทติดต่อเจ้าหน้าที่',
    modules: ['dashboard', 'centers', 'documents', 'news', 'activities', 'chat', 'reports'],
  },
  {
    role: 'user',
    label: 'ผู้ใช้งานทั่วไป (User)',
    description: 'ดูภาพรวมระบบ ดาวน์โหลดเอกสารทั่วไป อ่านข่าวสาร กิจกรรม และแชทติดต่อเจ้าหน้าที่',
    modules: ['dashboard', 'centers', 'documents', 'news', 'activities', 'chat', 'reports'],
  },
];

const MODULE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  centers: 'ข้อมูลศูนย์ตาดีกา',
  documents: 'คลังเอกสาร',
  news: 'ข่าวสาร',
  activities: 'กิจกรรม/โครงการ',
  chat: 'แชทเจ้าหน้าที่',
  reports: 'รายงานสถิติ',
  users: 'จัดการผู้ใช้งาน',
  settings: 'ตั้งค่าระบบ',
};

export function SettingsView() {
  const { apiFetch, refreshBootstrap } = useAuth();
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [general, setGeneral] = useState<GeneralSettings>({
    systemName: 'E-TADIKA',
    systemSubtitle: 'ระบบสารสนเทศศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)',
    agencyName: 'สำนักงานการศึกษาเอกชนจังหวัดชายแดนภาคใต้',
    academicYear: '2569',
    logoUrl: OPEC_LOGO_URL,
    contactEmail: '',
    contactPhone: '',
  });

  // Categories state
  const [docCategories, setDocCategories] = useState<string[]>([]);
  const [newsCategories, setNewsCategories] = useState<string[]>([]);
  const [activityCategories, setActivityCategories] = useState<string[]>([]);
  const [newDocCat, setNewDocCat] = useState('');
  const [newNewsCat, setNewNewsCat] = useState('');
  const [newActCat, setNewActCat] = useState('');

  // Locations state
  const [provinces, setProvinces] = useState<ProvinceEntry[]>([]);
  const [selectedProvinceName, setSelectedProvinceName] = useState('');
  const [newProvinceName, setNewProvinceName] = useState('');
  const [newDistrictName, setNewDistrictName] = useState('');
  const [newSubdistrictName, setNewSubdistrictName] = useState('');
  const [selectedDistrictName, setSelectedDistrictName] = useState('');

  // Roles config
  const [rolesConfig, setRolesConfig] = useState<RoleConfigItem[]>(DEFAULT_ROLES);

  // Audit logs
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [sRes, aRes] = await Promise.all([
          apiFetch('/api/settings'),
          apiFetch('/api/audit-logs'),
        ]);
        if (sRes.ok) {
          const map = await sRes.json();
          if (map.general) setGeneral(map.general);
          if (map.categories) {
            setDocCategories(map.categories.documentCategories || []);
            setNewsCategories(map.categories.newsCategories || []);
            setActivityCategories(map.categories.activityCategories || []);
          }
          if (map.locations?.provinces && Array.isArray(map.locations.provinces)) {
            setProvinces(map.locations.provinces);
            if (map.locations.provinces.length > 0) {
              setSelectedProvinceName(map.locations.provinces[0].name);
              if (map.locations.provinces[0].districts?.length > 0) {
                setSelectedDistrictName(map.locations.provinces[0].districts[0].name);
              }
            }
          }
          if (map.roles?.items && Array.isArray(map.roles.items)) {
            setRolesConfig(map.roles.items);
          }
        }
        if (aRes.ok) setAuditLogs(await aRes.json());
      } catch {
        showAlert.toastError('ไม่สามารถโหลดการตั้งค่าระบบได้');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch('/api/settings/general', {
        method: 'PUT',
        body: JSON.stringify({ value: general }),
      });
      if (!res.ok) throw new Error('บันทึกไม่สำเร็จ');
      await refreshBootstrap();
      showAlert.success('บันทึกสำเร็จ', 'บันทึกข้อมูลระบบและหน่วยงานเรียบร้อยแล้ว');
    } catch {
      showAlert.error('บันทึกไม่สำเร็จ', 'ไม่สามารถบันทึกการตั้งค่าได้');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCategories = async () => {
    setSaving(true);
    try {
      const res = await apiFetch('/api/settings/categories', {
        method: 'PUT',
        body: JSON.stringify({
          value: {
            documentCategories: docCategories,
            newsCategories,
            activityCategories,
          },
        }),
      });
      if (!res.ok) throw new Error('บันทึกไม่สำเร็จ');
      showAlert.success('บันทึกสำเร็จ', 'บันทึกหมวดหมู่เอกสาร ข่าวสาร และกิจกรรมเรียบร้อยแล้ว');
    } catch {
      showAlert.error('บันทึกไม่สำเร็จ', 'ไม่สามารถบันทึกหมวดหมู่ได้');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLocations = async () => {
    setSaving(true);
    try {
      const res = await apiFetch('/api/settings/locations', {
        method: 'PUT',
        body: JSON.stringify({ value: { provinces } }),
      });
      if (!res.ok) throw new Error('บันทึกไม่สำเร็จ');
      await refreshBootstrap();
      showAlert.success(
        'บันทึกสำเร็จ',
        'บันทึกข้อมูลจังหวัด อำเภอ และตำบลที่เปิดแสดงผลเรียบร้อยแล้ว'
      );
    } catch {
      showAlert.error('บันทึกไม่สำเร็จ', 'ไม่สามารถบันทึกข้อมูลพื้นที่ได้');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveRoles = async () => {
    setSaving(true);
    try {
      const res = await apiFetch('/api/settings/roles', {
        method: 'PUT',
        body: JSON.stringify({ value: { items: rolesConfig } }),
      });
      if (!res.ok) throw new Error('บันทึกไม่สำเร็จ');
      showAlert.success('บันทึกสำเร็จ', 'บันทึกกำหนดสิทธิ์การใช้งานตามบทบาทเรียบร้อยแล้ว');
    } catch {
      showAlert.error('บันทึกไม่สำเร็จ', 'ไม่สามารถบันทึกสิทธิ์บทบาทได้');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadBackup = async () => {
    try {
      const res = await apiFetch('/api/settings/backup');
      if (!res.ok) throw new Error('ไม่สามารถสำรองข้อมูลได้');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `etadika-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showAlert.success('สำรองข้อมูลสำเร็จ', 'ส่งออกไฟล์สำรองข้อมูลระบบเรียบร้อยแล้ว');
    } catch {
      showAlert.error('เกิดข้อผิดพลาด', 'ไม่สามารถส่งออกไฟล์สำรองข้อมูลได้');
    }
  };

  const tabs: {
    id: SettingsTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconColor: string;
  }[] = [
    { id: 'general', label: 'ข้อมูลหน่วยงานและระบบ', icon: Building, iconColor: 'text-teal-600' },
    { id: 'categories', label: 'จัดการหมวดหมู่', icon: FolderKanban, iconColor: 'text-indigo-600' },
    { id: 'locations', label: 'พื้นที่จังหวัด/อำเภอ/ตำบล', icon: MapPin, iconColor: 'text-emerald-600' },
    { id: 'roles', label: 'บทบาทและสิทธิ์', icon: ShieldCheck, iconColor: 'text-violet-600' },
    { id: 'backup', label: 'สำรองข้อมูล', icon: DatabaseBackup, iconColor: 'text-amber-600' },
    { id: 'audit', label: 'ประวัติการแก้ไข', icon: History, iconColor: 'text-sky-600' },
  ];

  const currentProvince = provinces.find((p) => p.name === selectedProvinceName) || provinces[0];

  const handleToggleProvince = (provinceName: string) => {
    setProvinces((prev) =>
      prev.map((p) =>
        p.name === provinceName ? { ...p, enabled: p.enabled === false } : p
      )
    );
  };

  const handleSetAllProvinces = (enabled: boolean) => {
    setProvinces((prev) => prev.map((p) => ({ ...p, enabled })));
  };

  const handleAddProvince = () => {
    const clean = newProvinceName.trim().replace(/^จ\./, '').replace(/^จังหวัด/, '');
    if (!clean) return;
    if (provinces.some((p) => p.name === clean)) {
      showAlert.toastWarning('มีจังหวัดนี้อยู่แล้ว');
      return;
    }
    setProvinces((prev) => [...prev, { name: clean, enabled: true, districts: [] }]);
    setSelectedProvinceName(clean);
    setSelectedDistrictName('');
    setNewProvinceName('');
  };

  const handleToggleDistrict = (districtName: string) => {
    if (!currentProvince) return;
    setProvinces((prev) =>
      prev.map((p) =>
        p.name === currentProvince.name
          ? {
              ...p,
              districts: p.districts.map((d) =>
                d.name === districtName ? { ...d, enabled: d.enabled === false } : d
              ),
            }
          : p
      )
    );
  };

  const handleSetAllDistricts = (enabled: boolean) => {
    if (!currentProvince) return;
    setProvinces((prev) =>
      prev.map((p) =>
        p.name === currentProvince.name
          ? {
              ...p,
              districts: p.districts.map((d) => ({ ...d, enabled })),
            }
          : p
      )
    );
  };

  const handleAddDistrict = () => {
    const clean = newDistrictName.trim();
    if (!clean || !currentProvince) return;
    if (currentProvince.districts.some((d) => d.name === clean)) {
      showAlert.toastWarning('มีอำเภอนี้อยู่แล้ว');
      return;
    }
    setProvinces((prev) =>
      prev.map((p) =>
        p.name === currentProvince.name
          ? {
              ...p,
              districts: [...p.districts, { name: clean, enabled: true, subdistricts: [] }],
            }
          : p
      )
    );
    setSelectedDistrictName(clean);
    setNewDistrictName('');
  };

  const handleAddSubdistrict = () => {
    const clean = newSubdistrictName.trim();
    if (!clean || !currentProvince || !selectedDistrictName) return;
    setProvinces((prev) =>
      prev.map((p) =>
        p.name === currentProvince.name
          ? {
              ...p,
              districts: p.districts.map((d) =>
                d.name === selectedDistrictName && !d.subdistricts.includes(clean)
                  ? { ...d, subdistricts: [...d.subdistricts, clean] }
                  : d
              ),
            }
          : p
      )
    );
    setNewSubdistrictName('');
  };

  const toggleRoleModule = (roleKey: string, mod: string) => {
    if (roleKey === 'super_admin' && mod === 'settings') return; // always keep settings for super_admin
    setRolesConfig((prev) =>
      prev.map((r) => {
        if (r.role !== roleKey) return r;
        const exists = r.modules.includes(mod);
        return {
          ...r,
          modules: exists ? r.modules.filter((m) => m !== mod) : [...r.modules, mod],
        };
      })
    );
  };

  if (loading) {
    return <div className="h-72 rounded-2xl border border-slate-200 bg-white animate-pulse" />;
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-slate-200/80 pb-3 sm:pb-4">
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 sm:h-12 sm:w-12 rounded-2xl bg-gradient-to-br from-cyan-600 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <Settings className="h-5 w-5 sm:h-6 sm:w-6" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display fluid-h2 font-bold bg-clip-text text-transparent bg-gradient-to-r from-teal-700 to-cyan-700">
              ตั้งค่าระบบและบริหารข้อมูลหลัก
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              เลือกหมวดการตั้งค่าจากแถบเมนูด้านบนเพื่อจัดการทีละส่วน
            </p>
          </div>
        </div>
      </div>

      {/* Top Tab Navbar (Admin.html style) */}
      <div className="border-b border-slate-200 overflow-x-auto no-scrollbar bg-white/85 backdrop-blur-xs rounded-t-2xl px-3 sm:px-4">
        <nav className="-mb-px flex space-x-5 sm:space-x-8 min-w-max" aria-label="Settings Tabs">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`whitespace-nowrap py-3 sm:py-4 px-1 border-b-2 text-xs sm:text-sm flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'border-teal-600 text-teal-700 font-bold'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300 font-medium'
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? 'text-teal-600' : tab.iconColor}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Single Active Panel Content */}
      {activeTab === 'general' && (
        <form
          onSubmit={handleSaveGeneral}
          className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-teal-200/80 bg-white/95 backdrop-blur-xs p-4 sm:p-6 lg:p-8 shadow-xs space-y-5 max-w-4xl"
        >
          <SystemWatermark variant="emblem" tone="teal" icon={Building} className="-right-4 -bottom-4" />
          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 sm:h-12 sm:w-12 rounded-full bg-white border border-amber-200 p-1 shadow-xs shrink-0 flex items-center justify-center">
                <img
                  src={resolveAssetUrl(general.logoUrl, OPEC_LOGO_URL)}
                  alt="โลโก้หน่วยงาน สช."
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
                  ข้อมูลหน่วยงานและระบบ
                </h3>
                <p className="text-xs text-slate-500">
                  ปรับแต่งชื่อระบบ ปีการศึกษา ตราสัญลักษณ์ สช. และข้อมูลติดต่อของหน่วยงานต้นสังกัด
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-start sm:self-auto shrink-0"
              onClick={() => setGeneral({ ...general, logoUrl: OPEC_LOGO_URL })}
            >
              ใช้โลโก้ สช. มาตรฐาน
            </Button>
          </div>

          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อระบบ</label>
              <Input
                value={general.systemName}
                onChange={(e) => setGeneral({ ...general, systemName: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ปีการศึกษา</label>
              <Input
                value={general.academicYear}
                onChange={(e) => setGeneral({ ...general, academicYear: e.target.value })}
              />
            </div>
          </div>

          <div className="relative z-10">
            <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อระบบเต็ม</label>
            <Input
              value={general.systemSubtitle}
              onChange={(e) => setGeneral({ ...general, systemSubtitle: e.target.value })}
            />
          </div>

          <div className="relative z-10">
            <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อหน่วยงาน</label>
            <Input
              value={general.agencyName}
              onChange={(e) => setGeneral({ ...general, agencyName: e.target.value })}
            />
          </div>

          <div className="relative z-10 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">อีเมลติดต่อ</label>
              <Input
                value={general.contactEmail || ''}
                onChange={(e) => setGeneral({ ...general, contactEmail: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                เบอร์โทรติดต่อ
              </label>
              <Input
                value={general.contactPhone || ''}
                onChange={(e) => setGeneral({ ...general, contactPhone: e.target.value })}
              />
            </div>
          </div>

          <div className="relative z-10 pt-3 flex justify-end border-t border-slate-100">
            <Button type="submit" variant="primary" disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูลหน่วยงาน'}
            </Button>
          </div>
        </form>
      )}

      {activeTab === 'categories' && (
        <div className="rounded-2xl sm:rounded-3xl border border-indigo-200/80 bg-white/95 backdrop-blur-xs p-4 sm:p-6 lg:p-8 shadow-xs space-y-5 sm:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <span className="h-10 w-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <FolderKanban className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  จัดการหมวดหมู่เอกสาร ข่าวสาร และกิจกรรม
                </h3>
                <p className="text-xs text-slate-500">
                  เพิ่มหรือลบรายการหมวดหมู่ที่ใช้งานในเมนูคลังเอกสาร ข่าวสาร และกิจกรรม
                </p>
              </div>
            </div>
            <Button variant="primary" size="sm" onClick={handleSaveCategories} disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? 'กำลังบันทึก...' : 'บันทึกการเปลี่ยนแปลง'}
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Document Categories */}
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/35 p-4 space-y-3">
              <h4 className="font-display text-sm font-bold text-indigo-900">หมวดหมู่เอกสาร</h4>
              <div className="flex gap-2">
                <Input
                  value={newDocCat}
                  onChange={(e) => setNewDocCat(e.target.value)}
                  placeholder="เพิ่มหมวดหมู่เอกสาร..."
                  className="bg-white h-9 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const v = newDocCat.trim();
                    if (v && !docCategories.includes(v)) {
                      setDocCategories([...docCategories, v]);
                      setNewDocCat('');
                    }
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {docCategories.map((cat, idx) => (
                  <div
                    key={cat}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium border border-indigo-100 ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-indigo-50/70'
                    }`}
                  >
                    <span className="text-slate-800">{cat}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setDocCategories(docCategories.filter((item) => item !== cat))
                      }
                      className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                      title="ลบหมวดหมู่"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* News Categories */}
            <div className="rounded-2xl border border-sky-100 bg-sky-50/35 p-4 space-y-3">
              <h4 className="font-display text-sm font-bold text-sky-900">หมวดหมู่ข่าวสาร</h4>
              <div className="flex gap-2">
                <Input
                  value={newNewsCat}
                  onChange={(e) => setNewNewsCat(e.target.value)}
                  placeholder="เพิ่มหมวดหมู่ข่าวสาร..."
                  className="bg-white h-9 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const v = newNewsCat.trim();
                    if (v && !newsCategories.includes(v)) {
                      setNewsCategories([...newsCategories, v]);
                      setNewNewsCat('');
                    }
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {newsCategories.map((cat, idx) => (
                  <div
                    key={cat}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium border border-sky-100 ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-sky-50/70'
                    }`}
                  >
                    <span className="text-slate-800">{cat}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setNewsCategories(newsCategories.filter((item) => item !== cat))
                      }
                      className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                      title="ลบหมวดหมู่"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Activity Categories */}
            <div className="rounded-2xl border border-rose-100 bg-rose-50/35 p-4 space-y-3">
              <h4 className="font-display text-sm font-bold text-rose-900">หมวดหมู่กิจกรรม</h4>
              <div className="flex gap-2">
                <Input
                  value={newActCat}
                  onChange={(e) => setNewActCat(e.target.value)}
                  placeholder="เพิ่มหมวดหมู่กิจกรรม..."
                  className="bg-white h-9 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    const v = newActCat.trim();
                    if (v && !activityCategories.includes(v)) {
                      setActivityCategories([...activityCategories, v]);
                      setNewActCat('');
                    }
                  }}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {activityCategories.map((cat, idx) => (
                  <div
                    key={cat}
                    className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-medium border border-rose-100 ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-rose-50/70'
                    }`}
                  >
                    <span className="text-slate-800">{cat}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setActivityCategories(activityCategories.filter((item) => item !== cat))
                      }
                      className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                      title="ลบหมวดหมู่"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'locations' && (
        <div className="rounded-2xl sm:rounded-3xl border border-emerald-200/80 bg-white/95 backdrop-blur-xs p-4 sm:p-6 lg:p-8 shadow-xs space-y-5 sm:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <span className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <MapPin className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  ตั้งค่าพื้นที่ที่แสดงผล (จังหวัด / อำเภอ / ตำบล)
                </h3>
                <p className="text-xs text-slate-500">
                  ติ๊กเลือกจังหวัดและอำเภอที่ต้องการให้แสดงผลในแดชบอร์ด ทะเบียนศูนย์ตาดีกา และรายงานสถิติ
                </p>
              </div>
            </div>
            <Button variant="primary" size="sm" onClick={handleSaveLocations} disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูลพื้นที่'}
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Province Checkboxes & Selector */}
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/35 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-emerald-900">
                  1. เลือกจังหวัดที่ต้องการแสดง
                </h4>
                <div className="flex items-center gap-2 text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() => handleSetAllProvinces(true)}
                    className="text-emerald-700 hover:underline cursor-pointer"
                  >
                    ทั้งหมด
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => handleSetAllProvinces(false)}
                    className="text-slate-500 hover:underline cursor-pointer"
                  >
                    ไม่เลือก
                  </button>
                </div>
              </div>

              <div className="flex gap-2">
                <Input
                  value={newProvinceName}
                  onChange={(e) => setNewProvinceName(e.target.value)}
                  placeholder="เพิ่มจังหวัดใหม่..."
                  className="bg-white h-9 text-xs"
                />
                <Button type="button" size="sm" onClick={handleAddProvince}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>

              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {provinces.map((p) => {
                  const isEnabled = p.enabled !== false;
                  const isSelected = currentProvince?.name === p.name;
                  const enabledDistCount = p.districts.filter((d) => d.enabled !== false).length;
                  return (
                    <div
                      key={p.name}
                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium border transition-colors ${
                        isSelected
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : isEnabled
                            ? 'bg-white border-emerald-100 text-slate-800 hover:bg-emerald-50'
                            : 'bg-slate-100/80 border-slate-200 text-slate-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isEnabled}
                        onChange={() => handleToggleProvince(p.name)}
                        aria-label={`แสดงจังหวัด${p.name}`}
                        className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0 accent-emerald-600"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProvinceName(p.name);
                          setSelectedDistrictName(p.districts[0]?.name || '');
                        }}
                        className="flex-1 flex items-center justify-between text-left cursor-pointer min-w-0"
                      >
                        <span className="truncate font-semibold">จ.{p.name}</span>
                        <span
                          className={`text-[11px] font-mono shrink-0 ml-2 ${
                            isSelected ? 'text-emerald-100' : 'text-slate-500'
                          }`}
                        >
                          {isEnabled
                            ? `${enabledDistCount}/${p.districts.length} อ.`
                            : 'ปิดแสดง'}
                        </span>
                      </button>
                    </div>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500">
                ติ๊กถูกเพื่อเปิดแสดงจังหวัด และคลิกชื่อจังหวัดเพื่อเลือกอำเภอ
              </p>
            </div>

            {/* Districts Checkboxes & List */}
            <div className="rounded-2xl border border-teal-100 bg-teal-50/35 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-teal-900 truncate">
                  2. อำเภอใน จ.{currentProvince?.name || '-'}
                </h4>
                <div className="flex items-center gap-2 text-[11px] font-medium shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSetAllDistricts(true)}
                    className="text-teal-700 hover:underline cursor-pointer"
                  >
                    ทั้งหมด
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => handleSetAllDistricts(false)}
                    className="text-slate-500 hover:underline cursor-pointer"
                  >
                    ไม่เลือก
                  </button>
                </div>
              </div>
              <div className="flex gap-2">
                <Input
                  value={newDistrictName}
                  onChange={(e) => setNewDistrictName(e.target.value)}
                  placeholder="ชื่ออำเภอใหม่..."
                  className="bg-white h-9 text-xs"
                />
                <Button type="button" size="sm" onClick={handleAddDistrict}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {(currentProvince?.districts || []).length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    ยังไม่มีรายการอำเภอในจังหวัดนี้
                  </p>
                ) : (
                  (currentProvince?.districts || []).map((d) => {
                    const isEnabled = d.enabled !== false;
                    const isSelected = selectedDistrictName === d.name;
                    return (
                      <div
                        key={d.name}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium border transition-colors ${
                          isSelected
                            ? 'bg-teal-600 text-white border-teal-600 shadow-xs'
                            : isEnabled
                              ? 'bg-white border-teal-100 text-slate-800 hover:bg-teal-50'
                              : 'bg-slate-100/80 border-slate-200 text-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isEnabled}
                          onChange={() => handleToggleDistrict(d.name)}
                          aria-label={`แสดงอำเภอ${d.name}`}
                          className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 cursor-pointer shrink-0 accent-teal-600"
                        />
                        <button
                          type="button"
                          onClick={() => setSelectedDistrictName(d.name)}
                          className="flex-1 flex items-center justify-between text-left cursor-pointer min-w-0"
                        >
                          <span className="truncate font-semibold">อ.{d.name}</span>
                          <span
                            className={`font-mono text-[11px] shrink-0 ml-2 ${
                              isSelected ? 'text-teal-100' : 'text-slate-500'
                            }`}
                          >
                            {isEnabled ? `${d.subdistricts.length} ต.` : 'ปิดแสดง'}
                          </span>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                ติ๊กถูกหน้าอำเภอที่ต้องการให้แสดงในระบบ
              </p>
            </div>

            {/* Subdistricts List */}
            <div className="rounded-2xl border border-sky-100 bg-sky-50/35 p-4 space-y-3">
              <h4 className="text-xs font-bold text-sky-900">
                3. ตำบลใน อ.{selectedDistrictName || '-'}
              </h4>
              <div className="flex gap-2">
                <Input
                  value={newSubdistrictName}
                  onChange={(e) => setNewSubdistrictName(e.target.value)}
                  placeholder="ชื่อตำบลใหม่..."
                  className="bg-white h-9 text-xs"
                />
                <Button type="button" size="sm" onClick={handleAddSubdistrict}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              <div className="space-y-1.5 max-h-64 overflow-y-auto">
                {(
                  currentProvince?.districts.find((d) => d.name === selectedDistrictName)
                    ?.subdistricts || []
                ).map((sub) => (
                  <div
                    key={sub}
                    className="flex items-center justify-between rounded-xl bg-white border border-sky-100 px-3 py-2 text-xs font-medium text-slate-800"
                  >
                    <span>ต.{sub}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setProvinces((prev) =>
                          prev.map((p) =>
                            p.name === currentProvince?.name
                              ? {
                                  ...p,
                                  districts: p.districts.map((d) =>
                                    d.name === selectedDistrictName
                                      ? {
                                          ...d,
                                          subdistricts: d.subdistricts.filter((s) => s !== sub),
                                        }
                                      : d
                                  ),
                                }
                              : p
                          )
                        )
                      }
                      className="text-rose-500 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'roles' && (
        <div className="rounded-2xl sm:rounded-3xl border border-violet-200/80 bg-white/95 backdrop-blur-xs p-4 sm:p-6 lg:p-8 shadow-xs space-y-5 sm:space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <span className="h-10 w-10 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  กำหนดบทบาทและสิทธิ์การเข้าถึงเมนู
                </h3>
                <p className="text-xs text-slate-500">
                  ตารางสิทธิ์มาตรฐานของแต่ละระดับผู้ใช้งานภายในระบบ E-TADIKA
                </p>
              </div>
            </div>
            <Button variant="primary" size="sm" onClick={handleSaveRoles} disabled={saving}>
              <Save className="h-4 w-4" />
              {saving ? 'กำลังบันทึก...' : 'บันทึกสิทธิ์บทบาท'}
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rolesConfig.map((item) => (
              <div
                key={item.role}
                className="rounded-2xl border border-violet-100 bg-violet-50/30 p-5 space-y-3"
              >
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900">{item.label}</h4>
                  <p className="text-xs text-slate-600 mt-0.5">{item.description}</p>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {Object.entries(MODULE_LABELS).map(([modKey, modLabel]) => {
                    const enabled = item.modules.includes(modKey);
                    return (
                      <button
                        key={modKey}
                        type="button"
                        onClick={() => toggleRoleModule(item.role, modKey)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          enabled
                            ? 'bg-violet-600 text-white border-violet-600'
                            : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {modLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'backup' && (
        <div className="rounded-3xl border border-amber-200/80 bg-white/95 backdrop-blur-xs p-6 sm:p-10 shadow-xs text-center max-w-2xl">
          <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center mx-auto mb-4 shadow-sm">
            <DatabaseBackup className="h-8 w-8" />
          </div>
          <h3 className="font-display text-xl font-bold text-slate-900">
            สำรองข้อมูลระบบ E-TADIKA (JSON)
          </h3>
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            ส่งออกข้อมูลทะเบียนศูนย์ตาดีกา รายการเอกสาร ข่าวสาร กิจกรรมและโครงการ
            และการตั้งค่าทั้งหมดเป็นไฟล์ JSON เพื่อเก็บรักษาความปลอดภัยภายนอกระบบ
          </p>
          <div className="mt-6 flex justify-center">
            <Button variant="primary" onClick={handleDownloadBackup}>
              <DatabaseBackup className="h-4 w-4" />
              ดาวน์โหลดไฟล์สำรองข้อมูล (.json)
            </Button>
          </div>
        </div>
      )}

      {activeTab === 'audit' && (
        <div className="rounded-2xl sm:rounded-3xl border border-sky-200/80 bg-white/95 backdrop-blur-xs overflow-hidden shadow-xs">
          <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-b border-sky-100 bg-sky-50/50 flex items-center gap-3">
            <span className="h-9 w-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
              <History className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-sm sm:text-base font-bold text-slate-900">
                ประวัติการแก้ไขข้อมูลในระบบ (Audit Log)
              </h3>
              <p className="text-xs text-slate-500">
                บันทึกรายการเปลี่ยนแปลงล่าสุด 40 รายการ
              </p>
            </div>
          </div>

          {auditLogs.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              ยังไม่มีประวัติการแก้ไขข้อมูล
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-sky-100">
                {auditLogs.map((log, idx) => (
                  <div
                    key={log.id}
                    className={`p-3.5 space-y-1.5 text-xs ${idx % 2 === 0 ? 'bg-white' : 'bg-sky-50/45'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 truncate">{log.actorName}</span>
                      <span className="inline-flex items-center rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-mono uppercase text-emerald-800 font-semibold shrink-0">
                        {log.action}
                      </span>
                    </div>
                    <p className="text-slate-700 leading-snug">{log.details}</p>
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>{log.entityType}</span>
                      <span className="font-mono tabular-nums">
                        {new Date(log.createdAt).toLocaleString('th-TH')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gradient-to-r from-sky-700 to-cyan-600 text-white font-semibold">
                      <th className="py-3.5 px-4">วัน-เวลา</th>
                      <th className="py-3.5 px-4">ผู้ดำเนินการ</th>
                      <th className="py-3.5 px-4">หมวดข้อมูล</th>
                      <th className="py-3.5 px-4">การกระทำ</th>
                      <th className="py-3.5 px-4">รายละเอียด</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sky-100">
                    {auditLogs.map((log, idx) => (
                      <tr
                        key={log.id}
                        className={
                          idx % 2 === 0
                            ? 'bg-white hover:bg-sky-50/80'
                            : 'bg-sky-50/45 hover:bg-sky-100/60'
                        }
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {new Date(log.createdAt).toLocaleString('th-TH')}
                        </td>
                        <td className="py-3 px-4 font-semibold text-slate-900">{log.actorName}</td>
                        <td className="py-3 px-4 text-slate-600">{log.entityType}</td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center rounded-md bg-emerald-100 px-2 py-0.5 font-mono uppercase text-emerald-800 font-semibold">
                            {log.action}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-700">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

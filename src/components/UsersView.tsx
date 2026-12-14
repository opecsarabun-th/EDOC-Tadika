import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  History,
  Plus,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { showAlert } from '../lib/swal';
import { formatThaiDate, ROLE_LABELS } from '../lib/utils';
import { LoginLogEntry, TadikaCenter, UserProfile, UserRole } from '../types/etadika';
import {
  Button,
  Input,
  Modal,
  Select,
  SkeletonRows,
} from './ui/Primitives';
import { SystemWatermark } from './ui/SystemWatermark';

const ALL_PERMISSIONS = [
  { key: 'centers', label: 'จัดการข้อมูลศูนย์ตาดีกา' },
  { key: 'documents', label: 'จัดการคลังเอกสาร' },
  { key: 'news', label: 'จัดการข่าวสารและประชาสัมพันธ์' },
  { key: 'activities', label: 'จัดการกิจกรรมและโครงการ' },
  { key: 'reports', label: 'ดูและส่งออกรายงานสถิติ' },
  { key: 'users', label: 'จัดการข้อมูลผู้ใช้งาน' },
  { key: 'settings', label: 'ตั้งค่าระบบและสำรองข้อมูล' },
];

export function UsersView() {
  const { user: currentUser, apiFetch } = useAuth();
  const [tab, setTab] = useState<'users' | 'logs'>('users');
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [centers, setCenters] = useState<TadikaCenter[]>([]);
  const [loginLogs, setLoginLogs] = useState<LoginLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    username: '',
    password: '',
    email: '',
    fullName: '',
    phone: '',
    role: 'center_admin' as UserRole,
    permissions: ['centers', 'documents', 'news', 'activities'] as string[],
    assignedCenterId: '',
    assignedDistrict: '',
    isActive: true,
  });

  const loadAll = async () => {
    setLoading(true);
    try {
      const [uRes, cRes, lRes] = await Promise.all([
        apiFetch('/api/users'),
        apiFetch('/api/centers'),
        apiFetch('/api/login-logs'),
      ]);
      if (uRes.ok) setUsersList(await uRes.json());
      if (cRes.ok) setCenters(await cRes.json());
      if (lRes.ok) setLoginLogs(await lRes.json());
    } catch {
      showAlert.toastError('ไม่สามารถโหลดข้อมูลผู้ใช้งานได้');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const districts = useMemo(
    () => Array.from(new Set(centers.map((c) => c.district))).sort(),
    [centers]
  );

  const centerMap = useMemo(() => {
    const m = new Map<number, string>();
    for (const c of centers) m.set(c.id, c.nameTh);
    return m;
  }, [centers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return usersList.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    });
  }, [usersList, search, roleFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      username: '',
      password: '',
      email: '',
      fullName: '',
      phone: '',
      role: 'center_admin',
      permissions: ['centers', 'documents', 'news', 'activities'],
      assignedCenterId: '',
      assignedDistrict: '',
      isActive: true,
    });
    setModalOpen(true);
  };

  const openEdit = (u: UserProfile) => {
    setEditing(u);
    setForm({
      username: u.username || '',
      password: '',
      email: u.email,
      fullName: u.fullName,
      phone: u.phone || '',
      role: u.role,
      permissions: u.permissions || [],
      assignedCenterId: u.assignedCenterId ? String(u.assignedCenterId) : '',
      assignedDistrict: u.assignedDistrict || '',
      isActive: u.isActive,
    });
    setModalOpen(true);
  };

  const togglePermission = (key: string) => {
    setForm((prev) => ({
      ...prev,
      permissions: prev.permissions.includes(key)
        ? prev.permissions.filter((p) => p !== key)
        : [...prev.permissions, key],
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.username.trim() || !form.email.trim() || !form.fullName.trim()) {
      showAlert.warning('ข้อมูลไม่ครบถ้วน', 'กรุณากรอกชื่อผู้ใช้งาน อีเมล และชื่อ-นามสกุล');
      return;
    }
    if (!editing && form.password.length < 6) {
      showAlert.warning('รหัสผ่านสั้นเกินไป', 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
      return;
    }

    setSaving(true);
    try {
      const url = editing ? `/api/users/${editing.id}` : '/api/users';
      const method = editing ? 'PUT' : 'POST';
      const payload = {
        ...form,
        assignedCenterId: form.assignedCenterId ? Number(form.assignedCenterId) : null,
        assignedDistrict: form.assignedDistrict || null,
      };
      const res = await apiFetch(url, {
        method,
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'บันทึกข้อมูลไม่สำเร็จ');

      showAlert.success(
        'บันทึกสำเร็จ',
        editing ? 'แก้ไขข้อมูลผู้ใช้งานเรียบร้อยแล้ว' : 'เพิ่มผู้ใช้งานใหม่เรียบร้อยแล้ว'
      );
      setModalOpen(false);
      await loadAll();
    } catch (err: unknown) {
      showAlert.error('บันทึกไม่สำเร็จ', err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (u: UserProfile) => {
    try {
      const res = await apiFetch(`/api/users/${u.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'ไม่สามารถเปลี่ยนสถานะบัญชีได้');
      showAlert.toastSuccess(!u.isActive ? 'เปิดใช้งานบัญชีแล้ว' : 'ระงับการใช้งานบัญชีแล้ว');
      await loadAll();
    } catch (err: unknown) {
      showAlert.toastError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    }
  };

  const handleDelete = async (target: UserProfile) => {
    const confirmed = await showAlert.confirmDelete(
      'ยืนยันการลบบัญชีผู้ใช้งาน',
      `คุณต้องการลบบัญชี "${target.fullName}" ออกจากระบบอย่างถาวรใช่หรือไม่?`
    );
    if (!confirmed) return;

    try {
      const res = await apiFetch(`/api/users/${target.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'ไม่สามารถลบผู้ใช้งานได้');
      showAlert.success('ลบบัญชีสำเร็จ', `ลบบัญชี "${target.fullName}" เรียบร้อยแล้ว`);
      await loadAll();
    } catch (err: unknown) {
      showAlert.error('ลบบัญชีไม่สำเร็จ', err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Users className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display fluid-h2 font-bold text-slate-900">
              ระบบจัดการข้อมูลผู้ใช้งานและสิทธิ์การเข้าถึง
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              กำหนดบทบาท ศูนย์ที่รับผิดชอบ การระงับบัญชี และตรวจสอบประวัติการเข้าสู่ระบบ
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-white/90 border border-indigo-200 rounded-xl overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap rounded-lg transition-colors cursor-pointer ${
                tab === 'users'
                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              รายชื่อผู้ใช้งาน
            </button>
            <button
              type="button"
              onClick={() => setTab('logs')}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap rounded-lg transition-colors cursor-pointer ${
                tab === 'logs'
                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ประวัติการเข้าสู่ระบบ
            </button>
          </div>
          {tab === 'users' && (
            <Button variant="primary" size="sm" onClick={openAdd}>
              <Plus className="h-4 w-4" />
              เพิ่มผู้ใช้งาน
            </Button>
          )}
        </div>
      </div>

      {tab === 'users' ? (
        <>
          <div className="rounded-2xl border border-indigo-200/80 bg-white/95 backdrop-blur-xs p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 shadow-xs">
            <div className="sm:col-span-2 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-600" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อ-นามสกุล, ชื่อผู้ใช้งาน, อีเมล..."
                className="pl-9"
              />
            </div>
            <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="all">ทุกบทบาท</option>
              <option value="super_admin">Super Admin</option>
              <option value="agency_admin">Admin หน่วยงาน</option>
              <option value="center_admin">Admin ศูนย์</option>
              <option value="user">ผู้ใช้งานทั่วไป</option>
            </Select>
          </div>

          <div className="rounded-2xl border border-indigo-200 bg-white/95 backdrop-blur-xs overflow-hidden shadow-xs">
            {loading ? (
              <div className="p-6">
                <SkeletonRows rows={5} cols={5} />
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="p-12 text-center">
                <Users className="h-10 w-10 text-indigo-300 mx-auto mb-3" />
                <p className="text-sm text-slate-600">ไม่พบผู้ใช้งานที่ตรงกับเงื่อนไข</p>
              </div>
            ) : (
              <>
                {/* Mobile Card List (< md) */}
                <div className="md:hidden divide-y divide-indigo-100">
                  {filteredUsers.map((u, idx) => (
                    <div
                      key={u.id}
                      className={`p-3.5 space-y-2 ${idx % 2 === 0 ? 'bg-white' : 'bg-indigo-50/40'}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900 leading-snug">{u.fullName}</p>
                          <p className="text-xs text-slate-500 truncate mt-0.5">
                            <span className="font-mono font-medium text-slate-700">{u.username || '-'}</span>
                            {' · '}
                            {u.email}
                          </p>
                        </div>
                        {u.isActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] text-emerald-700 font-semibold shrink-0">
                            <CheckCircle2 className="h-3 w-3" />
                            เปิดใช้งาน
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-2 py-0.5 text-[11px] text-red-600 font-semibold shrink-0">
                            <UserX className="h-3 w-3" />
                            ระงับ
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-medium text-indigo-700">
                          <Shield className="h-3.5 w-3.5" />
                          {ROLE_LABELS[u.role] || u.role}
                        </span>
                        <span className="truncate max-w-[180px] text-slate-500">
                          {u.assignedCenterId
                            ? centerMap.get(u.assignedCenterId) || `ศูนย์ #${u.assignedCenterId}`
                            : u.assignedDistrict
                              ? `อำเภอ ${u.assignedDistrict}`
                              : 'ทุกพื้นที่ในระบบ'}
                        </span>
                      </div>

                      <div className="pt-2 border-t border-indigo-100/70 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono text-slate-400">
                          {u.phone || 'ไม่ระบุเบอร์โทร'}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(u)}
                            className="p-2 rounded-lg text-emerald-700 bg-emerald-50 hover:bg-emerald-100 cursor-pointer"
                            aria-label="แก้ไขผู้ใช้งาน"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          {u.id !== currentUser?.id && (
                            <button
                              type="button"
                              onClick={() => handleToggleActive(u)}
                              className="p-2 rounded-lg text-amber-700 bg-amber-50 hover:bg-amber-100 cursor-pointer"
                              aria-label={u.isActive ? 'ระงับบัญชี' : 'เปิดใช้งานบัญชี'}
                            >
                              {u.isActive ? <UserX className="h-4 w-4" /> : <UserCheck className="h-4 w-4" />}
                            </button>
                          )}
                          {currentUser?.role === 'super_admin' && u.id !== currentUser.id && (
                            <button
                              type="button"
                              onClick={() => handleDelete(u)}
                              className="p-2 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 cursor-pointer"
                              aria-label="ลบบัญชี"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop Table (md+) */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gradient-to-r from-indigo-700 via-blue-700 to-indigo-600 text-xs font-semibold text-white">
                        <th className="py-3.5 px-4">ชื่อ-นามสกุล</th>
                        <th className="py-3.5 px-4">ชื่อผู้ใช้งาน · อีเมล</th>
                        <th className="py-3.5 px-4">บทบาท</th>
                        <th className="py-3.5 px-4">ศูนย์ / พื้นที่รับผิดชอบ</th>
                        <th className="py-3.5 px-4">สถานะ</th>
                        <th className="py-3.5 px-4 text-right">จัดการ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-indigo-100 text-sm">
                      {filteredUsers.map((u, idx) => (
                        <tr
                          key={u.id}
                          className={`transition-colors ${
                            idx % 2 === 0
                              ? 'bg-white hover:bg-indigo-50/90'
                              : 'bg-indigo-50/50 hover:bg-indigo-100/70'
                          }`}
                        >
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            {u.fullName}
                            {u.phone && (
                              <p className="text-xs font-normal font-mono text-slate-500">
                                {u.phone}
                              </p>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">
                            <span className="font-mono font-medium text-slate-800">
                              {u.username || '-'}
                            </span>
                            <span className="text-slate-400"> · </span>
                            <span>{u.email}</span>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-medium text-indigo-700">
                              <Shield className="h-3.5 w-3.5" />
                              {ROLE_LABELS[u.role] || u.role}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">
                            {u.assignedCenterId
                              ? centerMap.get(u.assignedCenterId) || `ศูนย์ #${u.assignedCenterId}`
                              : u.assignedDistrict
                                ? `อำเภอ ${u.assignedDistrict}`
                                : 'ทุกพื้นที่ในระบบ'}
                          </td>
                          <td className="py-3 px-4 text-xs whitespace-nowrap">
                            {u.isActive ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                เปิดใช้งาน
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-red-600 font-medium">
                                <UserX className="h-3.5 w-3.5" />
                                ระงับบัญชี
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEdit(u)}
                                title="แก้ไขผู้ใช้งาน"
                                className="p-2 rounded-lg text-slate-500 hover:bg-emerald-50 hover:text-emerald-700 transition-colors cursor-pointer"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              {u.id !== currentUser?.id && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleActive(u)}
                                  title={u.isActive ? 'ระงับบัญชี' : 'เปิดใช้งานบัญชี'}
                                  className="p-2 rounded-lg text-slate-500 hover:bg-amber-50 hover:text-amber-700 transition-colors cursor-pointer"
                                >
                                  {u.isActive ? (
                                    <UserX className="h-4 w-4" />
                                  ) : (
                                    <UserCheck className="h-4 w-4" />
                                  )}
                                </button>
                              )}
                              {currentUser?.role === 'super_admin' && u.id !== currentUser.id && (
                                <button
                                  type="button"
                                  onClick={() => handleDelete(u)}
                                  title="ลบบัญชี"
                                  className="p-2 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </>
      ) : (
        <div className="relative overflow-hidden rounded-2xl border border-indigo-200 bg-white/95 shadow-xs">
          <SystemWatermark variant="emblem" tone="indigo" icon={History} className="-right-6 -bottom-6 opacity-50" />
          {loginLogs.length === 0 ? (
            <div className="p-12 text-center">
              <History className="h-10 w-10 text-indigo-300 mx-auto mb-3" />
              <p className="text-sm text-slate-600">ยังไม่มีประวัติการเข้าสู่ระบบ</p>
            </div>
          ) : (
            <>
              <div className="md:hidden divide-y divide-indigo-100 relative z-10">
                {loginLogs.map((log, idx) => (
                  <div
                    key={log.id}
                    className={`p-3.5 space-y-1 text-xs ${idx % 2 === 0 ? 'bg-white/95' : 'bg-indigo-50/45'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 truncate">{log.usernameOrEmail}</span>
                      <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-mono uppercase font-semibold text-indigo-800">
                        {log.method}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>{ROLE_LABELS[log.role] || log.role}</span>
                      <span className="font-mono tabular-nums">
                        {new Date(log.createdAt).toLocaleString('th-TH')}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block overflow-x-auto relative z-10">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gradient-to-r from-indigo-700 via-blue-700 to-indigo-600 text-xs font-semibold text-white">
                      <th className="py-3.5 px-4">วัน-เวลา</th>
                      <th className="py-3.5 px-4">บัญชีผู้ใช้งาน</th>
                      <th className="py-3.5 px-4">บทบาท</th>
                      <th className="py-3.5 px-4">วิธีเข้าสู่ระบบ</th>
                      <th className="py-3.5 px-4">IP Address</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-indigo-100 text-xs">
                    {loginLogs.map((log, idx) => (
                      <tr
                        key={log.id}
                        className={
                          idx % 2 === 0
                            ? 'bg-white hover:bg-indigo-50/80'
                            : 'bg-indigo-50/45 hover:bg-indigo-100/60'
                        }
                      >
                        <td className="py-3 px-4 font-mono tabular-nums text-slate-600">
                          {new Date(log.createdAt).toLocaleString('th-TH')}
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {log.usernameOrEmail}
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          {ROLE_LABELS[log.role] || log.role}
                        </td>
                        <td className="py-3 px-4 text-slate-600 uppercase">{log.method}</td>
                        <td className="py-3 px-4 font-mono text-slate-500">
                          {log.ipAddress || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* Add / Edit User Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'แก้ไขข้อมูลผู้ใช้งาน' : 'เพิ่มผู้ใช้งานใหม่'}
        subtitle="กำหนดบัญชี บทบาท ศูนย์ที่รับผิดชอบ และสิทธิ์เข้าถึงเมนู"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ชื่อ-นามสกุล *
              </label>
              <Input
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                เบอร์โทรศัพท์
              </label>
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ชื่อผู้ใช้งาน (Username) *
              </label>
              <Input
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">อีเมล *</label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {editing ? 'เปลี่ยนรหัสผ่านใหม่ (เว้นว่างหากไม่เปลี่ยน)' : 'รหัสผ่าน (อย่างน้อย 6 ตัว) *'}
              </label>
              <Input
                type="password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                required={!editing}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">บทบาท *</label>
              <Select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
              >
                {currentUser?.role === 'super_admin' && (
                  <option value="super_admin">Super Admin</option>
                )}
                <option value="agency_admin">Admin หน่วยงาน</option>
                <option value="center_admin">Admin ศูนย์</option>
                <option value="user">ผู้ใช้งานทั่วไป</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ศูนย์ที่รับผิดชอบ (สำหรับ Admin ศูนย์)
              </label>
              <Select
                value={form.assignedCenterId}
                onChange={(e) => setForm({ ...form, assignedCenterId: e.target.value })}
              >
                <option value="">ไม่ระบุ / ทุกศูนย์</option>
                {centers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} - {c.nameTh}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                พื้นที่อำเภอ (สำหรับ Admin หน่วยงาน)
              </label>
              <Select
                value={form.assignedDistrict}
                onChange={(e) => setForm({ ...form, assignedDistrict: e.target.value })}
              >
                <option value="">ทุกอำเภอ</option>
                {districts.map((d) => (
                  <option key={d} value={d}>
                    อ.{d}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-2">
              กำหนดสิทธิ์การใช้งานเมนู
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg border border-slate-200 p-3 bg-slate-50/50">
              {ALL_PERMISSIONS.map((perm) => (
                <label key={perm.key} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.permissions.includes(perm.key)}
                    onChange={() => togglePermission(perm.key)}
                    className="h-4 w-4 rounded border-slate-300 text-emerald-700"
                  />
                  {perm.label}
                </label>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              id="userIsActive"
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700"
            />
            <label htmlFor="userIsActive" className="text-sm text-slate-700">
              เปิดใช้งานบัญชีนี้
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'กำลังบันทึก...' : 'บันทึกผู้ใช้งาน'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

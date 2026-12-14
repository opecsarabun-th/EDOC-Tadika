import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileSpreadsheet,
  MapPin,
  Plus,
  Printer,
  Search,
  Trash2,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useAuth } from '../contexts/AuthContext';
import { showAlert } from '../lib/swal';
import { CENTER_STATUS_LABELS, formatThaiDate } from '../lib/utils';
import { TadikaCenter } from '../types/etadika';
import {
  Button,
  Input,
  Modal,
  Select,
  SkeletonRows,
  Textarea,
} from './ui/Primitives';
import { InstitutionalPrintHeader, SystemWatermark } from './ui/SystemWatermark';

const EMPTY_FORM = {
  code: '',
  nameTh: '',
  nameAr: '',
  mosqueName: '',
  province: 'ปัตตานี',
  district: 'เมืองปัตตานี',
  subdistrict: '',
  village: '',
  address: '',
  directorName: '',
  phone: '',
  email: '',
  establishedDate: '',
  status: 'active' as 'active' | 'inactive' | 'pending_verification',
  dataSubmitted: true,
  studentCount: 0,
  teacherCount: 0,
  agencyName: 'สำนักงานการศึกษาเอกชนจังหวัด',
};

export function CentersView() {
  const { user, bootstrap, apiFetch } = useAuth();
  const [centers, setCenters] = useState<TadikaCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [provinceFilter, setProvinceFilter] = useState('all');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [submissionFilter, setSubmissionFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'code' | 'nameTh' | 'studentCount'>('code');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [formOpen, setFormOpen] = useState(false);
  const [editingCenter, setEditingCenter] = useState<TadikaCenter | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [viewCenter, setViewCenter] = useState<TadikaCenter | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canCreate = user?.role === 'super_admin' || user?.role === 'agency_admin';
  const canEdit =
    user?.role === 'super_admin' ||
    user?.role === 'agency_admin' ||
    user?.role === 'center_admin';
  const canDelete = user?.role === 'super_admin' || user?.role === 'agency_admin';

  const loadCenters = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/centers');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'ไม่สามารถโหลดข้อมูลศูนย์ได้');
      setCenters(data);
    } catch (err: unknown) {
      showAlert.toastError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการโหลดข้อมูล');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCenters();
  }, []);

  const enabledLocationProvinces = useMemo(() => {
    const raw = bootstrap?.locations?.provinces || [];
    return raw
      .filter((p) => p.enabled !== false)
      .map((p) => ({
        ...p,
        districts: (p.districts || []).filter((d) => d.enabled !== false),
      }));
  }, [bootstrap?.locations]);

  const provinces = useMemo(() => {
    const fromCenters = centers.map((c) => c.province);
    const fromConfig = enabledLocationProvinces.map((p) => p.name);
    const set = new Set<string>([...fromConfig, ...fromCenters]);
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'th'));
  }, [centers, enabledLocationProvinces]);

  const filterDistrictOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of enabledLocationProvinces) {
      if (provinceFilter === 'all' || p.name === provinceFilter) {
        for (const d of p.districts) set.add(d.name);
      }
    }
    for (const c of centers) {
      if (provinceFilter === 'all' || c.province === provinceFilter) {
        set.add(c.district);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'th'));
  }, [enabledLocationProvinces, centers, provinceFilter]);

  const formDistrictOptions = useMemo(() => {
    const foundProv = enabledLocationProvinces.find((p) => p.name === form.province);
    const list = foundProv ? foundProv.districts.map((d) => d.name) : [];
    if (form.district && !list.includes(form.district)) list.push(form.district);
    return list;
  }, [enabledLocationProvinces, form.province, form.district]);

  const formSubdistrictOptions = useMemo(() => {
    const foundProv = enabledLocationProvinces.find((p) => p.name === form.province);
    const foundDist = foundProv?.districts.find((d) => d.name === form.district);
    const list = foundDist ? [...foundDist.subdistricts] : [];
    if (form.subdistrict && !list.includes(form.subdistrict)) list.push(form.subdistrict);
    return list;
  }, [enabledLocationProvinces, form.province, form.district, form.subdistrict]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = centers.filter((c) => {
      if (provinceFilter !== 'all' && c.province !== provinceFilter) return false;
      if (districtFilter !== 'all' && c.district !== districtFilter) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (submissionFilter === 'submitted' && !c.dataSubmitted) return false;
      if (submissionFilter === 'pending' && c.dataSubmitted) return false;
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.nameTh.toLowerCase().includes(q) ||
        (c.nameAr || '').toLowerCase().includes(q) ||
        c.mosqueName.toLowerCase().includes(q) ||
        c.district.toLowerCase().includes(q) ||
        c.subdistrict.toLowerCase().includes(q) ||
        c.directorName.toLowerCase().includes(q)
      );
    });

    list.sort((a, b) => {
      const valA = a[sortBy];
      const valB = b[sortBy];
      if (typeof valA === 'number' && typeof valB === 'number') {
        return sortDir === 'asc' ? valA - valB : valB - valA;
      }
      return sortDir === 'asc'
        ? String(valA).localeCompare(String(valB), 'th')
        : String(valB).localeCompare(String(valA), 'th');
    });

    return list;
  }, [centers, search, provinceFilter, districtFilter, statusFilter, submissionFilter, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const toggleSort = (col: 'code' | 'nameTh' | 'studentCount') => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const openAddModal = () => {
    setEditingCenter(null);
    const defaultProv = enabledLocationProvinces[0];
    const defaultDist = defaultProv?.districts[0];
    const defaultSub = defaultDist?.subdistricts[0] || '';
    setForm({
      ...EMPTY_FORM,
      province: defaultProv?.name || EMPTY_FORM.province,
      district: defaultDist?.name || EMPTY_FORM.district,
      subdistrict: defaultSub,
    });
    setFormOpen(true);
  };

  const openEditModal = (c: TadikaCenter) => {
    setEditingCenter(c);
    setForm({
      code: c.code,
      nameTh: c.nameTh,
      nameAr: c.nameAr || '',
      mosqueName: c.mosqueName,
      province: c.province,
      district: c.district,
      subdistrict: c.subdistrict,
      village: c.village || '',
      address: c.address || '',
      directorName: c.directorName,
      phone: c.phone || '',
      email: c.email || '',
      establishedDate: c.establishedDate || '',
      status: c.status,
      dataSubmitted: c.dataSubmitted,
      studentCount: c.studentCount,
      teacherCount: c.teacherCount,
      agencyName: c.agencyName || 'สำนักงานการศึกษาเอกชนจังหวัด',
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !form.code.trim() ||
      !form.nameTh.trim() ||
      !form.mosqueName.trim() ||
      !form.district.trim() ||
      !form.subdistrict.trim() ||
      !form.directorName.trim()
    ) {
      showAlert.warning('ข้อมูลไม่ครบถ้วน', 'กรุณากรอกช่องที่มีเครื่องหมาย * ให้ครบถ้วน');
      return;
    }

    setSaving(true);
    try {
      const url = editingCenter ? `/api/centers/${editingCenter.id}` : '/api/centers';
      const method = editingCenter ? 'PUT' : 'POST';
      const res = await apiFetch(url, {
        method,
        body: JSON.stringify(form),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'บันทึกข้อมูลไม่สำเร็จ');

      showAlert.success(
        'บันทึกสำเร็จ',
        editingCenter ? 'อัปเดตข้อมูลศูนย์ตาดีกาเรียบร้อยแล้ว' : 'เพิ่มศูนย์ตาดีกาใหม่เรียบร้อยแล้ว'
      );
      setFormOpen(false);
      await loadCenters();
    } catch (err: unknown) {
      showAlert.error('บันทึกไม่สำเร็จ', err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (target: TadikaCenter) => {
    const confirmed = await showAlert.confirmDelete(
      'ยืนยันการลบข้อมูลศูนย์ตาดีกา',
      `คุณต้องการลบข้อมูล "${target.nameTh}" (${target.code}) ออกจากฐานข้อมูลอย่างถาวรใช่หรือไม่?`
    );
    if (!confirmed) return;

    try {
      const res = await apiFetch(`/api/centers/${target.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'ไม่สามารถลบข้อมูลได้');
      showAlert.success('ลบข้อมูลสำเร็จ', `ลบข้อมูลศูนย์ ${target.nameTh} เรียบร้อยแล้ว`);
      await loadCenters();
    } catch (err: unknown) {
      showAlert.error('ลบข้อมูลไม่สำเร็จ', err instanceof Error ? err.message : 'ไม่สามารถลบข้อมูลได้');
    }
  };

  const handleExportExcel = () => {
    const rows = filtered.map((c) => ({
      รหัสศูนย์: c.code,
      ชื่อศูนย์ภาษาไทย: c.nameTh,
      ชื่อศูนย์ภาษาอาหรับ: c.nameAr || '',
      ชื่อมัสยิด: c.mosqueName,
      จังหวัด: c.province,
      อำเภอ: c.district,
      ตำบล: c.subdistrict,
      หมู่บ้าน: c.village || '',
      ผู้รับผิดชอบศูนย์: c.directorName,
      เบอร์โทรศัพท์: c.phone || '',
      อีเมล: c.email || '',
      จำนวนนักเรียน: c.studentCount,
      จำนวนครู: c.teacherCount,
      สถานะศูนย์: CENTER_STATUS_LABELS[c.status] || c.status,
      การส่งข้อมูล: c.dataSubmitted ? 'ส่งข้อมูลแล้ว' : 'ยังไม่ส่งข้อมูล',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Centers');
    XLSX.writeFile(wb, `e-tadika-centers-${new Date().toISOString().slice(0, 10)}.xlsx`);
    showAlert.toastSuccess('ส่งออกไฟล์ Excel เรียบร้อยแล้ว');
  };

  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);

      const mapped = rawRows.map((r) => ({
        code: r['รหัสศูนย์'] || r['code'],
        nameTh: r['ชื่อศูนย์ภาษาไทย'] || r['nameTh'],
        nameAr: r['ชื่อศูนย์ภาษาอาหรับ'] || r['nameAr'],
        mosqueName: r['ชื่อมัสยิด'] || r['mosqueName'],
        province: r['จังหวัด'] || r['province'] || 'ปัตตานี',
        district: r['อำเภอ'] || r['district'] || 'เมืองปัตตานี',
        subdistrict: r['ตำบล'] || r['subdistrict'] || 'รูสะมิแล',
        village: r['หมู่บ้าน'] || r['village'],
        directorName: r['ผู้รับผิดชอบศูนย์'] || r['directorName'] || 'ผู้รับผิดชอบศูนย์',
        phone: r['เบอร์โทรศัพท์'] || r['phone'],
        email: r['อีเมล'] || r['email'],
        studentCount: Number(r['จำนวนนักเรียน'] || r['studentCount'] || 0),
        teacherCount: Number(r['จำนวนครู'] || r['teacherCount'] || 0),
      }));

      const res = await apiFetch('/api/centers/import', {
        method: 'POST',
        body: JSON.stringify({ rows: mapped }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'นำเข้าไม่สำเร็จ');
      showAlert.success('นำเข้าข้อมูลสำเร็จ', `นำเข้าข้อมูลจาก Excel สำเร็จ ${json.importedCount} รายการ`);
      await loadCenters();
    } catch (err: unknown) {
      showAlert.error('นำเข้าข้อมูลไม่สำเร็จ', err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ Excel ได้');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <SystemWatermark variant="print" />
      <InstitutionalPrintHeader
        title="ทะเบียนข้อมูลศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)"
        subtitle={`ข้อมูล ณ วันที่ ${new Date().toLocaleDateString('th-TH')} · ทั้งหมด ${filtered.length} ศูนย์`}
        agencyName={bootstrap?.settings?.agencyName}
        academicYear={bootstrap?.settings?.academicYear}
      />
      {/* Header Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 sm:gap-4">
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Building2 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display fluid-h2 font-bold text-slate-900">
              ทะเบียนข้อมูลศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              จัดการข้อมูลพื้นฐานศูนย์ มัสยิด ที่ตั้ง ผู้รับผิดชอบ และติดตามสถานะการส่งข้อมูล
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          {canCreate && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleImportExcel}
                className="hidden"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-4 w-4 text-sky-600" />
                นำเข้า Excel
              </Button>
            </>
          )}
          <Button variant="outline" size="sm" onClick={handleExportExcel}>
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            ส่งออก Excel
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()} className="hidden sm:inline-flex">
            <Printer className="h-4 w-4 text-violet-600" />
            พิมพ์ / PDF
          </Button>
          {canCreate && (
            <Button variant="primary" size="sm" onClick={openAddModal}>
              <Plus className="h-4 w-4" />
              เพิ่มศูนย์ตาดีกา
            </Button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="rounded-2xl border border-emerald-200/80 bg-white/95 backdrop-blur-xs p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 sm:gap-3 no-print shadow-xs">
        <div className="col-span-2 lg:col-span-2 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-600" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="ค้นหารหัสศูนย์, ชื่อศูนย์, มัสยิด, ผู้รับผิดชอบ..."
            className="pl-9"
          />
        </div>
        <Select
          value={provinceFilter}
          onChange={(e) => {
            setProvinceFilter(e.target.value);
            setDistrictFilter('all');
            setPage(1);
          }}
        >
          <option value="all">ทุกจังหวัดที่เปิดแสดง</option>
          {provinces.map((p) => (
            <option key={p} value={p}>
              จ.{p}
            </option>
          ))}
        </Select>
        <Select
          value={districtFilter}
          onChange={(e) => {
            setDistrictFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">ทุกอำเภอที่เปิดแสดง</option>
          {filterDistrictOptions.map((d) => (
            <option key={d} value={d}>
              อ.{d}
            </option>
          ))}
        </Select>
        <Select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">ทุกสถานะศูนย์</option>
          <option value="active">เปิดใช้งาน</option>
          <option value="pending_verification">รอตรวจสอบ</option>
          <option value="inactive">ปิดชั่วคราว</option>
        </Select>
        <Select
          value={submissionFilter}
          onChange={(e) => {
            setSubmissionFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">การส่งข้อมูลทั้งหมด</option>
          <option value="submitted">ส่งข้อมูลแล้ว</option>
          <option value="pending">ยังไม่ส่งข้อมูล</option>
        </Select>
      </div>

      {/* Data Table with Distinct Colorful Alternating Rows */}
      <div className="rounded-2xl border border-emerald-200 bg-white/95 backdrop-blur-xs overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-6">
            <SkeletonRows rows={6} cols={6} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center">
            <Building2 className="h-10 w-10 text-emerald-300 mx-auto mb-3" />
            <h3 className="font-display text-base font-semibold text-slate-800">
              ไม่พบข้อมูลศูนย์ตาดีกา
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              ลองปรับเงื่อนไขการค้นหาหรือเพิ่มข้อมูลศูนย์ตาดีกาแห่งใหม่เข้าสู่ระบบ
            </p>
            {canCreate && (
              <Button variant="primary" size="sm" onClick={openAddModal} className="mt-4">
                <Plus className="h-4 w-4" />
                เพิ่มศูนย์ตาดีกา
              </Button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card List (< md) */}
            <div className="md:hidden divide-y divide-emerald-100 no-print">
              {paginated.map((c, idx) => (
                <div
                  key={c.id}
                  className={`p-3.5 space-y-2.5 ${
                    idx % 2 === 0 ? 'bg-white' : 'bg-emerald-50/45'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-bold text-emerald-800 bg-emerald-100/70 px-1.5 py-0.5 rounded">
                          {c.code}
                        </span>
                        {c.status === 'active' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            เปิดใช้งาน
                          </span>
                        )}
                        {c.status === 'pending_verification' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                            <Clock className="h-3 w-3" />
                            รอตรวจสอบ
                          </span>
                        )}
                        {c.status === 'inactive' && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600">
                            <XCircle className="h-3 w-3" />
                            ปิดชั่วคราว
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 font-display text-sm font-bold text-slate-900">
                        {c.nameTh}
                      </h3>
                      <p className="text-xs text-slate-500">
                        {c.mosqueName}
                        {c.nameAr ? ` · ${c.nameAr}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 text-xs text-slate-600 pt-1">
                    <p className="flex items-center gap-1 truncate col-span-2">
                      <MapPin className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                      <span className="truncate">
                        ต.{c.subdistrict} · อ.{c.district} · จ.{c.province}
                      </span>
                    </p>
                    <p className="truncate">ผู้ดูแล: {c.directorName}</p>
                    <p className="font-mono tabular-nums text-right text-indigo-700 font-semibold">
                      นร.{c.studentCount} / ครู {c.teacherCount}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-emerald-100/80">
                    <span
                      className={`text-[11px] font-medium ${
                        c.dataSubmitted ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {c.dataSubmitted ? '✓ ส่งข้อมูลประจำปีแล้ว' : '• รอส่งข้อมูล'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setViewCenter(c)}
                        className="h-9 px-2.5 rounded-lg text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        ดูข้อมูล
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          aria-label="แก้ไขข้อมูล"
                          className="h-9 w-9 rounded-lg text-amber-600 bg-amber-50 hover:bg-amber-100 flex items-center justify-center cursor-pointer"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          aria-label="ลบข้อมูล"
                          className="h-9 w-9 rounded-lg text-rose-600 bg-rose-50 hover:bg-rose-100 flex items-center justify-center cursor-pointer"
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
                  <tr className="bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-700 text-xs font-semibold text-white">
                    <th className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('code')}
                        className="inline-flex items-center gap-1 hover:text-emerald-100 cursor-pointer"
                      >
                        รหัสศูนย์
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="py-3.5 px-4">
                      <button
                        type="button"
                        onClick={() => toggleSort('nameTh')}
                        className="inline-flex items-center gap-1 hover:text-emerald-100 cursor-pointer"
                      >
                        ชื่อศูนย์ / มัสยิด
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="py-3.5 px-4">พื้นที่ (ต./อ./จ.)</th>
                    <th className="py-3.5 px-4">ผู้รับผิดชอบศูนย์</th>
                    <th className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => toggleSort('studentCount')}
                        className="inline-flex items-center gap-1 hover:text-emerald-100 cursor-pointer ml-auto"
                      >
                        ผู้เรียน / ครู
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </button>
                    </th>
                    <th className="py-3.5 px-4">สถานะ</th>
                    <th className="py-3.5 px-4 text-right no-print">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-emerald-100 text-sm">
                  {paginated.map((c, idx) => (
                    <tr
                      key={c.id}
                      className={`transition-colors ${
                        idx % 2 === 0
                          ? 'bg-white hover:bg-emerald-50/90'
                          : 'bg-emerald-50/50 hover:bg-emerald-100/70'
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-emerald-800 whitespace-nowrap">
                        {c.code}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-semibold text-slate-900">{c.nameTh}</p>
                        <p className="text-xs text-slate-500">
                          {c.mosqueName}
                          {c.nameAr ? ` · ${c.nameAr}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                          ต.{c.subdistrict} · อ.{c.district} · จ.{c.province}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-sm font-medium text-slate-800">{c.directorName}</p>
                        {c.phone && (
                          <p className="text-xs font-mono text-slate-500 tabular-nums">{c.phone}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 font-semibold text-indigo-700">
                          <Users className="h-3.5 w-3.5 text-indigo-500" />
                          {c.studentCount}
                        </span>
                        <span className="text-slate-400"> / </span>
                        <span className="text-slate-700 font-medium">{c.teacherCount}</span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="flex flex-col gap-0.5 text-xs">
                          {c.status === 'active' && (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                              เปิดใช้งาน
                            </span>
                          )}
                          {c.status === 'pending_verification' && (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                              <Clock className="h-3.5 w-3.5 text-amber-600" />
                              รอตรวจสอบ
                            </span>
                          )}
                          {c.status === 'inactive' && (
                            <span className="inline-flex items-center gap-1.5 font-semibold text-rose-600">
                              <XCircle className="h-3.5 w-3.5 text-rose-500" />
                              ปิดชั่วคราว
                            </span>
                          )}
                          <span
                            className={
                              c.dataSubmitted ? 'text-slate-500' : 'text-amber-700 font-medium'
                            }
                          >
                            {c.dataSubmitted ? 'ส่งข้อมูลแล้ว' : 'ยังไม่ส่งข้อมูล'}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap no-print">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setViewCenter(c)}
                            title="ดูรายละเอียด"
                            className="p-2 rounded-lg text-sky-600 bg-sky-50/70 hover:bg-sky-100 transition-colors cursor-pointer"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEditModal(c)}
                              title="แก้ไขข้อมูล"
                              className="p-2 rounded-lg text-amber-600 bg-amber-50/70 hover:bg-amber-100 transition-colors cursor-pointer"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(c)}
                              title="ลบข้อมูล"
                              className="p-2 rounded-lg text-rose-600 bg-rose-50/70 hover:bg-rose-100 transition-colors cursor-pointer"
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

        {/* Pagination Footer */}
        {!loading && filtered.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-t border-emerald-100 bg-emerald-50/30 px-4 py-3 text-xs text-slate-600 no-print">
            <span className="tabular-nums text-center sm:text-left">
              แสดง {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} จาก{' '}
              {filtered.length} ศูนย์
            </span>
            <div className="flex items-center justify-center sm:justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                ก่อนหน้า
              </Button>
              <span className="font-mono tabular-nums px-2">
                {page} / {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                ถัดไป
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingCenter ? 'แก้ไขข้อมูลศูนย์ตาดีกา' : 'เพิ่มข้อมูลศูนย์ตาดีกาใหม่'}
        subtitle="กรอกข้อมูลทะเบียนศูนย์ตามเอกสารจัดตั้งอย่างเป็นทางการ"
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">รหัสศูนย์ *</label>
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="เช่น TDK-PTN-004"
                required
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ชื่อศูนย์ภาษาไทย *
              </label>
              <Input
                value={form.nameTh}
                onChange={(e) => setForm({ ...form, nameTh: e.target.value })}
                placeholder="ศูนย์การศึกษาอิสลามประจำมัสยิด..."
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ชื่อศูนย์ภาษาอาหรับ
              </label>
              <Input
                dir="rtl"
                value={form.nameAr}
                onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                placeholder="مركز التعليم الإسلامي..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ชื่อมัสยิด *</label>
              <Input
                value={form.mosqueName}
                onChange={(e) => setForm({ ...form, mosqueName: e.target.value })}
                placeholder="มัสยิด..."
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">จังหวัด *</label>
              <Select
                value={form.province}
                onChange={(e) => {
                  const nextProvName = e.target.value;
                  const provObj = enabledLocationProvinces.find((p) => p.name === nextProvName);
                  const firstDist = provObj?.districts[0];
                  setForm({
                    ...form,
                    province: nextProvName,
                    district: firstDist?.name || '',
                    subdistrict: firstDist?.subdistricts[0] || '',
                  });
                }}
              >
                {provinces.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">อำเภอ *</label>
              {formDistrictOptions.length > 0 ? (
                <Select
                  value={form.district}
                  onChange={(e) => {
                    const nextDistName = e.target.value;
                    const provObj = enabledLocationProvinces.find((p) => p.name === form.province);
                    const distObj = provObj?.districts.find((d) => d.name === nextDistName);
                    setForm({
                      ...form,
                      district: nextDistName,
                      subdistrict: distObj?.subdistricts[0] || '',
                    });
                  }}
                >
                  {formDistrictOptions.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  value={form.district}
                  onChange={(e) => setForm({ ...form, district: e.target.value })}
                  required
                />
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ตำบล *</label>
              {formSubdistrictOptions.length > 0 ? (
                <Select
                  value={form.subdistrict}
                  onChange={(e) => setForm({ ...form, subdistrict: e.target.value })}
                >
                  {formSubdistrictOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  value={form.subdistrict}
                  onChange={(e) => setForm({ ...form, subdistrict: e.target.value })}
                  required
                />
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">หมู่บ้าน</label>
              <Input
                value={form.village}
                onChange={(e) => setForm({ ...form, village: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">ที่อยู่</label>
            <Textarea
              rows={2}
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="บ้านเลขที่ ถนน รหัสไปรษณีย์"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ผู้รับผิดชอบศูนย์ *
              </label>
              <Input
                value={form.directorName}
                onChange={(e) => setForm({ ...form, directorName: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">เบอร์โทรศัพท์</label>
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">อีเมล</label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">วันที่จัดตั้งศูนย์</label>
              <Input
                type="date"
                value={form.establishedDate}
                onChange={(e) => setForm({ ...form, establishedDate: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">จำนวนนักเรียน</label>
              <Input
                type="number"
                min={0}
                value={form.studentCount}
                onChange={(e) => setForm({ ...form, studentCount: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">จำนวนครู</label>
              <Input
                type="number"
                min={0}
                value={form.teacherCount}
                onChange={(e) => setForm({ ...form, teacherCount: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">สถานะศูนย์</label>
              <Select
                value={form.status}
                onChange={(e) =>
                  setForm({
                    ...form,
                    status: e.target.value as 'active' | 'inactive' | 'pending_verification',
                  })
                }
              >
                <option value="active">เปิดใช้งาน</option>
                <option value="pending_verification">รอตรวจสอบ</option>
                <option value="inactive">ปิดชั่วคราว</option>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <input
              id="dataSubmittedCheck"
              type="checkbox"
              checked={form.dataSubmitted}
              onChange={(e) => setForm({ ...form, dataSubmitted: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
            <label htmlFor="dataSubmittedCheck" className="text-sm text-slate-700">
              ยืนยันการส่งข้อมูลประจำปีการศึกษาแล้ว
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูลศูนย์'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Detail Modal */}
      <Modal
        open={Boolean(viewCenter)}
        onClose={() => setViewCenter(null)}
        title={viewCenter?.nameTh || ''}
        subtitle={viewCenter ? `รหัสศูนย์ ${viewCenter.code} · ${viewCenter.mosqueName}` : ''}
      >
        {viewCenter && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-emerald-50/40 rounded-xl p-4 border border-emerald-200">
              <div>
                <p className="text-xs text-slate-500">ชื่อภาษาอาหรับ</p>
                <p className="font-medium text-slate-900 mt-0.5" dir="rtl">
                  {viewCenter.nameAr || '-'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">หน่วยงานกำกับดูแล</p>
                <p className="font-medium text-slate-900 mt-0.5">{viewCenter.agencyName || '-'}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">ผู้รับผิดชอบศูนย์</p>
                <p className="font-medium text-slate-900 mt-0.5">{viewCenter.directorName}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">เบอร์โทรศัพท์ / อีเมล</p>
                <p className="font-medium text-slate-900 mt-0.5">
                  {viewCenter.phone || '-'} · {viewCenter.email || '-'}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-slate-500">ที่ตั้ง</p>
                <p className="font-medium text-slate-900 mt-0.5">
                  {viewCenter.address ||
                    `${viewCenter.village || ''} ต.${viewCenter.subdistrict} อ.${viewCenter.district} จ.${viewCenter.province}`}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">วันที่จัดตั้งศูนย์</p>
                <p className="font-medium text-slate-900 mt-0.5 tabular-nums">
                  {formatThaiDate(viewCenter.establishedDate)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">จำนวนผู้เรียน / ครูผู้สอน</p>
                <p className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                  นักเรียน {viewCenter.studentCount} คน · ครู {viewCenter.teacherCount} คน
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <Button variant="outline" onClick={() => setViewCenter(null)}>
                ปิดหน้าต่าง
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

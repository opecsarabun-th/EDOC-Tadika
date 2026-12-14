import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, FileSpreadsheet, Printer } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import * as XLSX from 'xlsx';
import { useAuth } from '../contexts/AuthContext';
import { showAlert } from '../lib/swal';
import { ACTIVITY_STATUS_LABELS, CENTER_STATUS_LABELS, formatThaiDate, ROLE_LABELS } from '../lib/utils';
import {
  LoginLogEntry,
  TadikaActivity,
  TadikaCenter,
  TadikaDocument,
  UserProfile,
} from '../types/etadika';
import { Button, SkeletonRows } from './ui/Primitives';
import { InstitutionalPrintHeader, SystemWatermark } from './ui/SystemWatermark';

type ReportTab =
  | 'centers'
  | 'district'
  | 'subdistrict'
  | 'status'
  | 'submission'
  | 'usage'
  | 'documents'
  | 'activities';

interface ReportsPayload {
  centers: TadikaCenter[];
  documents: TadikaDocument[];
  activities: TadikaActivity[];
  users: UserProfile[];
  loginLogs: LoginLogEntry[];
}

export function ReportsView() {
  const { bootstrap, apiFetch } = useAuth();
  const [data, setData] = useState<ReportsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ReportTab>('centers');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const res = await apiFetch('/api/reports');
        if (res.ok) setData(await res.json());
      } catch {
        showAlert.toastError('ไม่สามารถโหลดข้อมูลรายงานได้');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const districtStats = useMemo(() => {
    if (!data) return [];
    const map = new Map<
      string,
      { district: string; province: string; total: number; active: number; submitted: number; students: number; teachers: number }
    >();
    for (const c of data.centers) {
      const k = `${c.province}-${c.district}`;
      const row = map.get(k) ?? {
        district: c.district,
        province: c.province,
        total: 0,
        active: 0,
        submitted: 0,
        students: 0,
        teachers: 0,
      };
      row.total += 1;
      if (c.status === 'active') row.active += 1;
      if (c.dataSubmitted) row.submitted += 1;
      row.students += c.studentCount || 0;
      row.teachers += c.teacherCount || 0;
      map.set(k, row);
    }
    return Array.from(map.values());
  }, [data]);

  const subdistrictStats = useMemo(() => {
    if (!data) return [];
    const map = new Map<
      string,
      { subdistrict: string; district: string; province: string; total: number; students: number }
    >();
    for (const c of data.centers) {
      const k = `${c.district}-${c.subdistrict}`;
      const row = map.get(k) ?? {
        subdistrict: c.subdistrict,
        district: c.district,
        province: c.province,
        total: 0,
        students: 0,
      };
      row.total += 1;
      row.students += c.studentCount || 0;
      map.set(k, row);
    }
    return Array.from(map.values());
  }, [data]);

  const exportCurrentExcel = () => {
    if (!data) return;
    let rows: Record<string, unknown>[] = [];
    if (activeTab === 'centers' || activeTab === 'status' || activeTab === 'submission') {
      rows = data.centers.map((c) => ({
        รหัสศูนย์: c.code,
        ชื่อศูนย์: c.nameTh,
        มัสยิด: c.mosqueName,
        จังหวัด: c.province,
        อำเภอ: c.district,
        ตำบล: c.subdistrict,
        สถานะศูนย์: CENTER_STATUS_LABELS[c.status],
        การส่งข้อมูล: c.dataSubmitted ? 'ส่งข้อมูลแล้ว' : 'ยังไม่ส่งข้อมูล',
        นักเรียน: c.studentCount,
        ครู: c.teacherCount,
      }));
    } else if (activeTab === 'district') {
      rows = districtStats.map((d) => ({
        จังหวัด: d.province,
        อำเภอ: d.district,
        ศูนย์ทั้งหมด: d.total,
        เปิดใช้งาน: d.active,
        ส่งข้อมูลแล้ว: d.submitted,
        นักเรียนรวม: d.students,
        ครูรวม: d.teachers,
      }));
    } else if (activeTab === 'subdistrict') {
      rows = subdistrictStats.map((s) => ({
        จังหวัด: s.province,
        อำเภอ: s.district,
        ตำบล: s.subdistrict,
        จำนวนศูนย์: s.total,
        นักเรียนรวม: s.students,
      }));
    } else if (activeTab === 'documents') {
      rows = data.documents.map((d) => ({
        เลขที่หนังสือ: d.docNumber,
        ชื่อเรื่อง: d.title,
        หมวดหมู่: d.category,
        ปีการศึกษา: d.academicYear,
        วันที่เอกสาร: d.documentDate,
      }));
    } else if (activeTab === 'activities') {
      rows = data.activities.map((a) => ({
        ประเภท: a.type,
        ชื่อกิจกรรม: a.title,
        หมวดหมู่: a.category,
        วันที่เริ่ม: a.startDate,
        สถานที่: a.location,
        ผู้เข้าร่วม: a.participantsCount,
        งบประมาณ: a.budget,
        สถานะ: ACTIVITY_STATUS_LABELS[a.status],
      }));
    } else {
      rows = data.users.map((u) => ({
        ชื่อนามสกุล: u.fullName,
        ชื่อผู้ใช้งาน: u.username || '-',
        อีเมล: u.email,
        บทบาท: ROLE_LABELS[u.role] || u.role,
        สถานะบัญชี: u.isActive ? 'เปิดใช้งาน' : 'ระงับ',
      }));
    }

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    XLSX.writeFile(wb, `etadika-report-${activeTab}-${new Date().toISOString().slice(0, 10)}.xlsx`);
    showAlert.toastSuccess('ส่งออกรายงาน Excel เรียบร้อยแล้ว');
  };

  const tabs: { id: ReportTab; label: string }[] = [
    { id: 'centers', label: 'ข้อมูลศูนย์ตาดีกา' },
    { id: 'district', label: 'แยกตามอำเภอ' },
    { id: 'subdistrict', label: 'แยกตามตำบล' },
    { id: 'status', label: 'สถานะศูนย์' },
    { id: 'submission', label: 'การส่งข้อมูล' },
    { id: 'documents', label: 'รายงานเอกสาร' },
    { id: 'activities', label: 'กิจกรรมและโครงการ' },
    { id: 'usage', label: 'ผู้ใช้งานและสถิติระบบ' },
  ];

  const activeTabLabel = tabs.find((t) => t.id === activeTab)?.label || 'รายงานสถิติ';

  return (
    <div className="space-y-4 sm:space-y-6">
      <SystemWatermark variant="print" />
      <InstitutionalPrintHeader
        screenVisible
        title={`รายงานสารสนเทศ: ${activeTabLabel}`}
        subtitle={`ข้อมูล ณ วันที่ ${new Date().toLocaleDateString('th-TH')} · ระบบสารสนเทศ E-TADIKA`}
        agencyName={bootstrap?.settings?.agencyName}
        academicYear={bootstrap?.settings?.academicYear}
      />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-gradient-to-br from-violet-600 to-purple-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <BarChart3 className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display fluid-h2 font-bold text-slate-900">
              ระบบรายงานและสถิติสารสนเทศ E-TADIKA
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              สรุปข้อมูลรายอำเภอ ตำบล สถานะการส่งข้อมูล เอกสาร และส่งออกเป็น Excel หรือ PDF
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 no-print">
          <Button variant="outline" size="sm" onClick={exportCurrentExcel}>
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            ส่งออก Excel
          </Button>
          <Button variant="primary" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            ส่งออก PDF / พิมพ์รายงาน
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 no-print">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === t.id
                ? 'bg-violet-700 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading || !data ? (
        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
          <SkeletonRows rows={6} cols={5} />
        </div>
      ) : (
        <div className="space-y-4 sm:space-y-6">
          {activeTab === 'district' && (
            <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
              <div className="flex items-center gap-2 mb-3 sm:mb-4">
                <BarChart3 className="h-5 w-5 text-violet-700 shrink-0" />
                <h3 className="font-display text-sm sm:text-base font-semibold text-slate-900">
                  กราฟเปรียบเทียบจำนวนนักเรียนและศูนย์แยกตามอำเภอ
                </h3>
              </div>
              <div className="h-56 sm:h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={districtStats}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="district" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="students" name="นักเรียน (คน)" fill="#6d28d9" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="teachers" name="ครูผู้สอน (คน)" fill="#059669" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-violet-200 bg-white/95 backdrop-blur-xs overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              {activeTab === 'centers' || activeTab === 'status' || activeTab === 'submission' ? (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-gradient-to-r from-violet-700 via-purple-700 to-indigo-700 text-xs font-semibold text-white">
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">รหัสศูนย์</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">ชื่อศูนย์ตาดีกา</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">อำเภอ / จังหวัด</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 text-right">นักเรียน</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">สถานะศูนย์</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">การส่งข้อมูล</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-100/70">
                    {data.centers.map((c, idx) => (
                      <tr
                        key={c.id}
                        className={idx % 2 === 0 ? 'bg-white hover:bg-violet-50/40' : 'bg-violet-50/30 hover:bg-violet-50/60'}
                      >
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 font-mono text-xs">{c.code}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 font-medium text-slate-900">{c.nameTh}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 text-xs text-slate-600">
                          อ.{c.district} จ.{c.province}
                        </td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 text-right font-mono tabular-nums">
                          {c.studentCount}
                        </td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 text-xs">
                          {CENTER_STATUS_LABELS[c.status]}
                        </td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 text-xs font-medium">
                          {c.dataSubmitted ? (
                            <span className="text-emerald-700">ส่งข้อมูลแล้ว</span>
                          ) : (
                            <span className="text-amber-700">ยังไม่ส่งข้อมูล</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : activeTab === 'district' ? (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-gradient-to-r from-violet-700 via-purple-700 to-indigo-700 text-xs font-semibold text-white">
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">จังหวัด</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">อำเภอ</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 text-right">ศูนย์ทั้งหมด</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 text-right">เปิดใช้งาน</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 text-right">ส่งข้อมูลแล้ว</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 text-right">นักเรียน</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 text-right">ครูผู้สอน</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-100/70 font-mono text-xs tabular-nums">
                    {districtStats.map((d, idx) => (
                      <tr
                        key={`${d.province}-${d.district}`}
                        className={idx % 2 === 0 ? 'bg-white hover:bg-violet-50/40' : 'bg-violet-50/30 hover:bg-violet-50/60'}
                      >
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 font-sans">{d.province}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 font-sans font-semibold text-slate-900">
                          {d.district}
                        </td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 text-right">{d.total}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 text-right text-emerald-700">{d.active}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 text-right">{d.submitted}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 text-right font-semibold">{d.students}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 text-right">{d.teachers}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : activeTab === 'subdistrict' ? (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-gradient-to-r from-violet-700 via-purple-700 to-indigo-700 text-xs font-semibold text-white">
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">จังหวัด</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">อำเภอ</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">ตำบล</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 text-right">จำนวนศูนย์</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 text-right">นักเรียนรวม</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-100/70 text-xs">
                    {subdistrictStats.map((s, idx) => (
                      <tr
                        key={`${s.district}-${s.subdistrict}`}
                        className={idx % 2 === 0 ? 'bg-white hover:bg-violet-50/40' : 'bg-violet-50/30 hover:bg-violet-50/60'}
                      >
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">{s.province}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">{s.district}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 font-semibold text-slate-900">
                          ต.{s.subdistrict}
                        </td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 text-right font-mono tabular-nums">{s.total}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 text-right font-mono tabular-nums">
                          {s.students}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : activeTab === 'documents' ? (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-gradient-to-r from-violet-700 via-purple-700 to-indigo-700 text-xs font-semibold text-white">
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">เลขที่หนังสือ</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">ชื่อเรื่อง</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">หมวดหมู่</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">ปีการศึกษา</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">วันที่</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-100/70 text-xs">
                    {data.documents.map((d, idx) => (
                      <tr
                        key={d.id}
                        className={idx % 2 === 0 ? 'bg-white hover:bg-violet-50/40' : 'bg-violet-50/30 hover:bg-violet-50/60'}
                      >
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 font-mono">{d.docNumber}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 font-medium text-slate-900">{d.title}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">{d.category}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 font-mono">{d.academicYear}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 tabular-nums">{formatThaiDate(d.documentDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : activeTab === 'activities' ? (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-gradient-to-r from-violet-700 via-purple-700 to-indigo-700 text-xs font-semibold text-white">
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">ประเภท</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">ชื่อกิจกรรม / โครงการ</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">วันที่</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 text-right">ผู้เข้าร่วม</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 text-right">งบประมาณ</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">สถานะ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-100/70 text-xs">
                    {data.activities.map((a, idx) => (
                      <tr
                        key={a.id}
                        className={idx % 2 === 0 ? 'bg-white hover:bg-violet-50/40' : 'bg-violet-50/30 hover:bg-violet-50/60'}
                      >
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 font-medium">{a.type}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 font-semibold text-slate-900">{a.title}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 tabular-nums">{formatThaiDate(a.startDate)}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 text-right font-mono tabular-nums">
                          {a.participantsCount}
                        </td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 text-right font-mono tabular-nums">
                          {Number(a.budget || 0).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">{ACTIVITY_STATUS_LABELS[a.status]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-gradient-to-r from-violet-700 via-purple-700 to-indigo-700 text-xs font-semibold text-white">
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">ชื่อ-นามสกุล</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">ชื่อผู้ใช้งาน / อีเมล</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">บทบาท</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">สถานะ</th>
                      <th className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">เข้าใช้งานล่าสุด</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-violet-100/70 text-xs">
                    {data.users.map((u, idx) => (
                      <tr
                        key={u.id}
                        className={idx % 2 === 0 ? 'bg-white hover:bg-violet-50/40' : 'bg-violet-50/30 hover:bg-violet-50/60'}
                      >
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 font-semibold text-slate-900">{u.fullName}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">{u.username || u.email}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">{ROLE_LABELS[u.role] || u.role}</td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 whitespace-nowrap">
                          {u.isActive ? 'เปิดใช้งาน' : 'ระงับบัญชี'}
                        </td>
                        <td className="py-2.5 px-3 sm:py-3 sm:px-4 tabular-nums">
                          {formatThaiDate(u.lastLoginAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

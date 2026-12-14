import { asset } from '../lib/assets';
import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  ImagePlus,
  Images,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { showAlert } from '../lib/swal';
import { ACTIVITY_STATUS_LABELS, formatThaiDate } from '../lib/utils';
import { TadikaActivity } from '../types/etadika';
import {
  Button,
  Input,
  Modal,
  Select,
  Textarea,
} from './ui/Primitives';
import { SystemWatermark } from './ui/SystemWatermark';

const ACTIVITY_CATEGORIES = [
  'ทั้งหมด',
  'กิจกรรมตาดีกาสัมพันธ์',
  'กิจกรรมอบรม',
  'กิจกรรมประชุม',
  'กิจกรรมของหน่วยงาน',
];

export function ActivitiesView() {
  const { user, apiFetch } = useAuth();
  const [items, setItems] = useState<TadikaActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('ทั้งหมด');
  const [categoryFilter, setCategoryFilter] = useState('ทั้งหมด');
  const [search, setSearch] = useState('');

  const [galleryModalItem, setGalleryModalItem] = useState<TadikaActivity | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TadikaActivity | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [type, setType] = useState<'กิจกรรม' | 'โครงการ'>('กิจกรรม');
  const [category, setCategory] = useState('กิจกรรมตาดีกาสัมพันธ์');
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [participantsCount, setParticipantsCount] = useState(0);
  const [budget, setBudget] = useState(0);
  const [status, setStatus] = useState<'planned' | 'ongoing' | 'completed'>('planned');
  const [outcomeReport, setOutcomeReport] = useState('');

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [retainedGallery, setRetainedGallery] = useState<string[]>([]);
  const [newGalleryFiles, setNewGalleryFiles] = useState<File[]>([]);
  const [newGalleryPreviews, setNewGalleryPreviews] = useState<string[]>([]);

  const canManage = user?.role !== 'user';

  const loadActivities = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/activities');
      if (res.ok) setItems(await res.json());
    } catch {
      showAlert.toastError('ไม่สามารถโหลดข้อมูลกิจกรรมได้');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActivities();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((a) => {
      if (typeFilter !== 'ทั้งหมด' && a.type !== typeFilter) return false;
      if (categoryFilter !== 'ทั้งหมด' && a.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.location.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q)
      );
    });
  }, [items, typeFilter, categoryFilter, search]);

  const resetPhotoStates = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
    setRetainedGallery([]);
    setNewGalleryFiles([]);
    setNewGalleryPreviews([]);
  };

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setType('กิจกรรม');
    setCategory('กิจกรรมตาดีกาสัมพันธ์');
    setStartDate(new Date().toISOString().slice(0, 10));
    setEndDate(new Date().toISOString().slice(0, 10));
    setLocation('');
    setDescription('');
    setParticipantsCount(0);
    setBudget(0);
    setStatus('planned');
    setOutcomeReport('');
    resetPhotoStates();
    setFormOpen(true);
  };

  const openEdit = (a: TadikaActivity) => {
    setEditing(a);
    setTitle(a.title);
    setType(a.type);
    setCategory(a.category);
    setStartDate(a.startDate);
    setEndDate(a.endDate || a.startDate);
    setLocation(a.location);
    setDescription(a.description);
    setParticipantsCount(a.participantsCount || 0);
    setBudget(a.budget || 0);
    setStatus(a.status);
    setOutcomeReport(a.outcomeReport || '');
    setPhotoFile(null);
    setPhotoPreview(a.photoUrl || null);
    setRetainedGallery(Array.isArray(a.galleryUrls) ? a.galleryUrls : []);
    setNewGalleryFiles([]);
    setNewGalleryPreviews([]);
    setFormOpen(true);
  };

  const handleMainPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleGalleryAdd = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const allowed = files.slice(0, 6);
    setNewGalleryFiles((prev) => [...prev, ...allowed].slice(0, 6));
    setNewGalleryPreviews((prev) =>
      [...prev, ...allowed.map((f) => URL.createObjectURL(f))].slice(0, 6)
    );
    e.target.value = '';
  };

  const removeRetainedGallery = (idx: number) => {
    setRetainedGallery((prev) => prev.filter((_, i) => i !== idx));
  };

  const removeNewGallery = (idx: number) => {
    setNewGalleryFiles((prev) => prev.filter((_, i) => i !== idx));
    setNewGalleryPreviews((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !location.trim() || !startDate) {
      showAlert.warning('ข้อมูลไม่ครบถ้วน', 'กรุณาระบุชื่อกิจกรรม วันที่จัด และสถานที่');
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', title.trim());
      fd.append('type', type);
      fd.append('category', category);
      fd.append('startDate', startDate);
      fd.append('endDate', endDate);
      fd.append('location', location.trim());
      fd.append('description', description.trim() || '-');
      fd.append('participantsCount', String(participantsCount));
      fd.append('budget', String(budget));
      fd.append('status', status);
      fd.append('outcomeReport', outcomeReport.trim());

      if (photoFile) {
        fd.append('photo', photoFile);
      }
      if (editing) {
        fd.append('retainedGallery', JSON.stringify(retainedGallery));
      }
      for (const gf of newGalleryFiles) {
        fd.append('gallery', gf);
      }

      const url = editing ? `/api/activities/${editing.id}` : '/api/activities';
      const method = editing ? 'PUT' : 'POST';
      const res = await apiFetch(url, { method, body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'บันทึกกิจกรรมไม่สำเร็จ');

      showAlert.success(
        'บันทึกสำเร็จ',
        editing ? 'อัปเดตข้อมูลและภาพกิจกรรมเรียบร้อยแล้ว' : 'เพิ่มกิจกรรม/โครงการเรียบร้อยแล้ว'
      );
      setFormOpen(false);
      await loadActivities();
    } catch (err: unknown) {
      showAlert.error('บันทึกไม่สำเร็จ', err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (target: TadikaActivity) => {
    const confirmed = await showAlert.confirmDelete(
      'ยืนยันการลบกิจกรรม',
      `คุณต้องการลบ "${target.title}" ออกจากระบบใช่หรือไม่?`
    );
    if (!confirmed) return;

    try {
      const res = await apiFetch(`/api/activities/${target.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'ลบไม่สำเร็จ');
      showAlert.success('ลบกิจกรรมสำเร็จ', 'ลบรายการกิจกรรมเรียบร้อยแล้ว');
      await loadActivities();
    } catch (err: unknown) {
      showAlert.error('ลบไม่สำเร็จ', err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <CalendarDays className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display fluid-h2 font-bold text-slate-900">
              ระบบกิจกรรมและโครงการศูนย์ตาดีกา
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              บริหารจัดการกิจกรรมตาดีกาสัมพันธ์ การอบรม ประชุม เพิ่มภาพถ่ายกิจกรรม และรายงานผล
            </p>
          </div>
        </div>
        {canManage && (
          <Button variant="primary" size="sm" onClick={openAdd} className="self-start sm:self-auto">
            <Plus className="h-4 w-4" />
            เพิ่มกิจกรรม / โครงการ
          </Button>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3">
        <div className="flex items-center gap-1 p-1 bg-white/90 border border-rose-200/70 rounded-xl w-fit overflow-x-auto no-scrollbar max-w-full">
          {['ทั้งหมด', 'กิจกรรม', 'โครงการ'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
                typeFilter === t
                  ? 'bg-gradient-to-r from-rose-600 to-pink-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="w-full sm:w-auto sm:min-w-[200px] bg-white/95"
        >
          {ACTIVITY_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c === 'ทั้งหมด' ? 'ทุกหมวดหมู่กิจกรรม' : c}
            </option>
          ))}
        </Select>

        <div className="relative w-full sm:flex-1 sm:min-w-[220px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-rose-500" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ค้นหาชื่อกิจกรรมหรือสถานที่..."
            className="pl-9 bg-white/95"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
          {[1, 2].map((i) => (
            <div key={i} className="h-64 rounded-2xl border border-slate-200 bg-white/80 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="relative overflow-hidden rounded-2xl border border-rose-200 bg-white/95 p-10 sm:p-12 text-center">
          <SystemWatermark variant="emblem" tone="rose" icon={CalendarDays} />
          <CalendarDays className="h-10 w-10 text-rose-300 mx-auto mb-3 relative z-10" />
          <p className="text-sm text-slate-600 relative z-10">ไม่พบกิจกรรมหรือโครงการในหมวดหมู่นี้</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
          {filtered.map((act) => {
            const extraCount = Array.isArray(act.galleryUrls) ? act.galleryUrls.length : 0;
            return (
              <div
                key={act.id}
                className="relative rounded-2xl border border-rose-200/80 bg-white/95 backdrop-blur-xs overflow-hidden flex flex-col sm:flex-row shadow-xs hover:border-rose-300 transition-colors"
              >
                <div
                  onClick={() => setGalleryModalItem(act)}
                  className="sm:w-52 h-48 sm:h-auto bg-slate-100 shrink-0 overflow-hidden relative cursor-pointer group"
                >
                  <img
                    src={act.photoUrl || asset('/src/assets/images/etadika_news_activity_1796801020006.jpg')}
                    alt={act.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-150"
                  />
                  {extraCount > 0 && (
                    <div className="absolute bottom-2 right-2 rounded-lg bg-slate-900/75 px-2 py-1 text-[11px] font-medium text-white inline-flex items-center gap-1">
                      <Images className="h-3.5 w-3.5 text-amber-300" />
                      +{extraCount} รูป
                    </div>
                  )}
                </div>
                <div className="relative p-4 sm:p-5 flex-1 flex flex-col justify-between overflow-hidden">
                  <SystemWatermark variant="emblem" tone="rose" icon={CalendarDays} className="-right-6 -bottom-6 opacity-50" />
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-500">
                        <span className="font-semibold text-rose-700">{act.type}</span> · {act.category}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          act.status === 'completed'
                            ? 'text-emerald-700'
                            : act.status === 'ongoing'
                              ? 'text-sky-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {act.status === 'completed' ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Clock className="h-3.5 w-3.5 text-amber-600" />
                        )}
                        {ACTIVITY_STATUS_LABELS[act.status]}
                      </span>
                    </div>

                    <h3 className="mt-2 font-display text-base font-semibold text-slate-900">
                      {act.title}
                    </h3>
                    <p className="mt-1.5 text-xs text-slate-600 line-clamp-2">{act.description}</p>

                    <div className="mt-3 space-y-1 text-xs text-slate-600">
                      <p className="flex items-center gap-1.5">
                        <CalendarDays className="h-3.5 w-3.5 text-rose-500 shrink-0" />
                        <span className="tabular-nums">
                          {formatThaiDate(act.startDate)}
                          {act.endDate && act.endDate !== act.startDate
                            ? ` – ${formatThaiDate(act.endDate)}`
                            : ''}
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                        <span>{act.location}</span>
                      </p>
                      <p className="flex items-center gap-1.5 tabular-nums">
                        <Users className="h-3.5 w-3.5 text-sky-600 shrink-0" />
                        <span>
                          ผู้เข้าร่วม {act.participantsCount} คน · งบประมาณ{' '}
                          {Number(act.budget || 0).toLocaleString()} บาท
                        </span>
                      </p>
                    </div>

                    {act.outcomeReport && (
                      <div className="mt-3 rounded-lg bg-emerald-50/60 border border-emerald-200/80 p-2.5 text-xs text-slate-700">
                        <span className="font-semibold text-emerald-800">ผลการดำเนินงาน: </span>
                        {act.outcomeReport}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap justify-between items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setGalleryModalItem(act)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:underline cursor-pointer"
                    >
                      <Images className="h-3.5 w-3.5" />
                      ดูภาพกิจกรรม ({1 + extraCount})
                    </button>
                    {canManage && (
                      <div className="flex items-center gap-1.5">
                        <Button variant="outline" size="sm" onClick={() => openEdit(act)}>
                          <Edit3 className="h-3.5 w-3.5 text-amber-600" />
                          แก้ไข / เพิ่มรูป
                        </Button>
                        <button
                          type="button"
                          onClick={() => handleDelete(act)}
                          className="p-2 rounded-lg text-rose-600 bg-rose-50/70 hover:bg-rose-100 cursor-pointer"
                          title="ลบกิจกรรม"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Activity Photo Gallery Modal */}
      <Modal
        open={Boolean(galleryModalItem)}
        onClose={() => setGalleryModalItem(null)}
        title={galleryModalItem?.title || ''}
        subtitle={
          galleryModalItem
            ? `${galleryModalItem.type} · ${galleryModalItem.location} · ${formatThaiDate(galleryModalItem.startDate)}`
            : ''
        }
        maxWidth="max-w-3xl"
      >
        {galleryModalItem && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2 aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                <img
                  src={
                    galleryModalItem.photoUrl ||
                    asset('/src/assets/images/etadika_news_activity_1796801020006.jpg')
                  }
                  alt={galleryModalItem.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              {(galleryModalItem.galleryUrls || []).map((url, idx) => (
                <div
                  key={idx}
                  className="aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-100"
                >
                  <img
                    src={url}
                    alt={`ภาพกิจกรรม ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">
              {galleryModalItem.description}
            </p>
            {galleryModalItem.outcomeReport && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 text-sm text-emerald-950">
                <p className="font-semibold mb-1">รายงานผลการดำเนินงาน</p>
                <p>{galleryModalItem.outcomeReport}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Create / Edit Activity Modal with Cover Photo + Multi-Photo Gallery Upload */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'แก้ไขข้อมูลกิจกรรม / เพิ่มภาพถ่ายกิจกรรม' : 'เพิ่มกิจกรรมหรือโครงการใหม่'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ชื่อกิจกรรม / โครงการ *
              </label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">ประเภท *</label>
              <Select
                value={type}
                onChange={(e) => setType(e.target.value as 'กิจกรรม' | 'โครงการ')}
              >
                <option value="กิจกรรม">กิจกรรม</option>
                <option value="โครงการ">โครงการ</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">หมวดหมู่ *</label>
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {ACTIVITY_CATEGORIES.filter((c) => c !== 'ทั้งหมด').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">วันเริ่มต้น *</label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">วันสิ้นสุด</label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">สถานที่จัด *</label>
            <Input value={location} onChange={(e) => setLocation(e.target.value)} required />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">รายละเอียด</label>
            <Textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                จำนวนผู้เข้าร่วม
              </label>
              <Input
                type="number"
                min={0}
                value={participantsCount}
                onChange={(e) => setParticipantsCount(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">งบประมาณ (บาท)</label>
              <Input
                type="number"
                min={0}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">สถานะ</label>
              <Select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as 'planned' | 'ongoing' | 'completed')
                }
              >
                <option value="planned">เตรียมดำเนินการ</option>
                <option value="ongoing">กำลังดำเนินการ</option>
                <option value="completed">เสร็จสิ้นแล้ว</option>
              </Select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              รายงานผลการดำเนินงาน
            </label>
            <Textarea
              rows={2}
              value={outcomeReport}
              onChange={(e) => setOutcomeReport(e.target.value)}
              placeholder="สรุปผลการดำเนินงาน ปัญหา อุปสรรค และข้อเสนอแนะ"
            />
          </div>

          {/* Main Activity Photo Upload + Live Preview */}
          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                <ImagePlus className="h-4 w-4 text-rose-600" />
                รูปภาพหน้าปกกิจกรรม
              </label>
              <label className="px-3 py-1.5 rounded-lg bg-white border border-rose-200 text-xs font-medium text-rose-700 hover:bg-rose-50 cursor-pointer">
                {photoPreview ? 'เปลี่ยนรูปภาพหลัก' : 'เลือกรูปภาพหลัก'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleMainPhotoChange}
                  className="hidden"
                />
              </label>
            </div>
            {photoPreview && (
              <div className="h-36 w-full rounded-lg overflow-hidden border border-rose-200 bg-white">
                <img
                  src={photoPreview}
                  alt="ตัวอย่างภาพหน้าปก"
                  className="h-full w-full object-cover"
                />
              </div>
            )}

            {/* Multi-photo Gallery Upload */}
            <div className="pt-2 border-t border-rose-200/70">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
                  <Images className="h-4 w-4 text-sky-600" />
                  อัลบั้มภาพกิจกรรมเพิ่มเติม (สูงสุด 6 รูป)
                </span>
                <label className="px-3 py-1.5 rounded-lg bg-white border border-sky-200 text-xs font-medium text-sky-700 hover:bg-sky-50 cursor-pointer">
                  + เพิ่มรูปกิจกรรม
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleGalleryAdd}
                    className="hidden"
                  />
                </label>
              </div>
              {(retainedGallery.length > 0 || newGalleryPreviews.length > 0) && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {retainedGallery.map((url, idx) => (
                    <div
                      key={`ret-${idx}`}
                      className="relative h-20 rounded-lg overflow-hidden border border-slate-200 bg-white"
                    >
                      <img src={url} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeRetainedGallery(idx)}
                        className="absolute top-1 right-1 h-5 w-5 rounded-full bg-slate-900/75 text-white flex items-center justify-center hover:bg-red-600"
                        title="ลบรูปนี้"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                  {newGalleryPreviews.map((url, idx) => (
                    <div
                      key={`new-${idx}`}
                      className="relative h-20 rounded-lg overflow-hidden border border-emerald-300 bg-white"
                    >
                      <img src={url} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removeNewGallery(idx)}
                        className="absolute top-1 right-1 h-5 w-5 rounded-full bg-slate-900/75 text-white flex items-center justify-center hover:bg-red-600"
                        title="ลบรูปนี้"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูลและภาพกิจกรรม'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

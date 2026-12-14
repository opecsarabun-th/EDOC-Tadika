import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderOpen,
  LayoutGrid,
  Plus,
  Search,
  Star,
  Trash2,
  TrendingUp,
  UploadCloud,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { showAlert } from '../lib/swal';
import { formatFileSize, formatThaiDate } from '../lib/utils';
import { TadikaCenter, TadikaDocument } from '../types/etadika';
import {
  Button,
  Input,
  Modal,
  Select,
  SkeletonRows,
  Textarea,
} from './ui/Primitives';
import { SystemWatermark } from './ui/SystemWatermark';

const DEFAULT_CATEGORIES = [
  'หนังสือรับเข้า',
  'หนังสือส่งออก',
  'หนังสือราชการ',
  'คำสั่งแต่งตั้ง',
  'หนังสือรับรอง',
  'เอกสารประกอบการดำเนินงาน',
  'เอกสารประจำศูนย์',
];

type DocViewMode = 'all' | 'favorites' | 'downloads';

export function DocumentsView() {
  const { user, apiFetch } = useAuth();
  const [docs, setDocs] = useState<TadikaDocument[]>([]);
  const [centers, setCenters] = useState<TadikaCenter[]>([]);
  const [configuredCategories, setConfiguredCategories] = useState<string[]>(DEFAULT_CATEGORIES);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<DocViewMode>('all');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ทั้งหมด');
  const [yearFilter, setYearFilter] = useState('all');

  // Add / Edit Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState<TadikaDocument | null>(null);
  const [saving, setSaving] = useState(false);
  const [docNumber, setDocNumber] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('หนังสือรับเข้า');
  const [academicYear, setAcademicYear] = useState('2569');
  const [visibleTo, setVisibleTo] = useState('all');
  const [centerId, setCenterId] = useState('');
  const [documentDate, setDocumentDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Preview Modal state
  const [previewDoc, setPreviewDoc] = useState<TadikaDocument | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const canUpload = user?.role !== 'user';

  const loadData = async () => {
    setLoading(true);
    try {
      const [docsRes, centersRes, settingsRes] = await Promise.all([
        apiFetch('/api/documents'),
        apiFetch('/api/centers'),
        apiFetch('/api/settings'),
      ]);
      if (docsRes.ok) setDocs(await docsRes.json());
      if (centersRes.ok) setCenters(await centersRes.json());
      if (settingsRes.ok) {
        const settings = await settingsRes.json();
        const cats = settings?.categories?.documentCategories;
        if (Array.isArray(cats) && cats.length > 0) {
          setConfiguredCategories(cats);
        }
      }
    } catch {
      showAlert.toastError('ไม่สามารถโหลดคลังเอกสารได้');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const categories = useMemo(() => {
    const merged = new Set<string>(configuredCategories);
    for (const d of docs) {
      if (d.category) merged.add(d.category);
    }
    return Array.from(merged);
  }, [configuredCategories, docs]);

  const years = useMemo(
    () => Array.from(new Set(docs.map((d) => d.academicYear))).sort((a, b) => b.localeCompare(a)),
    [docs]
  );

  const centerNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const c of centers) map.set(c.id, c.nameTh);
    return map;
  }, [centers]);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of docs) {
      counts.set(d.category, (counts.get(d.category) || 0) + 1);
    }
    return counts;
  }, [docs]);

  const favoriteCount = useMemo(() => docs.filter((d) => d.isStarred).length, [docs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = docs.filter((d) => {
      if (viewMode === 'favorites' && !d.isStarred) return false;
      if (categoryFilter !== 'ทั้งหมด' && d.category !== categoryFilter) return false;
      if (yearFilter !== 'all' && d.academicYear !== yearFilter) return false;
      if (!q) return true;
      return (
        d.docNumber.toLowerCase().includes(q) ||
        d.title.toLowerCase().includes(q) ||
        (d.description || '').toLowerCase().includes(q) ||
        (d.publisher || '').toLowerCase().includes(q)
      );
    });

    if (viewMode === 'downloads') {
      list = [...list].sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
    }
    return list;
  }, [docs, viewMode, search, categoryFilter, yearFilter]);

  const openAddModal = () => {
    setEditingDoc(null);
    setDocNumber('');
    setTitle('');
    setCategory(categories[0] || 'หนังสือรับเข้า');
    setAcademicYear('2569');
    setVisibleTo('all');
    setCenterId(user?.role === 'center_admin' && user.assignedCenterId ? String(user.assignedCenterId) : '');
    setDocumentDate(new Date().toISOString().slice(0, 10));
    setDescription('');
    setSelectedFile(null);
    setModalOpen(true);
  };

  const openEditModal = (doc: TadikaDocument) => {
    setEditingDoc(doc);
    setDocNumber(doc.docNumber);
    setTitle(doc.title);
    setCategory(doc.category);
    setAcademicYear(doc.academicYear);
    setVisibleTo(doc.visibleTo || 'all');
    setCenterId(doc.centerId ? String(doc.centerId) : '');
    setDocumentDate(doc.documentDate || new Date().toISOString().slice(0, 10));
    setDescription(doc.description || '');
    setSelectedFile(null);
    setModalOpen(true);
  };

  const handleSaveDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docNumber.trim() || !title.trim()) {
      showAlert.warning('ข้อมูลไม่ครบถ้วน', 'กรุณากรอกเลขที่หนังสือและชื่อเรื่องเอกสาร');
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('docNumber', docNumber.trim());
      fd.append('title', title.trim());
      fd.append('category', category);
      fd.append('academicYear', academicYear);
      fd.append('visibleTo', visibleTo || 'all');
      fd.append('documentDate', documentDate);
      fd.append('description', description.trim());
      if (centerId) fd.append('centerId', centerId);
      if (selectedFile) fd.append('file', selectedFile);

      const url = editingDoc ? `/api/documents/${editingDoc.id}` : '/api/documents';
      const method = editingDoc ? 'PUT' : 'POST';

      const res = await apiFetch(url, { method, body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'บันทึกเอกสารไม่สำเร็จ');

      showAlert.success(
        'บันทึกสำเร็จ',
        editingDoc ? 'แก้ไขข้อมูลเอกสารเรียบร้อยแล้ว' : 'บันทึกเอกสารเข้าคลังเรียบร้อยแล้ว'
      );
      setModalOpen(false);
      await loadData();
    } catch (err: unknown) {
      showAlert.error('บันทึกไม่สำเร็จ', err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStar = async (doc: TadikaDocument) => {
    const nextState = !doc.isStarred;
    setDocs((prev) =>
      prev.map((item) => (item.id === doc.id ? { ...item, isStarred: nextState } : item))
    );
    try {
      const res = await apiFetch(`/api/documents/${doc.id}/star`, {
        method: 'PATCH',
        body: JSON.stringify({ isStarred: nextState }),
      });
      if (!res.ok) throw new Error('อัปเดตไม่สำเร็จ');
      showAlert.toastSuccess(
        nextState ? 'เพิ่มลงเอกสารสำคัญ (รายการโปรด) แล้ว' : 'นำออกจากรายการโปรดแล้ว'
      );
    } catch {
      setDocs((prev) =>
        prev.map((item) => (item.id === doc.id ? { ...item, isStarred: doc.isStarred } : item))
      );
      showAlert.toastError('ไม่สามารถอัปเดตรายการโปรดได้');
    }
  };

  const handlePreview = async (doc: TadikaDocument) => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setPreviewText(null);
    setPreviewDoc(doc);
    setPreviewLoading(true);
    try {
      const res = await apiFetch(`/api/documents/${doc.id}/view`);
      if (!res.ok) throw new Error('ไม่สามารถเปิดดูเอกสารได้');
      const contentType = res.headers.get('content-type') || '';
      const blob = await res.blob();
      if (contentType.startsWith('text/')) {
        const text = await blob.text();
        setPreviewText(text);
      } else {
        const objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      }
    } catch (err: unknown) {
      showAlert.toastError(err instanceof Error ? err.message : 'เปิดดูเอกสารไม่สำเร็จ');
      setPreviewDoc(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const closePreview = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setPreviewText(null);
    setPreviewDoc(null);
  };

  const handleDownload = async (doc: TadikaDocument) => {
    try {
      const res = await apiFetch(`/api/documents/${doc.id}/download`);
      if (!res.ok) throw new Error('ไม่สามารถดาวน์โหลดเอกสารได้');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = doc.fileName || `${doc.docNumber}.txt`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setDocs((prev) =>
        prev.map((item) =>
          item.id === doc.id ? { ...item, downloads: (item.downloads || 0) + 1 } : item
        )
      );
      showAlert.toastSuccess('ดาวน์โหลดเอกสารสำเร็จ');
    } catch (err: unknown) {
      showAlert.toastError(err instanceof Error ? err.message : 'ดาวน์โหลดไม่สำเร็จ');
    }
  };

  const handleDelete = async (target: TadikaDocument) => {
    const confirmed = await showAlert.confirmDelete(
      'ยืนยันการลบเอกสาร',
      `คุณต้องการลบเอกสาร "${target.title}" (${target.docNumber}) ออกจากคลังเอกสารใช่หรือไม่?`
    );
    if (!confirmed) return;

    try {
      const res = await apiFetch(`/api/documents/${target.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'ลบเอกสารไม่สำเร็จ');
      showAlert.success('ลบเอกสารสำเร็จ', `ลบเอกสาร "${target.title}" เรียบร้อยแล้ว`);
      await loadData();
    } catch (err: unknown) {
      showAlert.error('ลบเอกสารไม่สำเร็จ', err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    }
  };

  const canModifyDoc = (doc: TadikaDocument) => {
    if (!user || user.role === 'user') return false;
    if (['super_admin', 'agency_admin'].includes(user.role)) return true;
    return (
      doc.centerId === user.assignedCenterId || doc.uploadedByUserId === user.id
    );
  };

  return (
    <div className="space-y-6">
      {/* Header matching Documents.html layout */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3.5 sm:gap-4 border-b border-slate-200/80 pb-4 sm:pb-5">
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 sm:h-12 sm:w-12 rounded-xl sm:rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-violet-600 text-white flex items-center justify-center shrink-0 shadow-sm">
            <FolderOpen className="h-5 w-5 sm:h-6 sm:w-6" />
          </span>
          <div>
            <h2 className="font-display fluid-h2 font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-700 via-indigo-700 to-violet-700">
              {viewMode === 'favorites'
                ? 'เอกสารสำคัญ (รายการโปรด)'
                : viewMode === 'downloads'
                  ? 'เอกสารยอดนิยม (ดาวน์โหลดบ่อย)'
                  : 'คลังเอกสารทั้งหมด'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              ค้นหา ดูตัวอย่าง ดาวน์โหลด และบริหารจัดการเอกสารธุรการของศูนย์ตาดีกา
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative flex-1 sm:w-72">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-indigo-500" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อเอกสาร, เลขที่, ผู้สร้าง..."
              className="pl-10 bg-white/95 rounded-xl border-indigo-200 focus:border-indigo-500"
            />
          </div>
          {canUpload && (
            <Button
              variant="primary"
              size="sm"
              onClick={openAddModal}
              className="bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 h-10"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">เพิ่มเอกสาร</span>
              <span className="sm:hidden">เพิ่ม</span>
            </Button>
          )}
        </div>
      </div>

      {/* View Mode Tabs + Academic Year Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => setViewMode('all')}
            className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'all'
                ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                : 'bg-white/90 border border-slate-200 text-slate-700 hover:bg-indigo-50'
            }`}
          >
            <FileText className="h-4 w-4" />
            เอกสารทั้งหมด
            <span
              className={`px-1.5 py-0.5 rounded-md font-mono text-[11px] ${
                viewMode === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {docs.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('favorites')}
            className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'favorites'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm'
                : 'bg-white/90 border border-slate-200 text-slate-700 hover:bg-amber-50'
            }`}
          >
            <Star className={`h-4 w-4 ${viewMode === 'favorites' ? 'fill-white' : 'text-amber-500'}`} />
            รายการโปรด
            <span
              className={`px-1.5 py-0.5 rounded-md font-mono text-[11px] ${
                viewMode === 'favorites' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'
              }`}
            >
              {favoriteCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('downloads')}
            className={`inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'downloads'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-sm'
                : 'bg-white/90 border border-slate-200 text-slate-700 hover:bg-emerald-50'
            }`}
          >
            <TrendingUp className="h-4 w-4" />
            ดาวน์โหลดยอดนิยม
          </button>
        </div>

        <div className="w-full sm:w-48">
          <Select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
            <option value="all">ทุกปีการศึกษา</option>
            {years.map((y) => (
              <option key={y} value={y}>
                ปีการศึกษา {y}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Main Split Layout: Category Sidebar (horizontal on mobile, left sidebar on lg+) + Document List */}
      <div className="flex flex-col lg:flex-row gap-4 sm:gap-6 items-start">
        {/* Category Selector */}
        <aside className="w-full lg:w-72 shrink-0 rounded-2xl border border-indigo-200/80 bg-white/95 backdrop-blur-xs shadow-xs overflow-hidden">
          <div className="relative overflow-hidden px-3.5 py-2.5 sm:p-4 border-b border-indigo-100 bg-gradient-to-r from-indigo-50/90 via-blue-50/70 to-white flex items-center gap-2.5 sm:gap-3">
            <SystemWatermark variant="emblem" tone="indigo" icon={FolderOpen} className="-right-6 -bottom-6 h-20 w-20 sm:h-24 sm:w-24 opacity-60" />
            <span className="relative z-10 h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white flex items-center justify-center shrink-0">
              <LayoutGrid className="h-4 w-4" />
            </span>
            <div className="relative z-10">
              <h3 className="font-display text-xs sm:text-sm font-bold text-slate-900">หมวดหมู่เอกสาร</h3>
              <p className="text-[10px] sm:text-[11px] text-slate-500">เลือกกรองตามประเภทหนังสือ</p>
            </div>
          </div>

          <div className="p-2.5 sm:p-3 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-y-auto no-scrollbar lg:max-h-[560px]">
            <button
              type="button"
              onClick={() => setCategoryFilter('ทั้งหมด')}
              className={`lg:w-full text-left px-3 sm:px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm rounded-xl transition-all flex items-center justify-between gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                categoryFilter === 'ทั้งหมด'
                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-semibold shadow-xs'
                  : 'text-slate-700 hover:bg-indigo-50/70 font-medium bg-slate-50 lg:bg-transparent'
              }`}
            >
              <span className="flex items-center gap-2">
                <LayoutGrid
                  className={`h-4 w-4 ${
                    categoryFilter === 'ทั้งหมด' ? 'text-white' : 'text-indigo-500'
                  }`}
                />
                <span>ทั้งหมด</span>
              </span>
              <span
                className={`text-[11px] sm:text-xs font-mono px-1.5 sm:px-2 py-0.5 rounded-md ${
                  categoryFilter === 'ทั้งหมด'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-200/70 lg:bg-slate-100 text-slate-600'
                }`}
              >
                {docs.length}
              </span>
            </button>

            {categories.map((cat) => {
              const active = categoryFilter === cat;
              const count = categoryCounts.get(cat) || 0;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`lg:w-full text-left px-3 sm:px-3.5 py-2 sm:py-2.5 text-xs sm:text-sm rounded-xl transition-all flex items-center justify-between gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white font-semibold shadow-xs'
                      : 'text-slate-700 hover:bg-indigo-50/70 font-medium bg-slate-50 lg:bg-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <Folder
                      className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-amber-500'}`}
                    />
                    <span className="truncate">{cat}</span>
                  </span>
                  <span
                    className={`text-[11px] sm:text-xs font-mono px-1.5 sm:px-2 py-0.5 rounded-md shrink-0 ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-200/70 lg:bg-slate-100 text-slate-600'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Document List with Distinct Colorful Zebra Rows */}
        <div className="flex-1 w-full rounded-2xl border border-indigo-200/80 bg-white/95 backdrop-blur-xs shadow-xs overflow-hidden">
          {loading ? (
            <div className="p-6">
              <SkeletonRows rows={6} cols={5} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <div className="h-16 w-16 rounded-2xl bg-indigo-50 text-indigo-400 flex items-center justify-center mx-auto mb-3">
                <FolderOpen className="h-8 w-8" />
              </div>
              <h3 className="font-display text-base font-bold text-slate-900">
                {viewMode === 'favorites'
                  ? 'ยังไม่มีเอกสารสำคัญในรายการโปรด'
                  : 'ไม่พบเอกสารที่ค้นหา'}
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                {viewMode === 'favorites'
                  ? 'คลิกที่ไอคอนรูปดาวหน้าเอกสารเพื่อเพิ่มเข้ารายการโปรด'
                  : 'ลองเปลี่ยนคำค้นหา หรือเลือกหมวดหมู่เอกสารด้านซ้ายมือ'}
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Document Card List (< md) */}
              <div className="md:hidden divide-y divide-indigo-100">
                {filtered.map((doc, idx) => (
                  <div
                    key={doc.id}
                    className={`p-3.5 space-y-2.5 ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-sky-50/55'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                          doc.fileType === 'excel'
                            ? 'bg-emerald-100 text-emerald-700'
                            : doc.fileType === 'pdf'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-sky-100 text-sky-700'
                        }`}
                      >
                        {doc.fileType === 'excel' ? (
                          <FileSpreadsheet className="h-4 w-4" />
                        ) : (
                          <FileText className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold text-indigo-700">
                            #{doc.docNumber}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleToggleStar(doc)}
                            aria-label="เพิ่ม/ลบ รายการโปรด"
                            className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                              doc.isStarred ? 'text-amber-500 bg-amber-50' : 'text-slate-300'
                            }`}
                          >
                            <Star className={`h-4 w-4 ${doc.isStarred ? 'fill-amber-400' : ''}`} />
                          </button>
                        </div>
                        <h4 className="font-semibold text-sm text-slate-900 line-clamp-2 leading-snug">
                          {doc.title}
                        </h4>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                          <span className="font-semibold text-blue-800">{doc.category}</span>
                          <span>·</span>
                          <span className="tabular-nums">{formatThaiDate(doc.documentDate)}</span>
                          <span>·</span>
                          <span>โหลด {doc.downloads || 0}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-indigo-100/80">
                      <span className="text-[11px] text-slate-500 truncate">
                        {!doc.visibleTo || doc.visibleTo === 'all'
                          ? 'ทุกศูนย์ (ทั่วไป)'
                          : doc.centerId
                            ? centerNameMap.get(doc.centerId) || doc.visibleTo
                            : doc.visibleTo}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handlePreview(doc)}
                          className="h-9 px-2.5 rounded-lg bg-blue-50 text-blue-700 text-xs font-medium inline-flex items-center gap-1"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          ดู
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownload(doc)}
                          className="h-9 px-2.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-medium inline-flex items-center gap-1"
                        >
                          <Download className="h-3.5 w-3.5" />
                          โหลด
                        </button>
                        {canModifyDoc(doc) && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(doc)}
                              aria-label="แก้ไขเอกสาร"
                              className="h-9 w-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center"
                            >
                              <Edit3 className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(doc)}
                              aria-label="ลบเอกสาร"
                              className="h-9 w-9 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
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
                    <tr className="bg-gradient-to-r from-indigo-700 via-blue-600 to-cyan-600 text-xs font-semibold text-white">
                      <th className="py-3.5 pl-4 pr-2 text-center w-12">ดาว</th>
                      <th className="py-3.5 px-3">ชื่อเอกสาร / เลขที่</th>
                      <th className="py-3.5 px-3 hidden md:table-cell">รายละเอียดและผู้สร้าง</th>
                      <th className="py-3.5 px-3 hidden sm:table-cell">ส่งถึง</th>
                      <th className="py-3.5 px-3 hidden lg:table-cell">วันที่อัปโหลด</th>
                      <th className="py-3.5 pl-3 pr-4 text-center">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-indigo-100 text-sm">
                    {filtered.map((doc, idx) => (
                      <tr
                        key={doc.id}
                        className={`transition-colors group ${
                          idx % 2 === 0
                            ? 'bg-white hover:bg-indigo-50/80'
                            : 'bg-sky-50/55 hover:bg-indigo-100/60'
                        }`}
                      >
                        {/* Star Toggle */}
                        <td className="py-3.5 pl-4 pr-2 text-center align-middle">
                          <button
                            type="button"
                            onClick={() => handleToggleStar(doc)}
                            title={doc.isStarred ? 'นำออกจากรายการโปรด' : 'เพิ่มในรายการโปรด'}
                            className={`p-1.5 rounded-lg transition-transform hover:scale-110 cursor-pointer ${
                              doc.isStarred
                                ? 'text-amber-500 bg-amber-50'
                                : 'text-slate-300 hover:text-amber-400'
                            }`}
                          >
                            <Star
                              className={`h-5 w-5 ${doc.isStarred ? 'fill-amber-400' : ''}`}
                            />
                          </button>
                        </td>

                        {/* Document Title & Number */}
                        <td className="py-3.5 px-3">
                          <div className="flex items-start gap-3">
                            <span
                              className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                                doc.fileType === 'excel'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : doc.fileType === 'pdf'
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-sky-100 text-sky-700'
                              }`}
                            >
                              {doc.fileType === 'excel' ? (
                                <FileSpreadsheet className="h-4 w-4" />
                              ) : (
                                <FileText className="h-4 w-4" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 line-clamp-2 group-hover:text-indigo-700 transition-colors">
                                {doc.title}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                <span className="font-mono font-semibold text-indigo-700">
                                  #{doc.docNumber}
                                </span>
                                <span className="text-slate-300">·</span>
                                <span className="truncate max-w-[160px]">
                                  {doc.fileName || 'เอกสารข้อความ'} ({formatFileSize(doc.fileSize)})
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Details, Category, Publisher, Downloads */}
                        <td className="py-3.5 px-3 hidden md:table-cell">
                          <p className="text-xs text-slate-600 line-clamp-1 max-w-xs">
                            {doc.description || doc.category}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="inline-flex items-center rounded-md bg-blue-100/80 px-2 py-0.5 font-semibold text-blue-800">
                              {doc.category}
                            </span>
                            <span className="text-slate-500">
                              ผู้สร้าง:{' '}
                              <span className="font-medium text-slate-700">
                                {doc.publisher || 'เจ้าหน้าที่ระบบ'}
                              </span>
                            </span>
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                              <Download className="h-3 w-3" />
                              โหลด {doc.downloads || 0} ครั้ง
                            </span>
                          </div>
                        </td>

                        {/* Visible To */}
                        <td className="py-3.5 px-3 hidden sm:table-cell whitespace-nowrap text-xs">
                          {!doc.visibleTo || doc.visibleTo === 'all' ? (
                            <span className="inline-flex items-center rounded-md bg-emerald-100 px-2 py-1 font-semibold text-emerald-800">
                              ทุกศูนย์ (ทั่วไป)
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-md bg-amber-100 px-2 py-1 font-semibold text-amber-800">
                              {doc.centerId
                                ? centerNameMap.get(doc.centerId) || doc.visibleTo
                                : doc.visibleTo}
                            </span>
                          )}
                        </td>

                        {/* Upload Date & Academic Year */}
                        <td className="py-3.5 px-3 hidden lg:table-cell whitespace-nowrap text-xs text-slate-600">
                          <div className="flex items-center gap-1.5 tabular-nums">
                            <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                            <span>{formatThaiDate(doc.documentDate)}</span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5 font-mono">
                            ปีการศึกษา {doc.academicYear}
                          </p>
                        </td>

                        {/* Actions */}
                        <td className="py-3.5 pl-3 pr-4 text-center whitespace-nowrap">
                          <div className="inline-flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handlePreview(doc)}
                              title="ดูเอกสาร"
                              className="h-8 w-8 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownload(doc)}
                              title="ดาวน์โหลด"
                              className="h-8 w-8 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                            {canModifyDoc(doc) && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(doc)}
                                  title="แก้ไขเอกสาร"
                                  className="h-8 w-8 rounded-lg bg-amber-50 text-amber-600 hover:bg-amber-100 flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Edit3 className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDelete(doc)}
                                  title="ลบเอกสาร"
                                  className="h-8 w-8 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 flex items-center justify-center transition-colors cursor-pointer"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </>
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
      </div>

      {/* Add / Edit Document Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingDoc ? 'แก้ไขข้อมูลเอกสาร' : 'เพิ่มเอกสารใหม่เข้าระบบ'}
        subtitle="รองรับไฟล์ PDF, Word (.doc, .docx), Excel (.xls, .xlsx) และรูปภาพ ขนาดไม่เกิน 5 MB"
      >
        <form onSubmit={handleSaveDocument} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                เลขที่หนังสือ / รหัสเอกสาร *
              </label>
              <Input
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                placeholder="เช่น ศธ 04001/123"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">ลงวันที่ *</label>
              <Input
                type="date"
                value={documentDate}
                onChange={(e) => setDocumentDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              ชื่อเอกสาร *
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น หนังสือเชิญประชุมผู้บริหารศูนย์ตาดีกา"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                หมวดหมู่ *
              </label>
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ปีการศึกษา *
              </label>
              <Select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)}>
                <option value="2569">2569</option>
                <option value="2568">2568</option>
                <option value="2567">2567</option>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ส่งถึงศูนย์ตาดีกา (สิทธิ์การมองเห็น)
              </label>
              <Select
                value={visibleTo}
                onChange={(e) => {
                  const code = e.target.value;
                  setVisibleTo(code);
                  if (code === 'all') {
                    setCenterId('');
                  } else {
                    const found = centers.find((c) => c.code === code);
                    if (found) setCenterId(String(found.id));
                  }
                }}
                disabled={user?.role === 'center_admin'}
              >
                <option value="all">ทุกศูนย์ตาดีกา (ประกาศทั่วไป)</option>
                {centers.map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.nameTh} ({c.code})
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                ศูนย์ที่เกี่ยวข้อง (เจ้าของเรื่อง)
              </label>
              <Select
                value={centerId}
                onChange={(e) => setCenterId(e.target.value)}
                disabled={user?.role === 'center_admin'}
              >
                <option value="">เอกสารส่วนกลาง / หน่วยงาน</option>
                {centers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} - {c.nameTh}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              รายละเอียดเพิ่มเติม
            </label>
            <Textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="คำอธิบายสั้นๆ เกี่ยวกับเอกสารฉบับนี้..."
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              อัปโหลดไฟล์แนบ{' '}
              {editingDoc && (
                <span className="text-slate-400 font-normal">
                  (ปล่อยว่างไว้หากไม่ต้องการเปลี่ยนไฟล์เดิม: {editingDoc.fileName || 'ไม่มีไฟล์'})
                </span>
              )}
            </label>
            <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-indigo-300 bg-indigo-50/40 p-5 cursor-pointer hover:bg-indigo-50 transition-colors">
              <UploadCloud className="h-6 w-6 text-indigo-600 mb-1.5" />
              <span className="text-xs font-semibold text-slate-700">
                {selectedFile ? selectedFile.name : 'คลิกเพื่อเลือกไฟล์จากเครื่องของคุณ'}
              </span>
              <span className="text-[11px] text-slate-400 mt-0.5">
                รองรับ .pdf, .doc, .docx, .xls, .xlsx, .jpg, .png (สูงสุด 5 MB)
              </span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.txt,.jpg,.jpeg,.png"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'กำลังบันทึก...' : editingDoc ? 'บันทึกการแก้ไข' : 'บันทึกและอัปโหลด'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Document Preview Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={closePreview}
        title={previewDoc?.title || 'เปิดดูเอกสาร'}
        subtitle={previewDoc ? `เลขที่เอกสาร: ${previewDoc.docNumber} · ${previewDoc.category}` : ''}
      >
        {previewLoading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3">
            <div className="h-8 w-8 rounded-full border-3 border-indigo-600 border-t-transparent animate-spin" />
            <p className="text-sm text-slate-500">กำลังโหลดเนื้อหาเอกสาร...</p>
          </div>
        ) : previewText !== null ? (
          <div className="space-y-4">
            <pre className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:text-sm text-slate-800 whitespace-pre-wrap font-sans max-h-96 overflow-y-auto leading-relaxed">
              {previewText}
            </pre>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={closePreview}>
                ปิด
              </Button>
              {previewDoc && (
                <Button variant="primary" onClick={() => handleDownload(previewDoc)}>
                  <Download className="h-4 w-4" />
                  ดาวน์โหลดเอกสาร
                </Button>
              )}
            </div>
          </div>
        ) : previewUrl && previewDoc ? (
          <div className="space-y-4">
            {previewDoc.fileMime?.startsWith('image/') ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-2 flex justify-center">
                <img
                  src={previewUrl}
                  alt={previewDoc.title}
                  className="max-h-[55dvh] sm:max-h-[420px] rounded-lg object-contain"
                />
              </div>
            ) : previewDoc.fileMime?.includes('pdf') ? (
              <iframe
                src={previewUrl}
                title={previewDoc.title}
                className="w-full h-[55dvh] sm:h-[460px] rounded-xl border border-slate-200"
              />
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center">
                <FileText className="h-10 w-10 text-indigo-500 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-800">
                  ไฟล์ประเภท {previewDoc.fileName || previewDoc.fileType} ไม่รองรับการแสดงตัวอย่างในหน้าต่างนี้
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  กรุณากดดาวน์โหลดเพื่อเปิดใช้งานด้วยโปรแกรมที่เกี่ยวข้อง
                </p>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={closePreview}>
                ปิด
              </Button>
              <Button variant="primary" onClick={() => handleDownload(previewDoc)}>
                <Download className="h-4 w-4" />
                ดาวน์โหลดเอกสาร
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

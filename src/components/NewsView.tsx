import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Newspaper,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { showAlert } from '../lib/swal';
import { formatThaiDate, resolveAssetUrl } from '../lib/utils';
import { TadikaNews } from '../types/etadika';
import {
  Button,
  Input,
  Modal,
  Select,
  Textarea,
} from './ui/Primitives';
import { SystemWatermark } from './ui/SystemWatermark';

const NEWS_CATEGORIES = [
  'ทั้งหมด',
  'ข่าวประชาสัมพันธ์',
  'ประกาศจากหน่วยงาน',
  'ประกาศกำหนดการ',
  'แจ้งข่าวกิจกรรม',
  'ประกาศแจ้งเตือน',
];

export function NewsView() {
  const { user, apiFetch } = useAuth();
  const [items, setItems] = useState<TadikaNews[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('ทั้งหมด');
  const [search, setSearch] = useState('');

  const [readingItem, setReadingItem] = useState<TadikaNews | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<TadikaNews | null>(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('ข่าวประชาสัมพันธ์');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [publishDate, setPublishDate] = useState(new Date().toISOString().slice(0, 10));
  const [showOnDashboard, setShowOnDashboard] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [attachFile, setAttachFile] = useState<File | null>(null);

  const canManage = user?.role !== 'user';

  const loadNews = async () => {
    setLoading(true);
    try {
      const res = await apiFetch('/api/news');
      if (res.ok) setItems(await res.json());
    } catch {
      showAlert.toastError('ไม่สามารถโหลดข่าวสารได้');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNews();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((n) => {
      if (categoryFilter !== 'ทั้งหมด' && n.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.summary.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q)
      );
    });
  }, [items, categoryFilter, search]);

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setCategory('ข่าวประชาสัมพันธ์');
    setSummary('');
    setContent('');
    setPublishDate(new Date().toISOString().slice(0, 10));
    setShowOnDashboard(true);
    setImageFile(null);
    setAttachFile(null);
    setFormOpen(true);
  };

  const openEdit = (item: TadikaNews) => {
    setEditing(item);
    setTitle(item.title);
    setCategory(item.category);
    setSummary(item.summary);
    setContent(item.content);
    setPublishDate(item.publishDate);
    setShowOnDashboard(item.showOnDashboard);
    setImageFile(null);
    setAttachFile(null);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      showAlert.warning('ข้อมูลไม่ครบถ้วน', 'กรุณากรอกหัวข้อข่าวและเนื้อหา');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        const res = await apiFetch(`/api/news/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            title: title.trim(),
            category,
            summary: summary.trim() || content.trim().slice(0, 140),
            content: content.trim(),
            publishDate,
            showOnDashboard,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'แก้ไขข่าวไม่สำเร็จ');
        showAlert.success('อัปเดตสำเร็จ', 'อัปเดตข่าวประชาสัมพันธ์เรียบร้อยแล้ว');
      } else {
        const fd = new FormData();
        fd.append('title', title.trim());
        fd.append('category', category);
        fd.append('summary', summary.trim() || content.trim().slice(0, 140));
        fd.append('content', content.trim());
        fd.append('publishDate', publishDate);
        fd.append('showOnDashboard', String(showOnDashboard));
        if (imageFile) fd.append('image', imageFile);
        if (attachFile) fd.append('attachment', attachFile);

        const res = await apiFetch('/api/news', { method: 'POST', body: fd });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'เผยแพร่ข่าวไม่สำเร็จ');
        showAlert.success('เผยแพร่สำเร็จ', 'เผยแพร่ข่าวประชาสัมพันธ์เรียบร้อยแล้ว');
      }
      setFormOpen(false);
      await loadNews();
    } catch (err: unknown) {
      showAlert.error('บันทึกไม่สำเร็จ', err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadAttachment = async (item: TadikaNews) => {
    try {
      const res = await apiFetch(`/api/news/${item.id}/attachment`);
      if (!res.ok) throw new Error('ไม่สามารถดาวน์โหลดไฟล์แนบได้');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.attachmentName || `news-${item.id}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showAlert.toastSuccess('ดาวน์โหลดเอกสารแนบสำเร็จ');
    } catch (err: unknown) {
      showAlert.toastError(err instanceof Error ? err.message : 'ดาวน์โหลดไม่สำเร็จ');
    }
  };

  const handleDelete = async (target: TadikaNews) => {
    const confirmed = await showAlert.confirmDelete(
      'ยืนยันการลบข่าวสาร',
      `คุณต้องการลบข่าว "${target.title}" ออกจากระบบใช่หรือไม่?`
    );
    if (!confirmed) return;

    try {
      const res = await apiFetch(`/api/news/${target.id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'ลบข่าวไม่สำเร็จ');
      showAlert.success('ลบข่าวสำเร็จ', 'ลบข่าวประชาสัมพันธ์เรียบร้อยแล้ว');
      await loadNews();
    } catch (err: unknown) {
      showAlert.error('ลบข่าวไม่สำเร็จ', err instanceof Error ? err.message : 'เกิดข้อผิดพลาด');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 sm:h-11 sm:w-11 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Newspaper className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-display fluid-h2 font-bold text-slate-900">
              ระบบข่าวสารและประชาสัมพันธ์
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              ประกาศจากหน่วยงาน กำหนดการ ข่าวกิจกรรม และแจ้งเตือนสำหรับศูนย์ตาดีกา
            </p>
          </div>
        </div>
        {canManage && (
          <Button variant="primary" size="sm" onClick={openAdd} className="self-start sm:self-auto">
            <Plus className="h-4 w-4" />
            เพิ่มข่าวประชาสัมพันธ์
          </Button>
        )}
      </div>

      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
        {NEWS_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              categoryFilter === cat
                ? 'bg-sky-700 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ค้นหาหัวข้อข่าวหรือเนื้อหา..."
          className="pl-9 bg-white"
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="relative overflow-hidden rounded-2xl border border-sky-200 bg-white/95 p-12 text-center">
          <SystemWatermark variant="emblem" tone="sky" icon={Newspaper} />
          <Newspaper className="h-10 w-10 text-sky-300 mx-auto mb-3 relative z-10" />
          <p className="text-sm text-slate-600 relative z-10">ไม่พบข่าวประชาสัมพันธ์ในหมวดหมู่นี้</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="relative overflow-hidden rounded-2xl border border-sky-200/80 bg-white/95 flex flex-col hover:border-sky-300 transition-colors shadow-xs"
            >
              <div className="aspect-video w-full bg-slate-100 overflow-hidden">
                <img
                  src={resolveAssetUrl(item.imageUrl, './src/assets/images/etadika_hero_banner_1796801019513.jpg')}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="p-4 sm:p-5 flex-1 flex flex-col">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-sky-700">{item.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{formatThaiDate(item.publishDate)}</span>
                </div>
                <h3 className="mt-2 font-display text-base font-semibold text-slate-900 line-clamp-2">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm text-slate-600 line-clamp-3 flex-1">
                  {item.summary}
                </p>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setReadingItem(item)}
                    className="py-1.5 text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                  >
                    อ่านรายละเอียดเพิ่มเติม
                  </button>
                  {canManage && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                        title="แก้ไขข่าว"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="p-2 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        title="ลบข่าว"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Read Full News Modal */}
      <Modal
        open={Boolean(readingItem)}
        onClose={() => setReadingItem(null)}
        title={readingItem?.title || ''}
        subtitle={
          readingItem
            ? `${readingItem.category} · เผยแพร่ ${formatThaiDate(readingItem.publishDate)}`
            : ''
        }
      >
        {readingItem && (
          <div className="space-y-4">
            {readingItem.imageUrl && (
              <div className="aspect-video w-full overflow-hidden rounded-lg border border-slate-200">
                <img
                  src={resolveAssetUrl(readingItem.imageUrl, './src/assets/images/etadika_hero_banner_1796801019513.jpg')}
                  alt={readingItem.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <p className="text-sm leading-relaxed text-slate-700 whitespace-pre-line">
              {readingItem.content}
            </p>
            {readingItem.hasAttachment && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleDownloadAttachment(readingItem)}
              >
                <Download className="h-4 w-4" />
                ดาวน์โหลดเอกสารแนบ ({readingItem.attachmentName})
              </Button>
            )}
          </div>
        )}
      </Modal>

      {/* Create / Edit News Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'แก้ไขข่าวสารและประกาศ' : 'สร้างข่าวประชาสัมพันธ์ใหม่'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">หัวข้อข่าว *</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">หมวดหมู่ *</label>
              <Select value={category} onChange={(e) => setCategory(e.target.value)}>
                {NEWS_CATEGORIES.filter((c) => c !== 'ทั้งหมด').map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">วันเผยแพร่ *</label>
              <Input
                type="date"
                value={publishDate}
                onChange={(e) => setPublishDate(e.target.value)}
                required
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">สรุปย่อ</label>
            <Input
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="ข้อความสั้น ๆ สำหรับแสดงบนการ์ดข่าว"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">เนื้อหาข่าว *</label>
            <Textarea
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
            />
          </div>
          {!editing && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  แนบรูปภาพประกอบ
                </label>
                <Input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  className="pt-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  แนบเอกสารประกอบ (ถ้ามี)
                </label>
                <Input
                  type="file"
                  accept=".pdf,.doc,.docx,.xls,.xlsx"
                  onChange={(e) => setAttachFile(e.target.files?.[0] || null)}
                  className="pt-1.5 text-xs"
                />
              </div>
            </div>
          )}
          <div className="flex items-center gap-2">
            <input
              id="showOnDashboardCheck"
              type="checkbox"
              checked={showOnDashboard}
              onChange={(e) => setShowOnDashboard(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700"
            />
            <label htmlFor="showOnDashboardCheck" className="text-sm text-slate-700">
              แสดงข่าวสารนี้บนหน้าแรก (Dashboard)
            </label>
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
            <Button type="button" variant="outline" onClick={() => setFormOpen(false)}>
              ยกเลิก
            </Button>
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'กำลังบันทึก...' : 'เผยแพร่ข่าว'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

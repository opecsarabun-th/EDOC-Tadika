/**
 * ชั้น API ฝั่งเบราว์เซอร์ (แทน Express server.ts เดิม)
 *
 * คอมโพเนนต์ยังเรียก apiFetch('/api/...') เหมือนเดิม แต่ทุกคำขอถูกแปลงเป็นการเรียก Supabase
 * (PostgREST + RPC + Storage) โดยความปลอดภัยจริงถูกบังคับด้วย Row Level Security ใน supabase.sql
 * การตรวจสิทธิ์ฝั่งนี้มีไว้เพื่อให้ข้อความแจ้งเตือนเหมือนระบบเดิมเท่านั้น
 */
import { supabase } from './supabase';
import { asset, fixAssetUrls } from './assets';
import type { UserProfile, UserRole } from '../types/etadika';

// ---------------------------------------------------------------- utilities

class HttpError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

let currentUser: UserProfile | null = null;
export function setApiUser(user: UserProfile | null) {
  currentUser = user;
}

const toCamel = (k: string) => k.replace(/_([a-z0-9])/g, (_, c: string) => c.toUpperCase());

/** snake_case -> camelCase (เฉพาะ key ระดับบนสุด เพื่อไม่ให้แก้ key ภายใน JSONB) */
export function camel<T = any>(row: any): T {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return row;
  const out: any = {};
  for (const k of Object.keys(row)) out[toCamel(k)] = row[k];
  return out;
}
const camelRows = (rows: any[] | null | undefined) => (rows ?? []).map((r) => camel(r));

// ไม่ได้ generate type จากฐานข้อมูล จึงใช้ any สำหรับผลลัพธ์ (รูปแบบข้อมูลถูกควบคุมโดย supabase.sql)
async function run(q: PromiseLike<{ data: any; error: any }>): Promise<any> {
  const { data, error } = await q;
  if (error) throw error;
  return data;
}

const hasThai = (s: unknown) => typeof s === 'string' && /[\u0E00-\u0E7F]/.test(s);

function toHttpError(err: any, fallback: string): HttpError {
  if (err instanceof HttpError) return err;
  const code = err?.code as string | undefined;
  const msg = err?.message as string | undefined;
  if (code === '42501') {
    return new HttpError(403, hasThai(msg) ? msg! : 'คุณไม่มีสิทธิ์ดำเนินการในส่วนนี้');
  }
  if (code === 'P0002') return new HttpError(404, hasThai(msg) ? msg! : 'ไม่พบข้อมูล');
  if (code === '22023') return new HttpError(400, hasThai(msg) ? msg! : fallback);
  if (code === '23505') return new HttpError(400, hasThai(msg) ? msg! : fallback);
  if (code === 'PGRST301' || code === 'PGRST303' || /JWT/i.test(msg ?? '')) {
    return new HttpError(401, 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่');
  }
  console.error(fallback, err);
  return new HttpError(500, fallback);
}

function requireRoles(user: UserProfile, ...allowed: UserRole[]) {
  if (!allowed.includes(user.role)) {
    throw new HttpError(403, 'คุณไม่มีสิทธิ์ดำเนินการในส่วนนี้');
  }
}
const isAdminRole = (u: UserProfile) => u.role === 'super_admin' || u.role === 'agency_admin';

function toId(v: string): number {
  const n = Number(v);
  if (!Number.isInteger(n)) throw new HttpError(400, 'รหัสไม่ถูกต้อง');
  return n;
}

const clean = (v: unknown): string | undefined => (typeof v === 'string' ? v.trim() : undefined);
const orNull = (v: unknown): string | null => clean(v) || null;

async function audit(entityType: string, entityId: string | number | null, action: string, details: string) {
  try {
    await supabase.rpc('record_audit', {
      p_entity_type: entityType,
      p_entity_id: entityId != null ? String(entityId) : null,
      p_action: action,
      p_details: details,
    });
  } catch (err) {
    console.error('Audit log write error:', err);
  }
}

// ---------------------------------------------------------------- files

const MAX_FILE_SIZE = 5 * 1024 * 1024;

function getSafeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._\-\u0E00-\u0E7F ]/g, '_');
}

function detectFileType(fileName: string, mime: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf') || mime.includes('pdf')) return 'pdf';
  if (lower.endsWith('.doc') || lower.endsWith('.docx') || mime.includes('word')) return 'word';
  if (
    lower.endsWith('.xls') ||
    lower.endsWith('.xlsx') ||
    lower.endsWith('.csv') ||
    mime.includes('sheet') ||
    mime.includes('excel')
  ) {
    return 'excel';
  }
  return 'other';
}

function extOf(name: string): string {
  const m = /\.([A-Za-z0-9]{1,8})$/.exec(name);
  return m ? `.${m[1].toLowerCase()}` : '';
}

function pickFile(form: FormData | null, key: string): File | null {
  const v = form?.get(key);
  return v instanceof File && v.size > 0 ? v : null;
}
function pickFiles(form: FormData | null, key: string): File[] {
  return (form?.getAll(key) ?? []).filter((v): v is File => v instanceof File && v.size > 0);
}

async function uploadTo(bucket: 'documents' | 'media', file: File, prefix = ''): Promise<string> {
  if (file.size > MAX_FILE_SIZE) throw new HttpError(400, 'ไฟล์มีขนาดใหญ่เกิน 5MB');
  // ชื่อ object ใช้ UUID (ASCII) เพราะ Storage ไม่รองรับอักขระไทยใน key; ชื่อไฟล์จริงเก็บในตาราง
  const path = `${prefix}${crypto.randomUUID()}${extOf(file.name)}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  });
  if (error) throw error;
  return path;
}

async function removeFrom(bucket: 'documents' | 'media', paths: (string | null | undefined)[]) {
  const list = paths.filter((p): p is string => Boolean(p));
  if (list.length === 0) return;
  try {
    await supabase.storage.from(bucket).remove(list);
  } catch (err) {
    console.error('Storage remove error:', err);
  }
}

const mediaUrl = (path: string) => supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
const MEDIA_MARKER = '/storage/v1/object/public/media/';
function mediaPathFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const i = url.indexOf(MEDIA_MARKER);
  return i >= 0 ? decodeURIComponent(url.slice(i + MEDIA_MARKER.length)) : null;
}

async function uploadMedia(file: File, prefix: string): Promise<string> {
  if (!file.type.startsWith('image/')) throw new HttpError(400, 'รองรับเฉพาะไฟล์รูปภาพ');
  return mediaUrl(await uploadTo('media', file, prefix));
}

function blobResponse(blob: Blob, mime: string | null, fileName: string, disposition: 'inline' | 'attachment') {
  return new Response(blob, {
    status: 200,
    headers: {
      'Content-Type': mime || blob.type || 'application/octet-stream',
      'Content-Disposition': `${disposition}; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    },
  });
}

function textResponse(text: string, fileName?: string) {
  const headers: Record<string, string> = { 'Content-Type': 'text/plain; charset=utf-8' };
  if (fileName) headers['Content-Disposition'] = `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`;
  return new Response(text, { status: 200, headers });
}

// ---------------------------------------------------------------- shared queries

interface LocationConfigValue {
  provinces?: {
    name: string;
    enabled?: boolean;
    districts?: { name: string; enabled?: boolean }[];
  }[];
}

function isCenterInEnabledLocation(
  center: { province: string; district: string },
  loc: LocationConfigValue | null | undefined
): boolean {
  const provinces = loc?.provinces;
  if (!Array.isArray(provinces) || provinces.length === 0) return true;
  const prov = provinces.find((p) => p.name === center.province);
  if (!prov) return true;
  if (prov.enabled === false) return false;
  if (!Array.isArray(prov.districts) || prov.districts.length === 0) return true;
  const dist = prov.districts.find((d) => d.name === center.district);
  if (!dist) return true;
  return dist.enabled !== false;
}

async function getSettingsMap(): Promise<Record<string, any>> {
  const rows = await run(supabase.from('system_settings').select('key, value'));
  const map: Record<string, any> = {};
  for (const r of rows ?? []) map[r.key] = r.value;
  return map;
}

/** ศูนย์ตาดีกาที่ผู้ใช้เห็นได้ (RLS กรองสิทธิ์ให้แล้ว + กรองพื้นที่ที่ปิดใช้งานในตั้งค่า) */
async function getVisibleCenters(user: UserProfile, locations: LocationConfigValue | null) {
  const rows = camelRows(await run(supabase.from('centers').select('*').order('code')));
  let list = rows.filter((c: any) => isCenterInEnabledLocation(c, locations));
  if (user.role === 'agency_admin' && user.assignedDistrict) {
    list = list.filter((c: any) => c.district === user.assignedDistrict);
  } else if (user.role === 'center_admin' && user.assignedCenterId) {
    list = list.filter((c: any) => c.id === user.assignedCenterId);
  }
  return list;
}

const DOC_COLS: string =
  'id, doc_number, title, category, academic_year, center_id, visible_to, publisher, description, file_name, file_type, file_mime, file_size, document_date, downloads, is_starred, uploaded_by_user_id, created_at';

function newsOut(row: any) {
  const { attachmentPath, ...rest } = camel(row);
  return { ...rest, hasAttachment: Boolean(attachmentPath) };
}

async function unreadChatCount(user: UserProfile): Promise<number> {
  if (isAdminRole(user)) {
    const { count } = await supabase
      .from('chat_messages')
      .select('id', { count: 'exact', head: true })
      .eq('sender_role', 'center')
      .eq('is_read', false);
    return count ?? 0;
  }
  if (user.assignedCenterId) {
    const { count } = await supabase
      .from('chat_messages')
      .select('id', { count: 'exact', head: true })
      .eq('center_id', user.assignedCenterId)
      .eq('sender_role', 'admin')
      .eq('is_read', false);
    return count ?? 0;
  }
  return 0;
}

// ---------------------------------------------------------------- routing

interface Ctx {
  user: UserProfile;
  params: string[];
  query: URLSearchParams;
  body: any;
  form: FormData | null;
}
type Handler = (ctx: Ctx) => Promise<unknown>;
interface Route {
  method: string;
  re: RegExp;
  handler: Handler;
  errorMessage: string;
  status?: number;
}
const routes: Route[] = [];
function route(method: string, pattern: RegExp, errorMessage: string, handler: Handler, status = 200) {
  routes.push({ method, re: pattern, handler, errorMessage, status });
}

// ---- Dashboard & notifications
route('GET', /^\/api\/dashboard$/, 'ไม่สามารถโหลดข้อมูลภาพรวมระบบได้', async ({ user }) => {
  const settings = await getSettingsMap();
  const categories = settings.categories as { documentCategories?: string[] } | undefined;
  const isAdminUser = isAdminRole(user);

  const [allCenters, activitiesRaw, newsRaw, notifRaw, docsRaw, unread, usersCount] = await Promise.all([
    getVisibleCenters(user, settings.locations ?? null),
    run(supabase.from('activities').select('*').order('created_at', { ascending: false })),
    run(supabase.from('news').select('*').eq('is_published', true).order('publish_date', { ascending: false })),
    run(supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(10)),
    run(
      supabase
        .from('documents')
        .select('id, doc_number, title, category, academic_year, center_id, visible_to, document_date, downloads, created_at')
        .order('document_date', { ascending: false })
        .order('id', { ascending: false })
    ),
    unreadChatCount(user),
    isAdminUser
      ? supabase.from('users').select('id', { count: 'exact', head: true }).then((r) => r.count ?? 0)
      : Promise.resolve(null),
  ]);

  const allActivities = camelRows(activitiesRaw);
  const allNews = camelRows(newsRaw);
  const visibleDocs = camelRows(docsRaw);

  const districtMap = new Map<string, any>();
  const subdistrictMap = new Map<string, any>();
  for (const c of allCenters as any[]) {
    const dKey = `${c.province}-${c.district}`;
    const d = districtMap.get(dKey) ?? { district: c.district, province: c.province, total: 0, active: 0, students: 0 };
    d.total += 1;
    if (c.status === 'active') d.active += 1;
    d.students += c.studentCount || 0;
    districtMap.set(dKey, d);

    const sKey = `${c.district}-${c.subdistrict}`;
    const s = subdistrictMap.get(sKey) ?? { subdistrict: c.subdistrict, district: c.district, count: 0 };
    s.count += 1;
    subdistrictMap.set(sKey, s);
  }

  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
  const newDocuments30Days = visibleDocs.filter((d: any) => {
    const t = new Date(d.documentDate || d.createdAt);
    return !Number.isNaN(t.getTime()) && t >= thirtyDaysAgo;
  }).length;

  const categorySet = new Set<string>(categories?.documentCategories ?? []);
  let topDownloads = 0;
  let totalDownloads = 0;
  let topDocumentTitle = '';
  for (const d of visibleDocs as any[]) {
    if (d.category) categorySet.add(d.category);
    const dl = d.downloads || 0;
    totalDownloads += dl;
    if (dl > topDownloads) {
      topDownloads = dl;
      topDocumentTitle = d.title;
    }
  }

  const centersArr = allCenters as any[];
  return {
    stats: {
      totalCenters: centersArr.length,
      activeCenters: centersArr.filter((c) => c.status === 'active').length,
      submittedCenters: centersArr.filter((c) => c.dataSubmitted).length,
      pendingSubmissionCenters: centersArr.filter((c) => !c.dataSubmitted).length,
      totalStudents: centersArr.reduce((a, c) => a + (c.studentCount || 0), 0),
      totalTeachers: centersArr.reduce((a, c) => a + (c.teacherCount || 0), 0),
      totalDocuments: visibleDocs.length,
    },
    documentStats: {
      totalDocuments: visibleDocs.length,
      newDocuments30Days,
      totalCategories: categorySet.size,
      topDownloads,
      totalDownloads,
      topDocumentTitle,
    },
    moduleSummary: {
      newsTotal: allNews.length,
      activitiesTotal: allActivities.length,
      activitiesOngoing: allActivities.filter((a: any) => a.status !== 'completed').length,
      unreadChatCount: unread,
      usersTotal: usersCount,
    },
    recentDocuments: visibleDocs.slice(0, 5),
    byDistrict: Array.from(districtMap.values()),
    bySubdistrict: Array.from(subdistrictMap.values()),
    recentActivities: allActivities.slice(0, 6),
    dashboardNews: allNews
      .filter((n: any) => n.showOnDashboard)
      .slice(0, 4)
      .map(newsOut),
    notifications: camelRows(notifRaw),
  };
});

route('PATCH', /^\/api\/notifications\/(\d+)\/read$/, 'ไม่สามารถอัปเดตสถานะการแจ้งเตือนได้', async ({ params }) => {
  await run(supabase.rpc('mark_notifications_read', { p_ids: [toId(params[0])] }));
  return { ok: true };
});

route('POST', /^\/api\/notifications\/mark-all-read$/, 'ไม่สามารถอัปเดตสถานะการแจ้งเตือนได้', async () => {
  await run(supabase.rpc('mark_notifications_read', { p_ids: null }));
  return { ok: true };
});

// ---- Centers
route('GET', /^\/api\/centers$/, 'ไม่สามารถโหลดข้อมูลศูนย์ตาดีกาได้', async ({ user }) => {
  const settings = await getSettingsMap();
  return getVisibleCenters(user, settings.locations ?? null);
});

const CENTER_REQUIRED = ['code', 'nameTh', 'mosqueName', 'province', 'district', 'subdistrict', 'directorName'];

route(
  'POST',
  /^\/api\/centers$/,
  'ไม่สามารถบันทึกข้อมูลศูนย์ตาดีกาได้',
  async ({ user, body }) => {
    requireRoles(user, 'super_admin', 'agency_admin');
    if (CENTER_REQUIRED.some((k) => !clean(body?.[k]))) {
      throw new HttpError(400, 'กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน (รหัสศูนย์, ชื่อศูนย์, มัสยิด, ที่ตั้ง, ผู้รับผิดชอบ)');
    }
    if (user.role === 'agency_admin' && user.assignedDistrict && clean(body.district) !== user.assignedDistrict) {
      throw new HttpError(403, 'สามารถเพิ่มศูนย์ได้เฉพาะในอำเภอที่รับผิดชอบเท่านั้น');
    }
    let created: any;
    try {
      created = await run(
        supabase
          .from('centers')
          .insert({
            code: clean(body.code),
            name_th: clean(body.nameTh),
            name_ar: orNull(body.nameAr),
            mosque_name: clean(body.mosqueName),
            province: clean(body.province),
            district: clean(body.district),
            subdistrict: clean(body.subdistrict),
            village: orNull(body.village),
            address: orNull(body.address),
            director_name: clean(body.directorName),
            phone: orNull(body.phone),
            email: orNull(body.email),
            established_date: orNull(body.establishedDate),
            status: body.status || 'active',
            data_submitted: Boolean(body.dataSubmitted ?? true),
            student_count: Number(body.studentCount) || 0,
            teacher_count: Number(body.teacherCount) || 0,
            agency_name: clean(body.agencyName) || 'สำนักงานการศึกษาเอกชนจังหวัด',
          })
          .select()
          .single()
      );
    } catch (err: any) {
      if (err?.code === '23505') throw new HttpError(400, 'รหัสศูนย์ตาดีกานี้มีอยู่ในระบบแล้ว');
      throw err;
    }
    await audit('center', created.id, 'create', `เพิ่มข้อมูลศูนย์ตาดีกา: ${created.code} - ${created.name_th}`);
    return camel(created);
  },
  201
);

route('PUT', /^\/api\/centers\/(\d+)$/, 'ไม่สามารถอัปเดตข้อมูลศูนย์ตาดีกาได้', async ({ user, params, body }) => {
  requireRoles(user, 'super_admin', 'agency_admin', 'center_admin');
  const id = toId(params[0]);
  const existing = await run(supabase.from('centers').select('*').eq('id', id).maybeSingle());
  if (!existing) throw new HttpError(404, 'ไม่พบข้อมูลศูนย์ตาดีกา');
  if (user.role === 'center_admin' && user.assignedCenterId !== id) {
    throw new HttpError(403, 'สามารถแก้ไขได้เฉพาะศูนย์ตาดีกาที่รับผิดชอบเท่านั้น');
  }
  if (user.role === 'agency_admin' && user.assignedDistrict && existing.district !== user.assignedDistrict) {
    throw new HttpError(403, 'สามารถแก้ไขได้เฉพาะศูนย์ในอำเภอที่รับผิดชอบเท่านั้น');
  }

  const patch: Record<string, unknown> = {};
  const req: [string, string][] = [
    ['code', 'code'], ['nameTh', 'name_th'], ['mosqueName', 'mosque_name'], ['province', 'province'],
    ['district', 'district'], ['subdistrict', 'subdistrict'], ['directorName', 'director_name'],
    ['agencyName', 'agency_name'],
  ];
  for (const [k, col] of req) if (clean(body[k]) !== undefined && clean(body[k]) !== '') patch[col] = clean(body[k]);
  const opt: [string, string][] = [
    ['nameAr', 'name_ar'], ['village', 'village'], ['address', 'address'], ['phone', 'phone'],
    ['email', 'email'], ['establishedDate', 'established_date'],
  ];
  for (const [k, col] of opt) if (body[k] !== undefined) patch[col] = orNull(body[k]);
  if (body.status !== undefined) patch.status = body.status;
  if (body.dataSubmitted !== undefined) patch.data_submitted = Boolean(body.dataSubmitted);
  if (body.studentCount !== undefined) patch.student_count = Number(body.studentCount) || 0;
  if (body.teacherCount !== undefined) patch.teacher_count = Number(body.teacherCount) || 0;

  let updated: any;
  try {
    updated = await run(supabase.from('centers').update(patch).eq('id', id).select().single());
  } catch (err: any) {
    if (err?.code === '23505') throw new HttpError(400, 'รหัสศูนย์ตาดีกานี้มีอยู่ในระบบแล้ว');
    throw err;
  }
  await audit('center', id, 'update', `แก้ไขข้อมูลศูนย์ตาดีกา: ${updated.code} - ${updated.name_th}`);
  return camel(updated);
});

route('DELETE', /^\/api\/centers\/(\d+)$/, 'ไม่สามารถลบข้อมูลศูนย์ตาดีกาได้', async ({ user, params }) => {
  requireRoles(user, 'super_admin', 'agency_admin');
  const id = toId(params[0]);
  const existing = await run(supabase.from('centers').select('*').eq('id', id).maybeSingle());
  if (!existing) throw new HttpError(404, 'ไม่พบข้อมูลศูนย์ตาดีกา');
  if (user.role === 'agency_admin' && user.assignedDistrict && existing.district !== user.assignedDistrict) {
    throw new HttpError(403, 'ไม่มีสิทธิ์ลบศูนย์นอกเขตพื้นที่รับผิดชอบ');
  }
  await run(supabase.from('centers').delete().eq('id', id));
  await audit('center', id, 'delete', `ลบข้อมูลศูนย์ตาดีกา: ${existing.code} - ${existing.name_th}`);
  return { ok: true };
});

route('POST', /^\/api\/centers\/import$/, 'เกิดข้อผิดพลาดระหว่างนำเข้าข้อมูล Excel', async ({ user, body }) => {
  requireRoles(user, 'super_admin', 'agency_admin');
  const rows: any[] = Array.isArray(body?.rows) ? body.rows : [];
  if (rows.length === 0) throw new HttpError(400, 'ไม่พบข้อมูลสำหรับนำเข้า');
  if (rows.length > 500) throw new HttpError(400, 'นำเข้าได้สูงสุด 500 รายการต่อครั้ง');

  const valid = rows.filter((r) => r.code && r.nameTh);
  const codes = valid.map((r) => String(r.code).trim());
  const existing = await run(supabase.from('centers').select('code').in('code', codes));
  const existingCodes = new Set((existing ?? []).map((e: any) => e.code));

  const str = (v: unknown, d: string) => String(v || d).trim();
  const inserts: any[] = [];
  let importedCount = 0;
  const seen = new Set<string>();
  for (const r of valid) {
    const code = String(r.code).trim();
    if (seen.has(code)) continue; // กันรหัสซ้ำในไฟล์เดียวกัน
    seen.add(code);
    const shared = {
      name_th: String(r.nameTh).trim(),
      mosque_name: str(r.mosqueName, r.nameTh),
      province: str(r.province, 'ปัตตานี'),
      district: str(r.district, 'เมืองปัตตานี'),
      subdistrict: str(r.subdistrict, 'รูสะมิแล'),
      director_name: str(r.directorName, 'ผู้รับผิดชอบศูนย์'),
      student_count: Number(r.studentCount) || 0,
      teacher_count: Number(r.teacherCount) || 0,
    };
    if (existingCodes.has(code)) {
      await run(supabase.from('centers').update(shared).eq('code', code));
      importedCount += 1;
    } else {
      inserts.push({
        code,
        ...shared,
        name_ar: r.nameAr ? String(r.nameAr).trim() : null,
        village: r.village ? String(r.village).trim() : null,
        address: r.address ? String(r.address).trim() : null,
        phone: r.phone ? String(r.phone).trim() : null,
        email: r.email ? String(r.email).trim() : null,
        established_date: r.establishedDate ? String(r.establishedDate).trim() : null,
        status: ['active', 'inactive', 'pending_verification'].includes(r.status) ? r.status : 'active',
        data_submitted: r.dataSubmitted !== undefined ? Boolean(r.dataSubmitted) : true,
      });
    }
  }
  if (inserts.length > 0) {
    await run(supabase.from('centers').insert(inserts));
    importedCount += inserts.length;
  }
  await audit('center', 'bulk', 'import', `นำเข้าข้อมูลศูนย์ตาดีกาจากไฟล์ Excel จำนวน ${importedCount} รายการ`);
  return { importedCount };
});

// ---- Users
route('GET', /^\/api\/users$/, 'ไม่สามารถโหลดรายชื่อผู้ใช้งานได้', async ({ user }) => {
  requireRoles(user, 'super_admin', 'agency_admin');
  const rows = camelRows(await run(supabase.from('users').select('*').order('created_at', { ascending: false })));
  return user.role === 'agency_admin' ? rows.filter((u: any) => u.role !== 'super_admin') : rows;
});

route(
  'POST',
  /^\/api\/users$/,
  'ไม่สามารถเพิ่มผู้ใช้งานได้',
  async ({ user, body }) => {
    requireRoles(user, 'super_admin', 'agency_admin');
    const data = await run(supabase.rpc('admin_create_user', { p_data: body ?? {} }));
    return camel(data);
  },
  201
);

route('PUT', /^\/api\/users\/(\d+)$/, 'ไม่สามารถแก้ไขข้อมูลผู้ใช้งานได้', async ({ user, params, body }) => {
  requireRoles(user, 'super_admin', 'agency_admin');
  const data = await run(supabase.rpc('admin_update_user', { p_id: toId(params[0]), p_changes: body ?? {} }));
  return camel(data);
});

route('DELETE', /^\/api\/users\/(\d+)$/, 'ไม่สามารถลบผู้ใช้งานได้', async ({ user, params }) => {
  requireRoles(user, 'super_admin');
  await run(supabase.rpc('admin_delete_user', { p_id: toId(params[0]) }));
  return { ok: true };
});

route('GET', /^\/api\/login-logs$/, 'ไม่สามารถโหลดประวัติการเข้าสู่ระบบได้', async ({ user }) => {
  requireRoles(user, 'super_admin', 'agency_admin');
  return camelRows(await run(supabase.from('login_logs').select('*').order('created_at', { ascending: false }).limit(50)));
});

// ---- Documents
route('GET', /^\/api\/documents$/, 'ไม่สามารถโหลดคลังเอกสารได้', async () => {
  return camelRows(
    await run(
      supabase
        .from('documents')
        .select(DOC_COLS)
        .order('document_date', { ascending: false })
        .order('id', { ascending: false })
    )
  );
});

async function resolveCenterByCode(code: string): Promise<number | null> {
  const { data } = await supabase.from('centers').select('id').eq('code', code).maybeSingle();
  return data?.id ?? null;
}

route(
  'POST',
  /^\/api\/documents$/,
  'ไม่สามารถบันทึกเอกสารได้',
  async ({ user, body, form }) => {
    requireRoles(user, 'super_admin', 'agency_admin', 'center_admin');
    if (!clean(body.docNumber) || !clean(body.title) || !clean(body.category)) {
      throw new HttpError(400, 'กรุณาระบุเลขที่เอกสาร ชื่อเอกสาร และหมวดหมู่');
    }
    let centerId: number | null = body.centerId ? Number(body.centerId) : null;
    const visibleTo = clean(body.visibleTo) || 'all';
    if (user.role === 'center_admin') {
      centerId = user.assignedCenterId ?? centerId;
    } else if (visibleTo !== 'all' && !centerId) {
      centerId = await resolveCenterByCode(visibleTo);
    }

    const file = pickFile(form, 'file');
    const filePath = file ? await uploadTo('documents', file, 'docs/') : null;
    try {
      const created = await run(
        supabase
          .from('documents')
          .insert({
            doc_number: clean(body.docNumber),
            title: clean(body.title),
            category: clean(body.category),
            academic_year: clean(body.academicYear) || '2569',
            center_id: centerId,
            visible_to: visibleTo,
            publisher: user.fullName,
            description: orNull(body.description),
            file_name: file ? getSafeFileName(file.name) : null,
            file_type: file ? detectFileType(file.name, file.type) : 'other',
            file_mime: file?.type || null,
            file_size: file?.size || 0,
            file_path: filePath,
            document_date: clean(body.documentDate) || new Date().toISOString().slice(0, 10),
            downloads: 0,
            is_starred: false,
            uploaded_by_user_id: user.id,
          })
          .select(DOC_COLS)
          .single()
      );
      await audit('document', created.id, 'create', `อัปโหลดเอกสาร: ${created.doc_number} - ${created.title}`);
      return camel(created);
    } catch (err) {
      await removeFrom('documents', [filePath]);
      throw err;
    }
  },
  201
);

route('PUT', /^\/api\/documents\/(\d+)$/, 'ไม่สามารถแก้ไขเอกสารได้', async ({ user, params, body, form }) => {
  requireRoles(user, 'super_admin', 'agency_admin', 'center_admin');
  const id = toId(params[0]);
  const existing = await run(supabase.from('documents').select('*').eq('id', id).maybeSingle());
  if (!existing) throw new HttpError(404, 'ไม่พบเอกสาร');
  if (
    user.role === 'center_admin' &&
    existing.center_id !== user.assignedCenterId &&
    existing.uploaded_by_user_id !== user.id
  ) {
    throw new HttpError(403, 'ไม่สามารถแก้ไขเอกสารของหน่วยงานกลางหรือศูนย์อื่นได้');
  }

  let nextCenterId: number | null =
    body.centerId !== undefined ? (body.centerId ? Number(body.centerId) : null) : existing.center_id;
  const nextVisibleTo = body.visibleTo !== undefined ? clean(body.visibleTo) || 'all' : existing.visible_to;
  if (user.role === 'center_admin') {
    nextCenterId = user.assignedCenterId ?? nextCenterId;
  } else if (nextVisibleTo !== 'all' && !nextCenterId) {
    nextCenterId = (await resolveCenterByCode(nextVisibleTo)) ?? nextCenterId;
  }

  const patch: Record<string, unknown> = {
    doc_number: clean(body.docNumber) || existing.doc_number,
    title: clean(body.title) || existing.title,
    category: clean(body.category) || existing.category,
    academic_year: clean(body.academicYear) || existing.academic_year,
    center_id: nextCenterId,
    visible_to: nextVisibleTo,
    description: body.description !== undefined ? orNull(body.description) : existing.description,
    document_date: clean(body.documentDate) || existing.document_date,
  };

  const file = pickFile(form, 'file');
  let newPath: string | null = null;
  if (file) {
    newPath = await uploadTo('documents', file, 'docs/');
    patch.file_name = getSafeFileName(file.name);
    patch.file_type = detectFileType(file.name, file.type);
    patch.file_mime = file.type || null;
    patch.file_size = file.size || 0;
    patch.file_path = newPath;
  }

  try {
    const updated = await run(supabase.from('documents').update(patch).eq('id', id).select(DOC_COLS).single());
    if (newPath) await removeFrom('documents', [existing.file_path]);
    await audit('document', id, 'update', `แก้ไขเอกสาร: ${updated.doc_number} - ${updated.title}`);
    return camel(updated);
  } catch (err) {
    await removeFrom('documents', [newPath]);
    throw err;
  }
});

route('PATCH', /^\/api\/documents\/(\d+)\/star$/, 'ไม่สามารถอัปเดตรายการโปรดได้', async ({ params, body }) => {
  const value = typeof body?.isStarred === 'boolean' ? body.isStarred : null;
  return run(supabase.rpc('toggle_doc_star', { p_id: toId(params[0]), p_value: value }));
});

async function fetchDocumentFile(id: number, countDownload: boolean) {
  const doc = await run(supabase.from('documents').select('*').eq('id', id).maybeSingle());
  if (!doc) throw new HttpError(404, 'ไม่พบเอกสาร');
  if (countDownload) await run(supabase.rpc('increment_doc_downloads', { p_id: id }));
  if (!doc.file_path) {
    const text = countDownload
      ? `เลขที่เอกสาร: ${doc.doc_number}\nชื่อเรื่อง: ${doc.title}\nหมวดหมู่: ${doc.category}\nรายละเอียด: ${doc.description || '-'}\n`
      : `เลขที่เอกสาร: ${doc.doc_number}\nชื่อเรื่อง: ${doc.title}\nหมวดหมู่: ${doc.category}\nปีการศึกษา: ${doc.academic_year}\nผู้เผยแพร่: ${doc.publisher || '-'}\nรายละเอียด: ${doc.description || '-'}\n`;
    return textResponse(text, countDownload ? `${doc.doc_number}.txt` : undefined);
  }
  const { data, error } = await supabase.storage.from('documents').download(doc.file_path);
  if (error || !data) throw new HttpError(404, 'ไม่พบไฟล์เอกสาร');
  return blobResponse(data, doc.file_mime, doc.file_name || `document-${doc.id}`, countDownload ? 'attachment' : 'inline');
}

route('GET', /^\/api\/documents\/(\d+)\/view$/, 'ไม่สามารถเปิดดูเอกสารได้', ({ params }) =>
  fetchDocumentFile(toId(params[0]), false)
);
route('GET', /^\/api\/documents\/(\d+)\/download$/, 'ไม่สามารถดาวน์โหลดเอกสารได้', ({ params }) =>
  fetchDocumentFile(toId(params[0]), true)
);

route('DELETE', /^\/api\/documents\/(\d+)$/, 'ไม่สามารถลบเอกสารได้', async ({ user, params }) => {
  requireRoles(user, 'super_admin', 'agency_admin', 'center_admin');
  const id = toId(params[0]);
  const existing = await run(supabase.from('documents').select('*').eq('id', id).maybeSingle());
  if (!existing) throw new HttpError(404, 'ไม่พบเอกสาร');
  if (
    user.role === 'center_admin' &&
    existing.center_id !== user.assignedCenterId &&
    existing.uploaded_by_user_id !== user.id
  ) {
    throw new HttpError(403, 'ไม่สามารถลบเอกสารของหน่วยงานกลางหรือศูนย์อื่นได้');
  }
  await run(supabase.from('documents').delete().eq('id', id));
  await removeFrom('documents', [existing.file_path]);
  await audit('document', id, 'delete', `ลบเอกสาร: ${existing.doc_number} - ${existing.title}`);
  return { ok: true };
});

// ---- News
route('GET', /^\/api\/news$/, 'ไม่สามารถโหลดข่าวสารได้', async () => {
  const rows = await run(
    supabase.from('news').select('*').order('publish_date', { ascending: false }).order('id', { ascending: false })
  );
  return (rows ?? []).map(newsOut);
});

const defaultNewsImage = () => asset('/src/assets/images/etadika_hero_banner_1796801019513.jpg');
const defaultActivityPhoto = () => asset('/src/assets/images/etadika_news_activity_1796801020006.jpg');

route(
  'POST',
  /^\/api\/news$/,
  'ไม่สามารถบันทึกข่าวสารได้',
  async ({ user, body, form }) => {
    requireRoles(user, 'super_admin', 'agency_admin', 'center_admin');
    if (!clean(body.title) || !clean(body.category) || !clean(body.content)) {
      throw new HttpError(400, 'กรุณาระบุหัวข้อข่าว หมวดหมู่ และเนื้อหาข่าว');
    }
    const imageFile = pickFile(form, 'image');
    const attachFile = pickFile(form, 'attachment');
    const uploaded: { bucket: 'documents' | 'media'; path: string }[] = [];
    try {
      let imageUrl: string | null = clean(body.imageUrl) || null;
      if (imageFile) {
        imageUrl = await uploadMedia(imageFile, 'news/');
        uploaded.push({ bucket: 'media', path: mediaPathFromUrl(imageUrl)! });
      }
      let attachmentPath: string | null = null;
      if (attachFile) {
        attachmentPath = await uploadTo('documents', attachFile, 'news/');
        uploaded.push({ bucket: 'documents', path: attachmentPath });
      }
      const content = clean(body.content)!;
      const created = await run(
        supabase
          .from('news')
          .insert({
            title: clean(body.title),
            category: clean(body.category),
            summary: clean(body.summary) || content.slice(0, 140),
            content,
            image_url: imageUrl || defaultNewsImage(),
            attachment_name: attachFile ? getSafeFileName(attachFile.name) : null,
            attachment_mime: attachFile?.type || null,
            attachment_path: attachmentPath,
            publish_date: clean(body.publishDate) || new Date().toISOString().slice(0, 10),
            is_published: body.isPublished !== 'false' && body.isPublished !== false,
            show_on_dashboard: body.showOnDashboard !== 'false' && body.showOnDashboard !== false,
            center_id:
              user.role === 'center_admin' ? user.assignedCenterId : body.centerId ? Number(body.centerId) : null,
            author_user_id: user.id,
          })
          .select()
          .single()
      );
      await audit('news', created.id, 'create', `เผยแพร่ข่าวสาร: ${created.title}`);
      return newsOut(created);
    } catch (err) {
      for (const u of uploaded) await removeFrom(u.bucket, [u.path]);
      throw err;
    }
  },
  201
);

route('PUT', /^\/api\/news\/(\d+)$/, 'ไม่สามารถแก้ไขข่าวสารได้', async ({ user, params, body }) => {
  requireRoles(user, 'super_admin', 'agency_admin', 'center_admin');
  const id = toId(params[0]);
  const existing = await run(supabase.from('news').select('*').eq('id', id).maybeSingle());
  if (!existing) throw new HttpError(404, 'ไม่พบข่าวสาร');
  if (user.role === 'center_admin' && existing.center_id !== user.assignedCenterId) {
    throw new HttpError(403, 'ไม่สามารถแก้ไขข่าวสารของศูนย์อื่นได้');
  }
  const patch: Record<string, unknown> = {};
  if (clean(body.title) !== undefined) patch.title = clean(body.title);
  if (clean(body.category) !== undefined) patch.category = clean(body.category);
  if (clean(body.summary) !== undefined) patch.summary = clean(body.summary);
  if (clean(body.content) !== undefined) patch.content = clean(body.content);
  if (clean(body.publishDate) !== undefined) patch.publish_date = clean(body.publishDate);
  if (body.isPublished !== undefined) patch.is_published = Boolean(body.isPublished);
  if (body.showOnDashboard !== undefined) patch.show_on_dashboard = Boolean(body.showOnDashboard);
  const updated = await run(supabase.from('news').update(patch).eq('id', id).select().single());
  await audit('news', id, 'update', `แก้ไขข่าวสาร: ${updated.title}`);
  return newsOut(updated);
});

route('GET', /^\/api\/news\/(\d+)\/attachment$/, 'ไม่สามารถดาวน์โหลดไฟล์แนบได้', async ({ params }) => {
  const id = toId(params[0]);
  const row = await run(supabase.from('news').select('*').eq('id', id).maybeSingle());
  if (!row || !row.attachment_path) throw new HttpError(404, 'ไม่พบไฟล์แนบ');
  const { data, error } = await supabase.storage.from('documents').download(row.attachment_path);
  if (error || !data) throw new HttpError(404, 'ไม่พบไฟล์แนบ');
  return blobResponse(data, row.attachment_mime, row.attachment_name || `news-${id}`, 'attachment');
});

route('DELETE', /^\/api\/news\/(\d+)$/, 'ไม่สามารถลบข่าวสารได้', async ({ user, params }) => {
  requireRoles(user, 'super_admin', 'agency_admin', 'center_admin');
  const id = toId(params[0]);
  const existing = await run(supabase.from('news').select('*').eq('id', id).maybeSingle());
  if (!existing) throw new HttpError(404, 'ไม่พบข่าวสาร');
  if (user.role === 'center_admin' && existing.center_id !== user.assignedCenterId) {
    throw new HttpError(403, 'ไม่สามารถลบข่าวสารของศูนย์อื่นได้');
  }
  await run(supabase.from('news').delete().eq('id', id));
  await removeFrom('documents', [existing.attachment_path]);
  await removeFrom('media', [mediaPathFromUrl(existing.image_url)]);
  await audit('news', id, 'delete', `ลบข่าวสาร: ${existing.title}`);
  return { ok: true };
});

// ---- Activities
route('GET', /^\/api\/activities$/, 'ไม่สามารถโหลดข้อมูลกิจกรรมและโครงการได้', async () => {
  return camelRows(
    await run(
      supabase.from('activities').select('*').order('start_date', { ascending: false }).order('id', { ascending: false })
    )
  );
});

route(
  'POST',
  /^\/api\/activities$/,
  'ไม่สามารถบันทึกกิจกรรม/โครงการได้',
  async ({ user, body, form }) => {
    requireRoles(user, 'super_admin', 'agency_admin', 'center_admin');
    if (!clean(body.title) || !clean(body.location) || !clean(body.startDate)) {
      throw new HttpError(400, 'กรุณาระบุชื่อกิจกรรม วันที่จัด และสถานที่');
    }
    const mainPhoto = pickFile(form, 'photo');
    const galleryFiles = pickFiles(form, 'gallery').filter((f) => f.type.startsWith('image/')).slice(0, 6);
    const uploadedUrls: string[] = [];
    try {
      let photoUrl: string | null = clean(body.photoUrl) || null;
      if (mainPhoto && mainPhoto.type.startsWith('image/')) {
        photoUrl = await uploadMedia(mainPhoto, 'activities/');
        uploadedUrls.push(photoUrl);
      }
      const galleryUrls: string[] = [];
      for (const f of galleryFiles) {
        const url = await uploadMedia(f, 'activities/');
        uploadedUrls.push(url);
        galleryUrls.push(url);
      }
      if (!photoUrl && galleryUrls.length > 0) photoUrl = galleryUrls[0];

      const created = await run(
        supabase
          .from('activities')
          .insert({
            title: clean(body.title),
            type: clean(body.type) || 'กิจกรรม',
            category: clean(body.category) || 'กิจกรรมตาดีกาสัมพันธ์',
            start_date: clean(body.startDate),
            end_date: clean(body.endDate) || clean(body.startDate),
            location: clean(body.location),
            description: clean(body.description) || '-',
            participants_count: Number(body.participantsCount) || 0,
            budget: Number(body.budget) || 0,
            status: body.status || 'planned',
            outcome_report: orNull(body.outcomeReport),
            photo_url: photoUrl || defaultActivityPhoto(),
            gallery_urls: galleryUrls,
            center_id:
              user.role === 'center_admin' ? user.assignedCenterId : body.centerId ? Number(body.centerId) : null,
            created_by_user_id: user.id,
          })
          .select()
          .single()
      );
      await audit('activity', created.id, 'create', `เพิ่ม${created.type}: ${created.title}`);
      return camel(created);
    } catch (err) {
      await removeFrom('media', uploadedUrls.map(mediaPathFromUrl));
      throw err;
    }
  },
  201
);

route('PUT', /^\/api\/activities\/(\d+)$/, 'ไม่สามารถอัปเดตกิจกรรมได้', async ({ user, params, body, form }) => {
  requireRoles(user, 'super_admin', 'agency_admin', 'center_admin');
  const id = toId(params[0]);
  const existing = await run(supabase.from('activities').select('*').eq('id', id).maybeSingle());
  if (!existing) throw new HttpError(404, 'ไม่พบข้อมูลกิจกรรม');
  if (user.role === 'center_admin' && existing.center_id !== user.assignedCenterId) {
    throw new HttpError(403, 'ไม่สามารถแก้ไขกิจกรรมของศูนย์อื่นได้');
  }

  const mainPhoto = pickFile(form, 'photo');
  const newGallery = pickFiles(form, 'gallery').filter((f) => f.type.startsWith('image/'));
  const existingGallery: string[] = Array.isArray(existing.gallery_urls) ? existing.gallery_urls : [];
  let retained = existingGallery;
  if (typeof body.retainedGallery === 'string') {
    try {
      const parsed = JSON.parse(body.retainedGallery);
      if (Array.isArray(parsed)) retained = parsed.filter((u: unknown): u is string => typeof u === 'string');
    } catch {
      // คงรายการเดิมหากรูปแบบไม่ถูกต้อง
    }
  }

  const uploadedUrls: string[] = [];
  try {
    let nextPhotoUrl: string | null = existing.photo_url;
    if (mainPhoto && mainPhoto.type.startsWith('image/')) {
      nextPhotoUrl = await uploadMedia(mainPhoto, 'activities/');
      uploadedUrls.push(nextPhotoUrl);
    }
    const added: string[] = [];
    for (const f of newGallery) {
      const url = await uploadMedia(f, 'activities/');
      uploadedUrls.push(url);
      added.push(url);
    }
    const nextGallery = [...retained, ...added].slice(0, 8);

    const patch: Record<string, unknown> = {
      photo_url: nextPhotoUrl,
      gallery_urls: nextGallery,
    };
    if (clean(body.title) !== undefined) patch.title = clean(body.title);
    if (clean(body.type) !== undefined) patch.type = clean(body.type);
    if (clean(body.category) !== undefined) patch.category = clean(body.category);
    if (clean(body.startDate) !== undefined) patch.start_date = clean(body.startDate);
    if (clean(body.endDate) !== undefined) patch.end_date = clean(body.endDate);
    if (clean(body.location) !== undefined) patch.location = clean(body.location);
    if (clean(body.description) !== undefined) patch.description = clean(body.description);
    if (body.participantsCount !== undefined) patch.participants_count = Number(body.participantsCount) || 0;
    if (body.budget !== undefined) patch.budget = Number(body.budget) || 0;
    if (body.status !== undefined) patch.status = body.status;
    if (body.outcomeReport !== undefined) patch.outcome_report = orNull(body.outcomeReport);

    const updated = await run(supabase.from('activities').update(patch).eq('id', id).select().single());

    // ลบรูปที่ไม่ได้ใช้แล้วออกจาก Storage
    const stale = [
      ...existingGallery.filter((u) => !nextGallery.includes(u)),
      ...(existing.photo_url && existing.photo_url !== nextPhotoUrl && !nextGallery.includes(existing.photo_url)
        ? [existing.photo_url]
        : []),
    ];
    await removeFrom('media', stale.map(mediaPathFromUrl));
    await audit('activity', id, 'update', `อัปเดต${updated.type}: ${updated.title}`);
    return camel(updated);
  } catch (err) {
    await removeFrom('media', uploadedUrls.map(mediaPathFromUrl));
    throw err;
  }
});

route('DELETE', /^\/api\/activities\/(\d+)$/, 'ไม่สามารถลบกิจกรรมได้', async ({ user, params }) => {
  requireRoles(user, 'super_admin', 'agency_admin', 'center_admin');
  const id = toId(params[0]);
  const existing = await run(supabase.from('activities').select('*').eq('id', id).maybeSingle());
  if (!existing) throw new HttpError(404, 'ไม่พบข้อมูลกิจกรรม');
  if (user.role === 'center_admin' && existing.center_id !== user.assignedCenterId) {
    throw new HttpError(403, 'ไม่สามารถลบกิจกรรมของศูนย์อื่นได้');
  }
  await run(supabase.from('activities').delete().eq('id', id));
  const urls = [existing.photo_url, ...(Array.isArray(existing.gallery_urls) ? existing.gallery_urls : [])];
  await removeFrom('media', urls.map(mediaPathFromUrl));
  await audit('activity', id, 'delete', `ลบ${existing.type}: ${existing.title}`);
  return { ok: true };
});

// ---- Chat
route('GET', /^\/api\/chat\/unread-count$/, 'ไม่สามารถตรวจสอบข้อความใหม่ได้', async ({ user }) => ({
  unreadCount: await unreadChatCount(user),
}));

route('GET', /^\/api\/chat\/threads$/, 'ไม่สามารถโหลดรายการห้องแชทได้', async ({ user }) => {
  requireRoles(user, 'super_admin', 'agency_admin');
  let centers = camelRows(await run(supabase.from('centers').select('*').order('code')));
  if (user.role === 'agency_admin' && user.assignedDistrict) {
    centers = centers.filter((c: any) => c.district === user.assignedDistrict);
  }
  const msgs = camelRows(
    await run(
      supabase
        .from('chat_messages')
        .select('id, center_id, message, sender_role, is_read, created_at')
        .order('created_at', { ascending: true })
        .order('id', { ascending: true })
    )
  );
  const meta = new Map<number, { lastMessage: string | null; lastMessageAt: string | null; unreadCount: number }>();
  for (const m of msgs as any[]) {
    const e = meta.get(m.centerId) ?? { lastMessage: null, lastMessageAt: null, unreadCount: 0 };
    e.lastMessage = m.message;
    e.lastMessageAt = new Date(m.createdAt).toISOString();
    if (m.senderRole === 'center' && !m.isRead) e.unreadCount += 1;
    meta.set(m.centerId, e);
  }
  const threads = (centers as any[]).map((c) => {
    const t = meta.get(c.id);
    return {
      centerId: c.id,
      code: c.code,
      nameTh: c.nameTh,
      district: c.district,
      lastMessage: t?.lastMessage ?? null,
      lastMessageAt: t?.lastMessageAt ?? null,
      unreadCount: t?.unreadCount ?? 0,
    };
  });
  threads.sort((a, b) => {
    if (b.unreadCount !== a.unreadCount) return b.unreadCount - a.unreadCount;
    if (a.lastMessageAt && b.lastMessageAt) return b.lastMessageAt.localeCompare(a.lastMessageAt);
    if (a.lastMessageAt) return -1;
    if (b.lastMessageAt) return 1;
    return a.code.localeCompare(b.code);
  });
  return threads;
});

async function resolveChatCenter(user: UserProfile, requestedCenterId?: number) {
  if (user.role === 'center_admin' && user.assignedCenterId) {
    if (requestedCenterId && requestedCenterId !== user.assignedCenterId) {
      throw new HttpError(403, 'ไม่มีสิทธิ์เข้าถึงแชทของศูนย์อื่น');
    }
    const c = await run(supabase.from('centers').select('*').eq('id', user.assignedCenterId).maybeSingle());
    if (!c) throw new HttpError(404, 'ไม่พบข้อมูลศูนย์ที่รับผิดชอบ');
    return c;
  }
  const targetId = requestedCenterId || user.assignedCenterId;
  let center: any = null;
  if (targetId) {
    center = await run(supabase.from('centers').select('*').eq('id', targetId).maybeSingle());
  } else {
    const rows = await run(supabase.from('centers').select('*').order('code').limit(1));
    center = rows?.[0] ?? null;
  }
  if (!center) throw new HttpError(404, 'ไม่พบข้อมูลศูนย์ตาดีกา');
  if (user.role === 'agency_admin' && user.assignedDistrict && center.district !== user.assignedDistrict) {
    throw new HttpError(403, 'ไม่มีสิทธิ์เข้าถึงแชทของศูนย์นอกอำเภอที่รับผิดชอบ');
  }
  return center;
}

route('GET', /^\/api\/chat\/messages$/, 'ไม่สามารถโหลดข้อความแชทได้', async ({ user, query }) => {
  const reqId = query.get('centerId') ? Number(query.get('centerId')) : undefined;
  const center = await resolveChatCenter(user, reqId);
  await run(supabase.rpc('mark_chat_read', { p_center_id: center.id }));
  const messages = await run(
    supabase
      .from('chat_messages')
      .select('*')
      .eq('center_id', center.id)
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
  );
  return { center: camel(center), messages: camelRows(messages) };
});

route(
  'POST',
  /^\/api\/chat\/messages$/,
  'ไม่สามารถส่งข้อความได้',
  async ({ user, body }) => {
    const text = typeof body?.message === 'string' ? body.message.trim() : '';
    if (!text) throw new HttpError(400, 'กรุณาพิมพ์ข้อความก่อนส่ง');
    if (text.length > 2000) throw new HttpError(400, 'ข้อความยาวเกิน 2,000 ตัวอักษร');
    const center = await resolveChatCenter(user, body?.centerId ? Number(body.centerId) : undefined);
    const created = await run(
      supabase
        .from('chat_messages')
        .insert({
          center_id: center.id,
          sender_user_id: user.id,
          sender_name: user.fullName,
          sender_role: isAdminRole(user) ? 'admin' : 'center',
          message: text,
          is_read: false,
        })
        .select()
        .single()
    );
    return camel(created);
  },
  201
);

// ---- Reports, audit, settings, backup
route('GET', /^\/api\/reports$/, 'ไม่สามารถสร้างข้อมูลรายงานได้', async ({ user }) => {
  const settings = await getSettingsMap();
  const admin = isAdminRole(user);
  const [centers, docs, acts, usersRows, logs] = await Promise.all([
    getVisibleCenters(user, settings.locations ?? null),
    run(supabase.from('documents').select('id, doc_number, title, category, academic_year, document_date')),
    run(supabase.from('activities').select('*')),
    admin ? run(supabase.from('users').select('*')) : Promise.resolve([]),
    admin
      ? run(supabase.from('login_logs').select('*').order('created_at', { ascending: false }).limit(100))
      : Promise.resolve([]),
  ]);
  return {
    centers,
    documents: camelRows(docs),
    activities: camelRows(acts),
    users: camelRows(usersRows as any[]).filter((u: any) => user.role !== 'agency_admin' || u.role !== 'super_admin'),
    loginLogs: camelRows(logs as any[]),
  };
});

route('GET', /^\/api\/audit-logs$/, 'ไม่สามารถโหลดประวัติการแก้ไขได้', async ({ user }) => {
  if (!isAdminRole(user)) return [];
  return camelRows(await run(supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(40)));
});

route('GET', /^\/api\/settings$/, 'ไม่สามารถโหลดการตั้งค่าระบบได้', async () => getSettingsMap());

route('GET', /^\/api\/settings\/backup$/, 'ไม่สามารถสำรองข้อมูลได้', async ({ user }) => {
  requireRoles(user, 'super_admin');
  const [centers, docs, news, acts, settings] = await Promise.all([
    run(supabase.from('centers').select('*')),
    run(supabase.from('documents').select('id, doc_number, title, category, academic_year, center_id, file_name, document_date')),
    run(supabase.from('news').select('*')),
    run(supabase.from('activities').select('*')),
    run(supabase.from('system_settings').select('*')),
  ]);
  await audit('settings', 'backup', 'backup', 'ส่งออกไฟล์สำรองข้อมูลระบบ E-TADIKA (JSON)');
  const payload = {
    exportedAt: new Date().toISOString(),
    system: 'E-TADIKA',
    centers: camelRows(centers),
    documents: camelRows(docs),
    news: (news ?? []).map((n: any) => {
      const { attachmentPath, ...rest } = camel(n);
      return rest;
    }),
    activities: camelRows(acts),
    settings: camelRows(settings),
  };
  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="etadika-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
});

route('PUT', /^\/api\/settings\/([a-z]+)$/, 'ไม่สามารถบันทึกการตั้งค่าระบบได้', async ({ user, params, body }) => {
  requireRoles(user, 'super_admin');
  const key = params[0];
  if (!['general', 'locations', 'categories', 'roles'].includes(key)) {
    throw new HttpError(400, 'หมวดหมู่การตั้งค่าไม่ถูกต้อง');
  }
  const value = body?.value;
  if (!value || typeof value !== 'object') throw new HttpError(400, 'ข้อมูลการตั้งค่าไม่ถูกต้อง');
  const updated = await run(
    supabase
      .from('system_settings')
      .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' })
      .select()
      .single()
  );
  await audit('settings', key, 'update', `อัปเดตการตั้งค่าระบบหมวด: ${key}`);
  return camel(updated);
});

// ---------------------------------------------------------------- entry point

function parseBody(raw: BodyInit | null | undefined): { body: any; form: FormData | null } {
  if (raw instanceof FormData) {
    const body: Record<string, any> = {};
    raw.forEach((v, k) => {
      if (typeof v === 'string') body[k] = v;
    });
    return { body, form: raw };
  }
  if (typeof raw === 'string' && raw) {
    try {
      return { body: JSON.parse(raw), form: null };
    } catch {
      return { body: {}, form: null };
    }
  }
  return { body: {}, form: null };
}

function jsonResponse(data: unknown, status: number) {
  return new Response(JSON.stringify(fixAssetUrls(data)), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

/** ใช้แทน fetch('/api/...') เดิม — ส่งคืน Response ที่รูปแบบเหมือน Express เดิม */
export async function apiFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const method = (options.method || 'GET').toUpperCase();
  const parsed = new URL(url, 'http://local');
  const matched = routes.find((r) => r.method === method && r.re.test(parsed.pathname));
  if (!matched) return jsonResponse({ error: 'ไม่พบบริการที่ร้องขอ' }, 404);

  try {
    if (!currentUser) throw new HttpError(401, 'กรุณาเข้าสู่ระบบก่อนใช้งาน');
    const { body, form } = parseBody(options.body);
    const params = (matched.re.exec(parsed.pathname) ?? []).slice(1);
    const result = await matched.handler({
      user: currentUser,
      params,
      query: parsed.searchParams,
      body,
      form,
    });
    if (result instanceof Response) return result;
    return jsonResponse(result, matched.status ?? 200);
  } catch (err) {
    const e = toHttpError(err, matched.errorMessage);
    return jsonResponse({ error: e.message }, e.status);
  }
}

import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import multer from 'multer';
import { and, asc, count, desc, eq, sql } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  activities,
  auditLogs,
  centers,
  chatMessages,
  documents,
  loginLogs,
  news,
  notifications,
  systemSettings,
  users,
} from './src/db/schema.ts';
import {
  ensureSeedData,
  getBootstrapStatus,
  getRecentAuditLogs,
  hashPassword,
  isCenterInEnabledLocation,
  type LocationConfigValue,
  recordAuditLog,
  recordLoginLog,
  sanitizeUser,
  upsertGoogleUser,
  type UserRole,
  verifyPassword,
} from './src/db/repository.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';
import {
  type AuthRequest,
  createSessionToken,
  requireAuth,
  requireRoles,
} from './src/middleware/auth.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '10mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max upload
});

function detectFileType(fileName: string, mime: string): string {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.pdf') || mime.includes('pdf')) return 'pdf';
  if (lower.endsWith('.doc') || lower.endsWith('.docx') || mime.includes('word')) return 'word';
  if (lower.endsWith('.xls') || lower.endsWith('.xlsx') || lower.endsWith('.csv') || mime.includes('sheet') || mime.includes('excel')) {
    return 'excel';
  }
  return 'other';
}

function getSafeFileName(name: string): string {
  return name.replace(/[^a-zA-Z0-9._\-\u0E00-\u0E7F ]/g, '_');
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Public bootstrap status & system branding
app.get('/api/auth/bootstrap-status', async (_req, res) => {
  try {
    const status = await getBootstrapStatus();
    res.json(status);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'เกิดข้อผิดพลาดในการโหลดข้อมูลระบบ';
    res.status(500).json({ error: message });
  }
});

// One-time first-run Super Admin claim (locks once claimed)
app.post('/api/auth/claim-admin', async (req, res) => {
  try {
    await ensureSeedData();
    const { username, password, fullName, email } = req.body ?? {};
    if (
      typeof username !== 'string' ||
      username.trim().length < 3 ||
      typeof password !== 'string' ||
      password.length < 6
    ) {
      return res.status(400).json({
        error: 'ชื่อผู้ใช้งานต้องมีอย่างน้อย 3 ตัวอักษร และรหัสผ่านอย่างน้อย 6 ตัวอักษร',
      });
    }

    const existingUsers = await db.select().from(users);
    const alreadyClaimed = existingUsers.some(
      (u) => u.role === 'super_admin' && Boolean(u.passwordHash)
    );
    if (alreadyClaimed) {
      return res.status(403).json({
        error: 'ระบบได้ตั้งค่าผู้ดูแลระบบหลักแล้ว กรุณาเข้าสู่ระบบตามปกติ',
      });
    }

    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail =
      typeof email === 'string' && email.includes('@')
        ? email.trim().toLowerCase()
        : `${cleanUsername}@etadika.local`;
    const cleanName =
      typeof fullName === 'string' && fullName.trim()
        ? fullName.trim()
        : 'ผู้ดูแลระบบหลัก (Super Admin)';

    const passwordHash = hashPassword(password);
    const [created] = await db
      .insert(users)
      .values({
        uid: `local:${cleanUsername}`,
        username: cleanUsername,
        email: cleanEmail,
        fullName: cleanName,
        passwordHash,
        role: 'super_admin',
        permissions: ['centers', 'users', 'documents', 'news', 'activities', 'reports', 'settings'],
        isActive: true,
        lastLoginAt: new Date(),
      })
      .returning();

    const safe = sanitizeUser(created);
    const token = createSessionToken(safe);

    await recordLoginLog({
      userId: safe.id,
      usernameOrEmail: cleanUsername,
      role: safe.role,
      method: 'bootstrap',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'] ?? null,
    });

    await recordAuditLog({
      userId: safe.id,
      actorName: safe.fullName,
      entityType: 'user',
      entityId: safe.id,
      action: 'create',
      details: `ตั้งค่าบัญชี Super Admin เริ่มต้น (${cleanUsername})`,
    });

    res.status(201).json({ token, user: safe });
  } catch (error) {
    console.error('Claim admin error:', error);
    res.status(500).json({ error: 'ไม่สามารถตั้งค่าผู้ดูแลระบบได้' });
  }
});

// Username / Password Login
app.post('/api/auth/login', async (req, res) => {
  try {
    await ensureSeedData();
    const { username, password } = req.body ?? {};
    if (typeof username !== 'string' || typeof password !== 'string' || !username.trim() || !password) {
      return res.status(400).json({ error: 'กรุณาระบุชื่อผู้ใช้งานและรหัสผ่าน' });
    }

    const identifier = username.trim().toLowerCase();
    const allUsers = await db.select().from(users);
    const found = allUsers.find(
      (u) =>
        (u.username && u.username.toLowerCase() === identifier) ||
        u.email.toLowerCase() === identifier
    );

    if (!found || !found.passwordHash || !verifyPassword(password, found.passwordHash)) {
      return res.status(401).json({ error: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง' });
    }

    if (!found.isActive) {
      return res.status(403).json({ error: 'บัญชีผู้ใช้งานนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ' });
    }

    const [updated] = await db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, found.id))
      .returning();

    const safe = sanitizeUser(updated);
    const token = createSessionToken(safe);

    await recordLoginLog({
      userId: safe.id,
      usernameOrEmail: safe.username || safe.email,
      role: safe.role,
      method: 'password',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'] ?? null,
    });

    res.json({ token, user: safe });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ' });
  }
});

// Google Sign-In Verification & Sync
app.post('/api/auth/google', async (req, res) => {
  try {
    await ensureSeedData();
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'ไม่พบโทเค็นยืนยันตัวตน' });
    }
    const idToken = authHeader.slice('Bearer '.length).trim();
    const decoded = await adminAuth.verifyIdToken(idToken);
    const safe = await upsertGoogleUser({
      uid: decoded.uid,
      email: decoded.email || `${decoded.uid}@google.local`,
      fullName: decoded.name || decoded.email?.split('@')[0] || 'ผู้ใช้งาน Google',
    });

    if (!safe.isActive) {
      return res.status(403).json({ error: 'บัญชีผู้ใช้งานนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ' });
    }

    await recordLoginLog({
      userId: safe.id,
      usernameOrEmail: safe.email,
      role: safe.role,
      method: 'google',
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'] ?? null,
    });

    res.json({ user: safe });
  } catch (error) {
    console.error('Google login sync error:', error);
    res.status(401).json({ error: 'ไม่สามารถยืนยันตัวตนผ่าน Google ได้' });
  }
});

// Current authenticated user
app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  res.json({ user: req.currentUser });
});

// Dashboard Aggregated Data
app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const user = req.currentUser!;

    const settingsRows = await db.select().from(systemSettings);
    const locationsRow = settingsRows.find((r) => r.key === 'locations');
    const categoriesRow = settingsRows.find((r) => r.key === 'categories');
    const locationsValue = (locationsRow?.value as LocationConfigValue) ?? null;

    let allCenters = await db.select().from(centers).orderBy(centers.code);
    allCenters = allCenters.filter((c) => isCenterInEnabledLocation(c, locationsValue));
    if (user.role === 'agency_admin' && user.assignedDistrict) {
      allCenters = allCenters.filter((c) => c.district === user.assignedDistrict);
    } else if (user.role === 'center_admin' && user.assignedCenterId) {
      allCenters = allCenters.filter((c) => c.id === user.assignedCenterId);
    }

    const totalCenters = allCenters.length;
    const activeCenters = allCenters.filter((c) => c.status === 'active').length;
    const submittedCenters = allCenters.filter((c) => c.dataSubmitted).length;
    const pendingSubmissionCenters = allCenters.filter((c) => !c.dataSubmitted).length;
    const totalStudents = allCenters.reduce((acc, c) => acc + (c.studentCount || 0), 0);
    const totalTeachers = allCenters.reduce((acc, c) => acc + (c.teacherCount || 0), 0);

    // Group by district
    const districtMap = new Map<string, { district: string; province: string; total: number; active: number; students: number }>();
    for (const c of allCenters) {
      const key = `${c.province}-${c.district}`;
      const existing = districtMap.get(key) ?? {
        district: c.district,
        province: c.province,
        total: 0,
        active: 0,
        students: 0,
      };
      existing.total += 1;
      if (c.status === 'active') existing.active += 1;
      existing.students += c.studentCount || 0;
      districtMap.set(key, existing);
    }

    // Group by subdistrict
    const subdistrictMap = new Map<string, { subdistrict: string; district: string; count: number }>();
    for (const c of allCenters) {
      const key = `${c.district}-${c.subdistrict}`;
      const existing = subdistrictMap.get(key) ?? {
        subdistrict: c.subdistrict,
        district: c.district,
        count: 0,
      };
      existing.count += 1;
      subdistrictMap.set(key, existing);
    }

    const allActivities = await db
      .select()
      .from(activities)
      .orderBy(desc(activities.createdAt));

    const allNews = await db
      .select()
      .from(news)
      .where(eq(news.isPublished, true))
      .orderBy(desc(news.publishDate));

    const dashboardNews = allNews.filter((n) => n.showOnDashboard).slice(0, 4);

    const allNotifications = await db
      .select()
      .from(notifications)
      .orderBy(desc(notifications.createdAt))
      .limit(10);

    // Documents summary (scoped by user visibility)
    const rawDocs = await db
      .select({
        id: documents.id,
        docNumber: documents.docNumber,
        title: documents.title,
        category: documents.category,
        academicYear: documents.academicYear,
        centerId: documents.centerId,
        visibleTo: documents.visibleTo,
        documentDate: documents.documentDate,
        downloads: documents.downloads,
        createdAt: documents.createdAt,
      })
      .from(documents)
      .orderBy(desc(documents.documentDate), desc(documents.id));

    const isAdminUser = ['super_admin', 'agency_admin'].includes(user.role);
    const assignedCode = !isAdminUser ? await getUserAssignedCenterCode(user) : null;
    const visibleDocs = isAdminUser
      ? rawDocs
      : rawDocs.filter((d) => userCanViewDoc(user, assignedCode, d));

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const newDocuments30Days = visibleDocs.filter((d) => {
      const docTime = d.documentDate ? new Date(d.documentDate) : d.createdAt;
      return !Number.isNaN(docTime.getTime()) && docTime >= thirtyDaysAgo;
    }).length;

    const configuredDocCats =
      (categoriesRow?.value as { documentCategories?: string[] } | undefined)?.documentCategories ?? [];
    const categorySet = new Set<string>(configuredDocCats);
    for (const d of visibleDocs) {
      if (d.category) categorySet.add(d.category);
    }

    let topDownloads = 0;
    let totalDownloads = 0;
    let topDocumentTitle = '';
    for (const d of visibleDocs) {
      const dl = d.downloads || 0;
      totalDownloads += dl;
      if (dl > topDownloads) {
        topDownloads = dl;
        topDocumentTitle = d.title;
      }
    }

    // Chat unread count
    let unreadChatCount = 0;
    if (isAdminUser) {
      const chatUnreadRows = await db
        .select({ id: chatMessages.id })
        .from(chatMessages)
        .where(and(eq(chatMessages.senderRole, 'center'), eq(chatMessages.isRead, false)));
      unreadChatCount = chatUnreadRows.length;
    } else if (user.assignedCenterId) {
      const chatUnreadRows = await db
        .select({ id: chatMessages.id })
        .from(chatMessages)
        .where(
          and(
            eq(chatMessages.centerId, user.assignedCenterId),
            eq(chatMessages.senderRole, 'admin'),
            eq(chatMessages.isRead, false)
          )
        );
      unreadChatCount = chatUnreadRows.length;
    }

    let usersTotal: number | null = null;
    if (isAdminUser) {
      const [{ value: uCount }] = await db.select({ value: count() }).from(users);
      usersTotal = uCount;
    }

    res.json({
      stats: {
        totalCenters,
        activeCenters,
        submittedCenters,
        pendingSubmissionCenters,
        totalStudents,
        totalTeachers,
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
        activitiesOngoing: allActivities.filter((a) => a.status !== 'completed').length,
        unreadChatCount,
        usersTotal,
      },
      recentDocuments: visibleDocs.slice(0, 5),
      byDistrict: Array.from(districtMap.values()),
      bySubdistrict: Array.from(subdistrictMap.values()),
      recentActivities: allActivities.slice(0, 6),
      dashboardNews: dashboardNews.map((n) => ({
        ...n,
        attachmentBase64: undefined,
        hasAttachment: Boolean(n.attachmentBase64),
      })),
      notifications: allNotifications,
    });
  } catch (error) {
    console.error('Dashboard fetch error:', error);
    res.status(500).json({ error: 'ไม่สามารถโหลดข้อมูลภาพรวมระบบได้' });
  }
});

// Notifications
app.patch('/api/notifications/:id/read', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'รหัสไม่ถูกต้อง' });
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Notification read error:', error);
    res.status(500).json({ error: 'ไม่สามารถอัปเดตสถานะการแจ้งเตือนได้' });
  }
});

app.post('/api/notifications/mark-all-read', requireAuth, async (_req, res) => {
  try {
    await db.update(notifications).set({ isRead: true });
    res.json({ ok: true });
  } catch (error) {
    console.error('Mark all read error:', error);
    res.status(500).json({ error: 'ไม่สามารถอัปเดตสถานะการแจ้งเตือนได้' });
  }
});

// ==================== CENTERS (ศูนย์ตาดีกา) ====================
app.get('/api/centers', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const user = req.currentUser!;
    const [locationsRow] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, 'locations'));
    const locationsValue = (locationsRow?.value as LocationConfigValue) ?? null;

    let rows = await db.select().from(centers).orderBy(centers.code);

    if (user.role === 'agency_admin' && user.assignedDistrict) {
      rows = rows.filter(
        (c) => c.district === user.assignedDistrict && isCenterInEnabledLocation(c, locationsValue)
      );
    } else if (user.role === 'center_admin' && user.assignedCenterId) {
      rows = rows.filter((c) => c.id === user.assignedCenterId);
    } else {
      rows = rows.filter((c) => isCenterInEnabledLocation(c, locationsValue));
    }

    res.json(rows);
  } catch (error) {
    console.error('Fetch centers error:', error);
    res.status(500).json({ error: 'ไม่สามารถโหลดข้อมูลศูนย์ตาดีกาได้' });
  }
});

app.post(
  '/api/centers',
  requireAuth,
  requireRoles('super_admin', 'agency_admin'),
  async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      if (!body.code?.trim() || !body.nameTh?.trim() || !body.mosqueName?.trim() || !body.province?.trim() || !body.district?.trim() || !body.subdistrict?.trim() || !body.directorName?.trim()) {
        return res.status(400).json({ error: 'กรุณากรอกข้อมูลที่จำเป็นให้ครบถ้วน (รหัสศูนย์, ชื่อศูนย์, มัสยิด, ที่ตั้ง, ผู้รับผิดชอบ)' });
      }

      if (
        req.currentUser?.role === 'agency_admin' &&
        req.currentUser.assignedDistrict &&
        body.district.trim() !== req.currentUser.assignedDistrict
      ) {
        return res.status(403).json({ error: 'สามารถเพิ่มศูนย์ได้เฉพาะในอำเภอที่รับผิดชอบเท่านั้น' });
      }

      const [created] = await db
        .insert(centers)
        .values({
          code: body.code.trim(),
          nameTh: body.nameTh.trim(),
          nameAr: body.nameAr?.trim() || null,
          mosqueName: body.mosqueName.trim(),
          province: body.province.trim(),
          district: body.district.trim(),
          subdistrict: body.subdistrict.trim(),
          village: body.village?.trim() || null,
          address: body.address?.trim() || null,
          directorName: body.directorName.trim(),
          phone: body.phone?.trim() || null,
          email: body.email?.trim() || null,
          establishedDate: body.establishedDate?.trim() || null,
          status: body.status || 'active',
          dataSubmitted: Boolean(body.dataSubmitted ?? true),
          studentCount: Number(body.studentCount) || 0,
          teacherCount: Number(body.teacherCount) || 0,
          agencyName: body.agencyName?.trim() || 'สำนักงานการศึกษาเอกชนจังหวัด',
        })
        .returning();

      await recordAuditLog({
        userId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        entityType: 'center',
        entityId: created.id,
        action: 'create',
        details: `เพิ่มข้อมูลศูนย์ตาดีกา: ${created.code} - ${created.nameTh}`,
      });

      res.status(201).json(created);
    } catch (error: unknown) {
      console.error('Create center error:', error);
      const errMsg = error instanceof Error && error.message.includes('unique')
        ? 'รหัสศูนย์ตาดีกานี้มีอยู่ในระบบแล้ว'
        : 'ไม่สามารถบันทึกข้อมูลศูนย์ตาดีกาได้';
      res.status(400).json({ error: errMsg });
    }
  }
);

app.put(
  '/api/centers/:id',
  requireAuth,
  requireRoles('super_admin', 'agency_admin', 'center_admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'รหัสศูนย์ไม่ถูกต้อง' });

      const [existing] = await db.select().from(centers).where(eq(centers.id, id));
      if (!existing) return res.status(404).json({ error: 'ไม่พบข้อมูลศูนย์ตาดีกา' });

      const user = req.currentUser!;
      if (user.role === 'center_admin' && user.assignedCenterId !== id) {
        return res.status(403).json({ error: 'สามารถแก้ไขได้เฉพาะศูนย์ตาดีกาที่รับผิดชอบเท่านั้น' });
      }
      if (user.role === 'agency_admin' && user.assignedDistrict && existing.district !== user.assignedDistrict) {
        return res.status(403).json({ error: 'สามารถแก้ไขได้เฉพาะศูนย์ในอำเภอที่รับผิดชอบเท่านั้น' });
      }

      const body = req.body ?? {};
      const [updated] = await db
        .update(centers)
        .set({
          code: body.code?.trim() ?? existing.code,
          nameTh: body.nameTh?.trim() ?? existing.nameTh,
          nameAr: body.nameAr !== undefined ? (body.nameAr?.trim() || null) : existing.nameAr,
          mosqueName: body.mosqueName?.trim() ?? existing.mosqueName,
          province: body.province?.trim() ?? existing.province,
          district: body.district?.trim() ?? existing.district,
          subdistrict: body.subdistrict?.trim() ?? existing.subdistrict,
          village: body.village !== undefined ? (body.village?.trim() || null) : existing.village,
          address: body.address !== undefined ? (body.address?.trim() || null) : existing.address,
          directorName: body.directorName?.trim() ?? existing.directorName,
          phone: body.phone !== undefined ? (body.phone?.trim() || null) : existing.phone,
          email: body.email !== undefined ? (body.email?.trim() || null) : existing.email,
          establishedDate: body.establishedDate !== undefined ? (body.establishedDate?.trim() || null) : existing.establishedDate,
          status: body.status ?? existing.status,
          dataSubmitted: body.dataSubmitted !== undefined ? Boolean(body.dataSubmitted) : existing.dataSubmitted,
          studentCount: body.studentCount !== undefined ? Number(body.studentCount) || 0 : existing.studentCount,
          teacherCount: body.teacherCount !== undefined ? Number(body.teacherCount) || 0 : existing.teacherCount,
          agencyName: body.agencyName?.trim() ?? existing.agencyName,
          updatedAt: new Date(),
        })
        .where(eq(centers.id, id))
        .returning();

      await recordAuditLog({
        userId: user.id,
        actorName: user.fullName,
        entityType: 'center',
        entityId: id,
        action: 'update',
        details: `แก้ไขข้อมูลศูนย์ตาดีกา: ${updated.code} - ${updated.nameTh}`,
      });

      res.json(updated);
    } catch (error) {
      console.error('Update center error:', error);
      res.status(500).json({ error: 'ไม่สามารถอัปเดตข้อมูลศูนย์ตาดีกาได้' });
    }
  }
);

app.delete(
  '/api/centers/:id',
  requireAuth,
  requireRoles('super_admin', 'agency_admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'รหัสศูนย์ไม่ถูกต้อง' });

      const [existing] = await db.select().from(centers).where(eq(centers.id, id));
      if (!existing) return res.status(404).json({ error: 'ไม่พบข้อมูลศูนย์ตาดีกา' });

      if (
        req.currentUser?.role === 'agency_admin' &&
        req.currentUser.assignedDistrict &&
        existing.district !== req.currentUser.assignedDistrict
      ) {
        return res.status(403).json({ error: 'ไม่มีสิทธิ์ลบศูนย์นอกเขตพื้นที่รับผิดชอบ' });
      }

      await db.delete(centers).where(eq(centers.id, id));

      await recordAuditLog({
        userId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        entityType: 'center',
        entityId: id,
        action: 'delete',
        details: `ลบข้อมูลศูนย์ตาดีกา: ${existing.code} - ${existing.nameTh}`,
      });

      res.json({ ok: true });
    } catch (error) {
      console.error('Delete center error:', error);
      res.status(500).json({ error: 'ไม่สามารถลบข้อมูลศูนย์ตาดีกาได้' });
    }
  }
);

app.post(
  '/api/centers/import',
  requireAuth,
  requireRoles('super_admin', 'agency_admin'),
  async (req: AuthRequest, res) => {
    try {
      const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      if (rows.length === 0) {
        return res.status(400).json({ error: 'ไม่พบข้อมูลสำหรับนำเข้า' });
      }
      if (rows.length > 500) {
        return res.status(400).json({ error: 'นำเข้าได้สูงสุด 500 รายการต่อครั้ง' });
      }

      let importedCount = 0;
      for (const r of rows) {
        if (!r.code || !r.nameTh) continue;
        await db
          .insert(centers)
          .values({
            code: String(r.code).trim(),
            nameTh: String(r.nameTh).trim(),
            nameAr: r.nameAr ? String(r.nameAr).trim() : null,
            mosqueName: String(r.mosqueName || r.nameTh).trim(),
            province: String(r.province || 'ปัตตานี').trim(),
            district: String(r.district || 'เมืองปัตตานี').trim(),
            subdistrict: String(r.subdistrict || 'รูสะมิแล').trim(),
            village: r.village ? String(r.village).trim() : null,
            address: r.address ? String(r.address).trim() : null,
            directorName: String(r.directorName || 'ผู้รับผิดชอบศูนย์').trim(),
            phone: r.phone ? String(r.phone).trim() : null,
            email: r.email ? String(r.email).trim() : null,
            establishedDate: r.establishedDate ? String(r.establishedDate).trim() : null,
            status: ['active', 'inactive', 'pending_verification'].includes(r.status) ? r.status : 'active',
            dataSubmitted: r.dataSubmitted !== undefined ? Boolean(r.dataSubmitted) : true,
            studentCount: Number(r.studentCount) || 0,
            teacherCount: Number(r.teacherCount) || 0,
          })
          .onConflictDoUpdate({
            target: centers.code,
            set: {
              nameTh: String(r.nameTh).trim(),
              mosqueName: String(r.mosqueName || r.nameTh).trim(),
              province: String(r.province || 'ปัตตานี').trim(),
              district: String(r.district || 'เมืองปัตตานี').trim(),
              subdistrict: String(r.subdistrict || 'รูสะมิแล').trim(),
              directorName: String(r.directorName || 'ผู้รับผิดชอบศูนย์').trim(),
              studentCount: Number(r.studentCount) || 0,
              teacherCount: Number(r.teacherCount) || 0,
              updatedAt: new Date(),
            },
          });
        importedCount += 1;
      }

      await recordAuditLog({
        userId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        entityType: 'center',
        entityId: 'bulk',
        action: 'import',
        details: `นำเข้าข้อมูลศูนย์ตาดีกาจากไฟล์ Excel จำนวน ${importedCount} รายการ`,
      });

      res.json({ importedCount });
    } catch (error) {
      console.error('Import centers error:', error);
      res.status(500).json({ error: 'เกิดข้อผิดพลาดระหว่างนำเข้าข้อมูล Excel' });
    }
  }
);

// ==================== USERS (ผู้ใช้งาน) ====================
app.get(
  '/api/users',
  requireAuth,
  requireRoles('super_admin', 'agency_admin'),
  async (req: AuthRequest, res) => {
    try {
      const rows = await db.select().from(users).orderBy(desc(users.createdAt));
      const safeRows = rows.map(sanitizeUser);
      if (req.currentUser?.role === 'agency_admin') {
        return res.json(safeRows.filter((u) => u.role !== 'super_admin'));
      }
      res.json(safeRows);
    } catch (error) {
      console.error('Fetch users error:', error);
      res.status(500).json({ error: 'ไม่สามารถโหลดรายชื่อผู้ใช้งานได้' });
    }
  }
);

app.post(
  '/api/users',
  requireAuth,
  requireRoles('super_admin', 'agency_admin'),
  async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      if (!body.username?.trim() || !body.email?.trim() || !body.fullName?.trim()) {
        return res.status(400).json({ error: 'กรุณาระบุชื่อผู้ใช้งาน อีเมล และชื่อ-นามสกุล' });
      }
      if (!body.password || String(body.password).length < 6) {
        return res.status(400).json({ error: 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร' });
      }

      const requestedRole = (body.role || 'user') as UserRole;
      if (req.currentUser?.role === 'agency_admin' && requestedRole === 'super_admin') {
        return res.status(403).json({ error: 'ไม่มีสิทธิ์สร้างบัญชี Super Admin' });
      }

      const cleanUsername = body.username.trim().toLowerCase();
      const [created] = await db
        .insert(users)
        .values({
          uid: `local:${cleanUsername}:${Date.now()}`,
          username: cleanUsername,
          email: body.email.trim().toLowerCase(),
          fullName: body.fullName.trim(),
          phone: body.phone?.trim() || null,
          passwordHash: hashPassword(String(body.password)),
          role: requestedRole,
          permissions: Array.isArray(body.permissions) ? body.permissions : [],
          assignedCenterId: body.assignedCenterId ? Number(body.assignedCenterId) : null,
          assignedDistrict: body.assignedDistrict?.trim() || null,
          isActive: body.isActive !== undefined ? Boolean(body.isActive) : true,
        })
        .returning();

      await recordAuditLog({
        userId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        entityType: 'user',
        entityId: created.id,
        action: 'create',
        details: `เพิ่มผู้ใช้งาน: ${created.fullName} (${created.role})`,
      });

      res.status(201).json(sanitizeUser(created));
    } catch (error: unknown) {
      console.error('Create user error:', error);
      const msg = error instanceof Error && error.message.includes('unique')
        ? 'ชื่อผู้ใช้งานนี้ถูกใช้งานแล้ว'
        : 'ไม่สามารถเพิ่มผู้ใช้งานได้';
      res.status(400).json({ error: msg });
    }
  }
);

app.put(
  '/api/users/:id',
  requireAuth,
  requireRoles('super_admin', 'agency_admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'รหัสผู้ใช้งานไม่ถูกต้อง' });

      const [existing] = await db.select().from(users).where(eq(users.id, id));
      if (!existing) return res.status(404).json({ error: 'ไม่พบผู้ใช้งาน' });

      if (req.currentUser?.role === 'agency_admin' && existing.role === 'super_admin') {
        return res.status(403).json({ error: 'ไม่มีสิทธิ์แก้ไขบัญชี Super Admin' });
      }

      const body = req.body ?? {};
      const nextRole = (body.role ?? existing.role) as UserRole;
      if (req.currentUser?.role === 'agency_admin' && nextRole === 'super_admin') {
        return res.status(403).json({ error: 'ไม่มีสิทธิ์เลื่อนระดับเป็น Super Admin' });
      }

      const updateValues: Partial<typeof users.$inferInsert> = {
        username: body.username?.trim().toLowerCase() ?? existing.username,
        email: body.email?.trim().toLowerCase() ?? existing.email,
        fullName: body.fullName?.trim() ?? existing.fullName,
        phone: body.phone !== undefined ? (body.phone?.trim() || null) : existing.phone,
        role: nextRole,
        permissions: Array.isArray(body.permissions) ? body.permissions : existing.permissions,
        assignedCenterId:
          body.assignedCenterId !== undefined
            ? body.assignedCenterId
              ? Number(body.assignedCenterId)
              : null
            : existing.assignedCenterId,
        assignedDistrict:
          body.assignedDistrict !== undefined
            ? body.assignedDistrict?.trim() || null
            : existing.assignedDistrict,
        isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive,
      };

      if (body.password && String(body.password).length >= 6) {
        updateValues.passwordHash = hashPassword(String(body.password));
      }

      const [updated] = await db
        .update(users)
        .set(updateValues)
        .where(eq(users.id, id))
        .returning();

      await recordAuditLog({
        userId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        entityType: 'user',
        entityId: id,
        action: 'update',
        details: `แก้ไขข้อมูลผู้ใช้งาน: ${updated.fullName} (สถานะ: ${updated.isActive ? 'เปิดใช้งาน' : 'ระงับบัญชี'})`,
      });

      res.json(sanitizeUser(updated));
    } catch (error) {
      console.error('Update user error:', error);
      res.status(500).json({ error: 'ไม่สามารถแก้ไขข้อมูลผู้ใช้งานได้' });
    }
  }
);

app.delete(
  '/api/users/:id',
  requireAuth,
  requireRoles('super_admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'รหัสผู้ใช้งานไม่ถูกต้อง' });
      if (id === req.currentUser!.id) {
        return res.status(400).json({ error: 'ไม่สามารถลบบัญชีของตนเองที่กำลังใช้งานอยู่ได้' });
      }
      const [existing] = await db.select().from(users).where(eq(users.id, id));
      if (!existing) return res.status(404).json({ error: 'ไม่พบบัญชีผู้ใช้งาน' });

      await db.delete(users).where(eq(users.id, id));

      await recordAuditLog({
        userId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        entityType: 'user',
        entityId: id,
        action: 'delete',
        details: `ลบบัญชีผู้ใช้งาน: ${existing.fullName}`,
      });

      res.json({ ok: true });
    } catch (error) {
      console.error('Delete user error:', error);
      res.status(500).json({ error: 'ไม่สามารถลบผู้ใช้งานได้' });
    }
  }
);

app.get(
  '/api/login-logs',
  requireAuth,
  requireRoles('super_admin', 'agency_admin'),
  async (_req, res) => {
    try {
      const logs = await db
        .select()
        .from(loginLogs)
        .orderBy(desc(loginLogs.createdAt))
        .limit(50);
      res.json(logs);
    } catch (error) {
      console.error('Login logs error:', error);
      res.status(500).json({ error: 'ไม่สามารถโหลดประวัติการเข้าสู่ระบบได้' });
    }
  }
);

// ==================== DOCUMENTS (คลังเอกสาร) ====================
const docSelectFields = {
  id: documents.id,
  docNumber: documents.docNumber,
  title: documents.title,
  category: documents.category,
  academicYear: documents.academicYear,
  centerId: documents.centerId,
  visibleTo: documents.visibleTo,
  publisher: documents.publisher,
  description: documents.description,
  fileName: documents.fileName,
  fileType: documents.fileType,
  fileMime: documents.fileMime,
  fileSize: documents.fileSize,
  documentDate: documents.documentDate,
  downloads: documents.downloads,
  isStarred: documents.isStarred,
  uploadedByUserId: documents.uploadedByUserId,
  createdAt: documents.createdAt,
};

async function getUserAssignedCenterCode(user: NonNullable<AuthRequest['currentUser']>): Promise<string | null> {
  if (!user.assignedCenterId) return null;
  const [center] = await db
    .select({ code: centers.code })
    .from(centers)
    .where(eq(centers.id, user.assignedCenterId));
  return center?.code ?? null;
}

function userCanViewDoc(
  user: NonNullable<AuthRequest['currentUser']>,
  assignedCode: string | null,
  doc: { centerId: number | null; visibleTo: string | null }
): boolean {
  if (['super_admin', 'agency_admin'].includes(user.role)) return true;
  const visible = (doc.visibleTo || 'all').trim();
  if (visible === 'all') {
    if (doc.centerId === null || !user.assignedCenterId || doc.centerId === user.assignedCenterId) {
      return true;
    }
    return true;
  }
  if (user.assignedCenterId && doc.centerId === user.assignedCenterId) return true;
  if (assignedCode && visible === assignedCode) return true;
  return false;
}

app.get('/api/documents', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const user = req.currentUser!;
    const rows = await db
      .select(docSelectFields)
      .from(documents)
      .orderBy(desc(documents.documentDate), desc(documents.id));

    if (['super_admin', 'agency_admin'].includes(user.role)) {
      return res.json(rows);
    }
    const assignedCode = await getUserAssignedCenterCode(user);
    return res.json(rows.filter((d) => userCanViewDoc(user, assignedCode, d)));
  } catch (error) {
    console.error('Fetch documents error:', error);
    res.status(500).json({ error: 'ไม่สามารถโหลดคลังเอกสารได้' });
  }
});

app.post(
  '/api/documents',
  requireAuth,
  requireRoles('super_admin', 'agency_admin', 'center_admin'),
  upload.single('file'),
  async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      if (!body.docNumber?.trim() || !body.title?.trim() || !body.category?.trim()) {
        return res.status(400).json({ error: 'กรุณาระบุเลขที่เอกสาร ชื่อเอกสาร และหมวดหมู่' });
      }

      const user = req.currentUser!;
      let centerId: number | null = body.centerId ? Number(body.centerId) : null;
      let visibleTo: string = body.visibleTo?.trim() || 'all';

      if (user.role === 'center_admin') {
        centerId = user.assignedCenterId ?? centerId;
      } else if (visibleTo !== 'all' && !centerId) {
        const [targetCenter] = await db
          .select({ id: centers.id })
          .from(centers)
          .where(eq(centers.code, visibleTo));
        if (targetCenter) centerId = targetCenter.id;
      }

      const file = req.file;
      const safeName = file ? getSafeFileName(file.originalname) : null;
      const fileType = file ? detectFileType(file.originalname, file.mimetype) : 'other';

      const [created] = await db
        .insert(documents)
        .values({
          docNumber: body.docNumber.trim(),
          title: body.title.trim(),
          category: body.category.trim(),
          academicYear: body.academicYear?.trim() || '2569',
          centerId,
          visibleTo,
          publisher: user.fullName,
          description: body.description?.trim() || null,
          fileName: safeName,
          fileType,
          fileMime: file?.mimetype || null,
          fileSize: file?.size || 0,
          fileContentBase64: file ? file.buffer.toString('base64') : null,
          documentDate: body.documentDate?.trim() || new Date().toISOString().slice(0, 10),
          downloads: 0,
          isStarred: false,
          uploadedByUserId: user.id,
        })
        .returning(docSelectFields);

      await recordAuditLog({
        userId: user.id,
        actorName: user.fullName,
        entityType: 'document',
        entityId: created.id,
        action: 'create',
        details: `อัปโหลดเอกสาร: ${created.docNumber} - ${created.title}`,
      });

      res.status(201).json(created);
    } catch (error) {
      console.error('Create document error:', error);
      res.status(500).json({ error: 'ไม่สามารถบันทึกเอกสารได้' });
    }
  }
);

app.put(
  '/api/documents/:id',
  requireAuth,
  requireRoles('super_admin', 'agency_admin', 'center_admin'),
  upload.single('file'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'รหัสเอกสารไม่ถูกต้อง' });

      const [existing] = await db.select().from(documents).where(eq(documents.id, id));
      if (!existing) return res.status(404).json({ error: 'ไม่พบเอกสาร' });

      const user = req.currentUser!;
      if (
        user.role === 'center_admin' &&
        existing.centerId !== user.assignedCenterId &&
        existing.uploadedByUserId !== user.id
      ) {
        return res.status(403).json({ error: 'ไม่สามารถแก้ไขเอกสารของหน่วยงานกลางหรือศูนย์อื่นได้' });
      }

      const body = req.body ?? {};
      let nextCenterId =
        body.centerId !== undefined
          ? body.centerId
            ? Number(body.centerId)
            : null
          : existing.centerId;
      const nextVisibleTo =
        body.visibleTo !== undefined ? body.visibleTo?.trim() || 'all' : existing.visibleTo;

      if (user.role === 'center_admin') {
        nextCenterId = user.assignedCenterId ?? nextCenterId;
      } else if (nextVisibleTo !== 'all' && !nextCenterId) {
        const [targetCenter] = await db
          .select({ id: centers.id })
          .from(centers)
          .where(eq(centers.code, nextVisibleTo));
        if (targetCenter) nextCenterId = targetCenter.id;
      }

      const file = req.file;
      const updatePayload: Partial<typeof documents.$inferInsert> = {
        docNumber: body.docNumber?.trim() || existing.docNumber,
        title: body.title?.trim() || existing.title,
        category: body.category?.trim() || existing.category,
        academicYear: body.academicYear?.trim() || existing.academicYear,
        centerId: nextCenterId,
        visibleTo: nextVisibleTo,
        description:
          body.description !== undefined ? body.description?.trim() || null : existing.description,
        documentDate: body.documentDate?.trim() || existing.documentDate,
      };

      if (file) {
        updatePayload.fileName = getSafeFileName(file.originalname);
        updatePayload.fileType = detectFileType(file.originalname, file.mimetype);
        updatePayload.fileMime = file.mimetype || null;
        updatePayload.fileSize = file.size || 0;
        updatePayload.fileContentBase64 = file.buffer.toString('base64');
      }

      const [updated] = await db
        .update(documents)
        .set(updatePayload)
        .where(eq(documents.id, id))
        .returning(docSelectFields);

      await recordAuditLog({
        userId: user.id,
        actorName: user.fullName,
        entityType: 'document',
        entityId: id,
        action: 'update',
        details: `แก้ไขเอกสาร: ${updated.docNumber} - ${updated.title}`,
      });

      res.json(updated);
    } catch (error) {
      console.error('Update document error:', error);
      res.status(500).json({ error: 'ไม่สามารถแก้ไขเอกสารได้' });
    }
  }
);

app.patch('/api/documents/:id/star', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'รหัสเอกสารไม่ถูกต้อง' });

    const [doc] = await db.select().from(documents).where(eq(documents.id, id));
    if (!doc) return res.status(404).json({ error: 'ไม่พบเอกสาร' });

    const user = req.currentUser!;
    const assignedCode = await getUserAssignedCenterCode(user);
    if (!userCanViewDoc(user, assignedCode, doc)) {
      return res.status(403).json({ error: 'ไม่มีสิทธิ์เข้าถึงเอกสารนี้' });
    }

    const nextStarred =
      typeof req.body?.isStarred === 'boolean' ? req.body.isStarred : !doc.isStarred;

    const [updated] = await db
      .update(documents)
      .set({ isStarred: nextStarred })
      .where(eq(documents.id, id))
      .returning({ id: documents.id, isStarred: documents.isStarred });

    res.json(updated);
  } catch (error) {
    console.error('Star document error:', error);
    res.status(500).json({ error: 'ไม่สามารถอัปเดตรายการโปรดได้' });
  }
});

app.get('/api/documents/:id/view', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'รหัสเอกสารไม่ถูกต้อง' });

    const [doc] = await db.select().from(documents).where(eq(documents.id, id));
    if (!doc) return res.status(404).json({ error: 'ไม่พบเอกสาร' });

    const user = req.currentUser!;
    const assignedCode = await getUserAssignedCenterCode(user);
    if (!userCanViewDoc(user, assignedCode, doc)) {
      return res.status(403).json({ error: 'ไม่มีสิทธิ์เข้าถึงเอกสารนี้' });
    }

    if (!doc.fileContentBase64) {
      const fallbackText = `เลขที่เอกสาร: ${doc.docNumber}\nชื่อเรื่อง: ${doc.title}\nหมวดหมู่: ${doc.category}\nปีการศึกษา: ${doc.academicYear}\nผู้เผยแพร่: ${doc.publisher || '-'}\nรายละเอียด: ${doc.description || '-'}\n`;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader('Content-Disposition', 'inline');
      return res.send(fallbackText);
    }

    const buf = Buffer.from(doc.fileContentBase64, 'base64');
    res.setHeader('Content-Type', doc.fileMime || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `inline; filename*=UTF-8''${encodeURIComponent(doc.fileName || `document-${doc.id}`)}`
    );
    res.send(buf);
  } catch (error) {
    console.error('View document error:', error);
    res.status(500).json({ error: 'ไม่สามารถเปิดดูเอกสารได้' });
  }
});

app.get('/api/documents/:id/download', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'รหัสเอกสารไม่ถูกต้อง' });

    const [doc] = await db.select().from(documents).where(eq(documents.id, id));
    if (!doc) return res.status(404).json({ error: 'ไม่พบเอกสาร' });

    const user = req.currentUser!;
    const assignedCode = await getUserAssignedCenterCode(user);
    if (!userCanViewDoc(user, assignedCode, doc)) {
      return res.status(403).json({ error: 'ไม่มีสิทธิ์ดาวน์โหลดเอกสารของศูนย์อื่น' });
    }

    await db
      .update(documents)
      .set({ downloads: sql`${documents.downloads} + 1` })
      .where(eq(documents.id, id));

    if (!doc.fileContentBase64) {
      const fallbackText = `เลขที่เอกสาร: ${doc.docNumber}\nชื่อเรื่อง: ${doc.title}\nหมวดหมู่: ${doc.category}\nรายละเอียด: ${doc.description || '-'}\n`;
      res.setHeader('Content-Type', 'text/plain; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(`${doc.docNumber}.txt`)}`
      );
      return res.send(fallbackText);
    }

    const buf = Buffer.from(doc.fileContentBase64, 'base64');
    res.setHeader('Content-Type', doc.fileMime || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(doc.fileName || `document-${doc.id}`)}`
    );
    res.send(buf);
  } catch (error) {
    console.error('Download document error:', error);
    res.status(500).json({ error: 'ไม่สามารถดาวน์โหลดเอกสารได้' });
  }
});

app.delete(
  '/api/documents/:id',
  requireAuth,
  requireRoles('super_admin', 'agency_admin', 'center_admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'รหัสเอกสารไม่ถูกต้อง' });

      const [existing] = await db.select().from(documents).where(eq(documents.id, id));
      if (!existing) return res.status(404).json({ error: 'ไม่พบเอกสาร' });

      if (
        req.currentUser?.role === 'center_admin' &&
        existing.centerId !== req.currentUser.assignedCenterId &&
        existing.uploadedByUserId !== req.currentUser.id
      ) {
        return res.status(403).json({ error: 'ไม่สามารถลบเอกสารของหน่วยงานกลางหรือศูนย์อื่นได้' });
      }

      await db.delete(documents).where(eq(documents.id, id));

      await recordAuditLog({
        userId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        entityType: 'document',
        entityId: id,
        action: 'delete',
        details: `ลบเอกสาร: ${existing.docNumber} - ${existing.title}`,
      });

      res.json({ ok: true });
    } catch (error) {
      console.error('Delete document error:', error);
      res.status(500).json({ error: 'ไม่สามารถลบเอกสารได้' });
    }
  }
);

// ==================== NEWS (ข่าวสารและประชาสัมพันธ์) ====================
app.get('/api/news', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const rows = await db
      .select()
      .from(news)
      .orderBy(desc(news.publishDate), desc(news.id));
    const user = req.currentUser!;
    const filtered =
      user.role === 'user' ? rows.filter((n) => n.isPublished) : rows;

    res.json(
      filtered.map((n) => ({
        ...n,
        attachmentBase64: undefined,
        hasAttachment: Boolean(n.attachmentBase64),
      }))
    );
  } catch (error) {
    console.error('Fetch news error:', error);
    res.status(500).json({ error: 'ไม่สามารถโหลดข่าวสารได้' });
  }
});

app.post(
  '/api/news',
  requireAuth,
  requireRoles('super_admin', 'agency_admin', 'center_admin'),
  upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'attachment', maxCount: 1 },
  ]),
  async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      if (!body.title?.trim() || !body.category?.trim() || !body.content?.trim()) {
        return res.status(400).json({ error: 'กรุณาระบุหัวข้อข่าว หมวดหมู่ และเนื้อหาข่าว' });
      }

      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const imageFile = files?.image?.[0];
      const attachFile = files?.attachment?.[0];

      let imageUrl: string | null = body.imageUrl?.trim() || null;
      if (imageFile) {
        imageUrl = `data:${imageFile.mimetype};base64,${imageFile.buffer.toString('base64')}`;
      }

      const [created] = await db
        .insert(news)
        .values({
          title: body.title.trim(),
          category: body.category.trim(),
          summary: body.summary?.trim() || body.content.trim().slice(0, 140),
          content: body.content.trim(),
          imageUrl: imageUrl || '/src/assets/images/etadika_hero_banner_1796801019513.jpg',
          attachmentName: attachFile ? getSafeFileName(attachFile.originalname) : null,
          attachmentBase64: attachFile ? attachFile.buffer.toString('base64') : null,
          attachmentMime: attachFile?.mimetype || null,
          publishDate: body.publishDate?.trim() || new Date().toISOString().slice(0, 10),
          isPublished: body.isPublished !== 'false' && body.isPublished !== false,
          showOnDashboard: body.showOnDashboard !== 'false' && body.showOnDashboard !== false,
          centerId:
            req.currentUser?.role === 'center_admin'
              ? req.currentUser.assignedCenterId
              : body.centerId
                ? Number(body.centerId)
                : null,
          authorUserId: req.currentUser!.id,
        })
        .returning();

      await recordAuditLog({
        userId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        entityType: 'news',
        entityId: created.id,
        action: 'create',
        details: `เผยแพร่ข่าวสาร: ${created.title}`,
      });

      res.status(201).json({
        ...created,
        attachmentBase64: undefined,
        hasAttachment: Boolean(created.attachmentBase64),
      });
    } catch (error) {
      console.error('Create news error:', error);
      res.status(500).json({ error: 'ไม่สามารถบันทึกข่าวสารได้' });
    }
  }
);

app.put(
  '/api/news/:id',
  requireAuth,
  requireRoles('super_admin', 'agency_admin', 'center_admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'รหัสข่าวไม่ถูกต้อง' });

      const [existing] = await db.select().from(news).where(eq(news.id, id));
      if (!existing) return res.status(404).json({ error: 'ไม่พบข่าวสาร' });

      if (
        req.currentUser?.role === 'center_admin' &&
        existing.centerId !== req.currentUser.assignedCenterId
      ) {
        return res.status(403).json({ error: 'ไม่สามารถแก้ไขข่าวสารของศูนย์อื่นได้' });
      }

      const body = req.body ?? {};
      const [updated] = await db
        .update(news)
        .set({
          title: body.title?.trim() ?? existing.title,
          category: body.category?.trim() ?? existing.category,
          summary: body.summary?.trim() ?? existing.summary,
          content: body.content?.trim() ?? existing.content,
          publishDate: body.publishDate?.trim() ?? existing.publishDate,
          isPublished: body.isPublished !== undefined ? Boolean(body.isPublished) : existing.isPublished,
          showOnDashboard: body.showOnDashboard !== undefined ? Boolean(body.showOnDashboard) : existing.showOnDashboard,
        })
        .where(eq(news.id, id))
        .returning();

      await recordAuditLog({
        userId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        entityType: 'news',
        entityId: id,
        action: 'update',
        details: `แก้ไขข่าวสาร: ${updated.title}`,
      });

      res.json({
        ...updated,
        attachmentBase64: undefined,
        hasAttachment: Boolean(updated.attachmentBase64),
      });
    } catch (error) {
      console.error('Update news error:', error);
      res.status(500).json({ error: 'ไม่สามารถแก้ไขข่าวสารได้' });
    }
  }
);

app.get('/api/news/:id/attachment', requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'รหัสไม่ถูกต้อง' });
    const [row] = await db.select().from(news).where(eq(news.id, id));
    if (!row || !row.attachmentBase64) return res.status(404).json({ error: 'ไม่พบไฟล์แนบ' });

    res.setHeader('Content-Type', row.attachmentMime || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(row.attachmentName || `news-${id}`)}`
    );
    res.send(Buffer.from(row.attachmentBase64, 'base64'));
  } catch (error) {
    console.error('News attachment error:', error);
    res.status(500).json({ error: 'ไม่สามารถดาวน์โหลดไฟล์แนบได้' });
  }
});

app.delete(
  '/api/news/:id',
  requireAuth,
  requireRoles('super_admin', 'agency_admin', 'center_admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'รหัสไม่ถูกต้อง' });
      const [existing] = await db.select().from(news).where(eq(news.id, id));
      if (!existing) return res.status(404).json({ error: 'ไม่พบข่าวสาร' });

      if (
        req.currentUser?.role === 'center_admin' &&
        existing.centerId !== req.currentUser.assignedCenterId
      ) {
        return res.status(403).json({ error: 'ไม่สามารถลบข่าวสารของศูนย์อื่นได้' });
      }

      await db.delete(news).where(eq(news.id, id));
      await recordAuditLog({
        userId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        entityType: 'news',
        entityId: id,
        action: 'delete',
        details: `ลบข่าวสาร: ${existing.title}`,
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete news error:', error);
      res.status(500).json({ error: 'ไม่สามารถลบข่าวสารได้' });
    }
  }
);

// ==================== ACTIVITIES (กิจกรรมและโครงการ) ====================
app.get('/api/activities', requireAuth, async (_req, res) => {
  try {
    await ensureSeedData();
    const rows = await db
      .select()
      .from(activities)
      .orderBy(desc(activities.startDate), desc(activities.id));
    res.json(rows);
  } catch (error) {
    console.error('Fetch activities error:', error);
    res.status(500).json({ error: 'ไม่สามารถโหลดข้อมูลกิจกรรมและโครงการได้' });
  }
});

app.post(
  '/api/activities',
  requireAuth,
  requireRoles('super_admin', 'agency_admin', 'center_admin'),
  upload.fields([
    { name: 'photo', maxCount: 1 },
    { name: 'gallery', maxCount: 6 },
  ]),
  async (req: AuthRequest, res) => {
    try {
      const body = req.body ?? {};
      if (!body.title?.trim() || !body.location?.trim() || !body.startDate?.trim()) {
        return res.status(400).json({ error: 'กรุณาระบุชื่อกิจกรรม วันที่จัด และสถานที่' });
      }

      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const mainPhoto = files?.photo?.[0];
      const galleryFiles = files?.gallery ?? [];

      let photoUrl = body.photoUrl?.trim() || null;
      if (mainPhoto && mainPhoto.mimetype.startsWith('image/')) {
        photoUrl = `data:${mainPhoto.mimetype};base64,${mainPhoto.buffer.toString('base64')}`;
      }

      const galleryUrls = galleryFiles
        .filter((f) => f.mimetype.startsWith('image/'))
        .map((f) => `data:${f.mimetype};base64,${f.buffer.toString('base64')}`);

      if (!photoUrl && galleryUrls.length > 0) {
        photoUrl = galleryUrls[0];
      }

      const [created] = await db
        .insert(activities)
        .values({
          title: body.title.trim(),
          type: body.type?.trim() || 'กิจกรรม',
          category: body.category?.trim() || 'กิจกรรมตาดีกาสัมพันธ์',
          startDate: body.startDate.trim(),
          endDate: body.endDate?.trim() || body.startDate.trim(),
          location: body.location.trim(),
          description: body.description?.trim() || '-',
          participantsCount: Number(body.participantsCount) || 0,
          budget: Number(body.budget) || 0,
          status: body.status || 'planned',
          outcomeReport: body.outcomeReport?.trim() || null,
          photoUrl: photoUrl || '/src/assets/images/etadika_news_activity_1796801020006.jpg',
          galleryUrls,
          centerId:
            req.currentUser?.role === 'center_admin'
              ? req.currentUser.assignedCenterId
              : body.centerId
                ? Number(body.centerId)
                : null,
          createdByUserId: req.currentUser!.id,
        })
        .returning();

      await recordAuditLog({
        userId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        entityType: 'activity',
        entityId: created.id,
        action: 'create',
        details: `เพิ่ม${created.type}: ${created.title}`,
      });

      res.status(201).json(created);
    } catch (error) {
      console.error('Create activity error:', error);
      res.status(500).json({ error: 'ไม่สามารถบันทึกกิจกรรม/โครงการได้' });
    }
  }
);

app.put(
  '/api/activities/:id',
  requireAuth,
  requireRoles('super_admin', 'agency_admin', 'center_admin'),
  upload.fields([
    { name: 'photo', maxCount: 1 },
    { name: 'gallery', maxCount: 6 },
  ]),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'รหัสไม่ถูกต้อง' });

      const [existing] = await db.select().from(activities).where(eq(activities.id, id));
      if (!existing) return res.status(404).json({ error: 'ไม่พบข้อมูลกิจกรรม' });

      if (
        req.currentUser?.role === 'center_admin' &&
        existing.centerId !== req.currentUser.assignedCenterId
      ) {
        return res.status(403).json({ error: 'ไม่สามารถแก้ไขกิจกรรมของศูนย์อื่นได้' });
      }

      const body = req.body ?? {};
      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const mainPhoto = files?.photo?.[0];
      const newGalleryFiles = files?.gallery ?? [];

      let nextPhotoUrl = existing.photoUrl;
      if (mainPhoto && mainPhoto.mimetype.startsWith('image/')) {
        nextPhotoUrl = `data:${mainPhoto.mimetype};base64,${mainPhoto.buffer.toString('base64')}`;
      }

      let retainedGallery: string[] = Array.isArray(existing.galleryUrls)
        ? existing.galleryUrls
        : [];
      if (typeof body.retainedGallery === 'string') {
        try {
          const parsed = JSON.parse(body.retainedGallery);
          if (Array.isArray(parsed)) {
            retainedGallery = parsed.filter((u): u is string => typeof u === 'string');
          }
        } catch {
          // keep existing if malformed
        }
      }

      const addedGallery = newGalleryFiles
        .filter((f) => f.mimetype.startsWith('image/'))
        .map((f) => `data:${f.mimetype};base64,${f.buffer.toString('base64')}`);

      const nextGalleryUrls = [...retainedGallery, ...addedGallery].slice(0, 8);

      const [updated] = await db
        .update(activities)
        .set({
          title: body.title?.trim() ?? existing.title,
          type: body.type?.trim() ?? existing.type,
          category: body.category?.trim() ?? existing.category,
          startDate: body.startDate?.trim() ?? existing.startDate,
          endDate: body.endDate?.trim() ?? existing.endDate,
          location: body.location?.trim() ?? existing.location,
          description: body.description?.trim() ?? existing.description,
          participantsCount:
            body.participantsCount !== undefined
              ? Number(body.participantsCount) || 0
              : existing.participantsCount,
          budget:
            body.budget !== undefined ? Number(body.budget) || 0 : existing.budget,
          status: body.status ?? existing.status,
          outcomeReport:
            body.outcomeReport !== undefined
              ? body.outcomeReport?.trim() || null
              : existing.outcomeReport,
          photoUrl: nextPhotoUrl,
          galleryUrls: nextGalleryUrls,
        })
        .where(eq(activities.id, id))
        .returning();

      await recordAuditLog({
        userId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        entityType: 'activity',
        entityId: id,
        action: 'update',
        details: `อัปเดต${updated.type}: ${updated.title}`,
      });

      res.json(updated);
    } catch (error) {
      console.error('Update activity error:', error);
      res.status(500).json({ error: 'ไม่สามารถอัปเดตกิจกรรมได้' });
    }
  }
);

app.delete(
  '/api/activities/:id',
  requireAuth,
  requireRoles('super_admin', 'agency_admin', 'center_admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'รหัสไม่ถูกต้อง' });

      const [existing] = await db.select().from(activities).where(eq(activities.id, id));
      if (!existing) return res.status(404).json({ error: 'ไม่พบข้อมูลกิจกรรม' });

      if (
        req.currentUser?.role === 'center_admin' &&
        existing.centerId !== req.currentUser.assignedCenterId
      ) {
        return res.status(403).json({ error: 'ไม่สามารถลบกิจกรรมของศูนย์อื่นได้' });
      }

      await db.delete(activities).where(eq(activities.id, id));
      await recordAuditLog({
        userId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        entityType: 'activity',
        entityId: id,
        action: 'delete',
        details: `ลบ${existing.type}: ${existing.title}`,
      });
      res.json({ ok: true });
    } catch (error) {
      console.error('Delete activity error:', error);
      res.status(500).json({ error: 'ไม่สามารถลบกิจกรรมได้' });
    }
  }
);

// ==================== CHAT (แชทติดต่อเจ้าหน้าที่) ====================
app.get('/api/chat/unread-count', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const user = req.currentUser!;
    if (['super_admin', 'agency_admin'].includes(user.role)) {
      const msgs = await db
        .select({ centerId: chatMessages.centerId })
        .from(chatMessages)
        .where(and(eq(chatMessages.senderRole, 'center'), eq(chatMessages.isRead, false)));
      return res.json({ unreadCount: msgs.length });
    }
    if (user.assignedCenterId) {
      const msgs = await db
        .select({ id: chatMessages.id })
        .from(chatMessages)
        .where(
          and(
            eq(chatMessages.centerId, user.assignedCenterId),
            eq(chatMessages.senderRole, 'admin'),
            eq(chatMessages.isRead, false)
          )
        );
      return res.json({ unreadCount: msgs.length });
    }
    res.json({ unreadCount: 0 });
  } catch (error) {
    console.error('Chat unread count error:', error);
    res.status(500).json({ error: 'ไม่สามารถตรวจสอบข้อความใหม่ได้' });
  }
});

app.get(
  '/api/chat/threads',
  requireAuth,
  requireRoles('super_admin', 'agency_admin'),
  async (req: AuthRequest, res) => {
    try {
      await ensureSeedData();
      const user = req.currentUser!;
      let allCenters = await db.select().from(centers).orderBy(centers.code);
      if (user.role === 'agency_admin' && user.assignedDistrict) {
        allCenters = allCenters.filter((c) => c.district === user.assignedDistrict);
      }

      const allMsgs = await db
        .select()
        .from(chatMessages)
        .orderBy(asc(chatMessages.createdAt), asc(chatMessages.id));

      const msgMap = new Map<
        number,
        { lastMessage: string | null; lastMessageAt: string | null; unreadCount: number }
      >();

      for (const m of allMsgs) {
        const entry = msgMap.get(m.centerId) ?? {
          lastMessage: null,
          lastMessageAt: null,
          unreadCount: 0,
        };
        entry.lastMessage = m.message;
        entry.lastMessageAt = m.createdAt.toISOString();
        if (m.senderRole === 'center' && !m.isRead) {
          entry.unreadCount += 1;
        }
        msgMap.set(m.centerId, entry);
      }

      const threads = allCenters.map((c) => {
        const meta = msgMap.get(c.id);
        return {
          centerId: c.id,
          code: c.code,
          nameTh: c.nameTh,
          district: c.district,
          lastMessage: meta?.lastMessage ?? null,
          lastMessageAt: meta?.lastMessageAt ?? null,
          unreadCount: meta?.unreadCount ?? 0,
        };
      });

      threads.sort((a, b) => {
        if (b.unreadCount !== a.unreadCount) return b.unreadCount - a.unreadCount;
        if (a.lastMessageAt && b.lastMessageAt) {
          return b.lastMessageAt.localeCompare(a.lastMessageAt);
        }
        if (a.lastMessageAt) return -1;
        if (b.lastMessageAt) return 1;
        return a.code.localeCompare(b.code);
      });

      res.json(threads);
    } catch (error) {
      console.error('Fetch chat threads error:', error);
      res.status(500).json({ error: 'ไม่สามารถโหลดรายการห้องแชทได้' });
    }
  }
);

async function resolveChatCenter(
  user: NonNullable<AuthRequest['currentUser']>,
  requestedCenterId?: number
): Promise<
  | { ok: true; center: typeof centers.$inferSelect }
  | { ok: false; error: string; status: number }
> {
  if (user.role === 'center_admin' && user.assignedCenterId) {
    if (requestedCenterId && requestedCenterId !== user.assignedCenterId) {
      return { ok: false, error: 'ไม่มีสิทธิ์เข้าถึงแชทของศูนย์อื่น', status: 403 };
    }
    const [center] = await db
      .select()
      .from(centers)
      .where(eq(centers.id, user.assignedCenterId));
    if (!center) return { ok: false, error: 'ไม่พบข้อมูลศูนย์ที่รับผิดชอบ', status: 404 };
    return { ok: true, center };
  }

  const targetId = requestedCenterId || user.assignedCenterId;
  let centerRow;
  if (targetId) {
    [centerRow] = await db.select().from(centers).where(eq(centers.id, targetId));
  } else {
    [centerRow] = await db.select().from(centers).orderBy(centers.code).limit(1);
  }

  if (!centerRow) {
    return { ok: false, error: 'ไม่พบข้อมูลศูนย์ตาดีกา', status: 404 };
  }

  if (
    user.role === 'agency_admin' &&
    user.assignedDistrict &&
    centerRow.district !== user.assignedDistrict
  ) {
    return { ok: false, error: 'ไม่มีสิทธิ์เข้าถึงแชทของศูนย์นอกอำเภอที่รับผิดชอบ', status: 403 };
  }

  return { ok: true, center: centerRow };
}

app.get('/api/chat/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const user = req.currentUser!;
    const reqCenterId = req.query.centerId ? Number(req.query.centerId) : undefined;
    const resolved = await resolveChatCenter(user, reqCenterId);
    if (!resolved.ok) {
      return res.status(resolved.status).json({ error: resolved.error });
    }

    const { center } = resolved;
    const isAdmin = ['super_admin', 'agency_admin'].includes(user.role);
    const oppositeRole = isAdmin ? 'center' : 'admin';

    await db
      .update(chatMessages)
      .set({ isRead: true })
      .where(
        and(
          eq(chatMessages.centerId, center.id),
          eq(chatMessages.senderRole, oppositeRole),
          eq(chatMessages.isRead, false)
        )
      );

    const messages = await db
      .select()
      .from(chatMessages)
      .where(eq(chatMessages.centerId, center.id))
      .orderBy(asc(chatMessages.createdAt), asc(chatMessages.id));

    res.json({ center, messages });
  } catch (error) {
    console.error('Fetch chat messages error:', error);
    res.status(500).json({ error: 'ไม่สามารถโหลดข้อความแชทได้' });
  }
});

app.post('/api/chat/messages', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const user = req.currentUser!;
    const body = req.body ?? {};
    const text = typeof body.message === 'string' ? body.message.trim() : '';
    if (!text) {
      return res.status(400).json({ error: 'กรุณาพิมพ์ข้อความก่อนส่ง' });
    }
    if (text.length > 2000) {
      return res.status(400).json({ error: 'ข้อความยาวเกิน 2,000 ตัวอักษร' });
    }

    const reqCenterId = body.centerId ? Number(body.centerId) : undefined;
    const resolved = await resolveChatCenter(user, reqCenterId);
    if (!resolved.ok) {
      return res.status(resolved.status).json({ error: resolved.error });
    }

    const { center } = resolved;
    const senderRole = ['super_admin', 'agency_admin'].includes(user.role)
      ? 'admin'
      : 'center';

    const [created] = await db
      .insert(chatMessages)
      .values({
        centerId: center.id,
        senderUserId: user.id,
        senderName: user.fullName,
        senderRole,
        message: text,
        isRead: false,
      })
      .returning();

    res.status(201).json(created);
  } catch (error) {
    console.error('Send chat message error:', error);
    res.status(500).json({ error: 'ไม่สามารถส่งข้อความได้' });
  }
});

// ==================== REPORTS & AUDIT LOGS ====================
app.get('/api/reports', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeedData();
    const user = req.currentUser!;
    const [locationsRow] = await db
      .select()
      .from(systemSettings)
      .where(eq(systemSettings.key, 'locations'));
    const locationsValue = (locationsRow?.value as LocationConfigValue) ?? null;

    let allCenters = await db.select().from(centers).orderBy(centers.code);
    allCenters = allCenters.filter((c) => isCenterInEnabledLocation(c, locationsValue));
    if (user.role === 'agency_admin' && user.assignedDistrict) {
      allCenters = allCenters.filter((c) => c.district === user.assignedDistrict);
    } else if (user.role === 'center_admin' && user.assignedCenterId) {
      allCenters = allCenters.filter((c) => c.id === user.assignedCenterId);
    }

    const allDocs = await db
      .select({
        id: documents.id,
        docNumber: documents.docNumber,
        title: documents.title,
        category: documents.category,
        academicYear: documents.academicYear,
        documentDate: documents.documentDate,
      })
      .from(documents);

    const allActivities = await db.select().from(activities);
    const allUsers =
      user.role === 'super_admin' || user.role === 'agency_admin'
        ? (await db.select().from(users)).map(sanitizeUser)
        : [];
    const logs = await db
      .select()
      .from(loginLogs)
      .orderBy(desc(loginLogs.createdAt))
      .limit(100);

    res.json({
      centers: allCenters,
      documents: allDocs,
      activities: allActivities,
      users: allUsers,
      loginLogs: user.role === 'super_admin' || user.role === 'agency_admin' ? logs : [],
    });
  } catch (error) {
    console.error('Reports error:', error);
    res.status(500).json({ error: 'ไม่สามารถสร้างข้อมูลรายงานได้' });
  }
});

app.get('/api/audit-logs', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!['super_admin', 'agency_admin'].includes(req.currentUser!.role)) {
      return res.json([]);
    }
    const logs = await getRecentAuditLogs(40);
    res.json(logs);
  } catch (error) {
    console.error('Audit logs error:', error);
    res.status(500).json({ error: 'ไม่สามารถโหลดประวัติการแก้ไขได้' });
  }
});

// ==================== SETTINGS & BACKUP ====================
app.get('/api/settings', requireAuth, async (_req, res) => {
  try {
    await ensureSeedData();
    const rows = await db.select().from(systemSettings);
    const map: Record<string, unknown> = {};
    for (const r of rows) {
      map[r.key] = r.value;
    }
    res.json(map);
  } catch (error) {
    console.error('Fetch settings error:', error);
    res.status(500).json({ error: 'ไม่สามารถโหลดการตั้งค่าระบบได้' });
  }
});

app.put(
  '/api/settings/:key',
  requireAuth,
  requireRoles('super_admin'),
  async (req: AuthRequest, res) => {
    try {
      const key = String(req.params.key || '');
      if (!['general', 'locations', 'categories', 'roles'].includes(key)) {
        return res.status(400).json({ error: 'หมวดหมู่การตั้งค่าไม่ถูกต้อง' });
      }
      const value = req.body?.value;
      if (!value || typeof value !== 'object') {
        return res.status(400).json({ error: 'ข้อมูลการตั้งค่าไม่ถูกต้อง' });
      }

      const [updated] = await db
        .insert(systemSettings)
        .values({ key, value, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: systemSettings.key,
          set: { value, updatedAt: new Date() },
        })
        .returning();

      await recordAuditLog({
        userId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        entityType: 'settings',
        entityId: key,
        action: 'update',
        details: `อัปเดตการตั้งค่าระบบหมวด: ${key}`,
      });

      res.json(updated);
    } catch (error) {
      console.error('Update settings error:', error);
      res.status(500).json({ error: 'ไม่สามารถบันทึกการตั้งค่าระบบได้' });
    }
  }
);

app.get(
  '/api/settings/backup',
  requireAuth,
  requireRoles('super_admin'),
  async (req: AuthRequest, res) => {
    try {
      const [centersData, docsMeta, newsData, activitiesData, settingsData] =
        await Promise.all([
          db.select().from(centers),
          db
            .select({
              id: documents.id,
              docNumber: documents.docNumber,
              title: documents.title,
              category: documents.category,
              academicYear: documents.academicYear,
              centerId: documents.centerId,
              fileName: documents.fileName,
              documentDate: documents.documentDate,
            })
            .from(documents),
          db.select().from(news),
          db.select().from(activities),
          db.select().from(systemSettings),
        ]);

      await recordAuditLog({
        userId: req.currentUser!.id,
        actorName: req.currentUser!.fullName,
        entityType: 'settings',
        entityId: 'backup',
        action: 'backup',
        details: 'ส่งออกไฟล์สำรองข้อมูลระบบ E-TADIKA (JSON)',
      });

      const backupPayload = {
        exportedAt: new Date().toISOString(),
        system: 'E-TADIKA',
        centers: centersData,
        documents: docsMeta,
        news: newsData.map((n) => ({ ...n, attachmentBase64: undefined })),
        activities: activitiesData,
        settings: settingsData,
      };

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="etadika-backup-${new Date().toISOString().slice(0, 10)}.json"`
      );
      res.send(JSON.stringify(backupPayload, null, 2));
    } catch (error) {
      console.error('Backup export error:', error);
      res.status(500).json({ error: 'ไม่สามารถสำรองข้อมูลได้' });
    }
  }
);

async function startServer() {
  const PORT = Number(process.env.PORT || 3000);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`E-TADIKA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();

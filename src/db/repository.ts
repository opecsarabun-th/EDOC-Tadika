import crypto from 'crypto';
import { count, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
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
} from './schema.ts';

export type UserRole = 'super_admin' | 'agency_admin' | 'center_admin' | 'user';

export interface SafeUser {
  id: number;
  uid: string;
  username: string | null;
  email: string;
  fullName: string;
  phone: string | null;
  role: UserRole;
  permissions: string[];
  assignedCenterId: number | null;
  assignedDistrict: string | null;
  isActive: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
}

export function sanitizeUser(row: typeof users.$inferSelect): SafeUser {
  return {
    id: row.id,
    uid: row.uid,
    username: row.username,
    email: row.email,
    fullName: row.fullName,
    phone: row.phone,
    role: row.role as UserRole,
    permissions: Array.isArray(row.permissions) ? row.permissions : [],
    assignedCenterId: row.assignedCenterId,
    assignedDistrict: row.assignedDistrict,
    isActive: row.isActive,
    lastLoginAt: row.lastLoginAt,
    createdAt: row.createdAt,
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuffer = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derived);
}

export async function recordAuditLog(params: {
  userId?: number | null;
  actorName: string;
  entityType: string;
  entityId?: string | number | null;
  action: string;
  details: string;
}) {
  try {
    await db.insert(auditLogs).values({
      userId: params.userId ?? null,
      actorName: params.actorName,
      entityType: params.entityType,
      entityId: params.entityId != null ? String(params.entityId) : null,
      action: params.action,
      details: params.details,
    });
  } catch (err) {
    console.error('Audit log write error:', err);
  }
}

export async function recordLoginLog(params: {
  userId: number;
  usernameOrEmail: string;
  role: string;
  method: string;
  ipAddress?: string | null;
  userAgent?: string | null;
}) {
  try {
    await db.insert(loginLogs).values({
      userId: params.userId,
      usernameOrEmail: params.usernameOrEmail,
      role: params.role,
      method: params.method,
      ipAddress: params.ipAddress ?? null,
      userAgent: params.userAgent ?? null,
    });
  } catch (err) {
    console.error('Login log write error:', err);
  }
}

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const [{ value: existingCenters }] = await db
          .select({ value: count() })
          .from(centers);
        if (existingCenters > 0) {
          const [{ value: existingChats }] = await db
            .select({ value: count() })
            .from(chatMessages);
          if (existingChats === 0) {
            const [firstCenter] = await db.select().from(centers).orderBy(centers.code).limit(1);
            if (firstCenter) {
              await db.insert(chatMessages).values([
                {
                  centerId: firstCenter.id,
                  senderName: 'เจ้าหน้าที่ สช.อ.',
                  senderRole: 'admin',
                  message:
                    'สวัสดีครับ หากศูนย์ตาดีกามีข้อสงสัยเรื่องการส่งเอกสารประจำปี สามารถสอบถามผ่านช่องแชทนี้ได้ทันทีครับ',
                  isRead: true,
                },
                {
                  centerId: firstCenter.id,
                  senderName: `ผู้ประสานงาน ${firstCenter.nameTh}`,
                  senderRole: 'center',
                  message: 'รับทราบครับ กำลังรวบรวมเอกสารคำสั่งแต่งตั้งครูเพื่ออัปโหลดเข้าสู่ระบบครับ',
                  isRead: false,
                },
              ]);
            }
          }
          return;
        }

        // Seed System Settings
        await db
          .insert(systemSettings)
          .values([
            {
              key: 'general',
              value: {
                systemName: 'E-TADIKA',
                systemSubtitle: 'ระบบสารสนเทศศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)',
                agencyName: 'สำนักงานการศึกษาเอกชนจังหวัดชายแดนภาคใต้',
                academicYear: '2569',
                logoUrl: '/assets/aistudio/image_ac7d958d.png',
                contactEmail: 'admin@etadika.go.th',
                contactPhone: '073-331-200',
              },
            },
            {
              key: 'locations',
              value: {
                provinces: [
                  {
                    name: 'ปัตตานี',
                    enabled: true,
                    districts: [
                      { name: 'เมืองปัตตานี', enabled: true, subdistricts: ['สะบารัง', 'อาเนาะรู', 'รูสะมิแล', 'บานา'] },
                      { name: 'ยะหริ่ง', enabled: true, subdistricts: ['ยามู', 'ตะโล๊ะกาโปร์', 'ตาแกะ', 'บางปู'] },
                      { name: 'หนองจิก', enabled: true, subdistricts: ['ตุยง', 'ลิปะสะโง', 'บ่อทอง'] },
                      { name: 'สายบุรี', enabled: true, subdistricts: ['ตะลุบัน', 'ปะเสยะวอ', 'แป้น'] },
                    ],
                  },
                  {
                    name: 'ยะลา',
                    enabled: true,
                    districts: [
                      { name: 'เมืองยะลา', enabled: true, subdistricts: ['สะเตง', 'สะเตงนอก', 'บุดี', 'ท่าสาป'] },
                      { name: 'รามัน', enabled: true, subdistricts: ['กายูบอเกาะ', 'โกตาบารู', 'บาลอ'] },
                    ],
                  },
                  {
                    name: 'นราธิวาส',
                    enabled: true,
                    districts: [
                      { name: 'เมืองนราธิวาส', enabled: true, subdistricts: ['บางนาค', 'โคกเคียน', 'ลำภู'] },
                      { name: 'ระแงะ', enabled: true, subdistricts: ['ตันหยงมัส', 'บองอ', 'กาลิซา'] },
                    ],
                  },
                  {
                    name: 'สงขลา',
                    enabled: true,
                    districts: [
                      { name: 'จะนะ', enabled: true, subdistricts: ['บ้านนา', 'ป่าชิง', 'สะกอม'] },
                      { name: 'เทพา', enabled: true, subdistricts: ['เทพา', 'ปากบาง', 'เกาะสะบ้า'] },
                    ],
                  },
                ],
              },
            },
            {
              key: 'categories',
              value: {
                documentCategories: [
                  'หนังสือรับเข้า',
                  'หนังสือส่งออก',
                  'หนังสือราชการ',
                  'คำสั่งแต่งตั้ง',
                  'หนังสือรับรอง',
                  'เอกสารประกอบการดำเนินงาน',
                  'เอกสารประจำศูนย์',
                ],
                newsCategories: [
                  'ข่าวประชาสัมพันธ์',
                  'ประกาศจากหน่วยงาน',
                  'ประกาศกำหนดการ',
                  'แจ้งข่าวกิจกรรม',
                  'ประกาศแจ้งเตือน',
                ],
                activityCategories: [
                  'กิจกรรมตาดีกาสัมพันธ์',
                  'กิจกรรมอบรม',
                  'กิจกรรมประชุม',
                  'กิจกรรมของหน่วยงาน',
                ],
              },
            },
          ])
          .onConflictDoNothing();

        // Seed 8 realistic Tadika Centers
        const insertedCenters = await db
          .insert(centers)
          .values([
            {
              code: 'TDK-PTN-001',
              nameTh: 'ศูนย์การศึกษาอิสลามประจำมัสยิดดารุลอิบาดะห์',
              nameAr: 'مركز التعليم الإسلامي بمسجد دار العبادة',
              mosqueName: 'มัสยิดดารุลอิบาดะห์',
              province: 'ปัตตานี',
              district: 'เมืองปัตตานี',
              subdistrict: 'รูสะมิแล',
              village: 'หมู่ที่ 2 บ้านรูสะมิแล',
              address: '112 ถ.เจริญประดิษฐ์ ต.รูสะมิแล อ.เมืองปัตตานี จ.ปัตตานี 94000',
              directorName: 'นายอับดุลเลาะ มะแซ',
              phone: '081-542-1190',
              email: 'darulibadah@etadika.org',
              establishedDate: '2004-05-15',
              status: 'active',
              dataSubmitted: true,
              studentCount: 245,
              teacherCount: 14,
              agencyName: 'สช.ปัตตานี',
            },
            {
              code: 'TDK-PTN-002',
              nameTh: 'ศูนย์การศึกษาอิสลามประจำมัสยิดนูรุลอิสลาม',
              nameAr: 'مركز التعليم الإسلامي بمسجد نور الإسلام',
              mosqueName: 'มัสยิดนูรุลอิสลาม',
              province: 'ปัตตานี',
              district: 'ยะหริ่ง',
              subdistrict: 'ยามู',
              village: 'หมู่ที่ 1 บ้านยามู',
              address: '45 ม.1 ต.ยามู อ.ยะหริ่ง จ.ปัตตานี 94150',
              directorName: 'นางสาวฟาตีมะห์ ดอเลาะ',
              phone: '089-231-4455',
              email: 'nurulislam.yamu@etadika.org',
              establishedDate: '2006-08-10',
              status: 'active',
              dataSubmitted: true,
              studentCount: 188,
              teacherCount: 11,
              agencyName: 'สช.อำเภอยะหริ่ง',
            },
            {
              code: 'TDK-PTN-003',
              nameTh: 'ศูนย์การศึกษาอิสลามประจำมัสยิดอัลฟุรกอน',
              nameAr: 'مركز التعليم الإسلامي بمسجد الفرقان',
              mosqueName: 'มัสยิดอัลฟุรกอน',
              province: 'ปัตตานี',
              district: 'หนองจิก',
              subdistrict: 'ตุยง',
              village: 'หมู่ที่ 4 บ้านตุยง',
              address: '89/3 ม.4 ต.ตุยง อ.หนองจิก จ.ปัตตานี 94170',
              directorName: 'นายมูฮัมหมัด ยูโซ๊ะ',
              phone: '084-882-0912',
              email: 'alfurqan@etadika.org',
              establishedDate: '2008-03-22',
              status: 'active',
              dataSubmitted: false,
              studentCount: 152,
              teacherCount: 9,
              agencyName: 'สช.อำเภอหนองจิก',
            },
            {
              code: 'TDK-YLA-001',
              nameTh: 'ศูนย์การศึกษาอิสลามประจำมัสยิดเราะห์มาตุลลอฮ์',
              nameAr: 'مركز التعليم الإسلامي بمسجد رحمة الله',
              mosqueName: 'มัสยิดเราะห์มาตุลลอฮ์',
              province: 'ยะลา',
              district: 'เมืองยะลา',
              subdistrict: 'สะเตงนอก',
              village: 'หมู่ที่ 3 บ้านมลายูบางกอก',
              address: '214 ม.3 ต.สะเตงนอก อ.เมืองยะลา จ.ยะลา 95000',
              directorName: 'นายอิบรอฮีม เจ๊ะและ',
              phone: '086-741-3320',
              email: 'rahmatullah@etadika.org',
              establishedDate: '2005-11-01',
              status: 'active',
              dataSubmitted: true,
              studentCount: 310,
              teacherCount: 18,
              agencyName: 'สช.ยะลา',
            },
            {
              code: 'TDK-YLA-002',
              nameTh: 'ศูนย์การศึกษาอิสลามประจำมัสยิดบัยตุลมุตตะกีน',
              nameAr: 'مركز التعليم الإسلامي بمسجد بيت المتقين',
              mosqueName: 'มัสยิดบัยตุลมุตตะกีน',
              province: 'ยะลา',
              district: 'รามัน',
              subdistrict: 'โกตาบารู',
              village: 'หมู่ที่ 2 บ้านโกตาบารู',
              address: '77 ม.2 ต.โกตาบารู อ.รามัน จ.ยะลา 95140',
              directorName: 'นายซูลกิฟลี อาแว',
              phone: '082-119-7741',
              email: 'baitulmuttaqin@etadika.org',
              establishedDate: '2010-01-18',
              status: 'pending_verification',
              dataSubmitted: false,
              studentCount: 124,
              teacherCount: 8,
              agencyName: 'สช.อำเภอรามัน',
            },
            {
              code: 'TDK-NRW-001',
              nameTh: 'ศูนย์การศึกษาอิสลามประจำมัสยิดอัลฮุดา',
              nameAr: 'مركز التعليم الإسلامي بمسجد الهدى',
              mosqueName: 'มัสยิดอัลฮุดา',
              province: 'นราธิวาส',
              district: 'เมืองนราธิวาส',
              subdistrict: 'โคกเคียน',
              village: 'หมู่ที่ 5 บ้านโคกเคียน',
              address: '150 ม.5 ต.โคกเคียน อ.เมืองนราธิวาส จ.นราธิวาส 96000',
              directorName: 'นายฮาซัน บาฮะ',
              phone: '085-620-8834',
              email: 'alhuda.nrw@etadika.org',
              establishedDate: '2007-06-12',
              status: 'active',
              dataSubmitted: true,
              studentCount: 276,
              teacherCount: 15,
              agencyName: 'สช.นราธิวาส',
            },
            {
              code: 'TDK-NRW-002',
              nameTh: 'ศูนย์การศึกษาอิสลามประจำมัสยิดดารุสสลาม',
              nameAr: 'مركز التعليم الإسلامي بمسجد دار السلام',
              mosqueName: 'มัสยิดดารุสสลาม',
              province: 'นราธิวาส',
              district: 'ระแงะ',
              subdistrict: 'ตันหยงมัส',
              village: 'หมู่ที่ 1 บ้านตันหยงมัส',
              address: '62 ม.1 ต.ตันหยงมัส อ.ระแงะ จ.นราธิวาส 96130',
              directorName: 'นางอามีเนาะ สาแม',
              phone: '087-492-5100',
              email: 'darussalam.rng@etadika.org',
              establishedDate: '2003-09-20',
              status: 'active',
              dataSubmitted: true,
              studentCount: 215,
              teacherCount: 12,
              agencyName: 'สช.อำเภอระแงะ',
            },
            {
              code: 'TDK-SKL-001',
              nameTh: 'ศูนย์การศึกษาอิสลามประจำมัสยิดอิสลามียะห์',
              nameAr: 'مركز التعليم الإسلامي بمسجد الإسلامية',
              mosqueName: 'มัสยิดอิสลามียะห์',
              province: 'สงขลา',
              district: 'จะนะ',
              subdistrict: 'บ้านนา',
              village: 'หมู่ที่ 3 บ้านนา',
              address: '33 ม.3 ต.บ้านนา อ.จะนะ จ.สงขลา 90130',
              directorName: 'นายการีม หมัดอะดัม',
              phone: '089-650-2219',
              email: 'islamiyah.chana@etadika.org',
              establishedDate: '2012-04-05',
              status: 'inactive',
              dataSubmitted: false,
              studentCount: 95,
              teacherCount: 6,
              agencyName: 'สช.สงขลา',
            },
          ])
          .returning();

        const firstCenterId = insertedCenters[0]?.id ?? null;
        const secondCenterId = insertedCenters[1]?.id ?? null;

        // Seed sample downloadable documents
        const sampleTextContent = Buffer.from(
          'E-TADIKA Official Document Archive\nเอกสารอ้างอิงจากระบบสารสนเทศศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)\nปีการศึกษา 2569',
          'utf-8'
        ).toString('base64');

        await db.insert(documents).values([
          {
            docNumber: 'ศธ 02114/ว 102',
            title: 'แนวทางการจัดทำข้อมูลสารสนเทศศูนย์ตาดีกา ประจำปีการศึกษา 2569',
            category: 'หนังสือราชการ',
            academicYear: '2569',
            centerId: null,
            visibleTo: 'all',
            publisher: 'สำนักงานการศึกษาเอกชนจังหวัด',
            downloads: 28,
            isStarred: true,
            description: 'หนังสือแจ้งแนวทางการรายงานข้อมูลนักเรียน ครูผู้สอน และเอกสารประจำศูนย์',
            fileName: 'guideline-tadika-2569.txt',
            fileType: 'pdf',
            fileMime: 'text/plain; charset=utf-8',
            fileSize: 184,
            fileContentBase64: sampleTextContent,
            documentDate: '2026-05-02',
          },
          {
            docNumber: 'TDK-2569/014',
            title: 'คำสั่งแต่งตั้งคณะกรรมการบริหารศูนย์ตาดีกาดารุลอิบาดะห์',
            category: 'คำสั่งแต่งตั้ง',
            academicYear: '2569',
            centerId: firstCenterId,
            visibleTo: 'TDK-PTN-001',
            publisher: 'สช.ปัตตานี',
            downloads: 12,
            isStarred: false,
            description: 'คำสั่งแต่งตั้งผู้รับผิดชอบศูนย์และครูผู้สอนประจำปีการศึกษา 2569',
            fileName: 'appointment-order-014.txt',
            fileType: 'pdf',
            fileMime: 'text/plain; charset=utf-8',
            fileSize: 184,
            fileContentBase64: sampleTextContent,
            documentDate: '2026-05-10',
          },
          {
            docNumber: 'TDK-2569/028',
            title: 'หนังสือรับรองการจัดตั้งศูนย์การศึกษาอิสลามประจำมัสยิดนูรุลอิสลาม',
            category: 'หนังสือรับรอง',
            academicYear: '2569',
            centerId: secondCenterId,
            visibleTo: 'TDK-PTN-002',
            publisher: 'สช.อำเภอยะหริ่ง',
            downloads: 9,
            isStarred: false,
            description: 'หนังสือรับรองสถานะการดำเนินงานศูนย์ตาดีกาอย่างเป็นทางการ',
            fileName: 'certificate-nurulislam.txt',
            fileType: 'word',
            fileMime: 'text/plain; charset=utf-8',
            fileSize: 184,
            fileContentBase64: sampleTextContent,
            documentDate: '2026-05-18',
          },
          {
            docNumber: 'รับ 045/2569',
            title: 'หนังสือเชิญเข้าร่วมประชุมเชิงปฏิบัติการพัฒนาหลักสูตรตาดีกา',
            category: 'หนังสือรับเข้า',
            academicYear: '2569',
            centerId: null,
            visibleTo: 'all',
            publisher: 'สำนักงานการศึกษาเอกชนจังหวัด',
            downloads: 34,
            isStarred: true,
            description: 'กำหนดการประชุมผู้บริหารศูนย์และหัวหน้าฝ่ายวิชาการ',
            fileName: 'invitation-curriculum-2569.txt',
            fileType: 'pdf',
            fileMime: 'text/plain; charset=utf-8',
            fileSize: 184,
            fileContentBase64: sampleTextContent,
            documentDate: '2026-06-04',
          },
          {
            docNumber: 'ส่ง 019/2569',
            title: 'แบบรายงานสรุปจำนวนผู้เรียนและครูผู้สอน ไตรมาส 2/2569',
            category: 'หนังสือส่งออก',
            academicYear: '2569',
            centerId: firstCenterId,
            visibleTo: 'all',
            publisher: 'ฝ่ายแผนและสารสนเทศ',
            downloads: 19,
            isStarred: false,
            description: 'ตารางสรุปข้อมูลสถิติผู้เรียนประจำภาคเรียนที่ 1 ปีการศึกษา 2569',
            fileName: 'student-report-q2.txt',
            fileType: 'excel',
            fileMime: 'text/plain; charset=utf-8',
            fileSize: 184,
            fileContentBase64: sampleTextContent,
            documentDate: '2026-06-20',
          },
          {
            docNumber: 'TDK-2568/112',
            title: 'คู่มือการบริหารงานธุรการและการจัดเก็บเอกสารประจำศูนย์ตาดีกา',
            category: 'เอกสารประกอบการดำเนินงาน',
            academicYear: '2568',
            centerId: null,
            visibleTo: 'all',
            publisher: 'สำนักงานการศึกษาเอกชนจังหวัด',
            downloads: 41,
            isStarred: true,
            description: 'คู่มือมาตรฐานสำหรับการจัดเก็บเอกสารรับเข้า-ส่งออก และคำสั่งแต่งตั้ง',
            fileName: 'admin-handbook-2568.txt',
            fileType: 'word',
            fileMime: 'text/plain; charset=utf-8',
            fileSize: 184,
            fileContentBase64: sampleTextContent,
            documentDate: '2025-11-15',
          },
        ]);

        // Seed News
        await db.insert(news).values([
          {
            title: 'เปิดระบบบันทึกข้อมูลสารสนเทศศูนย์ตาดีกา ประจำปีการศึกษา 2569',
            category: 'ประกาศจากหน่วยงาน',
            summary: 'ขอให้ผู้รับผิดชอบศูนย์ตาดีกาทุกแห่งตรวจสอบข้อมูลพื้นฐาน จำนวนผู้เรียน และอัปโหลดเอกสารประจำศูนย์ให้ครบถ้วนภายในวันที่ 30 มิถุนายน 2569',
            content:
              'สำนักงานการศึกษาเอกชนจังหวัดขอความร่วมมือศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา) ทุกแห่ง เข้าสู่ระบบ E-TADIKA เพื่อปรับปรุงข้อมูลทะเบียนศูนย์ จำนวนนักเรียน ครูผู้สอน และแนบเอกสารคำสั่งแต่งตั้งประจำปีการศึกษา 2569 ให้เป็นปัจจุบัน เพื่อใช้ในการจัดสรรงบประมาณอุดหนุนและวางแผนพัฒนาคุณภาพการศึกษาต่อไป',
            imageUrl: '/src/assets/images/etadika_hero_banner_1796801019513.jpg',
            publishDate: '2026-06-01',
            isPublished: true,
            showOnDashboard: true,
            centerId: null,
          },
          {
            title: 'กำหนดการจัดงาน "ตาดีกาสัมพันธ์" ระดับจังหวัด ประจำปี 2569',
            category: 'แจ้งข่าวกิจกรรม',
            summary: 'เชิญชวนศูนย์ตาดีกาส่งตัวแทนนักเรียนเข้าร่วมการแข่งขันทักษะทางวิชาการ ศิลปวัฒนธรรมอิสลาม และกีฬาเชื่อมความสัมพันธ์',
            content:
              'กิจกรรมตาดีกาสัมพันธ์ ประจำปี 2569 กำหนดจัดขึ้นระหว่างวันที่ 18-19 กรกฎาคม 2569 ณ สนามกีฬากลางจังหวัดปัตตานี โดยมีกิจกรรมการแข่งขันอ่านอัลกุรอาน บรรยายธรรม การคัดลายมืออาหรับ และกิจกรรมนันทนาการสำหรับเยาวชน',
            imageUrl: '/src/assets/images/etadika_news_activity_1796801020006.jpg',
            publishDate: '2026-06-08',
            isPublished: true,
            showOnDashboard: true,
            centerId: firstCenterId,
          },
          {
            title: 'อบรมเชิงปฏิบัติการพัฒนาทักษะการจัดการเรียนการสอนและงานธุรการดิจิทัล',
            category: 'ประกาศกำหนดการ',
            summary: 'สำหรับผู้บริหารศูนย์และครูผู้สอนที่ได้รับมอบหมายให้ดูแลระบบสารสนเทศ E-TADIKA ในระดับอำเภอ',
            content:
              'ขอเชิญผู้แทนศูนย์ละ 2 ท่าน เข้าร่วมการอบรมเชิงปฏิบัติการการใช้งานระบบจัดเก็บเอกสารอิเล็กทรอนิกส์ การจัดทำรายงานสถิติ และการใช้สื่อการสอนยุคใหม่ ณ หอประชุมสำนักงานการศึกษาเอกชน',
            imageUrl: '/src/assets/images/etadika_news_meeting_1796801020655.jpg',
            publishDate: '2026-06-12',
            isPublished: true,
            showOnDashboard: true,
            centerId: null,
          },
          {
            title: 'แจ้งเตือนศูนย์ที่ยังไม่ได้ยืนยันข้อมูลประจำภาคเรียนที่ 1/2569',
            category: 'ประกาศแจ้งเตือน',
            summary: 'ตรวจสอบรายชื่อศูนย์ที่อยู่ระหว่างรอการตรวจสอบหรือยังไม่ส่งข้อมูล เพื่อดำเนินการให้แล้วเสร็จตามกำหนดเวลา',
            content:
              'ศูนย์ที่สถานะการส่งข้อมูลยังไม่สมบูรณ์ กรุณาดำเนินการอัปเดตจำนวนผู้เรียนและเอกสารรับรองศูนย์ในเมนู "จัดการข้อมูลศูนย์ตาดีกา" หากพบปัญหาสามารถติดต่อผู้ดูแลระบบระดับอำเภอได้ทันที',
            imageUrl: '/src/assets/images/etadika_hero_banner_1796801019513.jpg',
            publishDate: '2026-06-15',
            isPublished: true,
            showOnDashboard: true,
            centerId: null,
          },
        ]);

        // Seed Activities & Projects
        await db.insert(activities).values([
          {
            title: 'มหกรรมตาดีกาสัมพันธ์ ประจำปี 2569',
            type: 'กิจกรรม',
            category: 'กิจกรรมตาดีกาสัมพันธ์',
            startDate: '2026-07-18',
            endDate: '2026-07-19',
            location: 'สนามกีฬากลางจังหวัดปัตตานี',
            description: 'กิจกรรมเชื่อมความสัมพันธ์และแข่งขันทักษะทางวิชาการอิสลามของนักเรียนตาดีกาจากทุกอำเภอ',
            participantsCount: 1200,
            budget: 185000,
            status: 'planned',
            outcomeReport: 'อยู่ระหว่างเตรียมความพร้อมด้านสถานที่และลงทะเบียนศูนย์ที่เข้าร่วม',
            photoUrl: '/src/assets/images/etadika_news_activity_1796801020006.jpg',
            centerId: firstCenterId,
          },
          {
            title: 'โครงการอบรมผู้ดูแลระบบสารสนเทศ E-TADIKA ระดับอำเภอ',
            type: 'โครงการ',
            category: 'กิจกรรมอบรม',
            startDate: '2026-06-25',
            endDate: '2026-06-26',
            location: 'หอประชุมสำนักงานการศึกษาเอกชนจังหวัด',
            description: 'ฝึกอบรมการบันทึกข้อมูลศูนย์ การจัดการเอกสารดิจิทัล และการออกรายงานสถิติ',
            participantsCount: 160,
            budget: 64000,
            status: 'ongoing',
            outcomeReport: 'อบรมรุ่นที่ 1 เสร็จสิ้นแล้ว มีผู้เข้าร่วม 85 คน ผ่านเกณฑ์ประเมิน 100%',
            photoUrl: '/src/assets/images/etadika_news_meeting_1796801020655.jpg',
            centerId: null,
          },
          {
            title: 'ประชุมชี้แจงนโยบายการบริหารศูนย์ตาดีกา ประจำภาคเรียนที่ 1/2569',
            type: 'กิจกรรม',
            category: 'กิจกรรมประชุม',
            startDate: '2026-05-14',
            endDate: '2026-05-14',
            location: 'ห้องประชุมชั้น 3 อาคารอเนกประสงค์',
            description: 'ประชุมผู้รับผิดชอบศูนย์ตาดีกาและเจ้าหน้าที่หน่วยงาน เพื่อชี้แจงตัวชี้วัดและปฏิทินการส่งเอกสาร',
            participantsCount: 95,
            budget: 22000,
            status: 'completed',
            outcomeReport: 'สรุปมติที่ประชุมเรียบร้อยแล้ว ศูนย์ส่วนใหญ่รับทราบแนวทางและเริ่มส่งข้อมูลเข้าระบบ',
            photoUrl: '/src/assets/images/etadika_news_meeting_1796801020655.jpg',
            centerId: secondCenterId,
          },
          {
            title: 'โครงการพัฒนาหลักสูตรและสื่อการเรียนรู้ตาดีกาสู่ความเป็นเลิศ',
            type: 'โครงการ',
            category: 'กิจกรรมของหน่วยงาน',
            startDate: '2026-04-10',
            endDate: '2026-05-30',
            location: 'ศูนย์พัฒนาวิชาการอิสลาม ยะลา',
            description: 'จัดทำชุดสื่อการสอนมาตรฐาน 4 สาระวิชาหลัก สำหรับศูนย์ตาดีกาในพื้นที่',
            participantsCount: 240,
            budget: 120000,
            status: 'completed',
            outcomeReport: 'แจกจ่ายคู่มือและสื่อการสอนให้แก่ศูนย์เครือข่ายครบทุกแห่งแล้ว',
            photoUrl: '/src/assets/images/etadika_hero_banner_1796801019513.jpg',
            centerId: insertedCenters[3]?.id ?? null,
          },
        ]);

        // Seed Notifications
        await db.insert(notifications).values([
          {
            title: 'กำหนดส่งข้อมูลศูนย์ตาดีกา ปีการศึกษา 2569',
            message: 'กรุณาตรวจสอบและยืนยันข้อมูลศูนย์ตาดีกาภายในวันที่ 30 มิถุนายน 2569',
            type: 'warning',
            isRead: false,
            linkModule: 'centers',
          },
          {
            title: 'พบศูนย์ที่ยังไม่ส่งข้อมูล 3 แห่ง',
            message: 'ศูนย์อัลฟุรกอน, ศูนย์บัยตุลมุตตะกีน และศูนย์อิสลามียะห์ ยังไม่ส่งข้อมูลประจำปี',
            type: 'urgent',
            isRead: false,
            linkModule: 'centers',
          },
          {
            title: 'เปิดลงทะเบียนอบรม E-TADIKA รุ่นที่ 2',
            message: 'ผู้ดูแลศูนย์สามารถลงทะเบียนเข้าร่วมอบรมได้ในเมนู กิจกรรมและโครงการ',
            type: 'info',
            isRead: false,
            linkModule: 'activities',
          },
          {
            title: 'อัปเดตแบบฟอร์มหนังสือรับรองศูนย์ฉบับใหม่',
            message: 'สามารถดาวน์โหลดเอกสารต้นแบบได้จากคลังเอกสาร หมวดหนังสือรับรอง',
            type: 'success',
            isRead: true,
            linkModule: 'documents',
          },
        ]);

        // Seed initial Audit log
        await db.insert(auditLogs).values({
          actorName: 'ระบบตั้งต้น E-TADIKA',
          entityType: 'settings',
          entityId: 'init',
          action: 'create',
          details: 'เตรียมข้อมูลพื้นฐานศูนย์ตาดีกา เอกสาร ข่าวสาร และกิจกรรมเริ่มต้นเข้าสู่ฐานข้อมูล',
        });

        // Seed initial Chat messages for first center
        if (firstCenterId) {
          await db.insert(chatMessages).values([
            {
              centerId: firstCenterId,
              senderName: 'เจ้าหน้าที่ สช.อ.',
              senderRole: 'admin',
              message: 'สวัสดีครับ ศูนย์ตาดีกาดารุลอิบาดะห์ หากมีข้อสงสัยเรื่องการส่งเอกสารประจำปี สามารถสอบถามผ่านช่องแชทนี้ได้ทันทีครับ',
              isRead: true,
            },
            {
              centerId: firstCenterId,
              senderName: 'ผู้ประสานงานศูนย์ดารุลอิบาดะห์',
              senderRole: 'center',
              message: 'รับทราบครับ กำลังรวบรวมเอกสารคำสั่งแต่งตั้งครูเพื่ออัปโหลดเข้าสู่ระบบครับ',
              isRead: false,
            },
          ]);
        }
      } catch (err) {
        seedPromise = null;
        console.error('Error seeding initial data:', err);
      }
    })();
  }
  await seedPromise;
}

export interface LocationConfigValue {
  provinces?: {
    name: string;
    enabled?: boolean;
    districts?: {
      name: string;
      enabled?: boolean;
      subdistricts?: string[];
    }[];
  }[];
}

export function isCenterInEnabledLocation(
  center: { province: string; district: string },
  locationsValue: LocationConfigValue | null | undefined
): boolean {
  const provinces = locationsValue?.provinces;
  if (!Array.isArray(provinces) || provinces.length === 0) return true;
  const prov = provinces.find((p) => p.name === center.province);
  if (!prov) return true;
  if (prov.enabled === false) return false;
  if (!Array.isArray(prov.districts) || prov.districts.length === 0) return true;
  const dist = prov.districts.find((d) => d.name === center.district);
  if (!dist) return true;
  return dist.enabled !== false;
}

export async function getBootstrapStatus() {
  try {
    await ensureSeedData();
    const [{ value: adminCount }] = await db
      .select({ value: count() })
      .from(users)
      .where(eq(users.role, 'super_admin'));

    const allUsers = await db.select().from(users);
    const hasPasswordAdmin = allUsers.some(
      (u) => u.role === 'super_admin' && Boolean(u.passwordHash)
    );

    const settingsRows = await db.select().from(systemSettings);
    const generalRow = settingsRows.find((r) => r.key === 'general');
    const locationsRow = settingsRows.find((r) => r.key === 'locations');

    return {
      hasSuperAdmin: adminCount > 0,
      hasPasswordAdmin,
      settings: generalRow?.value ?? {
        systemName: 'E-TADIKA',
        systemSubtitle: 'ระบบสารสนเทศศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)',
        agencyName: 'สำนักงานการศึกษาเอกชนจังหวัดชายแดนภาคใต้',
        academicYear: '2569',
        logoUrl: '/assets/aistudio/image_ac7d958d.png',
      },
      locations: (locationsRow?.value as LocationConfigValue) ?? { provinces: [] },
    };
  } catch (error) {
    console.error('Failed to read bootstrap status:', error);
    throw new Error('ไม่สามารถตรวจสอบสถานะเริ่มต้นของระบบได้', { cause: error });
  }
}

export async function getUserById(id: number): Promise<SafeUser | null> {
  try {
    const [row] = await db.select().from(users).where(eq(users.id, id));
    return row ? sanitizeUser(row) : null;
  } catch (error) {
    console.error('Failed to get user by id:', error);
    throw new Error('ไม่สามารถดึงข้อมูลผู้ใช้งานได้', { cause: error });
  }
}

export async function upsertGoogleUser(params: {
  uid: string;
  email: string;
  fullName: string;
}): Promise<SafeUser> {
  try {
    const normalizedEmail = params.email.trim().toLowerCase();
    const [byUid] = await db.select().from(users).where(eq(users.uid, params.uid));
    if (byUid) {
      const [updated] = await db
        .update(users)
        .set({
          email: normalizedEmail,
          lastLoginAt: new Date(),
        })
        .where(eq(users.id, byUid.id))
        .returning();
      return sanitizeUser(updated);
    }

    // Check if pre-registered by email
    const allUsers = await db.select().from(users);
    const byEmail = allUsers.find(
      (u) => u.email.trim().toLowerCase() === normalizedEmail
    );
    if (byEmail) {
      const [linked] = await db
        .update(users)
        .set({
          uid: params.uid,
          fullName: byEmail.fullName || params.fullName,
          lastLoginAt: new Date(),
        })
        .where(eq(users.id, byEmail.id))
        .returning();
      return sanitizeUser(linked);
    }

    // First user or explicit owner email becomes super_admin
    const hasSuperAdmin = allUsers.some((u) => u.role === 'super_admin');
    const isOwner = normalizedEmail === 'opecsarabun@gmail.com';
    const role: UserRole = !hasSuperAdmin || isOwner ? 'super_admin' : 'user';

    const [inserted] = await db
      .insert(users)
      .values({
        uid: params.uid,
        username: normalizedEmail.split('@')[0],
        email: normalizedEmail,
        fullName: params.fullName || normalizedEmail.split('@')[0],
        role,
        permissions:
          role === 'super_admin'
            ? ['centers', 'users', 'documents', 'news', 'activities', 'reports', 'settings']
            : ['news', 'activities'],
        isActive: true,
        lastLoginAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          lastLoginAt: new Date(),
        },
      })
      .returning();

    return sanitizeUser(inserted);
  } catch (error) {
    console.error('Failed to upsert Google user:', error);
    throw new Error('ไม่สามารถบันทึกข้อมูลการเข้าสู่ระบบได้', { cause: error });
  }
}

export async function getRecentAuditLogs(limit = 30) {
  try {
    return await db
      .select()
      .from(auditLogs)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);
  } catch (error) {
    console.error('Failed to fetch audit logs:', error);
    throw new Error('ไม่สามารถโหลดประวัติการแก้ไขข้อมูลได้', { cause: error });
  }
}

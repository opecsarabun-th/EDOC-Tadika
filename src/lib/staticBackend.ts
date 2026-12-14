import {
  AuditLogEntry,
  ChatMessage,
  LoginLogEntry,
  TadikaActivity,
  TadikaCenter,
  TadikaDocument,
  TadikaNews,
  TadikaNotification,
  UserProfile,
} from '../types/etadika';

const STORAGE_KEY = 'etadika_static_store_v1';
const STATIC_MODE_KEY = 'etadika_static_mode';

let staticModeActive = false;

export function isStaticMode(): boolean {
  return staticModeActive;
}

export function enableStaticMode(): void {
  staticModeActive = true;
  try {
    sessionStorage.setItem(STATIC_MODE_KEY, '1');
  } catch {
    // ignore storage restriction
  }
}

interface StoredDocument extends TadikaDocument {
  fileContentBase64?: string;
}

interface StoredUser extends UserProfile {
  password?: string;
}

interface StaticDB {
  nextId: number;
  centers: TadikaCenter[];
  users: StoredUser[];
  documents: StoredDocument[];
  news: TadikaNews[];
  activities: TadikaActivity[];
  chatMessages: ChatMessage[];
  notifications: TadikaNotification[];
  auditLogs: AuditLogEntry[];
  loginLogs: LoginLogEntry[];
  settings: {
    general: Record<string, string>;
    locations: {
      provinces: {
        name: string;
        enabled?: boolean;
        districts: { name: string; enabled?: boolean; subdistricts: string[] }[];
      }[];
    };
    categories: {
      documentCategories: string[];
      newsCategories: string[];
      activityCategories: string[];
    };
    roles?: { items: unknown[] };
  };
}

function createInitialData(): StaticDB {
  const now = new Date().toISOString();
  const sampleBase64 = btoa(
    unescape(
      encodeURIComponent(
        'E-TADIKA Official Document Archive\nเอกสารอ้างอิงระบบสารสนเทศศูนย์ตาดีกา ปีการศึกษา 2569'
      )
    )
  );

  return {
    nextId: 100,
    settings: {
      general: {
        systemName: 'E-TADIKA',
        systemSubtitle: 'ระบบสารสนเทศศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)',
        agencyName: 'สำนักงานการศึกษาเอกชนจังหวัดชายแดนภาคใต้',
        academicYear: '2569',
        logoUrl: './assets/aistudio/image_ac7d958d.png',
        contactEmail: 'admin@etadika.go.th',
        contactPhone: '073-331-200',
      },
      locations: {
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
      categories: {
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
    users: [],
    centers: [
      {
        id: 1,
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
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 2,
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
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 3,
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
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 4,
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
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 5,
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
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 6,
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
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 7,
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
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 8,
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
        createdAt: now,
        updatedAt: now,
      },
    ],
    documents: [
      {
        id: 1,
        docNumber: 'ศธ 02114/ว 102',
        title: 'แนวทางการจัดทำข้อมูลสารสนเทศศูนย์ตาดีกา ประจำปีการศึกษา 2569',
        category: 'หนังสือราชการ',
        academicYear: '2569',
        centerId: null,
        visibleTo: 'all',
        publisher: 'สำนักงานการศึกษาเอกชนจังหวัด',
        description: 'หนังสือแจ้งแนวทางการรายงานข้อมูลนักเรียน ครูผู้สอน และเอกสารประจำศูนย์',
        fileName: 'guideline-tadika-2569.txt',
        fileType: 'pdf',
        fileMime: 'text/plain; charset=utf-8',
        fileSize: 184,
        fileContentBase64: sampleBase64,
        documentDate: '2026-05-02',
        downloads: 28,
        isStarred: true,
        uploadedByUserId: null,
        createdAt: now,
      },
      {
        id: 2,
        docNumber: 'TDK-2569/014',
        title: 'คำสั่งแต่งตั้งคณะกรรมการบริหารศูนย์ตาดีกาดารุลอิบาดะห์',
        category: 'คำสั่งแต่งตั้ง',
        academicYear: '2569',
        centerId: 1,
        visibleTo: 'TDK-PTN-001',
        publisher: 'สช.ปัตตานี',
        description: 'คำสั่งแต่งตั้งผู้รับผิดชอบศูนย์และครูผู้สอนประจำปีการศึกษา 2569',
        fileName: 'appointment-order-014.txt',
        fileType: 'pdf',
        fileMime: 'text/plain; charset=utf-8',
        fileSize: 184,
        fileContentBase64: sampleBase64,
        documentDate: '2026-05-10',
        downloads: 12,
        isStarred: false,
        uploadedByUserId: null,
        createdAt: now,
      },
      {
        id: 3,
        docNumber: 'รับ 045/2569',
        title: 'หนังสือเชิญเข้าร่วมประชุมเชิงปฏิบัติการพัฒนาหลักสูตรตาดีกา',
        category: 'หนังสือรับเข้า',
        academicYear: '2569',
        centerId: null,
        visibleTo: 'all',
        publisher: 'สำนักงานการศึกษาเอกชนจังหวัด',
        description: 'กำหนดการประชุมผู้บริหารศูนย์และหัวหน้าฝ่ายวิชาการ',
        fileName: 'invitation-curriculum-2569.txt',
        fileType: 'pdf',
        fileMime: 'text/plain; charset=utf-8',
        fileSize: 184,
        fileContentBase64: sampleBase64,
        documentDate: '2026-06-04',
        downloads: 34,
        isStarred: true,
        uploadedByUserId: null,
        createdAt: now,
      },
      {
        id: 4,
        docNumber: 'ส่ง 019/2569',
        title: 'แบบรายงานสรุปจำนวนผู้เรียนและครูผู้สอน ไตรมาส 2/2569',
        category: 'หนังสือส่งออก',
        academicYear: '2569',
        centerId: 1,
        visibleTo: 'all',
        publisher: 'ฝ่ายแผนและสารสนเทศ',
        description: 'ตารางสรุปข้อมูลสถิติผู้เรียนประจำภาคเรียนที่ 1 ปีการศึกษา 2569',
        fileName: 'student-report-q2.txt',
        fileType: 'excel',
        fileMime: 'text/plain; charset=utf-8',
        fileSize: 184,
        fileContentBase64: sampleBase64,
        documentDate: '2026-06-20',
        downloads: 19,
        isStarred: false,
        uploadedByUserId: null,
        createdAt: now,
      },
    ],
    news: [
      {
        id: 1,
        title: 'เปิดระบบบันทึกข้อมูลสารสนเทศศูนย์ตาดีกา ประจำปีการศึกษา 2569',
        category: 'ประกาศจากหน่วยงาน',
        summary: 'ขอให้ผู้รับผิดชอบศูนย์ตาดีกาทุกแห่งตรวจสอบข้อมูลพื้นฐาน จำนวนผู้เรียน และอัปโหลดเอกสารประจำศูนย์ให้ครบถ้วนภายในวันที่ 30 มิถุนายน 2569',
        content: 'สำนักงานการศึกษาเอกชนจังหวัดขอความร่วมมือศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา) ทุกแห่ง เข้าสู่ระบบ E-TADIKA เพื่อปรับปรุงข้อมูลทะเบียนศูนย์ จำนวนนักเรียน ครูผู้สอน และแนบเอกสารคำสั่งแต่งตั้งประจำปีการศึกษา 2569',
        imageUrl: './src/assets/images/etadika_hero_banner_1796801019513.jpg',
        attachmentName: null,
        hasAttachment: false,
        publishDate: '2026-06-01',
        isPublished: true,
        showOnDashboard: true,
        centerId: null,
        createdAt: now,
      },
      {
        id: 2,
        title: 'กำหนดการจัดงาน "ตาดีกาสัมพันธ์" ระดับจังหวัด ประจำปี 2569',
        category: 'แจ้งข่าวกิจกรรม',
        summary: 'เชิญชวนศูนย์ตาดีกาส่งตัวแทนนักเรียนเข้าร่วมการแข่งขันทักษะทางวิชาการ ศิลปวัฒนธรรมอิสลาม และกีฬาเชื่อมความสัมพันธ์',
        content: 'กิจกรรมตาดีกาสัมพันธ์ ประจำปี 2569 กำหนดจัดขึ้นระหว่างวันที่ 18-19 กรกฎาคม 2569 ณ สนามกีฬากลางจังหวัดปัตตานี',
        imageUrl: './src/assets/images/etadika_news_activity_1796801020006.jpg',
        attachmentName: null,
        hasAttachment: false,
        publishDate: '2026-06-08',
        isPublished: true,
        showOnDashboard: true,
        centerId: 1,
        createdAt: now,
      },
    ],
    activities: [
      {
        id: 1,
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
        photoUrl: './src/assets/images/etadika_news_activity_1796801020006.jpg',
        galleryUrls: [],
        centerId: 1,
        createdAt: now,
      },
      {
        id: 2,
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
        outcomeReport: 'อบรมรุ่นที่ 1 เสร็จสิ้นแล้ว มีผู้เข้าร่วม 85 คน',
        photoUrl: './src/assets/images/etadika_news_meeting_1796801020655.jpg',
        galleryUrls: [],
        centerId: null,
        createdAt: now,
      },
    ],
    chatMessages: [
      {
        id: 1,
        centerId: 1,
        senderUserId: null,
        senderName: 'เจ้าหน้าที่ สช.อ.',
        senderRole: 'admin',
        message: 'สวัสดีครับ หากศูนย์ตาดีกามีข้อสงสัยเรื่องการส่งเอกสารประจำปี สามารถสอบถามผ่านช่องแชทนี้ได้ทันทีครับ',
        isRead: true,
        createdAt: now,
      },
      {
        id: 2,
        centerId: 1,
        senderUserId: null,
        senderName: 'ผู้ประสานงานศูนย์ดารุลอิบาดะห์',
        senderRole: 'center',
        message: 'รับทราบครับ กำลังรวบรวมเอกสารคำสั่งแต่งตั้งครูเพื่ออัปโหลดเข้าสู่ระบบครับ',
        isRead: false,
        createdAt: now,
      },
    ],
    notifications: [
      {
        id: 1,
        title: 'กำหนดส่งข้อมูลศูนย์ตาดีกา ปีการศึกษา 2569',
        message: 'กรุณาตรวจสอบและยืนยันข้อมูลศูนย์ตาดีกาภายในวันที่ 30 มิถุนายน 2569',
        type: 'warning',
        isRead: false,
        linkModule: 'centers',
        createdAt: now,
      },
      {
        id: 2,
        title: 'พบศูนย์ที่ยังไม่ส่งข้อมูล 3 แห่ง',
        message: 'ศูนย์อัลฟุรกอน, ศูนย์บัยตุลมุตตะกีน และศูนย์อิสลามียะห์ ยังไม่ส่งข้อมูลประจำปี',
        type: 'urgent',
        isRead: false,
        linkModule: 'centers',
        createdAt: now,
      },
    ],
    auditLogs: [
      {
        id: 1,
        actorName: 'ระบบตั้งต้น E-TADIKA',
        entityType: 'settings',
        entityId: 'init',
        action: 'create',
        details: 'เตรียมข้อมูลพื้นฐานระบบ E-TADIKA พร้อมใช้งาน',
        createdAt: now,
      },
    ],
    loginLogs: [],
  };
}

function loadStore(): StaticDB {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as StaticDB;
  } catch {
    // ignore corrupted localStorage
  }
  const initial = createInitialData();
  saveStore(initial);
  return initial;
}

function saveStore(db: StaticDB): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // ignore storage quota errors
  }
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function isCenterEnabled(
  center: { province: string; district: string },
  locations: StaticDB['settings']['locations']
): boolean {
  const prov = locations.provinces?.find((p) => p.name === center.province);
  if (!prov) return true;
  if (prov.enabled === false) return false;
  const dist = prov.districts?.find((d) => d.name === center.district);
  if (!dist) return true;
  return dist.enabled !== false;
}

async function parseBody(options: RequestInit): Promise<Record<string, unknown>> {
  if (!options.body) return {};
  if (options.body instanceof FormData) {
    const obj: Record<string, unknown> = {};
    options.body.forEach((v, k) => {
      obj[k] = v;
    });
    return obj;
  }
  if (typeof options.body === 'string') {
    try {
      return JSON.parse(options.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

function stripPassword(u: StoredUser): UserProfile {
  const { password: _p, ...safe } = u;
  return safe;
}

export async function staticApiFetch(
  url: string,
  options: RequestInit = {},
  currentUser: UserProfile | null = null
): Promise<Response> {
  const store = loadStore();
  const method = (options.method || 'GET').toUpperCase();
  const parsedUrl = new URL(url, 'http://localhost');
  const pathname = parsedUrl.pathname;
  const now = new Date().toISOString();

  // Auth: bootstrap-status
  if (pathname === '/api/auth/bootstrap-status') {
    return jsonResponse({
      hasSuperAdmin: store.users.some((u) => u.role === 'super_admin'),
      hasPasswordAdmin: store.users.some((u) => u.role === 'super_admin' && Boolean(u.password)),
      settings: store.settings.general,
      locations: store.settings.locations,
    });
  }

  // Auth: claim-admin
  if (pathname === '/api/auth/claim-admin' && method === 'POST') {
    const body = await parseBody(options);
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (username.length < 3 || password.length < 6) {
      return jsonResponse({ error: 'ชื่อผู้ใช้งานต้องมีอย่างน้อย 3 ตัวอักษร และรหัสผ่านอย่างน้อย 6 ตัวอักษร' }, 400);
    }
    const newUser: StoredUser = {
      id: ++store.nextId,
      uid: `local:${username}`,
      username,
      email: String(body.email || `${username}@etadika.local`),
      fullName: String(body.fullName || 'ผู้ดูแลระบบหลัก (Super Admin)'),
      phone: null,
      password,
      role: 'super_admin',
      permissions: ['centers', 'users', 'documents', 'news', 'activities', 'reports', 'settings'],
      assignedCenterId: null,
      assignedDistrict: null,
      isActive: true,
      lastLoginAt: now,
      createdAt: now,
    };
    store.users.push(newUser);
    store.loginLogs.unshift({
      id: ++store.nextId,
      userId: newUser.id,
      usernameOrEmail: username,
      role: newUser.role,
      method: 'bootstrap',
      ipAddress: 'github-pages',
      createdAt: now,
    });
    saveStore(store);
    return jsonResponse({ token: `static.${newUser.id}`, user: stripPassword(newUser) }, 201);
  }

  // Auth: login
  if (pathname === '/api/auth/login' && method === 'POST') {
    const body = await parseBody(options);
    const identifier = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    const found = store.users.find(
      (u) =>
        (u.username?.toLowerCase() === identifier || u.email.toLowerCase() === identifier) &&
        u.password === password
    );
    if (!found) {
      return jsonResponse({ error: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง' }, 401);
    }
    if (!found.isActive) {
      return jsonResponse({ error: 'บัญชีผู้ใช้งานนี้ถูกระงับการใช้งาน' }, 403);
    }
    found.lastLoginAt = now;
    store.loginLogs.unshift({
      id: ++store.nextId,
      userId: found.id,
      usernameOrEmail: found.username || found.email,
      role: found.role,
      method: 'password',
      ipAddress: 'github-pages',
      createdAt: now,
    });
    saveStore(store);
    return jsonResponse({ token: `static.${found.id}`, user: stripPassword(found) });
  }

  // Dashboard
  if (pathname === '/api/dashboard') {
    const visibleCenters = store.centers.filter((c) => isCenterEnabled(c, store.settings.locations));
    const districtMap = new Map<string, { district: string; province: string; total: number; active: number; students: number }>();
    const subMap = new Map<string, { subdistrict: string; district: string; count: number }>();
    for (const c of visibleCenters) {
      const dk = `${c.province}-${c.district}`;
      const d = districtMap.get(dk) ?? { district: c.district, province: c.province, total: 0, active: 0, students: 0 };
      d.total += 1;
      if (c.status === 'active') d.active += 1;
      d.students += c.studentCount || 0;
      districtMap.set(dk, d);

      const sk = `${c.district}-${c.subdistrict}`;
      const s = subMap.get(sk) ?? { subdistrict: c.subdistrict, district: c.district, count: 0 };
      s.count += 1;
      subMap.set(sk, s);
    }

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    const newDocuments30Days = store.documents.filter((d) => new Date(d.documentDate) >= thirtyDaysAgo).length;
    const totalDownloads = store.documents.reduce((acc, d) => acc + (d.downloads || 0), 0);
    const topDoc = [...store.documents].sort((a, b) => (b.downloads || 0) - (a.downloads || 0))[0];

    return jsonResponse({
      stats: {
        totalCenters: visibleCenters.length,
        activeCenters: visibleCenters.filter((c) => c.status === 'active').length,
        submittedCenters: visibleCenters.filter((c) => c.dataSubmitted).length,
        pendingSubmissionCenters: visibleCenters.filter((c) => !c.dataSubmitted).length,
        totalStudents: visibleCenters.reduce((a, c) => a + (c.studentCount || 0), 0),
        totalTeachers: visibleCenters.reduce((a, c) => a + (c.teacherCount || 0), 0),
        totalDocuments: store.documents.length,
      },
      documentStats: {
        totalDocuments: store.documents.length,
        newDocuments30Days,
        totalCategories: store.settings.categories.documentCategories.length,
        topDownloads: topDoc?.downloads || 0,
        totalDownloads,
        topDocumentTitle: topDoc?.title || '',
      },
      moduleSummary: {
        newsTotal: store.news.length,
        activitiesTotal: store.activities.length,
        activitiesOngoing: store.activities.filter((a) => a.status !== 'completed').length,
        unreadChatCount: store.chatMessages.filter((m) => m.senderRole === 'center' && !m.isRead).length,
        usersTotal: store.users.length,
      },
      recentDocuments: store.documents.slice(0, 5),
      byDistrict: Array.from(districtMap.values()),
      bySubdistrict: Array.from(subMap.values()),
      recentActivities: store.activities.slice(0, 6),
      dashboardNews: store.news.filter((n) => n.showOnDashboard).slice(0, 4),
      notifications: store.notifications,
    });
  }

  // Notifications
  if (pathname.match(/^\/api\/notifications\/\d+\/read$/) && method === 'PATCH') {
    const id = Number(pathname.split('/')[3]);
    const item = store.notifications.find((n) => n.id === id);
    if (item) item.isRead = true;
    saveStore(store);
    return jsonResponse({ ok: true });
  }
  if (pathname === '/api/notifications/mark-all-read' && method === 'POST') {
    store.notifications.forEach((n) => {
      n.isRead = true;
    });
    saveStore(store);
    return jsonResponse({ ok: true });
  }

  // Centers CRUD
  if (pathname === '/api/centers' && method === 'GET') {
    return jsonResponse(store.centers.filter((c) => isCenterEnabled(c, store.settings.locations)));
  }
  if (pathname === '/api/centers' && method === 'POST') {
    const body = await parseBody(options);
    const created: TadikaCenter = {
      id: ++store.nextId,
      code: String(body.code || `TDK-${store.nextId}`),
      nameTh: String(body.nameTh || ''),
      nameAr: (body.nameAr as string) || null,
      mosqueName: String(body.mosqueName || ''),
      province: String(body.province || 'ปัตตานี'),
      district: String(body.district || 'เมืองปัตตานี'),
      subdistrict: String(body.subdistrict || ''),
      village: (body.village as string) || null,
      address: (body.address as string) || null,
      directorName: String(body.directorName || ''),
      phone: (body.phone as string) || null,
      email: (body.email as string) || null,
      establishedDate: (body.establishedDate as string) || null,
      status: (body.status as TadikaCenter['status']) || 'active',
      dataSubmitted: Boolean(body.dataSubmitted ?? true),
      studentCount: Number(body.studentCount || 0),
      teacherCount: Number(body.teacherCount || 0),
      agencyName: (body.agencyName as string) || null,
      createdAt: now,
      updatedAt: now,
    };
    store.centers.unshift(created);
    saveStore(store);
    return jsonResponse(created, 201);
  }
  if (pathname.match(/^\/api\/centers\/\d+$/) && method === 'PUT') {
    const id = Number(pathname.split('/')[3]);
    const body = await parseBody(options);
    const idx = store.centers.findIndex((c) => c.id === id);
    if (idx === -1) return jsonResponse({ error: 'ไม่พบศูนย์ตาดีกา' }, 404);
    store.centers[idx] = { ...store.centers[idx], ...body, updatedAt: now } as TadikaCenter;
    saveStore(store);
    return jsonResponse(store.centers[idx]);
  }
  if (pathname.match(/^\/api\/centers\/\d+$/) && method === 'DELETE') {
    const id = Number(pathname.split('/')[3]);
    store.centers = store.centers.filter((c) => c.id !== id);
    saveStore(store);
    return jsonResponse({ ok: true });
  }
  if (pathname === '/api/centers/import' && method === 'POST') {
    const body = await parseBody(options);
    const items = Array.isArray(body.items) ? (body.items as Partial<TadikaCenter>[]) : [];
    for (const item of items) {
      if (!item.code || !item.nameTh) continue;
      store.centers.push({
        id: ++store.nextId,
        code: item.code,
        nameTh: item.nameTh,
        nameAr: item.nameAr || null,
        mosqueName: item.mosqueName || item.nameTh,
        province: item.province || 'ปัตตานี',
        district: item.district || 'เมืองปัตตานี',
        subdistrict: item.subdistrict || '-',
        village: item.village || null,
        address: item.address || null,
        directorName: item.directorName || '-',
        phone: item.phone || null,
        email: item.email || null,
        establishedDate: item.establishedDate || null,
        status: item.status || 'active',
        dataSubmitted: item.dataSubmitted ?? true,
        studentCount: Number(item.studentCount || 0),
        teacherCount: Number(item.teacherCount || 0),
        agencyName: item.agencyName || null,
        createdAt: now,
        updatedAt: now,
      });
    }
    saveStore(store);
    return jsonResponse({ imported: items.length });
  }

  // Documents CRUD
  if (pathname === '/api/documents' && method === 'GET') {
    return jsonResponse(store.documents.map(({ fileContentBase64: _f, ...rest }) => rest));
  }
  if (pathname === '/api/documents' && method === 'POST') {
    const body = await parseBody(options);
    const file = body.file instanceof File ? body.file : null;
    const created: StoredDocument = {
      id: ++store.nextId,
      docNumber: String(body.docNumber || `DOC-${store.nextId}`),
      title: String(body.title || ''),
      category: String(body.category || 'หนังสือราชการ'),
      academicYear: String(body.academicYear || '2569'),
      centerId: body.centerId ? Number(body.centerId) : null,
      visibleTo: String(body.visibleTo || 'all'),
      publisher: (body.publisher as string) || 'สำนักงานการศึกษาเอกชน',
      description: (body.description as string) || null,
      fileName: file?.name || 'document.txt',
      fileType: file?.name.endsWith('.xlsx') ? 'excel' : file?.name.endsWith('.docx') ? 'word' : 'pdf',
      fileMime: file?.type || 'text/plain; charset=utf-8',
      fileSize: file?.size || 128,
      documentDate: String(body.documentDate || now.slice(0, 10)),
      downloads: 0,
      isStarred: false,
      uploadedByUserId: currentUser?.id ?? null,
      createdAt: now,
    };
    store.documents.unshift(created);
    saveStore(store);
    return jsonResponse(created, 201);
  }
  if (pathname.match(/^\/api\/documents\/\d+$/) && method === 'PUT') {
    const id = Number(pathname.split('/')[3]);
    const body = await parseBody(options);
    const idx = store.documents.findIndex((d) => d.id === id);
    if (idx === -1) return jsonResponse({ error: 'ไม่พบเอกสาร' }, 404);
    store.documents[idx] = { ...store.documents[idx], ...body } as StoredDocument;
    saveStore(store);
    return jsonResponse(store.documents[idx]);
  }
  if (pathname.match(/^\/api\/documents\/\d+\/star$/) && method === 'PATCH') {
    const id = Number(pathname.split('/')[3]);
    const doc = store.documents.find((d) => d.id === id);
    if (doc) doc.isStarred = !doc.isStarred;
    saveStore(store);
    return jsonResponse(doc || { ok: true });
  }
  if (pathname.match(/^\/api\/documents\/\d+\/(view|download)$/)) {
    const id = Number(pathname.split('/')[3]);
    const doc = store.documents.find((d) => d.id === id);
    if (!doc) return jsonResponse({ error: 'ไม่พบเอกสาร' }, 404);
    if (pathname.endsWith('/download')) {
      doc.downloads = (doc.downloads || 0) + 1;
      saveStore(store);
    }
    const text = `เอกสาร: ${doc.title}\nเลขที่: ${doc.docNumber}\nหมวดหมู่: ${doc.category}\nรายละเอียด: ${doc.description || '-'}`;
    return new Response(text, {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
  if (pathname.match(/^\/api\/documents\/\d+$/) && method === 'DELETE') {
    const id = Number(pathname.split('/')[3]);
    store.documents = store.documents.filter((d) => d.id !== id);
    saveStore(store);
    return jsonResponse({ ok: true });
  }

  // News
  if (pathname === '/api/news' && method === 'GET') {
    return jsonResponse(store.news);
  }
  if (pathname === '/api/news' && method === 'POST') {
    const body = await parseBody(options);
    const created: TadikaNews = {
      id: ++store.nextId,
      title: String(body.title || ''),
      category: String(body.category || 'ข่าวประชาสัมพันธ์'),
      summary: String(body.summary || ''),
      content: String(body.content || ''),
      imageUrl: './src/assets/images/etadika_hero_banner_1796801019513.jpg',
      attachmentName: null,
      hasAttachment: false,
      publishDate: String(body.publishDate || now.slice(0, 10)),
      isPublished: true,
      showOnDashboard: String(body.showOnDashboard) !== 'false',
      centerId: null,
      createdAt: now,
    };
    store.news.unshift(created);
    saveStore(store);
    return jsonResponse(created, 201);
  }
  if (pathname.match(/^\/api\/news\/\d+$/) && method === 'PUT') {
    const id = Number(pathname.split('/')[3]);
    const body = await parseBody(options);
    const idx = store.news.findIndex((n) => n.id === id);
    if (idx !== -1) store.news[idx] = { ...store.news[idx], ...body } as TadikaNews;
    saveStore(store);
    return jsonResponse(store.news[idx] || { ok: true });
  }
  if (pathname.match(/^\/api\/news\/\d+$/) && method === 'DELETE') {
    const id = Number(pathname.split('/')[3]);
    store.news = store.news.filter((n) => n.id !== id);
    saveStore(store);
    return jsonResponse({ ok: true });
  }

  // Activities
  if (pathname === '/api/activities' && method === 'GET') {
    return jsonResponse(store.activities);
  }
  if (pathname === '/api/activities' && method === 'POST') {
    const body = await parseBody(options);
    const created: TadikaActivity = {
      id: ++store.nextId,
      title: String(body.title || ''),
      type: (body.type as 'กิจกรรม' | 'โครงการ') || 'กิจกรรม',
      category: String(body.category || 'กิจกรรมตาดีกาสัมพันธ์'),
      startDate: String(body.startDate || now.slice(0, 10)),
      endDate: (body.endDate as string) || null,
      location: String(body.location || ''),
      description: String(body.description || ''),
      participantsCount: Number(body.participantsCount || 0),
      budget: Number(body.budget || 0),
      status: (body.status as TadikaActivity['status']) || 'planned',
      outcomeReport: (body.outcomeReport as string) || null,
      photoUrl: './src/assets/images/etadika_news_activity_1796801020006.jpg',
      galleryUrls: [],
      centerId: null,
      createdAt: now,
    };
    store.activities.unshift(created);
    saveStore(store);
    return jsonResponse(created, 201);
  }
  if (pathname.match(/^\/api\/activities\/\d+$/) && method === 'PUT') {
    const id = Number(pathname.split('/')[3]);
    const body = await parseBody(options);
    const idx = store.activities.findIndex((a) => a.id === id);
    if (idx !== -1) {
      store.activities[idx] = {
        ...store.activities[idx],
        title: String(body.title || store.activities[idx].title),
        type: (body.type as 'กิจกรรม' | 'โครงการ') || store.activities[idx].type,
        category: String(body.category || store.activities[idx].category),
        startDate: String(body.startDate || store.activities[idx].startDate),
        endDate: (body.endDate as string) || store.activities[idx].endDate,
        location: String(body.location || store.activities[idx].location),
        description: String(body.description || store.activities[idx].description),
        participantsCount: Number(body.participantsCount ?? store.activities[idx].participantsCount),
        budget: Number(body.budget ?? store.activities[idx].budget),
        status: (body.status as TadikaActivity['status']) || store.activities[idx].status,
        outcomeReport: (body.outcomeReport as string) ?? store.activities[idx].outcomeReport,
      };
    }
    saveStore(store);
    return jsonResponse(store.activities[idx] || { ok: true });
  }
  if (pathname.match(/^\/api\/activities\/\d+$/) && method === 'DELETE') {
    const id = Number(pathname.split('/')[3]);
    store.activities = store.activities.filter((a) => a.id !== id);
    saveStore(store);
    return jsonResponse({ ok: true });
  }

  // Chat
  if (pathname === '/api/chat/unread-count') {
    return jsonResponse({
      unreadCount: store.chatMessages.filter((m) => m.senderRole === 'center' && !m.isRead).length,
    });
  }
  if (pathname === '/api/chat/threads') {
    const threads = store.centers.map((c) => {
      const msgs = store.chatMessages.filter((m) => m.centerId === c.id);
      const last = msgs[msgs.length - 1];
      return {
        centerId: c.id,
        code: c.code,
        nameTh: c.nameTh,
        district: c.district,
        lastMessage: last?.message || null,
        lastMessageAt: last?.createdAt || null,
        unreadCount: msgs.filter((m) => m.senderRole === 'center' && !m.isRead).length,
      };
    });
    return jsonResponse(threads);
  }
  if (pathname === '/api/chat/messages' && method === 'GET') {
    const cid = Number(parsedUrl.searchParams.get('centerId') || 1);
    store.chatMessages.forEach((m) => {
      if (m.centerId === cid) m.isRead = true;
    });
    saveStore(store);
    return jsonResponse(store.chatMessages.filter((m) => m.centerId === cid));
  }
  if (pathname === '/api/chat/messages' && method === 'POST') {
    const body = await parseBody(options);
    const created: ChatMessage = {
      id: ++store.nextId,
      centerId: Number(body.centerId || 1),
      senderUserId: currentUser?.id ?? null,
      senderName: currentUser?.fullName || 'ผู้ใช้งาน',
      senderRole: currentUser && ['super_admin', 'agency_admin'].includes(currentUser.role) ? 'admin' : 'center',
      message: String(body.message || ''),
      isRead: false,
      createdAt: now,
    };
    store.chatMessages.push(created);
    saveStore(store);
    return jsonResponse(created, 201);
  }

  // Reports
  if (pathname === '/api/reports') {
    return jsonResponse({
      centers: store.centers.filter((c) => isCenterEnabled(c, store.settings.locations)),
      documents: store.documents,
      activities: store.activities,
      users: store.users.map(stripPassword),
      loginLogs: store.loginLogs,
    });
  }

  // Users & login logs
  if (pathname === '/api/users' && method === 'GET') {
    return jsonResponse(store.users.map(stripPassword));
  }
  if (pathname === '/api/users' && method === 'POST') {
    const body = await parseBody(options);
    const created: StoredUser = {
      id: ++store.nextId,
      uid: `local:${String(body.username || store.nextId)}`,
      username: String(body.username || ''),
      email: String(body.email || ''),
      fullName: String(body.fullName || ''),
      phone: (body.phone as string) || null,
      password: String(body.password || '123456'),
      role: (body.role as UserProfile['role']) || 'center_admin',
      permissions: Array.isArray(body.permissions) ? (body.permissions as string[]) : [],
      assignedCenterId: body.assignedCenterId ? Number(body.assignedCenterId) : null,
      assignedDistrict: (body.assignedDistrict as string) || null,
      isActive: Boolean(body.isActive ?? true),
      lastLoginAt: null,
      createdAt: now,
    };
    store.users.push(created);
    saveStore(store);
    return jsonResponse(stripPassword(created), 201);
  }
  if (pathname.match(/^\/api\/users\/\d+$/) && method === 'PUT') {
    const id = Number(pathname.split('/')[3]);
    const body = await parseBody(options);
    const idx = store.users.findIndex((u) => u.id === id);
    if (idx !== -1) store.users[idx] = { ...store.users[idx], ...body } as StoredUser;
    saveStore(store);
    return jsonResponse(idx !== -1 ? stripPassword(store.users[idx]) : { ok: true });
  }
  if (pathname.match(/^\/api\/users\/\d+$/) && method === 'DELETE') {
    const id = Number(pathname.split('/')[3]);
    store.users = store.users.filter((u) => u.id !== id);
    saveStore(store);
    return jsonResponse({ ok: true });
  }
  if (pathname === '/api/login-logs') {
    return jsonResponse(store.loginLogs);
  }

  // Settings & Audit Logs
  if (pathname === '/api/settings' && method === 'GET') {
    return jsonResponse(store.settings);
  }
  if (pathname === '/api/settings/backup') {
    return new Response(
      JSON.stringify({ exportedAt: now, system: 'E-TADIKA', ...store }, null, 2),
      { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } }
    );
  }
  if (pathname.startsWith('/api/settings/') && method === 'PUT') {
    const key = pathname.split('/')[3] as keyof StaticDB['settings'];
    const body = await parseBody(options);
    if (body.value && key) {
      (store.settings as Record<string, unknown>)[key] = body.value;
    }
    store.auditLogs.unshift({
      id: ++store.nextId,
      actorName: currentUser?.fullName || 'ผู้ดูแลระบบ',
      entityType: 'settings',
      entityId: key,
      action: 'update',
      details: `อัปเดตการตั้งค่าระบบหมวด: ${key}`,
      createdAt: now,
    });
    saveStore(store);
    return jsonResponse({ key, value: body.value });
  }
  if (pathname === '/api/audit-logs') {
    return jsonResponse(store.auditLogs);
  }

  return jsonResponse({ ok: true });
}

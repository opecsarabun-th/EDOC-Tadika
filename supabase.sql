-- ============================================================================
-- E-TADIKA : ระบบสารสนเทศศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)
-- PostgreSQL / Supabase SQL Schema, Row Level Security, Storage & Initial Seed Data
-- วิธีใช้งาน: คัดลอกคำสั่ง SQL ทั้งหมดนี้ไปวางใน Supabase -> SQL Editor แล้วกด Run (รันซ้ำได้)
-- ============================================================================

BEGIN;

-- 1. ตารางศูนย์การศึกษาอิสลามประจำมัสยิด (centers)
CREATE TABLE IF NOT EXISTS public.centers (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name_th TEXT NOT NULL,
  name_ar TEXT,
  mosque_name TEXT NOT NULL,
  province TEXT NOT NULL,
  district TEXT NOT NULL,
  subdistrict TEXT NOT NULL,
  village TEXT,
  address TEXT,
  director_name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  established_date TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'pending_verification')),
  data_submitted BOOLEAN NOT NULL DEFAULT TRUE,
  student_count INTEGER NOT NULL DEFAULT 0,
  teacher_count INTEGER NOT NULL DEFAULT 0,
  agency_name TEXT DEFAULT 'สำนักงานการศึกษาเอกชนจังหวัด',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. ตารางผู้ใช้งานระบบ (users)
CREATE TABLE IF NOT EXISTS public.users (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  username TEXT UNIQUE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('super_admin', 'agency_admin', 'center_admin', 'user')),
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  assigned_center_id INTEGER REFERENCES public.centers(id) ON DELETE SET NULL,
  assigned_district TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. ตารางประวัติการเข้าสู่ระบบ (login_logs)
CREATE TABLE IF NOT EXISTS public.login_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  username_or_email TEXT NOT NULL,
  role TEXT NOT NULL,
  method TEXT NOT NULL,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. ตารางคลังเอกสารราชการและเอกสารประจำศูนย์ (documents)
CREATE TABLE IF NOT EXISTS public.documents (
  id SERIAL PRIMARY KEY,
  doc_number TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  center_id INTEGER REFERENCES public.centers(id) ON DELETE SET NULL,
  visible_to TEXT NOT NULL DEFAULT 'all',
  publisher TEXT,
  description TEXT,
  file_name TEXT,
  file_type TEXT,
  file_mime TEXT,
  file_size INTEGER,
  file_path TEXT,
  document_date TEXT NOT NULL,
  downloads INTEGER NOT NULL DEFAULT 0,
  is_starred BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_by_user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. ตารางข่าวสารและประชาสัมพันธ์ (news)
CREATE TABLE IF NOT EXISTS public.news (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  summary TEXT NOT NULL,
  content TEXT NOT NULL,
  image_url TEXT,
  attachment_name TEXT,
  attachment_path TEXT,
  attachment_mime TEXT,
  publish_date TEXT NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  show_on_dashboard BOOLEAN NOT NULL DEFAULT TRUE,
  center_id INTEGER REFERENCES public.centers(id) ON DELETE SET NULL,
  author_user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. ตารางกิจกรรมและโครงการศูนย์ตาดีกา (activities)
CREATE TABLE IF NOT EXISTS public.activities (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  type TEXT NOT NULL,
  category TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT,
  location TEXT NOT NULL,
  description TEXT NOT NULL,
  participants_count INTEGER DEFAULT 0,
  budget INTEGER DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'ongoing', 'completed')),
  outcome_report TEXT,
  photo_url TEXT,
  gallery_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  center_id INTEGER REFERENCES public.centers(id) ON DELETE SET NULL,
  created_by_user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. ตารางข้อความแชทติดต่อเจ้าหน้าที่ (chat_messages)
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id SERIAL PRIMARY KEY,
  center_id INTEGER NOT NULL REFERENCES public.centers(id) ON DELETE CASCADE,
  sender_user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. ตารางการแจ้งเตือนระบบ (notifications)
CREATE TABLE IF NOT EXISTS public.notifications (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'warning', 'success', 'urgent')),
  target_role TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  link_module TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. ตารางประวัติการแก้ไขข้อมูล (audit_logs)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  action TEXT NOT NULL,
  details TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. ตารางตั้งค่าระบบ (system_settings)
CREATE TABLE IF NOT EXISTS public.system_settings (
  id SERIAL PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- Indexes สำหรับเพิ่มความเร็วในการค้นหาและออกรายงาน
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_centers_province_district ON public.centers (province, district);
CREATE INDEX IF NOT EXISTS idx_centers_status ON public.centers (status);
CREATE INDEX IF NOT EXISTS idx_documents_category_year ON public.documents (category, academic_year);
CREATE INDEX IF NOT EXISTS idx_documents_center_id ON public.documents (center_id);
CREATE INDEX IF NOT EXISTS idx_news_publish_date ON public.news (publish_date DESC);
CREATE INDEX IF NOT EXISTS idx_activities_start_date ON public.activities (start_date DESC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_center_id ON public.chat_messages (center_id, created_at);
CREATE INDEX IF NOT EXISTS idx_login_logs_user_id ON public.login_logs (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs (created_at DESC);

-- Trigger สำหรับอัปเดตคอลัมน์ updated_at อัตโนมัติ
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_centers_updated_at ON public.centers;
CREATE TRIGGER trg_centers_updated_at
  BEFORE UPDATE ON public.centers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_system_settings_updated_at ON public.system_settings;
CREATE TRIGGER trg_system_settings_updated_at
  BEFORE UPDATE ON public.system_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- ข้อมูลตั้งต้น (Initial Seed Data) - รันซ้ำได้อย่างปลอดภัย
-- ============================================================================

INSERT INTO public.system_settings (key, value)
VALUES
  (
    'general',
    '{
      "systemName": "E-TADIKA",
      "systemSubtitle": "ระบบสารสนเทศศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)",
      "agencyName": "สำนักงานการศึกษาเอกชนจังหวัดชายแดนภาคใต้",
      "academicYear": "2569",
      "logoUrl": "/assets/aistudio/image_ac7d958d.png",
      "contactEmail": "admin@etadika.go.th",
      "contactPhone": "073-331-200"
    }'::jsonb
  ),
  (
    'locations',
    '{
      "provinces": [
        {
          "name": "ปัตตานี",
          "enabled": true,
          "districts": [
            { "name": "เมืองปัตตานี", "enabled": true, "subdistricts": ["สะบารัง", "อาเนาะรู", "รูสะมิแล", "บานา"] },
            { "name": "ยะหริ่ง", "enabled": true, "subdistricts": ["ยามู", "ตะโล๊ะกาโปร์", "ตาแกะ", "บางปู"] },
            { "name": "หนองจิก", "enabled": true, "subdistricts": ["ตุยง", "ลิปะสะโง", "บ่อทอง"] },
            { "name": "สายบุรี", "enabled": true, "subdistricts": ["ตะลุบัน", "ปะเสยะวอ", "แป้น"] }
          ]
        },
        {
          "name": "ยะลา",
          "enabled": true,
          "districts": [
            { "name": "เมืองยะลา", "enabled": true, "subdistricts": ["สะเตง", "สะเตงนอก", "บุดี", "ท่าสาป"] },
            { "name": "รามัน", "enabled": true, "subdistricts": ["กายูบอเกาะ", "โกตาบารู", "บาลอ"] }
          ]
        },
        {
          "name": "นราธิวาส",
          "enabled": true,
          "districts": [
            { "name": "เมืองนราธิวาส", "enabled": true, "subdistricts": ["บางนาค", "โคกเคียน", "ลำภู"] },
            { "name": "ระแงะ", "enabled": true, "subdistricts": ["ตันหยงมัส", "บองอ", "กาลิซา"] }
          ]
        },
        {
          "name": "สงขลา",
          "enabled": true,
          "districts": [
            { "name": "จะนะ", "enabled": true, "subdistricts": ["บ้านนา", "ป่าชิง", "สะกอม"] },
            { "name": "เทพา", "enabled": true, "subdistricts": ["เทพา", "ปากบาง", "เกาะสะบ้า"] }
          ]
        }
      ]
    }'::jsonb
  ),
  (
    'categories',
    '{
      "documentCategories": [
        "หนังสือรับเข้า",
        "หนังสือส่งออก",
        "หนังสือราชการ",
        "คำสั่งแต่งตั้ง",
        "หนังสือรับรอง",
        "เอกสารประกอบการดำเนินงาน",
        "เอกสารประจำศูนย์"
      ],
      "newsCategories": [
        "ข่าวประชาสัมพันธ์",
        "ประกาศจากหน่วยงาน",
        "ประกาศกำหนดการ",
        "แจ้งข่าวกิจกรรม",
        "ประกาศแจ้งเตือน"
      ],
      "activityCategories": [
        "กิจกรรมตาดีกาสัมพันธ์",
        "กิจกรรมอบรม",
        "กิจกรรมประชุม",
        "กิจกรรมของหน่วยงาน"
      ]
    }'::jsonb
  )
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.centers (
  code, name_th, name_ar, mosque_name, province, district, subdistrict, village, address,
  director_name, phone, email, established_date, status, data_submitted, student_count, teacher_count, agency_name
)
VALUES
  (
    'TDK-PTN-001',
    'ศูนย์การศึกษาอิสลามประจำมัสยิดดารุลอิบาดะห์',
    'مركز التعليم الإسلامي بمسجد دار العبادة',
    'มัสยิดดารุลอิบาดะห์',
    'ปัตตานี', 'เมืองปัตตานี', 'รูสะมิแล', 'หมู่ที่ 2 บ้านรูสะมิแล',
    '112 ถ.เจริญประดิษฐ์ ต.รูสะมิแล อ.เมืองปัตตานี จ.ปัตตานี 94000',
    'นายอับดุลเลาะ มะแซ', '081-542-1190', 'darulibadah@etadika.org', '2004-05-15',
    'active', TRUE, 245, 14, 'สช.ปัตตานี'
  ),
  (
    'TDK-PTN-002',
    'ศูนย์การศึกษาอิสลามประจำมัสยิดนูรุลอิสลาม',
    'مركز التعليم الإسلامي بمسجد نور الإسلام',
    'มัสยิดนูรุลอิสลาม',
    'ปัตตานี', 'ยะหริ่ง', 'ยามู', 'หมู่ที่ 1 บ้านยามู',
    '45 ม.1 ต.ยามู อ.ยะหริ่ง จ.ปัตตานี 94150',
    'นางสาวฟาตีมะห์ ดอเลาะ', '089-231-4455', 'nurulislam.yamu@etadika.org', '2006-08-10',
    'active', TRUE, 188, 11, 'สช.อำเภอยะหริ่ง'
  ),
  (
    'TDK-PTN-003',
    'ศูนย์การศึกษาอิสลามประจำมัสยิดอัลฟุรกอน',
    'مركز التعليم الإسلامي بمسجد الفرقان',
    'มัสยิดอัลฟุรกอน',
    'ปัตตานี', 'หนองจิก', 'ตุยง', 'หมู่ที่ 4 บ้านตุยง',
    '89/3 ม.4 ต.ตุยง อ.หนองจิก จ.ปัตตานี 94170',
    'นายมูฮัมหมัด ยูโซ๊ะ', '084-882-0912', 'alfurqan@etadika.org', '2008-03-22',
    'active', FALSE, 152, 9, 'สช.อำเภอหนองจิก'
  ),
  (
    'TDK-YLA-001',
    'ศูนย์การศึกษาอิสลามประจำมัสยิดเราะห์มาตุลลอฮ์',
    'مركز التعليم الإسلامي بمسجد رحمة الله',
    'มัสยิดเราะห์มาตุลลอฮ์',
    'ยะลา', 'เมืองยะลา', 'สะเตงนอก', 'หมู่ที่ 3 บ้านมลายูบางกอก',
    '214 ม.3 ต.สะเตงนอก อ.เมืองยะลา จ.ยะลา 95000',
    'นายอิบรอฮีม เจ๊ะและ', '086-741-3320', 'rahmatullah@etadika.org', '2005-11-01',
    'active', TRUE, 310, 18, 'สช.ยะลา'
  ),
  (
    'TDK-YLA-002',
    'ศูนย์การศึกษาอิสลามประจำมัสยิดบัยตุลมุตตะกีน',
    'مركز التعليم الإسلامي بمسجد بيت المتقين',
    'มัสยิดบัยตุลมุตตะกีน',
    'ยะลา', 'รามัน', 'โกตาบารู', 'หมู่ที่ 2 บ้านโกตาบารู',
    '77 ม.2 ต.โกตาบารู อ.รามัน จ.ยะลา 95140',
    'นายซูลกิฟลี อาแว', '082-119-7741', 'baitulmuttaqin@etadika.org', '2010-01-18',
    'pending_verification', FALSE, 124, 8, 'สช.อำเภอรามัน'
  ),
  (
    'TDK-NRW-001',
    'ศูนย์การศึกษาอิสลามประจำมัสยิดอัลฮุดา',
    'مركز التعليم الإسلامي بمسجد الهدى',
    'มัสยิดอัลฮุดา',
    'นราธิวาส', 'เมืองนราธิวาส', 'โคกเคียน', 'หมู่ที่ 5 บ้านโคกเคียน',
    '150 ม.5 ต.โคกเคียน อ.เมืองนราธิวาส จ.นราธิวาส 96000',
    'นายฮาซัน บาฮะ', '085-620-8834', 'alhuda.nrw@etadika.org', '2007-06-12',
    'active', TRUE, 276, 15, 'สช.นราธิวาส'
  ),
  (
    'TDK-NRW-002',
    'ศูนย์การศึกษาอิสลามประจำมัสยิดดารุสสลาม',
    'مركز التعليم الإسلامي بمسجد دار السلام',
    'มัสยิดดารุสสลาม',
    'นราธิวาส', 'ระแงะ', 'ตันหยงมัส', 'หมู่ที่ 1 บ้านตันหยงมัส',
    '62 ม.1 ต.ตันหยงมัส อ.ระแงะ จ.นราธิวาส 96130',
    'นางอามีเนาะ สาแม', '087-492-5100', 'darussalam.rng@etadika.org', '2003-09-20',
    'active', TRUE, 215, 12, 'สช.อำเภอระแงะ'
  ),
  (
    'TDK-SKL-001',
    'ศูนย์การศึกษาอิสลามประจำมัสยิดอิสลามียะห์',
    'مركز التعليم الإسلامي بمسجد الإسلامية',
    'มัสยิดอิสลามียะห์',
    'สงขลา', 'จะนะ', 'บ้านนา', 'หมู่ที่ 3 บ้านนา',
    '33 ม.3 ต.บ้านนา อ.จะนะ จ.สงขลา 90130',
    'นายการีม หมัดอะดัม', '089-650-2219', 'islamiyah.chana@etadika.org', '2012-04-05',
    'inactive', FALSE, 95, 6, 'สช.สงขลา'
  )
ON CONFLICT (code) DO NOTHING;

-- ข้อมูลตัวอย่างเอกสาร (เพิ่มเฉพาะเมื่อยังไม่มีเอกสารในตาราง)
INSERT INTO public.documents (
  doc_number, title, category, academic_year, center_id, visible_to, publisher,
  downloads, is_starred, description, file_name, file_type, file_mime, file_size, document_date
)
SELECT * FROM (
  VALUES
    (
      'ศธ 02114/ว 102',
      'แนวทางการจัดทำข้อมูลสารสนเทศศูนย์ตาดีกา ประจำปีการศึกษา 2569',
      'หนังสือราชการ', '2569', NULL::INTEGER, 'all', 'สำนักงานการศึกษาเอกชนจังหวัด',
      28, TRUE, 'หนังสือแจ้งแนวทางการรายงานข้อมูลนักเรียน ครูผู้สอน และเอกสารประจำศูนย์',
      'guideline-tadika-2569.txt', 'pdf', 'text/plain; charset=utf-8', 184, '2026-05-02'
    ),
    (
      'TDK-2569/014',
      'คำสั่งแต่งตั้งคณะกรรมการบริหารศูนย์ตาดีกาดารุลอิบาดะห์',
      'คำสั่งแต่งตั้ง', '2569', (SELECT id FROM public.centers WHERE code = 'TDK-PTN-001' LIMIT 1), 'TDK-PTN-001', 'สช.ปัตตานี',
      12, FALSE, 'คำสั่งแต่งตั้งผู้รับผิดชอบศูนย์และครูผู้สอนประจำปีการศึกษา 2569',
      'appointment-order-014.txt', 'pdf', 'text/plain; charset=utf-8', 184, '2026-05-10'
    ),
    (
      'รับ 045/2569',
      'หนังสือเชิญเข้าร่วมประชุมเชิงปฏิบัติการพัฒนาหลักสูตรตาดีกา',
      'หนังสือรับเข้า', '2569', NULL::INTEGER, 'all', 'สำนักงานการศึกษาเอกชนจังหวัด',
      34, TRUE, 'กำหนดการประชุมผู้บริหารศูนย์และหัวหน้าฝ่ายวิชาการ',
      'invitation-curriculum-2569.txt', 'pdf', 'text/plain; charset=utf-8', 184, '2026-06-04'
    )
) AS seed_docs(
  doc_number, title, category, academic_year, center_id, visible_to, publisher,
  downloads, is_starred, description, file_name, file_type, file_mime, file_size, document_date
)
WHERE NOT EXISTS (SELECT 1 FROM public.documents LIMIT 1);

-- ข้อมูลตัวอย่างข่าวสาร
INSERT INTO public.news (title, category, summary, content, publish_date, is_published, show_on_dashboard)
SELECT * FROM (
  VALUES
    (
      'เปิดระบบบันทึกข้อมูลสารสนเทศศูนย์ตาดีกา ประจำปีการศึกษา 2569',
      'ประกาศจากหน่วยงาน',
      'ขอให้ผู้รับผิดชอบศูนย์ตาดีกาทุกแห่งตรวจสอบข้อมูลพื้นฐาน จำนวนผู้เรียน และอัปโหลดเอกสารประจำศูนย์ให้ครบถ้วนภายในวันที่ 30 มิถุนายน 2569',
      'สำนักงานการศึกษาเอกชนจังหวัดขอความร่วมมือศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา) ทุกแห่ง เข้าสู่ระบบ E-TADIKA เพื่อปรับปรุงข้อมูลทะเบียนศูนย์ จำนวนนักเรียน ครูผู้สอน และแนบเอกสารคำสั่งแต่งตั้งประจำปีการศึกษา 2569 ให้เป็นปัจจุบัน',
      '2026-06-01', TRUE, TRUE
    ),
    (
      'กำหนดการจัดงาน "ตาดีกาสัมพันธ์" ระดับจังหวัด ประจำปี 2569',
      'แจ้งข่าวกิจกรรม',
      'เชิญชวนศูนย์ตาดีกาส่งตัวแทนนักเรียนเข้าร่วมการแข่งขันทักษะทางวิชาการ ศิลปวัฒนธรรมอิสลาม และกีฬาเชื่อมความสัมพันธ์',
      'กิจกรรมตาดีกาสัมพันธ์ ประจำปี 2569 กำหนดจัดขึ้นระหว่างวันที่ 18-19 กรกฎาคม 2569 ณ สนามกีฬากลางจังหวัดปัตตานี',
      '2026-06-08', TRUE, TRUE
    )
) AS seed_news(title, category, summary, content, publish_date, is_published, show_on_dashboard)
WHERE NOT EXISTS (SELECT 1 FROM public.news LIMIT 1);

-- ข้อมูลตัวอย่างกิจกรรม
INSERT INTO public.activities (
  title, type, category, start_date, end_date, location, description,
  participants_count, budget, status, outcome_report
)
SELECT * FROM (
  VALUES
    (
      'มหกรรมตาดีกาสัมพันธ์ ประจำปี 2569', 'กิจกรรม', 'กิจกรรมตาดีกาสัมพันธ์',
      '2026-07-18', '2026-07-19', 'สนามกีฬากลางจังหวัดปัตตานี',
      'กิจกรรมเชื่อมความสัมพันธ์และแข่งขันทักษะทางวิชาการอิสลามของนักเรียนตาดีกาจากทุกอำเภอ',
      1200, 185000, 'planned', 'อยู่ระหว่างเตรียมความพร้อมด้านสถานที่และลงทะเบียนศูนย์ที่เข้าร่วม'
    ),
    (
      'โครงการอบรมผู้ดูแลระบบสารสนเทศ E-TADIKA ระดับอำเภอ', 'โครงการ', 'กิจกรรมอบรม',
      '2026-06-25', '2026-06-26', 'หอประชุมสำนักงานการศึกษาเอกชนจังหวัด',
      'ฝึกอบรมการบันทึกข้อมูลศูนย์ การจัดการเอกสารดิจิทัล และการออกรายงานสถิติ',
      160, 64000, 'ongoing', 'อบรมรุ่นที่ 1 เสร็จสิ้นแล้ว มีผู้เข้าร่วม 85 คน ผ่านเกณฑ์ประเมิน 100%'
    )
) AS seed_acts(
  title, type, category, start_date, end_date, location, description,
  participants_count, budget, status, outcome_report
)
WHERE NOT EXISTS (SELECT 1 FROM public.activities LIMIT 1);

-- ข้อมูลตัวอย่างการแจ้งเตือน
INSERT INTO public.notifications (title, message, type, is_read, link_module)
SELECT * FROM (
  VALUES
    ('กำหนดส่งข้อมูลศูนย์ตาดีกา ปีการศึกษา 2569', 'กรุณาตรวจสอบและยืนยันข้อมูลศูนย์ตาดีกาภายในวันที่ 30 มิถุนายน 2569', 'warning', FALSE, 'centers'),
    ('พบศูนย์ที่ยังไม่ส่งข้อมูล 3 แห่ง', 'ศูนย์อัลฟุรกอน, ศูนย์บัยตุลมุตตะกีน และศูนย์อิสลามียะห์ ยังไม่ส่งข้อมูลประจำปี', 'urgent', FALSE, 'centers')
) AS seed_noti(title, message, type, is_read, link_module)
WHERE NOT EXISTS (SELECT 1 FROM public.notifications LIMIT 1);

-- ข้อความแชทเริ่มต้น
INSERT INTO public.chat_messages (center_id, sender_name, sender_role, message, is_read)
SELECT
  c.id,
  'เจ้าหน้าที่ สช.อ.',
  'admin',
  'สวัสดีครับ ศูนย์ตาดีกาดารุลอิบาดะห์ หากมีข้อสงสัยเรื่องการส่งเอกสารประจำปี สามารถสอบถามผ่านช่องแชทนี้ได้ทันทีครับ',
  TRUE
FROM public.centers c
WHERE c.code = 'TDK-PTN-001'
  AND NOT EXISTS (SELECT 1 FROM public.chat_messages LIMIT 1);

COMMIT;

-- ============================================================================
-- ส่วนที่ 2: ความปลอดภัย (Supabase Auth + Row Level Security + Storage)
-- ============================================================================
BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ปรับโครงสร้างสำหรับฐานข้อมูลที่เคยสร้างด้วยเวอร์ชันเดิม (ปลอดภัยหากรันซ้ำ)
ALTER TABLE public.users     DROP COLUMN IF EXISTS password_hash;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS file_path TEXT;
ALTER TABLE public.documents DROP COLUMN IF EXISTS file_content_base64;
ALTER TABLE public.news      ADD COLUMN IF NOT EXISTS attachment_path TEXT;
ALTER TABLE public.news      DROP COLUMN IF EXISTS attachment_base64;

-- ---------------------------------------------------------------------------
-- ฟังก์ชันช่วย: อ่านข้อมูลผู้ใช้ปัจจุบัน (เฉพาะบัญชีที่ยังเปิดใช้งาน)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.my_role() RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM public.users WHERE uid = auth.uid()::text AND is_active LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.my_user_id() RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.users WHERE uid = auth.uid()::text AND is_active LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.my_center_id() RETURNS INTEGER
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT assigned_center_id FROM public.users WHERE uid = auth.uid()::text AND is_active LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.my_district() RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT assigned_district FROM public.users WHERE uid = auth.uid()::text AND is_active LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.my_name() RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT full_name FROM public.users WHERE uid = auth.uid()::text AND is_active LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.is_admin() RETURNS BOOLEAN
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(public.my_role() IN ('super_admin', 'agency_admin'), FALSE)
$$;

CREATE OR REPLACE FUNCTION public.is_staff() RETURNS BOOLEAN
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(public.my_role() IN ('super_admin', 'agency_admin', 'center_admin'), FALSE)
$$;

-- super_admin: ทุกอำเภอ | agency_admin: เฉพาะอำเภอที่รับผิดชอบ (ถ้าไม่ระบุ = ทุกอำเภอ)
CREATE OR REPLACE FUNCTION public.district_ok(p_district TEXT) RETURNS BOOLEAN
LANGUAGE sql STABLE AS $$
  SELECT CASE public.my_role()
    WHEN 'super_admin'  THEN TRUE
    WHEN 'agency_admin' THEN (public.my_district() IS NULL OR p_district = public.my_district())
    ELSE FALSE
  END
$$;

CREATE OR REPLACE FUNCTION public.can_view_doc(p_center_id INTEGER, p_visible_to TEXT) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE
    WHEN public.my_role() IS NULL THEN FALSE
    WHEN public.my_role() IN ('super_admin', 'agency_admin') THEN TRUE
    WHEN COALESCE(NULLIF(TRIM(p_visible_to), ''), 'all') = 'all' THEN TRUE
    WHEN public.my_center_id() IS NOT NULL AND p_center_id = public.my_center_id() THEN TRUE
    WHEN public.my_center_id() IS NOT NULL
         AND TRIM(p_visible_to) = (SELECT code FROM public.centers WHERE id = public.my_center_id()) THEN TRUE
    ELSE FALSE
  END
$$;

CREATE OR REPLACE FUNCTION public.can_access_chat(p_center_id INTEGER) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE public.my_role()
    WHEN 'super_admin'  THEN TRUE
    WHEN 'agency_admin' THEN EXISTS (
      SELECT 1 FROM public.centers c
      WHERE c.id = p_center_id AND (public.my_district() IS NULL OR c.district = public.my_district())
    )
    ELSE (public.my_center_id() IS NOT NULL AND p_center_id = public.my_center_id())
  END
$$;

-- ---------------------------------------------------------------------------
-- เปิด RLS ทุกตาราง
-- ---------------------------------------------------------------------------
ALTER TABLE public.centers         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_logs      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- ผู้ใช้ที่ยังไม่เข้าสู่ระบบ (anon) ห้ามเข้าถึงตารางโดยตรง ใช้ได้เฉพาะ RPC ที่เปิดไว้
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- centers
DROP POLICY IF EXISTS centers_select ON public.centers;
DROP POLICY IF EXISTS centers_insert ON public.centers;
DROP POLICY IF EXISTS centers_update ON public.centers;
DROP POLICY IF EXISTS centers_delete ON public.centers;
CREATE POLICY centers_select ON public.centers FOR SELECT TO authenticated USING (
  CASE public.my_role()
    WHEN 'super_admin'  THEN TRUE
    WHEN 'agency_admin' THEN public.district_ok(district)
    WHEN 'center_admin' THEN id = public.my_center_id()
    WHEN 'user'         THEN TRUE
    ELSE FALSE
  END
);
CREATE POLICY centers_insert ON public.centers FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() AND public.district_ok(district));
CREATE POLICY centers_update ON public.centers FOR UPDATE TO authenticated
  USING (
    (public.is_admin() AND public.district_ok(district))
    OR (public.my_role() = 'center_admin' AND id = public.my_center_id())
  )
  WITH CHECK (
    (public.is_admin() AND public.district_ok(district))
    OR (public.my_role() = 'center_admin' AND id = public.my_center_id())
  );
CREATE POLICY centers_delete ON public.centers FOR DELETE TO authenticated
  USING (public.is_admin() AND public.district_ok(district));

-- users (เขียนผ่านฟังก์ชัน admin_* เท่านั้น)
DROP POLICY IF EXISTS users_select ON public.users;
CREATE POLICY users_select ON public.users FOR SELECT TO authenticated USING (
  uid = auth.uid()::text
  OR public.my_role() = 'super_admin'
  OR (public.my_role() = 'agency_admin' AND role <> 'super_admin')
);

-- login_logs / audit_logs (อ่านได้เฉพาะผู้ดูแล, เขียนผ่านฟังก์ชัน)
DROP POLICY IF EXISTS login_logs_select ON public.login_logs;
CREATE POLICY login_logs_select ON public.login_logs FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS audit_logs_select ON public.audit_logs;
CREATE POLICY audit_logs_select ON public.audit_logs FOR SELECT TO authenticated USING (public.is_admin());

-- documents
DROP POLICY IF EXISTS documents_select ON public.documents;
DROP POLICY IF EXISTS documents_insert ON public.documents;
DROP POLICY IF EXISTS documents_update ON public.documents;
DROP POLICY IF EXISTS documents_delete ON public.documents;
CREATE POLICY documents_select ON public.documents FOR SELECT TO authenticated
  USING (public.can_view_doc(center_id, visible_to));
CREATE POLICY documents_insert ON public.documents FOR INSERT TO authenticated WITH CHECK (
  public.is_admin()
  OR (public.my_role() = 'center_admin' AND center_id = public.my_center_id())
);
CREATE POLICY documents_update ON public.documents FOR UPDATE TO authenticated
  USING (
    public.is_admin()
    OR (public.my_role() = 'center_admin'
        AND (center_id = public.my_center_id() OR uploaded_by_user_id = public.my_user_id()))
  )
  WITH CHECK (
    public.is_admin()
    OR (public.my_role() = 'center_admin' AND center_id = public.my_center_id())
  );
CREATE POLICY documents_delete ON public.documents FOR DELETE TO authenticated USING (
  public.is_admin()
  OR (public.my_role() = 'center_admin'
      AND (center_id = public.my_center_id() OR uploaded_by_user_id = public.my_user_id()))
);

-- news
DROP POLICY IF EXISTS news_select ON public.news;
DROP POLICY IF EXISTS news_insert ON public.news;
DROP POLICY IF EXISTS news_update ON public.news;
DROP POLICY IF EXISTS news_delete ON public.news;
CREATE POLICY news_select ON public.news FOR SELECT TO authenticated
  USING (public.my_role() IS NOT NULL AND (public.my_role() <> 'user' OR is_published));
CREATE POLICY news_insert ON public.news FOR INSERT TO authenticated WITH CHECK (
  public.is_admin() OR (public.my_role() = 'center_admin' AND center_id = public.my_center_id())
);
CREATE POLICY news_update ON public.news FOR UPDATE TO authenticated
  USING (public.is_admin() OR (public.my_role() = 'center_admin' AND center_id = public.my_center_id()))
  WITH CHECK (public.is_admin() OR (public.my_role() = 'center_admin' AND center_id = public.my_center_id()));
CREATE POLICY news_delete ON public.news FOR DELETE TO authenticated
  USING (public.is_admin() OR (public.my_role() = 'center_admin' AND center_id = public.my_center_id()));

-- activities
DROP POLICY IF EXISTS activities_select ON public.activities;
DROP POLICY IF EXISTS activities_insert ON public.activities;
DROP POLICY IF EXISTS activities_update ON public.activities;
DROP POLICY IF EXISTS activities_delete ON public.activities;
CREATE POLICY activities_select ON public.activities FOR SELECT TO authenticated USING (public.my_role() IS NOT NULL);
CREATE POLICY activities_insert ON public.activities FOR INSERT TO authenticated WITH CHECK (
  public.is_admin() OR (public.my_role() = 'center_admin' AND center_id = public.my_center_id())
);
CREATE POLICY activities_update ON public.activities FOR UPDATE TO authenticated
  USING (public.is_admin() OR (public.my_role() = 'center_admin' AND center_id = public.my_center_id()))
  WITH CHECK (public.is_admin() OR (public.my_role() = 'center_admin' AND center_id = public.my_center_id()));
CREATE POLICY activities_delete ON public.activities FOR DELETE TO authenticated
  USING (public.is_admin() OR (public.my_role() = 'center_admin' AND center_id = public.my_center_id()));

-- chat_messages (อ่านสถานะ "อ่านแล้ว" ผ่านฟังก์ชัน mark_chat_read)
DROP POLICY IF EXISTS chat_select ON public.chat_messages;
DROP POLICY IF EXISTS chat_insert ON public.chat_messages;
CREATE POLICY chat_select ON public.chat_messages FOR SELECT TO authenticated
  USING (public.can_access_chat(center_id));
CREATE POLICY chat_insert ON public.chat_messages FOR INSERT TO authenticated WITH CHECK (
  public.can_access_chat(center_id)
  AND sender_user_id = public.my_user_id()
  AND sender_name = public.my_name()
  AND sender_role = CASE WHEN public.is_admin() THEN 'admin' ELSE 'center' END
);

-- notifications
DROP POLICY IF EXISTS notifications_select ON public.notifications;
CREATE POLICY notifications_select ON public.notifications FOR SELECT TO authenticated
  USING (public.my_role() IS NOT NULL);

-- system_settings
DROP POLICY IF EXISTS settings_select ON public.system_settings;
DROP POLICY IF EXISTS settings_insert ON public.system_settings;
DROP POLICY IF EXISTS settings_update ON public.system_settings;
CREATE POLICY settings_select ON public.system_settings FOR SELECT TO authenticated USING (public.my_role() IS NOT NULL);
CREATE POLICY settings_insert ON public.system_settings FOR INSERT TO authenticated WITH CHECK (public.my_role() = 'super_admin');
CREATE POLICY settings_update ON public.system_settings FOR UPDATE TO authenticated
  USING (public.my_role() = 'super_admin') WITH CHECK (public.my_role() = 'super_admin');

-- ---------------------------------------------------------------------------
-- ฟังก์ชัน RPC
-- ---------------------------------------------------------------------------

-- อีเมลภายในที่ใช้กับ Supabase Auth (ผู้ใช้ล็อกอินด้วย username ไม่ต้องรู้อีเมลนี้)
CREATE OR REPLACE FUNCTION public.auth_email_for(p_username TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE AS $$ SELECT lower(trim(p_username)) || '@etadika.local' $$;

-- สร้างบัญชีใน auth.users (ใช้ภายในเท่านั้น)
CREATE OR REPLACE FUNCTION public._create_auth_user(p_username TEXT, p_password TEXT, p_active BOOLEAN DEFAULT TRUE)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth, extensions AS $$
DECLARE
  v_id UUID := gen_random_uuid();
  v_email TEXT := public.auth_email_for(p_username);
BEGIN
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token, banned_until
  ) VALUES (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    crypt(p_password, gen_salt('bf')), NOW(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb, NOW(), NOW(),
    '', '', '', '', CASE WHEN p_active THEN NULL ELSE 'infinity'::timestamptz END
  );
  INSERT INTO auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  VALUES (gen_random_uuid(), v_id, v_id::text,
          jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', TRUE),
          'email', NOW(), NOW(), NOW());
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public._create_auth_user(TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;

-- ข้อมูลสถานะระบบ/ตราสัญลักษณ์ (เรียกได้ก่อนล็อกอิน)
CREATE OR REPLACE FUNCTION public.get_bootstrap() RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'hasSuperAdmin', EXISTS (SELECT 1 FROM public.users WHERE role = 'super_admin'),
    'hasPasswordAdmin', EXISTS (SELECT 1 FROM public.users WHERE role = 'super_admin'),
    'settings', COALESCE((SELECT value FROM public.system_settings WHERE key = 'general'),
      '{"systemName":"E-TADIKA","systemSubtitle":"ระบบสารสนเทศศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)","agencyName":"สำนักงานการศึกษาเอกชนจังหวัดชายแดนภาคใต้","academicYear":"2569","logoUrl":"/assets/aistudio/image_ac7d958d.png"}'::jsonb),
    'locations', COALESCE((SELECT value FROM public.system_settings WHERE key = 'locations'), '{"provinces":[]}'::jsonb)
  )
$$;

-- แปลง username/อีเมล -> อีเมลสำหรับ Supabase Auth (คืน NULL หากไม่พบ)
CREATE OR REPLACE FUNCTION public.resolve_login_email(p_identifier TEXT) RETURNS TEXT
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.auth_email_for(u.username)
  FROM public.users u
  WHERE u.username IS NOT NULL
    AND (lower(u.username) = lower(trim(p_identifier)) OR lower(u.email) = lower(trim(p_identifier)))
  LIMIT 1
$$;

-- ตั้งค่า Super Admin คนแรก (ทำได้ครั้งเดียว ล็อกเมื่อมี Super Admin แล้ว)
CREATE OR REPLACE FUNCTION public.claim_initial_admin(
  p_username TEXT, p_password TEXT, p_full_name TEXT, p_email TEXT
) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth, extensions AS $$
DECLARE
  v_username TEXT := lower(trim(COALESCE(p_username, '')));
  v_uid UUID;
  v_user_id INTEGER;
  v_name TEXT := COALESCE(NULLIF(trim(p_full_name), ''), 'ผู้ดูแลระบบหลัก (Super Admin)');
BEGIN
  PERFORM pg_advisory_xact_lock(7001);
  IF length(v_username) < 3 OR length(COALESCE(p_password, '')) < 6 THEN
    RAISE EXCEPTION 'ชื่อผู้ใช้งานต้องมีอย่างน้อย 3 ตัวอักษร และรหัสผ่านอย่างน้อย 6 ตัวอักษร' USING ERRCODE = '22023';
  END IF;
  IF v_username !~ '^[a-z0-9._-]+$' THEN
    RAISE EXCEPTION 'ชื่อผู้ใช้งานใช้ได้เฉพาะ a-z 0-9 . _ -' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.users WHERE role = 'super_admin') THEN
    RAISE EXCEPTION 'ระบบได้ตั้งค่าผู้ดูแลระบบหลักแล้ว กรุณาเข้าสู่ระบบตามปกติ' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.users WHERE lower(username) = v_username) THEN
    RAISE EXCEPTION 'ชื่อผู้ใช้งานนี้ถูกใช้งานแล้ว' USING ERRCODE = '23505';
  END IF;

  v_uid := public._create_auth_user(v_username, p_password, TRUE);
  INSERT INTO public.users (uid, username, email, full_name, role, permissions, is_active)
  VALUES (v_uid::text, v_username,
          COALESCE(NULLIF(lower(trim(p_email)), ''), v_username || '@etadika.local'),
          v_name, 'super_admin',
          '["centers","users","documents","news","activities","reports","settings"]'::jsonb, TRUE)
  RETURNING id INTO v_user_id;

  INSERT INTO public.audit_logs (user_id, actor_name, entity_type, entity_id, action, details)
  VALUES (v_user_id, v_name, 'user', v_user_id::text, 'create', 'ตั้งค่าบัญชี Super Admin เริ่มต้น (' || v_username || ')');
END;
$$;

-- บันทึกการเข้าสู่ระบบ + ตรวจสอบสถานะบัญชี (เรียกหลัง signInWithPassword สำเร็จ)
CREATE OR REPLACE FUNCTION public.record_login(p_method TEXT DEFAULT 'password') RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_row public.users;
BEGIN
  SELECT * INTO v_row FROM public.users WHERE uid = auth.uid()::text;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบบัญชีผู้ใช้งานในระบบ' USING ERRCODE = 'P0002';
  END IF;
  IF NOT v_row.is_active THEN
    RAISE EXCEPTION 'บัญชีผู้ใช้งานนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ' USING ERRCODE = '42501';
  END IF;
  UPDATE public.users SET last_login_at = NOW() WHERE id = v_row.id RETURNING * INTO v_row;
  INSERT INTO public.login_logs (user_id, username_or_email, role, method)
  VALUES (v_row.id, COALESCE(v_row.username, v_row.email), v_row.role, COALESCE(p_method, 'password'));
  RETURN to_jsonb(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.record_audit(
  p_entity_type TEXT, p_entity_id TEXT, p_action TEXT, p_details TEXT
) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.my_role() IS NULL THEN RETURN; END IF;
  INSERT INTO public.audit_logs (user_id, actor_name, entity_type, entity_id, action, details)
  VALUES (public.my_user_id(), public.my_name(), p_entity_type, p_entity_id, p_action, p_details);
END;
$$;

-- จัดการผู้ใช้ (super_admin / agency_admin)
CREATE OR REPLACE FUNCTION public.admin_create_user(p_data JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth, extensions AS $$
DECLARE
  v_role TEXT := COALESCE(NULLIF(p_data->>'role', ''), 'user');
  v_username TEXT := lower(trim(COALESCE(p_data->>'username', '')));
  v_password TEXT := COALESCE(p_data->>'password', '');
  v_active BOOLEAN := COALESCE((p_data->>'isActive')::boolean, TRUE);
  v_uid UUID;
  v_row public.users;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'คุณไม่มีสิทธิ์ดำเนินการในส่วนนี้' USING ERRCODE = '42501';
  END IF;
  IF v_role NOT IN ('super_admin', 'agency_admin', 'center_admin', 'user') THEN
    RAISE EXCEPTION 'บทบาทผู้ใช้งานไม่ถูกต้อง' USING ERRCODE = '22023';
  END IF;
  IF v_role = 'super_admin' AND public.my_role() <> 'super_admin' THEN
    RAISE EXCEPTION 'ไม่มีสิทธิ์สร้างบัญชี Super Admin' USING ERRCODE = '42501';
  END IF;
  IF v_username = '' OR trim(COALESCE(p_data->>'email', '')) = '' OR trim(COALESCE(p_data->>'fullName', '')) = '' THEN
    RAISE EXCEPTION 'กรุณาระบุชื่อผู้ใช้งาน อีเมล และชื่อ-นามสกุล' USING ERRCODE = '22023';
  END IF;
  IF v_username !~ '^[a-z0-9._-]+$' THEN
    RAISE EXCEPTION 'ชื่อผู้ใช้งานใช้ได้เฉพาะ a-z 0-9 . _ -' USING ERRCODE = '22023';
  END IF;
  IF length(v_password) < 6 THEN
    RAISE EXCEPTION 'รหัสผ่านต้องมีความยาวอย่างน้อย 6 ตัวอักษร' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.users WHERE lower(username) = v_username) THEN
    RAISE EXCEPTION 'ชื่อผู้ใช้งานนี้ถูกใช้งานแล้ว' USING ERRCODE = '23505';
  END IF;

  v_uid := public._create_auth_user(v_username, v_password, v_active);
  INSERT INTO public.users (uid, username, email, full_name, phone, role, permissions, assigned_center_id, assigned_district, is_active)
  VALUES (
    v_uid::text, v_username, lower(trim(p_data->>'email')), trim(p_data->>'fullName'),
    NULLIF(trim(COALESCE(p_data->>'phone', '')), ''), v_role,
    CASE WHEN jsonb_typeof(p_data->'permissions') = 'array' THEN p_data->'permissions' ELSE '[]'::jsonb END,
    NULLIF(p_data->>'assignedCenterId', '')::integer,
    NULLIF(trim(COALESCE(p_data->>'assignedDistrict', '')), ''),
    v_active
  ) RETURNING * INTO v_row;

  PERFORM public.record_audit('user', v_row.id::text, 'create',
    'เพิ่มผู้ใช้งาน: ' || v_row.full_name || ' (' || v_row.role || ')');
  RETURN to_jsonb(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_user(p_id INTEGER, p_changes JSONB) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth, extensions AS $$
DECLARE
  v_old public.users;
  v_new public.users;
  v_username TEXT;
  v_role TEXT;
  v_pw TEXT := COALESCE(p_changes->>'password', '');
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'คุณไม่มีสิทธิ์ดำเนินการในส่วนนี้' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_old FROM public.users WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบผู้ใช้งาน' USING ERRCODE = 'P0002';
  END IF;
  IF public.my_role() <> 'super_admin' AND v_old.role = 'super_admin' THEN
    RAISE EXCEPTION 'ไม่มีสิทธิ์แก้ไขบัญชี Super Admin' USING ERRCODE = '42501';
  END IF;

  v_role := COALESCE(NULLIF(p_changes->>'role', ''), v_old.role);
  IF v_role NOT IN ('super_admin', 'agency_admin', 'center_admin', 'user') THEN
    RAISE EXCEPTION 'บทบาทผู้ใช้งานไม่ถูกต้อง' USING ERRCODE = '22023';
  END IF;
  IF public.my_role() <> 'super_admin' AND v_role = 'super_admin' THEN
    RAISE EXCEPTION 'ไม่มีสิทธิ์เลื่อนระดับเป็น Super Admin' USING ERRCODE = '42501';
  END IF;

  v_username := lower(trim(COALESCE(NULLIF(p_changes->>'username', ''), v_old.username)));
  IF v_username IS DISTINCT FROM v_old.username THEN
    IF v_username !~ '^[a-z0-9._-]+$' THEN
      RAISE EXCEPTION 'ชื่อผู้ใช้งานใช้ได้เฉพาะ a-z 0-9 . _ -' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (SELECT 1 FROM public.users WHERE lower(username) = v_username AND id <> p_id) THEN
      RAISE EXCEPTION 'ชื่อผู้ใช้งานนี้ถูกใช้งานแล้ว' USING ERRCODE = '23505';
    END IF;
  END IF;

  UPDATE public.users SET
    username = v_username,
    email = COALESCE(NULLIF(lower(trim(p_changes->>'email')), ''), email),
    full_name = COALESCE(NULLIF(trim(p_changes->>'fullName'), ''), full_name),
    phone = CASE WHEN p_changes ? 'phone' THEN NULLIF(trim(COALESCE(p_changes->>'phone', '')), '') ELSE phone END,
    role = v_role,
    permissions = CASE WHEN jsonb_typeof(p_changes->'permissions') = 'array' THEN p_changes->'permissions' ELSE permissions END,
    assigned_center_id = CASE WHEN p_changes ? 'assignedCenterId' THEN NULLIF(p_changes->>'assignedCenterId', '')::integer ELSE assigned_center_id END,
    assigned_district = CASE WHEN p_changes ? 'assignedDistrict' THEN NULLIF(trim(COALESCE(p_changes->>'assignedDistrict', '')), '') ELSE assigned_district END,
    is_active = CASE WHEN p_changes ? 'isActive' THEN (p_changes->>'isActive')::boolean ELSE is_active END
  WHERE id = p_id RETURNING * INTO v_new;

  UPDATE auth.users SET
    email = public.auth_email_for(v_new.username),
    encrypted_password = CASE WHEN length(v_pw) >= 6 THEN crypt(v_pw, gen_salt('bf')) ELSE encrypted_password END,
    banned_until = CASE WHEN v_new.is_active THEN NULL ELSE 'infinity'::timestamptz END,
    updated_at = NOW()
  WHERE id = v_new.uid::uuid;
  UPDATE auth.identities SET
    identity_data = jsonb_set(identity_data, '{email}', to_jsonb(public.auth_email_for(v_new.username))),
    updated_at = NOW()
  WHERE user_id = v_new.uid::uuid AND provider = 'email';

  PERFORM public.record_audit('user', p_id::text, 'update',
    'แก้ไขข้อมูลผู้ใช้งาน: ' || v_new.full_name || ' (สถานะ: ' ||
    CASE WHEN v_new.is_active THEN 'เปิดใช้งาน' ELSE 'ระงับบัญชี' END || ')');
  RETURN to_jsonb(v_new);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_delete_user(p_id INTEGER) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, auth AS $$
DECLARE
  v_old public.users;
BEGIN
  IF public.my_role() IS DISTINCT FROM 'super_admin' THEN
    RAISE EXCEPTION 'คุณไม่มีสิทธิ์ดำเนินการในส่วนนี้' USING ERRCODE = '42501';
  END IF;
  IF p_id = public.my_user_id() THEN
    RAISE EXCEPTION 'ไม่สามารถลบบัญชีของตนเองที่กำลังใช้งานอยู่ได้' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_old FROM public.users WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบบัญชีผู้ใช้งาน' USING ERRCODE = 'P0002';
  END IF;
  DELETE FROM public.users WHERE id = p_id;
  DELETE FROM auth.users WHERE id = v_old.uid::uuid;
  PERFORM public.record_audit('user', p_id::text, 'delete', 'ลบบัญชีผู้ใช้งาน: ' || v_old.full_name);
END;
$$;

-- เอกสาร: ติดดาว / นับการดาวน์โหลด
CREATE OR REPLACE FUNCTION public.toggle_doc_star(p_id INTEGER, p_value BOOLEAN DEFAULT NULL) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_doc public.documents;
BEGIN
  SELECT * INTO v_doc FROM public.documents WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบเอกสาร' USING ERRCODE = 'P0002';
  END IF;
  IF NOT public.can_view_doc(v_doc.center_id, v_doc.visible_to) THEN
    RAISE EXCEPTION 'ไม่มีสิทธิ์เข้าถึงเอกสารนี้' USING ERRCODE = '42501';
  END IF;
  UPDATE public.documents SET is_starred = COALESCE(p_value, NOT is_starred) WHERE id = p_id RETURNING * INTO v_doc;
  RETURN jsonb_build_object('id', v_doc.id, 'isStarred', v_doc.is_starred);
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_doc_downloads(p_id INTEGER) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_doc public.documents;
BEGIN
  SELECT * INTO v_doc FROM public.documents WHERE id = p_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ไม่พบเอกสาร' USING ERRCODE = 'P0002';
  END IF;
  IF NOT public.can_view_doc(v_doc.center_id, v_doc.visible_to) THEN
    RAISE EXCEPTION 'ไม่มีสิทธิ์ดาวน์โหลดเอกสารของศูนย์อื่น' USING ERRCODE = '42501';
  END IF;
  UPDATE public.documents SET downloads = downloads + 1 WHERE id = p_id;
END;
$$;

-- แชท / การแจ้งเตือน: ทำเครื่องหมายอ่านแล้ว
CREATE OR REPLACE FUNCTION public.mark_chat_read(p_center_id INTEGER) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.can_access_chat(p_center_id) THEN
    RAISE EXCEPTION 'ไม่มีสิทธิ์เข้าถึงแชทของศูนย์นี้' USING ERRCODE = '42501';
  END IF;
  UPDATE public.chat_messages SET is_read = TRUE
  WHERE center_id = p_center_id AND is_read = FALSE
    AND sender_role = CASE WHEN public.is_admin() THEN 'center' ELSE 'admin' END;
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_notifications_read(p_ids INTEGER[] DEFAULT NULL) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.my_role() IS NULL THEN RETURN; END IF;
  UPDATE public.notifications SET is_read = TRUE WHERE p_ids IS NULL OR id = ANY (p_ids);
END;
$$;

-- สิทธิ์เรียกใช้ฟังก์ชัน
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_bootstrap()                    TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.resolve_login_email(TEXT)          TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_initial_admin(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_login(TEXT)                 TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_audit(TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_create_user(JSONB)           TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_user(INTEGER, JSONB)  TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(INTEGER)         TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_doc_star(INTEGER, BOOLEAN)  TO authenticated;
GRANT EXECUTE ON FUNCTION public.increment_doc_downloads(INTEGER)   TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_chat_read(INTEGER)            TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_notifications_read(INTEGER[]) TO authenticated;
-- ฟังก์ชันช่วยที่ใช้ใน RLS policy ต้องให้ authenticated เรียกได้
GRANT EXECUTE ON FUNCTION public.my_role(), public.my_user_id(), public.my_center_id(), public.my_district(),
  public.my_name(), public.is_admin(), public.is_staff(), public.district_ok(TEXT),
  public.can_view_doc(INTEGER, TEXT), public.can_access_chat(INTEGER), public.auth_email_for(TEXT)
  TO authenticated;
REVOKE EXECUTE ON FUNCTION public._create_auth_user(TEXT, TEXT, BOOLEAN) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Supabase Storage: documents (ส่วนตัว) / media (สาธารณะ: รูปข่าว/กิจกรรม)
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('documents', 'documents', FALSE, 5242880), ('media', 'media', TRUE, 5242880)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public, file_size_limit = EXCLUDED.file_size_limit;

DROP POLICY IF EXISTS etadika_documents_read   ON storage.objects;
DROP POLICY IF EXISTS etadika_storage_insert   ON storage.objects;
DROP POLICY IF EXISTS etadika_storage_delete   ON storage.objects;

-- อ่านไฟล์ได้เมื่อมีสิทธิ์เห็นแถวเอกสาร/ข่าวที่อ้างถึงไฟล์นั้น (RLS ของตารางทำงานภายใน)
CREATE POLICY etadika_documents_read ON storage.objects FOR SELECT TO authenticated USING (
  bucket_id = 'documents' AND (
    EXISTS (SELECT 1 FROM public.documents d WHERE d.file_path = storage.objects.name)
    OR EXISTS (SELECT 1 FROM public.news n WHERE n.attachment_path = storage.objects.name)
  )
);
CREATE POLICY etadika_storage_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id IN ('documents', 'media') AND public.is_staff());
CREATE POLICY etadika_storage_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id IN ('documents', 'media') AND public.is_staff());

COMMIT;

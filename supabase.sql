-- ============================================================================
-- E-TADIKA : ระบบสารสนเทศศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)
-- PostgreSQL / Supabase SQL Schema & Initial Seed Data
-- วิธีใช้งาน: คัดลอกคำสั่ง SQL ทั้งหมดนี้ไปวางใน Supabase -> SQL Editor แล้วกด Run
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
  password_hash TEXT,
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
  file_content_base64 TEXT,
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
  attachment_base64 TEXT,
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

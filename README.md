# E-TADIKA — ระบบสารสนเทศศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)

เว็บแอปพลิเคชันบริหารจัดการข้อมูลศูนย์ตาดีกา ระบบคลังเอกสาร ข่าวสาร กิจกรรม/โครงการ แชทติดต่อเจ้าหน้าที่ และรายงานสถิติสารสนเทศ รองรับทั้งคอมพิวเตอร์ แท็บเล็ต และสมาร์ทโฟน

## การแสดงผลบน GitHub Pages (Static Web)

ระบบได้รับการปรับแต่งให้สามารถเปิดใช้งานบน **GitHub Pages** ได้โดยอัตโนมัติ (ใช้ `base: './'` และมี `localStorage` fallback เมื่อไม่มี Node.js backend):

1. อัปโหลดโค้ดทั้งหมดขึ้น GitHub Repository (`main` หรือ `master`)
2. ไปที่ **Settings > Pages** บน GitHub Repository ของคุณ
3. ในหัวข้อ **Build and deployment > Source** ให้เลือกเป็น **GitHub Actions** (อย่าเลือก Deploy from a branch เพราะไฟล์ต้นฉบับต้องถูก Build เป็น `dist/` ก่อน)
4. GitHub Actions (`.github/workflows/deploy-pages.yml`) จะ Build โค้ดและ Deploy ให้อัตโนมัติ เมื่อเสร็จสิ้นสามารถเปิดลิงก์ GitHub Pages และกด **ตั้งค่า Super Admin แรกเริ่ม** เพื่อเข้าใช้งานได้ทันที

## โครงสร้างฐานข้อมูล Supabase (PostgreSQL) สำหรับใช้งาน Full-Stack

1. เปิดโปรเจกต์ใน [Supabase](https://supabase.com/)
2. ไปที่ **SQL Editor > New query**
3. คัดลอกคำสั่ง SQL ทั้งหมดจากไฟล์ [`supabase.sql`](./supabase.sql) แล้วกด **Run**
4. ไปที่ **Project Settings > Database > Connection string (URI)** เพื่อคัดลอกค่า `DATABASE_URL`

## การตั้งค่า Environment Variables (สำหรับเซิร์ฟเวอร์ Node.js)

คัดลอก `.env.example` เป็น `.env` (สำหรับการรันบนเครื่อง) หรือนำไปตั้งค่าใน Environment Variables ของผู้ให้บริการโฮสติ้ง:

- `DATABASE_URL` — PostgreSQL Connection String จาก Supabase (หรือใช้ `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` สำหรับ Cloud SQL)
- `SESSION_SECRET` — คีย์สุ่มสำหรับลงนามเซสชันผู้ใช้งาน (อย่างน้อย 16 ตัวอักษร)
- `APP_URL` — URL จริงของเว็บไซต์เมื่อ Deploy แล้ว
- `NODE_ENV` — ตั้งค่าเป็น `production` เมื่อ Deploy

## Deploy จาก GitHub แบบ Full-Stack (พร้อมฐานข้อมูล Supabase)

หากต้องการใช้งานฐานข้อมูลกลางร่วมกันหลายคน (Express + PostgreSQL):

- **Render.com (มีไฟล์ `render.yaml` พร้อมใช้งาน)**: เลือก **New > Blueprint** เชื่อม GitHub Repository แล้วกรอกค่า `DATABASE_URL` จาก Supabase
- **Railway / Fly.io / Google Cloud Run**: เชื่อม GitHub Repository หรือใช้ `Dockerfile` ที่เตรียมไว้ให้ ระบบจะรัน `npm run build` และสตาร์ทด้วย `NODE_ENV=production node server.ts` บนพอร์ต `3000` (หรือ `PORT` ที่แพลตฟอร์มกำหนด)

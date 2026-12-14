# E-TADIKA

**ระบบสารสนเทศศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)**

เว็บแอปพลิเคชันบริหารจัดการข้อมูลศูนย์ตาดีกา ระบบคลังเอกสาร ข่าวสาร กิจกรรม/โครงการ แชทติดต่อเจ้าหน้าที่ และรายงานสถิติสารสนเทศ  
รองรับทั้งคอมพิวเตอร์ แท็บเล็ต และสมาร์ทโฟน

---

## โหมดการใช้งาน

ระบบรองรับ 2 โหมดหลัก:

| โหมด | เหมาะกับ | ฐานข้อมูล | วิธี Deploy |
|------|----------|-----------|-------------|
| **Static (GitHub Pages)** | ทดลองใช้ / เดโม / ผู้ใช้คนเดียว | `localStorage` ในเบราว์เซอร์ | GitHub Pages (ฟรี) |
| **Full-Stack** | ใช้งานจริงหลายคน / หน่วยงาน | **Supabase (PostgreSQL)** | Render / Railway / Fly.io + GitHub |

---

## 1. ใช้งานผ่าน GitHub Pages (Static Mode)

เหมาะสำหรับการทดลองและสาธิต ข้อมูลเก็บในเบราว์เซอร์ของผู้ใช้แต่ละคน

### ขั้นตอน

1. Fork หรืออัปโหลดโค้ดทั้งหมดขึ้น GitHub Repository (branch `main` หรือ `master`)
2. ไปที่ **Settings → Pages**
3. ในส่วน **Build and deployment → Source** เลือก **GitHub Actions**
4. GitHub Actions (`.github/workflows/deploy-pages.yml`) จะ Build และ Deploy ให้อัตโนมัติ
5. เปิดลิงก์ GitHub Pages ที่ได้ แล้วกด **ตั้งค่า Super Admin แรกเริ่ม** เพื่อเริ่มใช้งาน

> **หมายเหตุ:** โหมดนี้ไม่ต้องตั้งค่าฐานข้อมูลหรือ Environment Variables ใดๆ  
> เมื่อเปิดเว็บ ระบบจะลองเรียก API ก่อน ถ้าไม่มีเซิร์ฟเวอร์จะสลับไปใช้ `localStorage` อัตโนมัติ

---

## 2. ใช้งาน Full-Stack กับ Supabase (แนะนำสำหรับใช้งานจริง)

### 2.1 สร้างฐานข้อมูลบน Supabase

1. ไปที่ [supabase.com](https://supabase.com/) สร้างโปรเจกต์ใหม่
2. รอจนโปรเจกต์พร้อม แล้วไปที่ **SQL Editor → New query**
3. คัดลอกคำสั่ง SQL **ทั้งหมด** จากไฟล์ [`supabase.sql`](./supabase.sql) วางแล้วกด **Run**
4. ไปที่ **Project Settings → Database → Connection string**  
   เลือก **URI** แล้วคัดลอกค่า (แทนที่ `[YOUR-PASSWORD]` ด้วยรหัสผ่านที่ตั้งตอนสร้างโปรเจกต์)  
   เก็บไว้เป็น `DATABASE_URL`

### 2.2 Deploy ด้วย Render.com (ง่ายที่สุด + เชื่อม GitHub)

1. ไปที่ [render.com](https://render.com/) สร้างบัญชีและเชื่อม GitHub
2. เลือก **New → Blueprint** แล้วเลือก Repository ของโปรเจกต์นี้ (มีไฟล์ `render.yaml` พร้อม)
3. กรอก Environment Variables:
   - `DATABASE_URL` → ค่าจาก Supabase
   - `APP_URL` → URL ที่ Render จะให้ (หรือใส่ทีหลัง)
   - `SESSION_SECRET` → สร้างด้วย `openssl rand -hex 32`
4. กด Deploy รอจนเสร็จ แล้วเปิดเว็บ → ตั้งค่า Super Admin แรกเริ่ม

### 2.3 Deploy แบบอื่น (Railway / Fly.io / VPS)

```bash
# ติดตั้ง dependencies
npm install

# Build frontend
npm run build

# รันเซิร์ฟเวอร์ (ต้องมี DATABASE_URL และ SESSION_SECRET ใน env)
NODE_ENV=production npm start
```

หรือใช้ Docker:

```bash
docker build -t e-tadika .
docker run -p 3000:3000 \
  -e DATABASE_URL="postgresql://..." \
  -e SESSION_SECRET="your-secret" \
  -e APP_URL="https://your-domain.com" \
  -e NODE_ENV=production \
  e-tadika
```

---

## 3. รันบนเครื่องตัวเอง (Development)

```bash
# 1. คัดลอก env
cp .env.example .env
# แก้ไข DATABASE_URL และ SESSION_SECRET

# 2. ติดตั้ง
npm install

# 3. (ถ้ายังไม่ได้รัน SQL บน Supabase) รัน supabase.sql ใน SQL Editor ของ Supabase

# 4. รัน dev server (Express + Vite HMR)
npm run dev
```

เปิด http://localhost:3000

---

## โครงสร้างหลัก

```
├── server.ts              # Express API (Full-Stack)
├── src/
│   ├── components/        # React UI (Dashboard, Centers, Documents, ...)
│   ├── contexts/          # AuthContext
│   ├── db/                # Drizzle ORM schema + repository
│   ├── lib/
│   │   ├── staticBackend.ts  # localStorage fallback สำหรับ GitHub Pages
│   │   └── firebase*.ts      # Google Sign-In (optional)
│   └── ...
├── supabase.sql           # Schema + seed data สำหรับ Supabase
├── .github/workflows/     # CI + GitHub Pages deploy
└── render.yaml            # Blueprint สำหรับ Render.com
```

---

## Environment Variables ที่สำคัญ

| ตัวแปร | จำเป็น | คำอธิบาย |
|--------|--------|----------|
| `DATABASE_URL` | Full-Stack | Connection string จาก Supabase |
| `SESSION_SECRET` | Full-Stack | คีย์สุ่มสำหรับ session (≥ 16 ตัวอักษร) |
| `APP_URL` | แนะนำ | URL จริงของเว็บ |
| `NODE_ENV` | - | `production` เมื่อ deploy |
| `GEMINI_API_KEY` | ทางเลือก | สำหรับฟีเจอร์ AI |

ดูรายละเอียดใน [`.env.example`](./.env.example)

---

## ฟีเจอร์หลัก

- จัดการข้อมูลศูนย์ตาดีกา (CRUD + นำเข้า Excel)
- คลังเอกสาร (อัปโหลด / ดาวน์โหลด / หมวดหมู่)
- ข่าวสารและกิจกรรม/โครงการ
- แชทติดต่อเจ้าหน้าที่
- รายงานและสถิติ (Recharts)
- ระบบสิทธิ์: Super Admin / Agency Admin / Center Admin / User
- ตั้งค่า Super Admin ครั้งแรกผ่านหน้าเว็บ (ไม่ต้องแก้โค้ด)

---

## ใบอนุญาต

โปรเจกต์นี้จัดทำเพื่อการใช้งานภายในหน่วยงานการศึกษา  
สามารถนำไปปรับใช้และพัฒนาต่อได้ตามความเหมาะสม

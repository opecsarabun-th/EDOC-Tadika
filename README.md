# E-TADIKA — ระบบสารสนเทศศูนย์การศึกษาอิสลามประจำมัสยิด (ตาดีกา)

React + Vite (หน้าเว็บ static) → deploy บน **GitHub Pages** · ฐานข้อมูล/ล็อกอิน/ไฟล์แนบใช้ **Supabase**

ไม่มี backend แยกอีกต่อไป: หน้าเว็บเรียก Supabase โดยตรง (`src/lib/api.ts`) และความปลอดภัยถูกบังคับด้วย Row Level Security ใน `supabase.sql`

## 1) ตั้งค่า Supabase

1. สร้างโปรเจกต์ที่ [supabase.com](https://supabase.com/)
2. **SQL Editor → New query** วางไฟล์ [`supabase.sql`](./supabase.sql) ทั้งหมดแล้วกด **Run** (รันซ้ำได้) — สร้างตาราง, RLS, ฟังก์ชันจัดการผู้ใช้, Storage bucket และข้อมูลตัวอย่าง
3. **Authentication → Sign In / Providers → Email**: ปิด **Allow new users to sign up** (ผู้ใช้ทั้งหมดสร้างโดยผู้ดูแลในระบบ)
4. **Project Settings → API**: คัดลอก `Project URL` และ `anon public key`

## 2) รันบนเครื่อง

```bash
npm install
cp .env.example .env   # ใส่ VITE_SUPABASE_URL และ VITE_SUPABASE_ANON_KEY
npm run dev
```

เปิดหน้าเว็บครั้งแรก → เลือก **ตั้งค่าผู้ดูแลระบบหลัก** เพื่อสร้าง Super Admin คนแรก (ทำได้ครั้งเดียว)

## 3) Deploy ขึ้น GitHub Pages

```bash
git init && git add . && git commit -m "E-TADIKA on Supabase"
git branch -M main
git remote add origin https://github.com/<USERNAME>/<REPO>.git
git push -u origin main
```

ใน GitHub repository:

1. **Settings → Secrets and variables → Actions → New repository secret**: เพิ่ม `VITE_SUPABASE_URL` และ `VITE_SUPABASE_ANON_KEY`
2. **Settings → Pages → Build and deployment → Source: GitHub Actions**
3. push อีกครั้ง (หรือ Actions → Deploy → Run workflow) — เว็บจะอยู่ที่ `https://<USERNAME>.github.io/<REPO>/`

> `anon key` ออกแบบมาให้อยู่ในหน้าเว็บได้ ห้ามใส่ `service_role key` ในโปรเจกต์นี้เด็ดขาด

## สิ่งที่เปลี่ยนจากเวอร์ชัน Express

| เดิม | ใหม่ |
| --- | --- |
| `server.ts` (Express + Drizzle + pg) | `src/lib/api.ts` เรียก Supabase ตรง + RLS/RPC ใน `supabase.sql` |
| ล็อกอินด้วยตาราง `users` + session token / Firebase Google | Supabase Auth (username + รหัสผ่าน) |
| ไฟล์แนบเก็บ base64 ในฐานข้อมูล | Supabase Storage (`documents` ส่วนตัว, `media` สาธารณะ) ไฟล์ละไม่เกิน 5MB |
| Render / Cloud Run | GitHub Pages (`.github/workflows/deploy.yml`) |

- username แปลงเป็นอีเมลภายใน `<username>@etadika.local` เพื่อใช้กับ Supabase Auth (ผู้ใช้ล็อกอินด้วย username หรืออีเมลจริงที่บันทึกไว้ได้ตามเดิม)
- ถ้าย้ายข้อมูลจากฐานข้อมูลเดิม: รหัสผ่านเดิม (hash) ย้ายไม่ได้ ต้องให้ผู้ดูแลตั้งรหัสผ่านใหม่ให้ผู้ใช้แต่ละคน และไฟล์ base64 เดิมต้องอัปโหลดใหม่

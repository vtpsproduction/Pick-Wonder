# 🏓 Pickle Tournament — Hướng dẫn Deploy

## Tổng quan
- **Frontend**: Vite + React → GitHub Pages (miễn phí)
- **Backend**: Supabase (miễn phí) — database + lưu ảnh VĐV + ảnh bằng chứng

---

## BƯỚC 1: Tạo Supabase Project (5 phút)

### 1.1 Đăng ký Supabase
1. Vào https://supabase.com → Sign Up (dùng GitHub account)
2. Click **"New Project"**
3. Đặt tên: `pickle-tournament`
4. Chọn region: **Southeast Asia (Singapore)**
5. Đặt database password (ghi nhớ lại)
6. Click **Create new project** → chờ 1-2 phút

### 1.2 Tạo Database Tables
Vào **SQL Editor** (menu trái) → paste đoạn SQL sau → click **Run**:

```sql
-- Bảng đội thi đấu
CREATE TABLE teams (
  id SERIAL PRIMARY KEY,
  cat TEXT NOT NULL CHECK (cat IN ('nam46', 'mx42')),
  p1_name TEXT NOT NULL,
  p2_name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bảng thông tin VĐV (ảnh + trình đã duyệt)
CREATE TABLE players (
  name TEXT PRIMARY KEY,
  photo_url TEXT,
  rating DECIMAL(3,1),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bảng yêu cầu cập nhật (chờ BTC duyệt)
CREATE TABLE pending_updates (
  id SERIAL PRIMARY KEY,
  team_id INTEGER REFERENCES teams(id),
  p1_name TEXT NOT NULL,
  p1_photo_url TEXT,
  p1_rating DECIMAL(3,1),
  p2_name TEXT NOT NULL,
  p2_photo_url TEXT,
  p2_rating DECIMAL(3,1),
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bảng khiếu nại
CREATE TABLE complaints (
  id SERIAL PRIMARY KEY,
  target_name TEXT NOT NULL,
  team_id INTEGER REFERENCES teams(id),
  team_cat TEXT,
  reason TEXT NOT NULL,
  evidence_urls TEXT[], -- mảng URL ảnh/video bằng chứng
  links TEXT,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'upheld', 'dismissed', 'investigating')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bật Row Level Security
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE pending_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE complaints ENABLE ROW LEVEL SECURITY;

-- Policy: ai cũng đọc được teams + players (công khai)
CREATE POLICY "Public read teams" ON teams FOR SELECT USING (true);
CREATE POLICY "Public read players" ON players FOR SELECT USING (true);

-- Policy: ai cũng gửi được update + complaint (ẩn danh)
CREATE POLICY "Anyone can insert updates" ON pending_updates FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can insert complaints" ON complaints FOR INSERT WITH CHECK (true);

-- Policy: ai cũng đọc pending_updates (để biết status)
CREATE POLICY "Public read updates" ON pending_updates FOR SELECT USING (true);

-- Policy: admin cần service_role key để UPDATE/DELETE (xử lý trong Edge Function)
-- Tạm thời cho phép update từ client (sẽ bảo mật sau)
CREATE POLICY "Allow update all" ON pending_updates FOR UPDATE USING (true);
CREATE POLICY "Allow update complaints" ON complaints FOR UPDATE USING (true);
CREATE POLICY "Allow insert players" ON players FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow update players" ON players FOR UPDATE USING (true);
```

### 1.3 Tạo Storage Bucket (lưu ảnh)
1. Vào **Storage** (menu trái)
2. Click **"New bucket"** → tên: `avatars` → chọn **Public** → Create
3. Click **"New bucket"** → tên: `evidence` → chọn **Public** → Create
4. Vào từng bucket → **Policies** → **New policy** → chọn **Allow full access** cho cả SELECT và INSERT

### 1.4 Nhập danh sách đội
Vào **SQL Editor** → paste đoạn INSERT (file `sql/seed-teams.sql` trong project) → Run

### 1.5 Lấy API Keys
Vào **Settings** → **API**:
- Copy **Project URL** (VD: `https://xxxxx.supabase.co`)
- Copy **anon public key** (dài, bắt đầu bằng `eyJ...`)

---

## BƯỚC 2: Setup Project Local (5 phút)

### 2.1 Cài đặt
```bash
# Clone hoặc copy project này
cd pkl-web

# Cài dependencies
npm install
```

### 2.2 Tạo file .env
```bash
cp .env.example .env
```
Mở `.env` → paste 2 giá trị từ Supabase:
```
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

### 2.3 Chạy thử local
```bash
npm run dev
```
Mở http://localhost:5173 → test thử

---

## BƯỚC 3: Deploy lên GitHub Pages (5 phút)

### 3.1 Tạo GitHub Repo
1. Vào GitHub → **New Repository**
2. Tên: `pickle-tournament`
3. Public → Create

### 3.2 Push code
```bash
git init
git add .
git commit -m "first commit"
git branch -M main
git remote add origin https://github.com/TEN_BAN/pickle-tournament.git
git push -u origin main
```

### 3.3 Setup GitHub Pages
1. Vào repo → **Settings** → **Pages**
2. Source: chọn **GitHub Actions**
3. Code đã có file `.github/workflows/deploy.yml` → tự build + deploy

### 3.4 Thêm Secrets (API keys)
1. Vào repo → **Settings** → **Secrets and variables** → **Actions**
2. Click **New repository secret**:
   - Name: `VITE_SUPABASE_URL` → Value: URL Supabase
   - Name: `VITE_SUPABASE_ANON_KEY` → Value: anon key

### 3.5 Trigger Deploy
Push bất kỳ commit nào → GitHub Actions tự build → deploy lên:
```
https://TEN_BAN.github.io/pickle-tournament/
```

---

## XONG! 🎉

Gửi link cho VĐV → họ vào cập nhật ảnh + trình → BTC vào duyệt.

### Link quan trọng:
- **VĐV**: `https://TEN_BAN.github.io/pickle-tournament/`
- **Admin BTC**: vào trang đó → tab BTC → mật khẩu: `pickle2026`

---

## Cấu trúc Project

```
pkl-web/
├── public/
├── src/
│   ├── data/teams.js          ← Danh sách đội + hằng số
│   ├── lib/supabase.js        ← Supabase client
│   ├── hooks/useSupabase.js   ← Hooks đọc/ghi database
│   ├── components/
│   │   ├── Avatar.jsx         ← Avatar VĐV
│   │   └── Header.jsx         ← Header + navigation
│   ├── views/
│   │   ├── PlayerList.jsx     ← Danh sách VĐV
│   │   ├── UpdateProfile.jsx  ← Cập nhật ảnh + trình
│   │   ├── ComplaintForm.jsx  ← Khiếu nại ẩn danh
│   │   └── AdminPanel.jsx     ← Trang BTC
│   ├── App.jsx                ← Main app
│   └── main.jsx               ← Entry point
├── sql/
│   └── seed-teams.sql         ← SQL nhập danh sách đội
├── .env.example
├── .github/workflows/deploy.yml
├── index.html
├── package.json
└── vite.config.js
```

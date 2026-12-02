# Sistem E-Ticketing Operasional & Analitik Kunjungan — RSIA Qurrata A'yun Samarinda

Aplikasi berbasis web untuk manajemen tiket operasional fasilitas rumah sakit, pemantauan kinerja SLA, notifikasi otomatis Telegram, serta analitik prediksi kunjungan rawat jalan (**Scientific Method**) yang dikembangkan sebagai **Capstone Project 2026** untuk mitra **RSIA Qurrata A'yun Samarinda**.

---

## Fitur Utama

### 1. Manajemen Tiket & Alur Kerja Berjenjang (E-Ticketing)
- Mendukung dua jenis tiket: **Laporan Masalah (`LAPORAN`)** dan **Penugasan (`TUGAS`)**, termasuk relasi hierarki induk dan sub-tugas (`parentTicket` / `childTickets`).
- Prioritas tiket (`LOW`, `MEDIUM`, `HIGH`), batas waktu (*deadline*), lampiran foto instruksi, foto bukti penyelesaian, catatan revisi, serta eskalasi berjenjang.
- Siklus status tiket:
  `MENUNGGU_TRIASE` → `DIPROSES` → `MENUNGGU_VALIDASI` → `SELESAI` / `HOLD_ESKALASI` / `DITOLAK`.

### 2. Kontrol Akses Berbasis Peran (RBAC) & Isolasi Data
- **6 Peran Pengguna**: `ADMIN`, `DIREKTUR`, `KADIV`, `KOORDINATOR`, `STAF`, dan `PENGUJI`.
- Isolasi data divisi untuk Kepala Divisi serta pemisahan wewenang (*Segregation of Duties*) agar pelaksana tugas tidak memvalidasi pekerjaannya sendiri.
- Bebas data Rekam Medis Elektronik (RME) pada seluruh alur e-ticketing, notifikasi, dan laporan SLA.

### 3. Penjadwalan Otomatis (Cron Job) & Notifikasi Telegram
- Scheduler `node-cron` memeriksa tiket aktif secara berkala untuk mendeteksi tiket **mendekati tenggat** (`DEADLINE_SOON`) dan **melewati tenggat** (`OVERDUE`).
- Integrasi **Telegram Bot** dengan penautan akun berbasis token sekali pakai (`TelegramLinkToken`).
- Pencegahan spam notifikasi melalui `dedupeKey`, pencatatan penuh di `NotificationLog`, serta mekanisme *retry* otomatis maupun manual melalui halaman **Monitoring Notifikasi**.

### 4. Rekapitulasi Kinerja SLA & Ekspor Laporan
- Perhitungan persentase capaian SLA tepat waktu vs. terlambat per divisi dan rentang tanggal.
- Ekspor laporan resmi ke format **PDF** (`pdfkit`) dan **Excel / XLSX** (`exceljs`).

### 5. Analitik Prediksi Kunjungan Rawat Jalan (Scientific Method)
- Pipeline *time-series forecasting* Python menggunakan **HistGradientBoostingRegressor** dan **Negative Binomial GLM** (horizon 7 hari, validasi *rolling-origin* 5-fold, fitur kalender & hari libur nasional/Hijriah) untuk memproyeksikan beban kunjungan multi-poliklinik rawat jalan.
- Halaman **Analisis Kunjungan** (`/analisis-kunjungan`) khusus untuk **Direktur** dan **Kepala Divisi Pelayanan Medis & Keperawatan**.
- **Panel Pengujian UAT Scientific Method 6 Tab** (`/dashboard-penguji`) khusus peran **Penguji**.

### 6. Administrasi Sistem, SOP & Audit Log
- Pengelolaan akun pegawai, reset password, konfigurasi jadwal cron/pengingat SLA & health check bot Telegram secara dinamis, dokumen SOP (`DokumenSop`), serta rekam jejak aktivitas (`AuditLog`).

---

## Tech Stack

| Layer | Teknologi |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS 4, React Router 7, Axios, Recharts, Lucide React |
| **Backend** | Node.js, Express 4, Prisma ORM 5, JWT, bcryptjs, node-cron, node-telegram-bot-api, PDFKit, ExcelJS |
| **Database** | PostgreSQL |
| **Scientific Method** | Python 3.11+, pandas, numpy, scipy, statsmodels, scikit-learn, joblib, matplotlib, seaborn, hijri-converter |

---

## Struktur Direktori

```text
Capstone-Project/
├── Backend/                    # REST API Express, Prisma ORM, Telegram Bot & Cron Scheduler
│   ├── config/                 # Konfigurasi notifikasi & sistem
│   ├── controllers/            # Logika endpoint auth, tiket, SLA, notifikasi, SM & UAT
│   ├── jobs/                   # Penjadwalan pengecekan deadline (node-cron)
│   ├── middlewares/            # Autentikasi JWT & otorisasi RBAC
│   ├── prisma/                 # Schema database & migrasi PostgreSQL
│   ├── routes/                 # Definisi rute API (/api/*)
│   ├── services/               # Layanan bot Telegram, SLA & pengiriman notifikasi
│   ├── tests/                  # Automated tests (unit, RBAC, SLA, notifikasi, E2E)
│   ├── index.js                # Entry point server backend
│   └── seed.js                 # Seeder divisi & 7 akun default
├── Frontend/                   # Aplikasi SPA React + TypeScript + Vite
│   ├── public/                 # Aset publik
│   └── src/
│       ├── components/         # Layout, Sidebar, Topbar, NotificationBell, dll.
│       ├── pages/              # Halaman per peran (Admin, Direktur, Kadiv, Koordinator, Staf, Penguji)
│       ├── services/           # Konfigurasi Axios API client
│       └── utils/              # Helper autentikasi & penyimpanan sesi
├── scientific-method/          # Pipeline analitik & prediksi kunjungan rawat jalan (Python)
│   ├── config.py               # Konfigurasi path, split waktu, horizon & konstanta
│   ├── data/                   # raw/, interim/, processed/ (diamankan via .gitignore)
│   ├── models/                 # Model terlatih (diamankan via .gitignore)
│   ├── outputs/                # dashboard/, figures/, tables/
│   ├── scripts/                # Skrip 01_data_understanding.py s.d. 07_export_dashboard.py
│   ├── tests/                  # Uji integritas pipeline (test_pipeline_integrity.py)
│   └── requirements.txt        # Dependensi Python
├── testing-report/             # Dokumentasi hasil pengujian UAT, test cases & laporan bug
└── start-database.bat          # Helper untuk menyalakan layanan PostgreSQL di Windows
```

---

## Prasyarat

- **Node.js** v18+ (disarankan v20 / v22 LTS) dan **npm**
- **PostgreSQL** (lokal atau server)
- **Python 3.11+** *(opsional, hanya diperlukan jika menjalankan pipeline `scientific-method`)*

---

## Instalasi & Menjalankan Proyek

### 1. Clone Repository

```bash
git clone https://github.com/Luna-git86/Capstone-Project.git
cd Capstone-Project
```

### 2. Jalankan Database PostgreSQL

Pastikan layanan PostgreSQL sudah aktif dan buat database baru (misalnya `rsia_ticketing`).
- Di Windows, Anda dapat menjalankan `start-database.bat` (klik kanan → *Run as administrator* jika diperlukan).

### 3. Konfigurasi & Jalankan Backend

```bash
cd Backend
npm install
```

Buat file `.env` di dalam folder `Backend/` dengan isi contoh berikut:

```env
# Database PostgreSQL
DATABASE_URL="postgresql://postgres:password_anda@localhost:5432/rsia_ticketing?schema=public"

# Server & Autentikasi
PORT=3000
JWT_SECRET="ganti_dengan_secret_key_yang_kuat"
CORS_ORIGINS="http://localhost:5173,http://127.0.0.1:5173"

# Integrasi Bot Telegram (opsional saat pengembangan lokal)
TELEGRAM_ENABLED=false
TELEGRAM_BOT_TOKEN=""
TELEGRAM_BOT_USERNAME=""
NOTIFY_TASK_ASSIGNED_ENABLED=true

# Penjadwalan Pengingat SLA
SLA_CRON_SCHEDULE="*/15 * * * *"
SLA_REMINDER_HOURS=24
SLA_TIME_ZONE="Asia/Makassar"

# Scientific Method (opsional)
SM_HASH_SALT="ganti_dengan_salt_rahasia_lokal"
```

Jalankan migrasi database, generate Prisma Client, dan isi data awal (*seeding*):

```bash
npx prisma migrate dev
npx prisma generate
npx prisma db seed
```

Jalankan server Backend:

```bash
node index.js
```

Server Backend akan berjalan di `http://localhost:3000` (sekaligus menyalakan *deadline scheduler* dan bot Telegram jika `TELEGRAM_ENABLED=true`).

### 4. Konfigurasi & Jalankan Frontend

Buka terminal baru dari folder root proyek:

```bash
cd Frontend
npm install
```

*(Opsional)* Jika alamat API Backend berbeda dari default `http://localhost:3000/api`, buat file `Frontend/.env`:

```env
VITE_API_URL="http://localhost:3000/api"
```

Jalankan server pengembangan Frontend:

```bash
npm run dev
```

Aplikasi Frontend dapat diakses di `http://localhost:5173`.

---

## Akun Default (Hasil Seeding)

Setelah menjalankan `npx prisma db seed` (`Backend/seed.js`), tersedia **6 divisi** dan **7 akun default** dengan password yang sama: **`password123`**.

| Peran (`Role`) | Nama Akun | Email | No. HP | Divisi |
|---|---|---|---|---|
| `ADMIN` | Admin Sistem IT | `admin@rsia.com` | `081100000001` | Divisi IT & SIMRS |
| `DIREKTUR` | dr. Direktur RSIA | `direktur@rsia.com` | `081100000002` | — |
| `KADIV` | Kepala Divisi Umum & IT | `kadiv@rsia.com` | `081100000003` | Divisi IT & SIMRS |
| `KADIV` | Kepala Divisi Pelayanan Medis | `kadiv.medis@rsia.com` | `081100000007` | Divisi Pelayanan Medis & Keperawatan |
| `KOORDINATOR` | Koordinator Lapangan IT | `koordinator@rsia.com` | `081100000004` | Divisi IT & SIMRS |
| `STAF` | Staf Teknis Pelaksana | `staf@rsia.com` | `081100000005` | Divisi IT & SIMRS |
| `PENGUJI` | Penguji UAT RSIA / POLNES | `penguji@rsia.com` | `081100000006` | — |

---

## Ringkasan Endpoint API

| Prefix | Fungsi Utama |
|---|---|
| `/api/auth` | Login JWT, daftar divisi, manajemen user & reset password (Admin), penautan Telegram, audit log |
| `/api/tickets` | CRUD tiket, triase, perubahan status, pengajuan bukti selesai, evaluasi/revisi, eskalasi, SOP |
| `/api/laporan-sla` | Rekapitulasi SLA per divisi & periode, ekspor Excel (`/export/excel`) dan PDF (`/export/pdf`) |
| `/api/notifications` | Notifikasi pengguna, log pengiriman notifikasi, retry tunggal & massal |
| `/api/config` | Konfigurasi dinamis scheduler/SLA, status bot Telegram, ringkasan penerima, log konfigurasi |
| `/api/sm` | Penyajian data JSON analitik prediksi kunjungan untuk dashboard |
| `/api/uat-sm` | Status, eksekusi tahap, data tab, dan visualisasi untuk panel pengujian UAT Scientific Method |

---

## Menjalankan Pipeline Scientific Method (Python)

> **Catatan Privasi:** Dataset mentah SIMRS (`.xlsx`, `.csv`), model terlatih (`.pkl`, `.joblib`), dan artefak keluaran lokal diabaikan melalui `.gitignore` untuk melindungi privasi data rumah sakit.

1. Siapkan *virtual environment* Python dan instal dependensi:
   ```bash
   cd scientific-method
   python -m venv .venv
   # Windows (PowerShell):
   .venv\Scripts\Activate.ps1
   # Linux/macOS:
   # source .venv/bin/activate
   pip install -r requirements.txt
   ```
2. Letakkan file data mentah (`rawat_jalan_2023.xlsx` s.d. `rawat_jalan_2026.xlsx`) di `scientific-method/data/raw/` dan atur variabel lingkungan `SM_HASH_SALT` untuk hashing anonimisasi No. RM.
3. Jalankan skrip pipeline secara berurutan:
   ```bash
   python scripts/01_data_understanding.py
   python scripts/02_preprocessing.py
   python scripts/03_feature_engineering.py
   python scripts/04_modeling.py
   python scripts/05_evaluation.py
   python scripts/06_visualization.py
   python scripts/07_export_dashboard.py
   ```

---

## Pengujian (Testing)

### Backend Automated Tests
```bash
cd Backend
npm test
```
Menjalankan seluruh rangkaian pengujian di `Backend/tests/` (Cron Scheduler, Telegram Bot, Laporan SLA, RBAC & Isolasi Data, Log Notifikasi, Konfigurasi Admin, Scientific Method, UAT, dan integrasi E2E).

### Frontend Build & Lint
```bash
cd Frontend
npm run lint
npm run build
```

### Uji Integritas Scientific Method
```bash
cd scientific-method
python -m unittest tests/test_pipeline_integrity.py
```

Laporan lengkap pengujian UAT dan daftar *test cases* tersedia di folder `testing-report/` (`TESTING_SUMMARY.md`, `TEST_CASES.md`, `TEST_EVIDENCE.md`, `INTEGRATION_TESTING.md`, `MANUAL_TESTING_GUIDE.md`, `BUG_REPORT.md`).

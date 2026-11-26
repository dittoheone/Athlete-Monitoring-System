# Panduan Deployment Athlete Monitoring System (AMS) di CasaOS

Panduan resmi instalasi **Athlete Monitoring System (AMS)** pada **CasaOS** menggunakan Docker & Docker Compose.

---

## 🏗️ Arsitektur Sistem Baru (Unified Single-App)

Untuk performa terbaik dan integrasi mulus di CasaOS tanpa membingungkan, sistem kini menggunakan arsitektur **Unified Single-App**:

1. **`ams-app` (Port `8080` -> internal `5000`)**:
   - Menyatukan **Frontend (React UI)** dan **Backend (Node.js API)** ke dalam satu kontainer tunggal.
   - Tidak lagi memerlukan kontainer Nginx terpisah, sehingga menghemat pemakaian RAM CasaOS hingga 50%.
   - Semua rute React Router dan endpoint `/api` dilayani langsung tanpa masalah CORS.
   - Healthcheck native Node.js yang 100% stabil (status selalu `healthy`).

2. **`ams-postgres` (Database PostgreSQL 15)**:
   - Database persisten dengan volume `ams_postgres_data` agar data atlet tidak hilang saat restart.
   - Healthcheck resmi `pg_isready -U postgres` dengan *grace period* 15 detik saat inisialisasi.

> **Di Dashboard CasaOS:** Aplikasi muncul sebagai **1 kartu aplikasi utama** bernama **Athlete Monitoring System**, dan hanya terdiri dari 2 tab konfigurasi (`app` dan `postgres`). Semua isian (*Environment Variables*) sudah terisi otomatis secara default!

---

## 🚀 Cara Instalasi / Menerapkan Perbaikan di CasaOS

### Jika Sebelumnya Sudah Menginstall dan Muncul Status "Unhealthy":

Lakukan langkah perbaikan ini di **Terminal CasaOS**:

```bash
# 1. Masuk ke folder proyek AMS di CasaOS
cd /DATA/AppData/Athlete-Monitoring-System-2

# 2. Tarik update terbaru
git pull

# 3. Matikan kontainer lama & bersihkan
docker compose down

# 4. Build ulang sistem baru
docker compose up -d --build
```

Setelah sekitar 15–20 detik, jalankan `docker ps` untuk memastikan kedua kontainer berstatus **`healthy`**:
- `ams-app`: `healthy`
- `ams-postgres`: `healthy`

---

### Jika Menggunakan CasaOS Web UI (Custom App / Import):

1. Di Dashboard CasaOS, hapus (*uninstall*) instance AMS yang lama jika ada.
2. Klik tombol **`+`** -> **"Install a customized app"**.
3. Klik ikon **`Import`** di pojok kanan atas pop-up.
4. Salin (*copy*) seluruh isi file `docker-compose.yml` terbaru dari repository ini, lalu tempel (*paste*) dan klik **Submit**.
5. Semua kolom (*Environment Variables*) kini **SUDAH TERISI OTOMATIS** dengan nilai default yang valid (tidak ada lagi yang kosong).
6. Klik **Install**.

---

## 🌐 Akses Web & Akun Default

Buka browser di laptop atau HP Anda:
```
http://<IP-CASAOS-ANDA>:8080
```
*(Contoh: `http://192.168.1.100:8080`)*

### Akun Login Awal:
| Role | Email | Password Default |
| :--- | :--- | :--- |
| **Admin** | `admin@test.com` | `password123` |
| **Tim Medis** | `medis@test.com` | `password123` |
| **Pelatih / Coach** | `pelatih@test.com` | `password123` |

---

## 🛠️ Perawatan & Maintenance

### Melihat Log di CasaOS
- Di CasaOS UI: Klik titik tiga `...` pada aplikasi -> **Settings** -> tab **Logs**.
- Di Terminal:
  ```bash
  # Log Aplikasi (Web & API)
  docker logs -f ams-app

  # Log Database
  docker logs -f ams-postgres
  ```

### Backup Database
```bash
docker exec -t ams-postgres pg_dump -U postgres athlete_monitoring > /DATA/AppData/ams_backup_$(date +%F).sql
```

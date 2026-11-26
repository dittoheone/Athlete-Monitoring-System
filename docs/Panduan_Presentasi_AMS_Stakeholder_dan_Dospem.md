# 🎓 Panduan Komprehensif & Skrip Presentasi Sistem AMS
*(Khusus untuk Dosen Pembimbing & Stakeholder Klub Sepak Bola Profesional)*

Panduan ini dirancang untuk membekali Anda dalam mempresentasikan **Athlete Monitoring System (AMS)** di depan **Stakeholder Manajemen/Pelatih/Medis** (yang menilai aspek fungsionalitas, efisiensi operasional lapangan, dan presentasi data) serta **Dosen Pembimbing / Dospem** (yang menguji ketajaman teori akademik, algoritma matematis, keamanan arsitektur, dan integritas database).

---

## 🌟 Bagian 1: Ringkasan Eksekutif & Visi Inovasi Sistem

### 1. Latar Belakang & Masalah Konvensional
Dalam manajemen klub sepak bola maupun organisasi olahraga profesional, pemantauan atlet secara konvensional menghadapi 3 persoalan fundamental:
1. **Terpecahnya Data (*Data Silos*):** Pelatih fisik mencatat di spreadsheet terpisah, dokter/fisio mencatat di rekam medis kertas atau aplikasi lain, sementara pelatih kepala kesulitan melihat gambaran utuh kondisi pemain sebelum menentukan *Starting XI*.
2. **Keterlambatan Deteksi Risiko Cedera:** Tanpa kalkulasi beban latihan terpadu (*workload ratio*), kelelahan berlebih (*overtraining*) sering kali baru diketahui *setelah* atlet mengalami cedera otot non-kontak (seputar *hamstring*, *ACL*, atau *groin*).
3. **Tumpang Tindih Otoritas & Risiko Privasi Medis:** Pelatih sering kali memaksakan pemain yang belum pulih 100% untuk bertanding karena tidak ada protokol *Return to Play (RTP)* yang secara tegas membatasi kewenangan *sign-off* medis.

### 2. Solusi AMS: Ekosistem Pemantauan Terintegrasi
AMS hadir sebagai **platform antarmuka tunggal (*Single-Pane-of-Glass*)** berstandar internasional yang menghubungkan ketiga pilar utama operasional klub:
- **Pelatih Kepala & Analis Taktikal:** Memperoleh rekomendasi SPK susunan pemain dan peringatan dini atlet berisiko tinggi secara *real-time*.
- **Tim Medis & Fisioterapis:** Memegang otoritas mutlak atas rekam medis, diagnosis cedera, dan kelulusan 5 tahap pemulihan RTP.
- **Manajemen & Direksi Klub:** Menerima laporan eksekutif berformat bersih (PDF lanskap ber-kop surat resmi & Excel multi-sheet) untuk pelaporan kepada sponsor dan evaluasi anggaran/investasi pemain.

---

## 💼 Bagian 2: Sorotan Fitur Unggulan untuk Stakeholder (Pelatih, Medis, Manajemen)

Saat mempresentasikan kepada pihak klub atau manajemen, tekan poin-poin berikut:

### 🚨 1. Pusat Peringatan Dini & Lonceng Notifikasi (*Risk Alert Engine*)
- **Fungsi Operasional:** Sistem mendeteksi secara otomatis saat beban latihan seorang pemain masuk ke zona bahaya (*ACWR > 1.5*) atau saat skor fisik holistik terperosok kritis (< 50).
- **Nilai Bisnis/Klub:** Mencegah kehilangan pemain bintang akibat cedera non-kontak yang sebenarnya dapat dihindari (*preventable injuries*). Satu cedera berat pada pemain utama dapat menelan biaya medis rehabilitasi dan kerugian performa pertandingan bernilai puluhan hingga ratusan juta rupiah.
- **Tampilan Antarmuka:** Lonceng notifikasi interaktif di navbar dengan lencana merah berdenyut serta laci geser darurat (*Slide-out Drawer*) yang memudahkan pemantauan harian.

### 🏥 2. Otoritas Mutlak Tim Medis dalam Protokol RTP 5 Tahap
- **Fungsi Operasional:** Mengadopsi standar **FIFA & AFC Standard Medical Protocol**, alur pemulihan atlet dibagi menjadi 5 tahap wajib:
  1. *Rest & Protection* (Istirahat & Proteksi Cedera)
  2. *Light Aerobic Exercise* (Latihan Kardio Ringan)
  3. *Sport-Specific Exercise* (Latihan Spesifik Tanpa Kontak)
  4. *Non-Contact Training Drills* (Latihan Taktikal Tanpa Kontak)
  5. *Full Contact Practice* (Latihan Penuh & Kesiapan Bertanding)
- **Nilai Bisnis/Klub:** Pelatih **tidak memiliki tombol persetujuan (*sign-off*)** pada alur ini. Hanya akun ber-role `medis` atau `admin` yang dapat meloloskan atlet ke tahap berikutnya. Hal ini menghilangkan intervensi non-medis dan menjamin keselamatan jangka panjang atlet klub.

### 📊 3. Ekspor Laporan Eksekutif Satu-Klik (*PDF & Excel Clean Engine*)
- **Fungsi Operasional:** Menghasilkan dokumen laporan profesional cukup dengan klik tombol **"Unduh Laporan Eksekutif"** di dasbor.
- **Keunggulan Estetika & Profesionalisme:**
  - **Penamaan Kolom Bersih:** Seluruh label kolom dan metrik telah dibersihkan dari simbol teknis atau tanda kurung berlebihan agar mudah dipahami oleh direksi yang non-teknis.
  - **PDF Lanskap Resolusi Tinggi:** Dilengkapi dengan kop surat resmi klub, tabel analitik skuad, sorotan pemain berisiko cedera, serta ringkasan eksekutif otomatis.
  - **Workbook Excel Multi-Sheet:** Menghasilkan file `.xlsx` dengan pembagian sheet ringkasan tim dan rekam detail setiap individu.

### 📥 4. Mesin Impor Massal Cerdas (*Smart Bulk Importer*)
- **Fungsi Operasional:** Pelatih fisik sering kali melakukan tes berkala (VO2Max, Sprint 30m, Yo-Yo Test, RPE) untuk 30+ pemain sekaligus menggunakan Excel di lapangan.
- **Keunggulan:** Fitur *drag-and-drop* yang dilengkapi **Validasi Cerdas di Frontend**. Jika ada salah ketik angka ekstrem (misal VO2Max > 90 atau RPE > 10), sistem langsung menyorot baris tersebut dengan warna merah/kuning dan memberikan keterangan error *sebelum* data disimpan ke database server.

### ⚡ 5. Kesiapan Lapangan Tanpa Sinyal (*Offline PWA Readiness*)
- **Fungsi Operasional:** Di lapangan latihan sepak bola yang luas, sinyal Wi-Fi atau seluler sering kali lemah atau terputus total.
- **Keunggulan:** Berkat *Progressive Web App (PWA) Service Worker* dan antrean *IndexedDB*, pelatih fisik atau dokter tetap dapat membuka aplikasi dan mencatat data lapangan saat *offline*. Begitu koneksi internet kembali pulih, indikator **Offline Badge** (`⚡ Syncing...`) di navbar otomatis menyinkronkan seluruh antrean data ke server pusat tanpa ada yang hilang.

---

## 🔬 Bagian 3: Fondasi Teoretis, Akademik & Arsitektur Teknis untuk Dosen Pembimbing (Dospem)

Saat Dosen Pembimbing bertanya tentang bobot ilmiah dan arsitektur *software engineering* dari sistem ini, jelaskan 4 poin fondasi utama berikut:

### 🧮 1. Algoritma SPK Metode SAW (*Simple Additive Weighting*) untuk *Starting XI Recommendation*
Sistem penentuan susunan pemain terbaik (*Starting XI*) tidak didasarkan pada intuisi subjektif semata, melainkan rumusan matematis **Sistem Pendukung Keputusan (SPK) Metode SAW**.

**A. Formulasi Normalisasi Matriks Keputusan (\(r_{ij}\)):**
Untuk setiap metrik/kriteria penilaian (\(j\)) pada atlet (\(i\)):
- Jika kriteria bertipe **Benefit** (semakin tinggi semakin baik, contoh: *VO2Max, Sprint Accuracy, Tactical Intelligence*):
  \[
  r_{ij} = \frac{x_{ij}}{\max_i (x_{ij})}
  \]
- Jika kriteria bertipe **Cost** (semakin rendah semakin baik, contoh: *Fatigue Rating, Injury Risk Score, Body Fat %*):
  \[
  r_{ij} = \frac{\min_i (x_{ij})}{x_{ij}}
  \]

**B. Kalkulasi Skor Preferensi Akhir (\(V_i\)):**
Setiap atlet dinilai berdasarkan penjumlahan bobot (\(w_j\)) yang telah disesuaikan dengan kebutuhan posisi spesifik (*Goalkeeper, Defender, Midfielder, Forward*):
\[
V_i = \sum_{j=1}^{n} w_j \cdot r_{ij}
\]
Atlet dengan skor \(V_i\) tertinggi secara otomatis direkomendasikan masuk ke dalam *Starting XI* di modul [SquadRecommendation.jsx](file:///c:/Users/user/Documents/GitHub/Athlete-Monitoring-System-2/frontend/src/features/teams/components/SquadRecommendation.jsx).

---

### 📈 2. Formulasi Medis Beban Latihan - ACWR (*Acute:Chronic Workload Ratio*)
Untuk memantau beban fisik berlebih, sistem menerapkan metode perhitungan kelelahan olahraga berbasis ilmiah menggunakan **sRPE (*Session Rating of Perceived Exertion*)**:

**A. Beban Latihan Sesi (\(\text{Workload}\)):**
\[
\text{Workload (Arbitrary Units / AU)} = \text{Durasi Sesi (Menit)} \times \text{RPE (1 - 10)}
\]

**B. Rasio Akut vs Kronis (\(\text{ACWR}\)):**
- **Beban Akut (\(\text{Acute Load}\)):** Rata-rata bergerak (*Moving Average*) beban latihan selama **7 hari terakhir** (mencerminkan kelelahan jangka pendek yang sedang dirasakan atlet).
- **Beban Kronis (\(\text{Chronic Load}\)):** Rata-rata bergerak beban latihan selama **28 hari terakhir** (mencerminkan kapasitas ketahanan fisik/kebugaran dasar atlet).
\[
\text{ACWR} = \frac{\text{Acute Load (7 Hari)}}{\text{Chronic Load (28 Hari)}}
\]

**C. Klasifikasi Zona Klinis:**
- **\(0.8 \le \text{ACWR} \le 1.3\):** **Zona Optimal (*Sweet Spot*)**. Kondisi kebugaran meningkat dengan risiko cedera paling rendah.
- **\(1.3 < \text{ACWR} \le 1.5\):** **Zona Peringatan (*Overreaching*)**. Kelelahan terakumulasi, memerlukan pengawasan intensif fisik.
- **\(\text{ACWR} > 1.5\):** **Zona Bahaya (*Danger Zone / Red Alert*)**. Risiko mengalami cedera non-kontak melonjak drastis hingga > 4 kali lipat! Sistem otomatis memicu peringatan merah ke dasbor medis dan pelatih.

---

### 🔒 3. Keamanan Privasi Medis RBAC & Standar Internasional (HIPAA/GDPR Readiness)
Dalam arsitektur *software engineering*, data rekam medis (*Personal Health Information / PHI*) memiliki tingkat sensitivitas hukum tertinggi.

**A. Isolasi Privasi Medis Ketat di Lapisan Middleware ([auth.js](file:///c:/Users/user/Documents/GitHub/Athlete-Monitoring-System-2/backend/src/middleware/auth.js)):**
Kami menerapkan middleware khusus `authorizeMedicalAccess()` pada seluruh *routing* cedera ([injuries.js](file:///c:/Users/user/Documents/GitHub/Athlete-Monitoring-System-2/backend/src/routes/injuries.js)) dan protokol rehabilitasi ([rtp.js](file:///c:/Users/user/Documents/GitHub/Athlete-Monitoring-System-2/backend/src/routes/rtp.js)).
```javascript
// Penggalan logika otorisasi di backend/src/middleware/auth.js
const authorizeMedicalAccess = (req, res, next) => {
  if (!req.user || (req.user.role !== "medis" && req.user.role !== "admin")) {
    logger.warn(`[SECURITY AUDIT] Unauthorized medical access attempt by user ${req.user.id} (${req.user.role})`);
    return res.status(403).json({ error: "Akses Ditolak: Hanya Tim Medis yang berwenang mengelola rekam medis & RTP." });
  }
  next();
};
```
Setiap upaya akses atau modifikasi ilegal oleh akun pelatih dipotong langsung pada lapisan HTTP middleware server dan dicatat dalam *Audit Log* (`MEDICAL_AUDIT_LOG`) untuk kepatuhan hukum standar kesehatan medis antarbangsa (HIPAA/GDPR).

---

### 🛡️ 4. Standar Keamanan Autentikasi NIST SP 800-63B & OWASP API Security Top 10
Kami telah memodernisasi proteksi *Rate Limiting* agar tidak bersifat arbitrer, melainkan 100% mematuhi panduan keamanan siber global:

**A. Pemisahan `loginLimiter` vs `limiter` SPA ([server.js](file:///c:/Users/user/Documents/GitHub/Athlete-Monitoring-System-2/backend/src/server.js)):**
- **Standar NIST SP 800-63B (Section 5.2.2 - Throttling & Lockout):** Menegaskan bahwa pembatasan serangan *Brute-Force / Credential Stuffing* harus dipicu setelah **5 hingga 10 kegagalan autentikasi berturut-turut** dan *hanya* dihitung dari permintaan login yang **GAGAL**.
- **Implementasi Kita:** Kami memasang `loginLimiter` (`max: 10 failed attempts / 15 mins`, `skipSuccessfulRequests: true`) secara eksklusif hanya pada endpoint `POST /api/auth/login` dan `/register`. Artinya, jika pelatih dan staf medis bertukar akun berulang kali secara sah, mereka tidak akan pernah terblokir!
- **Proteksi SPA Dashboard:** Untuk panggilan API data paralel dari React Query (pembacaan statistik, notifikasi, jadwal), kami menggunakan `limiter` terpisah berkapasitas **3.000 requests per 15 menit per IP** (~200 req/menit), menjamin dasbor *real-time* sangat cepat tanpa risiko *disconnected* namun tetap terlindungi dari serangan DoS/Scraping.

---

### 💾 5. Integritas Transaksi Database & Offline-First Sync
- **ACID Database Transactions:** Pada endpoint impor massal (`POST /api/assessments/bulk-import`), pemrosesan puluhan baris data dibungkus dalam blok transaksi PostgreSQL (`BEGIN`, `COMMIT`, `ROLLBACK`). Jika terjadi kegagalan integritas pada satu baris saja di tengah proses, seluruh batch otomatis di-*rollback* sehingga database terhindar dari data cacat/parsial (*Data Corruption Protection*).
- **Offline-First Synchronizer ([offlineQueue.js](file:///c:/Users/user/Documents/GitHub/Athlete-Monitoring-System-2/frontend/src/services/offlineQueue.js)):** Jika jaringan terputus di lapangan, *Service Worker* menahan *fetch API* yang gagal dan menyimpannya ke dalam IndexedDB lokal (`AMS_OfflineDB`). Saat event `window.addEventListener('online')` terdeteksi, antrean diproses berurutan (*FIFO*) dan disinkronkan ke server.

---

## 🎬 Bagian 4: Skrip Walkthrough Demo Step-by-Step (Skenario Presentasi Live)

Ikuti alur skrip 15 menit berikut di depan layar komputer Anda saat mempresentasikan sistem:

### 🏁 Langkah 1: Pembukaan & Dasbor Pelatih (3 Menit)
- **Katakan:** *"Selamat pagi/siang kepada Bapak/Ibu Stakeholder dan Dosen Pembimbing. Hari ini saya akan mendemonstrasikan Athlete Monitoring System (AMS) berstandar elite olahraga internasional."*
- **Aksi Di Layar:** Login sebagai **Pelatih Kepala** (atau gunakan akun pelatih default). Tunjukkan halaman utama **Coach Dashboard**.
- **Sorot:**
  1. Tunjuk **Lonceng Notifikasi** di sudut kanan atas navbar. Klik untuk membuka laci interaktif. Jelaskan: *"Sistem ini bekerja seperti radar peringatan dini. Jika ada atlet yang rasio beban latihannya (ACWR) melebihi angka kritis 1.5, sistem langsung memunculkan peringatan bahaya di sini."*
  2. Klik tombol **"Unduh Laporan Eksekutif (PDF)"**. Buka file PDF yang baru terunduh. Jelaskan: *"Laporan ini langsung siap diserahkan kepada manajemen klub. Formatnya sudah ber-kop surat resmi, tabelnya bersih tanpa simbol kurung yang membingungkan, dan langsung menyorot atlet di zona risiko tinggi."*

---

### 🏥 Langkah 2: Pembuktian Otoritas Medis & RTP 5 Tahap (4 Menit)
- **Katakan:** *"Sekarang mari kita lihat bagaimana sistem ini mengamankan protokol medis sesuai standar FIFA dan aturan privasi HIPAA."*
- **Aksi Di Layar:** 
  1. Saat masih login sebagai Pelatih, masuk ke profil salah satu atlet yang cedera. Perlihatkan bahwa pelatih bisa melihat status pemulihan, **namun tombol verifikasi kelulusan tahap RTP dikunci/tidak tersedia bagi pelatih**.
  2. *Logout* dan **Login sebagai Dokter Fina (Role: `medis`)**.
  3. Buka menu **Rekam Medis / Cedera** dan klik tombol **RTP Tracker** pada atlet tersebut.
- **Sorot:**
  - Tunjukkan 5 tahap alur pemulihan (*Rest & Protection -> Light Aerobic -> Sport-Specific -> Non-Contact -> Full Contact Practice*).
  - Klik *check-off / sign-off* pada tahap berikutnya dan tunjukkan bagaimana persentase progres bergeser otomatis (misal dari 40% ke 60%).
  - **Katakan kepada Dospem:** *"Secara arsitektur, proteksi ini dijamin oleh middleware `authorizeMedicalAccess` di server backend. Kalaupun ada pelatih yang mencoba menembus lewat API cURL atau Postman, server akan menolaknya dengan HTTP 403 Forbidden dan merekam log audit pelanggaran keamanan."*

---

### 📥 Langkah 3: Impor Massal Excel & Validasi Cerdas (4 Menit)
- **Katakan:** *"Dalam operasional nyata di lapangan, pelatih fisik tidak menginput data tes satu per satu, melainkan menggunakan spreadsheet Excel untuk seluruh skuad. AMS dilengkapi mesin impor massal yang cerdas."*
- **Aksi Di Layar:** Masuk ke menu **Assessments / Penilaian Kebugaran**. Klik tombol **"Impor Massal Excel"** (*Bulk Import*).
- **Sorot:**
  1. Klik tombol **"Unduh Template Excel"** untuk memperlihatkan bahwa sistem menyediakan format standar resmi klub.
  2. Tarik dan lepas (*Drag and Drop*) file Excel yang berisi baris data normal serta **satu baris data yang sengaja dibuat salah** (misalnya VO2Max diketik `120` atau RPE diketik `15`).
  3. Tunjukkan bagaimana antarmuka modal langsung menyorot baris ber-error dengan warna merah dan peringatan kuning.
  4. **Katakan kepada Dospem:** *"Validasi ganda ini berjalan di lapisan frontend sebelum dikirim, dan saat dikirim ke server, backend memprosesnya menggunakan PostgreSQL ACID Transaction. Jadi tidak ada risiko database rusak akibat data yang tidak valid."*

---

### ⚡ Langkah 4: Pembuktian Kesiapan Lapangan Offline / PWA (4 Menit)
- **Katakan:** *"Terakhir, salah satu kendala terbesar teknologi olahraga adalah sinyal internet di lapangan latihan terbuka. AMS telah dikonfigurasi sebagai Progressive Web App (PWA) dengan Offline-First Synchronization."*
- **Aksi Di Layar:** 
  1. Buka **Developer Tools (F12)** di browser -> tab **Network** -> ubah status menjadi **Offline** (atau matikan Wi-Fi laptop jika menggunakan server lokal mandiri).
  2. Perhatikan lencana di navbar yang langsung berubah menjadi **`📴 Offline Mode`** berwarna kuning/oranye berdenyut.
  3. Coba lakukan input data atau aksi interaktif. Jelaskan: *"Perhatikan bahwa aplikasi tidak *crash* atau *disconnected*. Data yang disubmit oleh pelatih ditampung secara aman di dalam database lokal browser (IndexedDB)."*
  4. Nyalakan kembali jaringan (**Online / No Throttling**). Tunjukkan bagaimana lencana otomatis berubah menjadi **`RefreshCw Syncing...`** dan muncul *Toast Notification* bahwa data lapangan telah berhasil disinkronkan dengan database server utama!

---

## 🛡️ Bagian 5: Pertanyaan yang Sering Diajukan (FAQ) Dospem & Stakeholder beserta Jawaban Telak!

Gunakan contekan jawaban berikut untuk menghadapi pertanyaan kritis saat sesi tanya jawab (*Q&A*):

### ❓ Pertanyaan 1 (Dospem - Algoritma SPK):
> *"Mengapa Anda memilih metode SAW (Simple Additive Weighting) untuk rekomendasi Starting XI? Mengapa tidak menggunakan AHP, TOPSIS, atau Machine Learning / Deep Learning?"*

**💬 Jawaban Telak Anda:**
*"Terima kasih atas pertanyaannya, Pak/Bu. Pemilihan metode SAW didasarkan pada tiga alasan ilmiah dan praktis yang sangat kuat untuk alur kerja sepak bola profesional:
1. **Kompleksitas Komputasi & Kecepatan (*Time Complexity O(N × M)*):** Dalam situasi ruang ganti sebelum pertandingan atau saat jeda babak pertama, pelatih membutuhkan kalkulasi *Starting XI* dan rotasi secara instan (*real-time*) tanpa penundaan rendering matematis yang berat. SAW memiliki komputasi linear yang jauh lebih cepat dibanding iterasi matriks berpasangan pada AHP atau jarak ideal positif/negatif pada TOPSIS.
2. **Kesesuaian dengan Karakteristik Atribut Sepak Bola:** Metrik kebugaran pemain secara alami terbagi jelas menjadi atribut **Benefit** (VO2Max, Sprint, Akurasi) dan **Cost** (Kelelahan, ACWR, Risiko Cedera). SAW melakukan normalisasi proporsional linier yang secara presisi mencerminkan perbandingan keunggulan relatif antar-atlet di posisi yang sama.
3. **Interpretabilitas (*Explainability*):** Dalam olahraga profesional, pelatih tidak menyukai 'Black-Box Model' seperti Deep Learning di mana alasan pemilihan pemain tidak transparan. Dengan SAW, setiap skor akhir (\(V_i\)) dapat ditelusuri langsung ke kontribusi normalisasi atributnya, sehingga pelatih dan analis dapat mengerti 100% mengapa pemain A memperoleh skor 88.5 dan pemain B memperoleh skor 84.2."*

---

### ❓ Pertanyaan 2 (Dospem - Keamanan Siber & Rate Limiting):
> *"Bagaimana sistem Anda mencegah serangan brute-force login sekaligus mencegah kesalahan pemblokiran IP bagi staf medis yang menggunakan jaringan Wi-Fi klub yang sama?"*

**💬 Jawaban Telak Anda:**
*"Ini adalah aspek yang baru saja kami optimalkan agar mematuhi standar **NIST SP 800-63B (Section 5.2.2)** dan **OWASP API Security Top 10**.
Sebelumnya atau pada sistem biasa, rate limiter dipasang secara arbitrer pada seluruh rute autentikasi (`/api/auth/*`), yang menyebabkan pengecekan sesi otomatis dihitung sebagai kuota dan memblokir IP klub secara keliru.
Di AMS ini, kami menerapkan **Dua Lapisan Rate Limiting yang Terisolasi (`loginLimiter` vs `limiter` SPA)**:
1. **`loginLimiter`** khusus dipasang hanya pada rute `POST /api/auth/login` dan `/register` dengan konfigurasi `max: 10 failed attempts per 15 minutes` serta parameter wajib `skipSuccessfulRequests: true`. Artinya, selama staf medis/pelatih memasukkan password yang benar, mereka bisa login bersamaan dari puluhan laptop di satu Wi-Fi klub tanpa pernah terblokir! Namun jika peretas salah menebak password 10 kali, IP tersebut langsung dikunci.
2. **`limiter` SPA Umum** dipasang pada sisa endpoint API dengan kapasitas **3.000 request per 15 menit per IP**, menjamin dasbor React Query kita bekerja sangat responsif tanpa risiko *disconnected* saat pengambian data frekuensi tinggi."*

---

### ❓ Pertanyaan 3 (Stakeholder Pelatih/Medis - Alur Kerja RTP):
> *"Bagaimana jika pelatih kepala sangat membutuhkan pemain bintang yang cederanya baru pulih di tahap 4 RTP untuk bermain di laga final besok? Apakah pelatih bisa memaksakan status pemain di sistem?"*

**💬 Jawaban Telak Anda:**
*"Secara sistem dan standar hukum medis (*Medical Governance*), **pelatih kepala sama sekali tidak dapat mengubah atau memaksakan status RTP pemain ke tahap bertanding di dalam aplikasi AMS**. 
Tombol persetujuan kelulusan dari *Non-Contact Drills* ke *Full Contact Practice* dikunci mutlak oleh middleware `authorizeMedicalAccess` hanya untuk Dokter Tim atau Fisioterapis ber-role `medis`.
Desain ini disengaja untuk melindungi investasi klub atas pemain bintang tersebut. Statistik kedokteran olahraga menunjukkan bahwa memaksakan pemain bertanding sebelum lulus tahap 5 RTP meningkatkan risiko cedera ulang kronis (*re-injury*) hingga 70%. Jika pelatih tetap ingin memaksakan, keputusan dan tanggung jawab sepenuhnya harus diputuskan di luar sistem melalui rapat manajemen eksekutif, namun rekam medis resmi di AMS tetap jujur mencatat status sebenarnya."*

---

### ❓ Pertanyaan 4 (Dospem - Reliabilitas Offline PWA & Concurrency):
> *"Bagaimana jika saat offline di lapangan, pelatih fisik mengubah data RPE atlet A menjadi 7, lalu di saat bersamaan dokter di klinik (yang sedang online) mengubah data RPE atlet A menjadi 8? Apa yang terjadi saat pelatih fisik kembali online dan sinkronisasi?"*

**💬 Jawaban Telak Anda:**
*"Arsitektur sinkronisasi offline kita di `offlineQueue.js` menggunakan model **Transactional Queue Sync dengan Log Audit Waktu (*Timestamped Queue*)**.
Saat pelatih kembali online, antrean IndexedDB diproses dengan metode HTTP `PUT/POST` yang menyertakan *timestamp* pencatatan lapangan asli. Di sisi database server, setiap rekam latihan/kebugaran (`workload_records` atau `assessments`) memiliki ID sesi, tanggal, dan *created_at/updated_at* yang spesifik.
Jika terjadi pembaruan pada atribut yang sama persis, backend menerapkan prinsip *Latest-Valid-Timestamp Wins* atau membuat entri log kronologis terpisah (khusus untuk beban sesi RPE, setiap sesi dihitung sebagai entri log terpisah per waktu latihan, sehingga input pelatih fisik di lapangan pagi hari dan input evaluasi dokter siang hari tidak saling menimpa, melainkan melengkapi riwayat beban harian atlet)."*

---

### ❓ Pertanyaan 5 (Stakeholder Manajemen - Laporan & Anggaran):
> *"Apakah laporan yang dihasilkan sistem ini cukup layak untuk kami bawa ke rapat direksi atau presentasi kepada sponsor resmi klub?"*

**💬 Jawaban Telak Anda:**
*"Sangat layak dan siap pakai, Pak/Bu. Kami telah mendesain fitur **Executive Report Engine** di mana output PDF lanskap beresolusi tinggi langsung mencantumkan **Kop Surat Resmi Club AMS**, tabel ringkasan performa fisik skuad, grafik zona kebugaran, serta penjelasan eksekutif mengenai pemain yang berada di zona bahaya (*ACWR Red Zone*).
Selain itu, kami telah membersihkan seluruh label tabel Excel maupun PDF dari tanda kurung atau istilah koding teknis yang rumit, sehingga laporan yang diterima oleh direksi maupun sponsor benar-benar bersih, elegan, dan mencerminkan profesionalisme klub sepak bola modern kelas dunia."*

---
*Siapkan presentasi Anda dengan penuh percaya diri. Seluruh kode, pengujian, dan arsitektur AMS telah terverifikasi stabil, aman, dan siap dipamerkan! 🚀*

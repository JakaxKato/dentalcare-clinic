# Audit DentalCare dan rencana menghidupkan demo kembali

## Konteks dan kesimpulan

Proyek ini adalah demo portfolio yang dibuat menyerupai aplikasi klinik sungguhan. Pengguna mengonfirmasi VPS dilepas tanggal 11 dan data lama tidak penting. Karena itu, sasaran utama adalah demo yang mudah dijalankan ulang, stabil saat dicoba, dan dapat menjelaskan keputusan engineering dengan bukti.

Kode aplikasi tersedia lokal, termasuk konfigurasi PM2/Nginx, Docker, CI, contoh environment, dan seed. Kehilangan VPS tidak mengharuskan menulis ulang aplikasi. Status akun Tencent, MongoDB Atlas, Vercel, dan Cloudinary belum diperiksa langsung.

## Verifikasi yang dilakukan

- Frontend: `npm run lint --prefix client` lulus.
- Frontend: `npm run build --prefix client` lulus dengan Node lokal v24.15.0. Ada peringatan data Browserslist lama.
- Backend: test dijalankan menggunakan URI khusus lokal `mongodb://127.0.0.1:27017/dentalcare-audit-test`, bukan database pengguna. Hasil: 33 test; 23 lulus, 1 gagal, 9 dilewati.
- MongoDB lokal tidak tersedia; Docker CLI ada tetapi daemon tidak aktif. Karena itu, integrasi database belum tervalidasi. Satu kegagalan berasal dari test auth yang menggunakan `baseUrl` belum terisi setelah koneksi database gagal.
- Simulasi controller dengan model tiruan di memori berhasil mereproduksi regresi pembayaran dan tidak adanya pengecekan cuti saat reschedule. Simulasi ini tidak menghubungi database maupun Midtrans.
- Handler health dipanggil langsung saat MongoDB disconnected: payload `success: false`, tetapi HTTP tetap 200.
- DNS tidak berhasil diverifikasi karena akses resolver ditolak lingkungan. Ini bukan bukti domain mati.
- Tidak ada perubahan kode aplikasi. Perubahan lokal pengguna di `client/src/components/cards/ServiceCard.jsx` dipertahankan.

## Fondasi yang sudah tersedia

- Pemisahan React client, Express API, controller, model, middleware, dan service frontend cukup jelas.
- Peran pasien/dokter/admin, booking, catatan perawatan, odontogram, resep, invoice, dan DP sudah diimplementasikan.
- Autentikasi cookie HttpOnly, pengecekan akun aktif, pembatasan role, rate limiting, validasi input, dan sanitasi sudah tersedia.
- Routing frontend memakai lazy loading. Backend sudah memiliki pagination dan sejumlah index compound.
- Ada test business logic, test integrasi, CI, dokumentasi API, dan deployment scripts.

Fondasi tersebut bermanfaat untuk portfolio, tetapi keberadaan fiturnya belum membuktikan semua alur benar di runtime.

## Temuan prioritas

### 1. Dokumentasi deployment dan API URL tidak konsisten

**Bukti:** `README.md` menjelaskan frontend di VPS. `deploy/deploy.sh` dan `deploy/nginx-dentalcare.conf` terbaru menjelaskan frontend di Vercel dan VPS khusus API. Template `client/.env.production.example` memakai `https://api.your-clinic.com` tanpa `/api`, sedangkan `client/src/services/index.js` mengirim `/auth/login`, `/appointments`, dan sebagainya. Backend memasang route pada `/api/...`.

**Dampak:** mengikuti template secara langsung dapat membuat semua request menuju path salah. Membaca README saja juga dapat menghasilkan setup ulang yang berbeda dari konfigurasi terbaru. Konfigurasi CI/Docker build juga menggunakan API URL tanpa `/api`.

**Perbaikan:** pilih satu arsitektur utama, perbarui seluruh panduan, dan tetapkan API base URL konsisten, misalnya `https://api.smiledental.my.id/api`. Pisahkan petunjuk untuk PM2 dan Docker. Verifikasi environment Vercel, jangan menganggap template sama dengan nilai yang pernah dipakai live.

### 2. Seed belum cocok untuk demo portfolio dan reset berulang

**Bukti:** `server/seed/seed.js` mengisi user, dokter, layanan, artikel, testimoni, dan settings. Tidak mengisi appointment, resep, invoice, atau cuti. Seed menghapus beberapa koleksi tersebut tetapi tidak membersihkan appointment, invoice, resep, dan cuti yang mungkin sudah merujuk user/dokter lama.

**Dampak:** dashboard pertama kali cenderung kosong. Menjalankan seed berulang pada database yang sudah dipakai dapat meninggalkan referensi ke dokumen yang dihapus.

**Perbaikan:** buat dataset sintetis lengkap dengan appointment hari ini/mendatang/selesai, odontogram, resep, invoice unpaid/partial/paid, serta cuti. Reset harus menangani seluruh relasi dan hanya diizinkan pada database demo khusus. Untuk relaunch awal, gunakan database demo baru. Jangan jadikan seed sebagai perintah start karena deploy/restart tidak boleh mereset sesi pengunjung.

### 3. Pagination backend belum diteruskan sampai antarmuka

**Bukti:** `server/controllers/userController.js` dan `server/controllers/appointmentController.js` membatasi default 20 data. `userService.list`, `appointmentService.list`, dan `appointmentService.mine` hanya mengembalikan `r.data.data`, sehingga metadata pagination hilang. `client/src/pages/admin/Patients.jsx` dan `client/src/pages/patient/Appointments.jsx` tidak menyediakan navigasi halaman.

**Dampak:** data di luar halaman pertama tidak dapat diakses melalui layar tersebut. Filter status pasien hanya memfilter data yang sudah dimuat, sehingga dapat tampak kosong walaupun data ada di halaman lain.

**Perbaikan:** sediakan service yang mempertahankan `count`, `page`, dan `totalPages`; tambahkan navigasi halaman dan filter server. Gunakan contoh data lebih dari 20 untuk verifikasi.

### 4. Reschedule melewati cuti dokter

**Bukti:** `createAppointment` memeriksa `DentistLeave`; `rescheduleAppointment` di `server/controllers/appointmentController.js:348` hanya memeriksa jadwal kerja dan bentrok appointment. Simulasi reschedule berhasil tanpa satu pun query ke model cuti.

**Dampak:** appointment dapat dipindah ke hari dokter sedang cuti.

**Perbaikan:** gunakan pemeriksaan ketersediaan yang sama untuk create dan reschedule. Tambahkan regression test: dokter cuti pada tanggal tujuan harus menghasilkan konflik.

### 5. Booking belum terlindungi dari request bersamaan

**Bukti:** pengecekan slot dilakukan dengan membaca daftar appointment lalu memanggil `Appointment.create`. Index dokter/tanggal/jam pada `server/models/Appointment.js` bukan unique; tidak ada mekanisme reservasi atomik.

**Dampak:** dua request bersamaan berpotensi membaca slot kosong yang sama lalu sama-sama menyimpan booking. Ini adalah risiko berdasarkan kode; belum diuji dengan database aktif.

**Perbaikan:** buat reservasi slot yang dijamin atomik di database. Untuk durasi layanan berbeda, unique pada jam mulai saja tidak cukup; rentang waktu yang tumpang tindih juga perlu dilindungi. Verifikasi dengan dua request bersamaan terhadap slot yang sama.

### 6. Notifikasi pembayaran dapat memundurkan status

**Bukti:** `server/controllers/paymentController.js:173` langsung menetapkan status baru dari webhook. Simulasi dengan signature test valid mengubah DP `paid` menjadi `pending`; sinkronisasi invoice kemudian mengubah amountPaid dari 30000 menjadi 0.

**Dampak:** notifikasi lama yang datang setelah settlement dapat menghilangkan pengakuan pembayaran pada invoice. Signature valid tidak menyelesaikan persoalan urutan event.

**Perbaikan:** definisikan transisi pembayaran yang sah, deduplikasi event, dan rekonsiliasi status provider bila diperlukan. Lindungi pembuatan transaksi DP dari klik/request bersamaan. Untuk portfolio, tetap pakai sandbox dan tambahkan regression test `settlement -> delayed pending` serta refund.

### 7. Integritas invoice dan data yang dihapus perlu diperkuat

**Bukti:** `Invoice.appointmentId` hanya di-index, bukan unique. Create invoice memakai pola find-then-create. Pembuatan invoice baru hanya mengakui DP berstatus `paid`, sedangkan helper sinkronisasi juga mengenali `partially_refunded`. Penghapusan user menggunakan hard delete, sedangkan beberapa controller mengakses `appt.patientId._id` tanpa menangani hasil populate yang null.

**Dampak:** potensi invoice ganda saat request bersamaan; invoice yang baru dibuat setelah partial refund dapat mengabaikan sisa DP; relasi appointment dapat rusak setelah user dihapus.

**Perbaikan:** unique constraint untuk satu invoice per appointment setelah memeriksa duplikasi lama, gunakan helper perhitungan DP yang sama, dan nonaktifkan/arsipkan user yang masih memiliki riwayat. Tambahkan penanganan relasi null.

### 8. Health check dan test belum memberi sinyal yang cukup tegas

**Bukti:** `/api/health` selalu mengembalikan HTTP 200. `deploy/deploy.sh:66` hanya menilai kode HTTP. Test `server/test/integration.auth.test.js:83` tidak melakukan skip saat database tidak tersedia, berbeda dari beberapa test lain.

**Dampak:** deploy dapat dilaporkan sehat ketika database sedang terputus. Test lokal gagal dengan pesan URL undefined yang menyamarkan prasyarat database. CI dapat melewatkan sebagian integrasi jika koneksi DB gagal karena beberapa test memakai skip.

**Perbaikan:** readiness mengembalikan 503 jika DB tidak siap; deployment memverifikasi readiness dan memiliki rollback. Pisahkan test unit dan integrasi; pada CI, kegagalan prasyarat DB harus menggagalkan job. Pada lokal, skip harus konsisten dan terlihat jelas. Tambahkan smoke test login per role dan satu alur booking sampai invoice.

### 9. Versi runtime belum seragam

**Bukti:** Node lokal v24.15.0, tetapi CI dan Dockerfile masih Node 20. Node 20 sudah EOL menurut [jadwal resmi Node.js](https://nodejs.org/en/about/previous-releases).

**Perbaikan:** seragamkan ke Node 24 LTS pada lokal, CI, Docker, dan hosting; tambahkan `engines` dan file versi runtime. Jalankan install bersih dan check pada versi tersebut.

### 10. Demo publik perlu bisa pulih dari tindakan pengunjung

**Bukti:** halaman login menampilkan kredensial demo, sementara akun admin tetap memiliki akses pengelolaan penuh. Tidak ada dataset reset lengkap yang siap dijalankan ulang.

**Perbaikan:** tombol autofill/masuk untuk tiga peran, penanda bahwa data sintetis, perlindungan akun demo dari penggantian password/penonaktifan, dan reset terjadwal yang dibatasi ke database demo. Pisahkan reset dari route publik. Gunakan pembayaran sandbox serta email/WhatsApp simulasi tanpa pengiriman ke kontak nyata.

## Penanganan VPS yang dilepas

1. Periksa sebentar Tencent Console, region yang dahulu dipakai: recycle bin instance, disk yang masih tersisa, snapshot, dan custom image. Pemulihan hanya masuk akal jika resource memang masih tersedia; jangan membeli resource baru dengan asumsi disk lama otomatis kembali.
2. Pada CVM pay-as-you-go, dokumentasi Tencent menyebut sebagian penghapusan masuk recycle bin selama dua jam; `Release now` dapat melewatinya. Setelah resource/data dilepas permanen, pemulihan dari instance tersebut tidak tersedia. Kebijakan bergantung jenis produk dan cara terminasi; status console adalah penentu. [Dokumentasi Tencent](https://www.tencentcloud.com/document/product/213/4931).
3. Karena data tidak penting, jika resource lama sudah hilang, lanjutkan rebuild. Kode, konfigurasi, dan seed sudah ada lokal. Private key SSH bukan backup disk atau environment.
4. Coba masuk Atlas. Jika cluster lama masih ada, periksa statusnya. Bila akun/cluster sulit dipulihkan, gunakan database demo baru. Keberadaan Atlas dahulu tercatat di SESSION.md, tetapi keadaan saat ini belum dikonfirmasi.
5. Gambar yang pernah masuk Cloudinary mungkin masih ada di akun tersebut. File yang hanya tersimpan di disk VPS memerlukan disk/snapshot/backup lama; untuk demo dapat diganti aset sintetis atau aset seed.

## Pilihan deployment

**Untuk melanjutkan pola terbaru proyek:** frontend Vercel, backend Node/Express di hosting baru, MongoDB Atlas, dan gambar di Cloudinary. Pertahankan frontend dan API di subdomain dari domain yang sama, misalnya `www.smiledental.my.id` dan `api.smiledental.my.id`, agar sesuai dengan cookie `SameSite=Lax` yang ada. CORS harus mengizinkan origin frontend secara eksplisit.

- Jika ingin mendemonstrasikan administrasi server: VPS baru dengan Nginx, PM2, TLS, dan CI yang sudah tersedia merupakan jalur paling dekat dengan implementasi repo.
- Jika ingin mengurangi urusan server: Render web service dapat menjadi alternatif backend. Free service tidur setelah 15 menit tanpa trafik dan dapat memerlukan sekitar satu menit untuk bangun; disk lokal juga tidak persisten. Karena itu, gunakan Cloudinary dan jangan mengandalkan cron dalam proses yang dapat tidur. Untuk demo, nonaktifkan reminder otomatis jika tidak diperlukan. [Batas layanan gratis Render](https://render.com/docs/free).
- Menghubungkan frontend `vercel.app` langsung ke backend `onrender.com` memerlukan penyesuaian autentikasi cross-site atau proxy; mengganti URL API saja belum cukup untuk cookie saat ini.

## Urutan pekerjaan yang disarankan

1. Putuskan host backend; gunakan kembali Vercel jika project-nya masih ada. Buat database demo khusus dan inventaris environment baru. Akun provider belum diperiksa, sehingga belum ada deployment yang dijalankan.
2. Betulkan API base URL dan satukan dokumentasi arsitektur. Siapkan Node 24 dan konfigurasi backend; isi ulang JWT secret, Atlas URI, Cloudinary, dan sandbox payment bila digunakan.
3. Perbaiki seed/reset demo secara menyeluruh. Jalankan bootstrap seed satu kali pada database demo yang terverifikasi, terpisah dari start/deploy rutin.
4. Perbaiki pagination, cuti saat reschedule, state pembayaran, dan relasi data yang dihapus. Lanjutkan perlindungan booking/invoice dari konkurensi.
5. Jalankan test integrasi dengan database aktif serta smoke test tiga peran. Perbaiki readiness sebelum menjadikan CI sebagai penentu deploy sehat.
6. Aktifkan API di domain baru/yang dipertahankan, sesuaikan DNS, CORS, TLS, environment Vercel, SSH secrets bila VPS, dan webhook sandbox. Verifikasi URL provider dan callback tidak menunjuk server lama.
7. Tambahkan screenshot, video singkat, diagram arsitektur, dan catatan tradeoff pada portfolio. Utamakan demo yang langsung berisi dibanding menambah fitur baru.

Untuk demo yang dapat dibangun ulang, perlindungan minimum yang paling berguna adalah repo remote, seed lengkap, aset tersimpan di luar VPS, serta salinan environment dalam penyimpanan rahasia. Script backup yang ada masih menyimpan dump secara lokal secara default; dump di disk VPS yang sama tidak melindungi dari kehilangan VPS. Backup off-host dan restore drill lebih relevan bila nanti data benar-benar perlu dipertahankan.

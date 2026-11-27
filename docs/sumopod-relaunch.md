# Relaunch DentalCare di Sumopod

Vercel menyajikan frontend di `www.smiledental.my.id`. VPS Sumopod menjalankan API di `api.smiledental.my.id`. Nginx menangani HTTPS dan meneruskan request ke Express yang berjalan di `127.0.0.1:5000` melalui satu proses PM2. MongoDB tetap di Atlas. Untuk gambar yang perlu bertahan saat pindah VPS, gunakan Cloudinary.

## Buat VPS dan siapkan akses

Pilih nama `dentalcare-api`, provider Tencent, region Jakarta, dan Ubuntu Server 24.04 LTS. Paket pilihan mempunyai 2 vCPU, RAM 4 GB, disk 60 GB, dan egress 1,54 TB pada 30 Mbps. Cocokkan total tagihan dan perpanjangan dengan batas Rp75.000/bulan di ringkasan Sumopod. Simpan password awal di password manager, lalu ambil IPv4, username, dan port SSH dari tab Access saat server berstatus Running.

1. Masuk melalui web console Sumopod atau SSH. Verifikasi fingerprint host dari console sebelum menerima host baru di SSH.
2. Buat akun `deploy` dan pasang public SSH key milik operator di `~deploy/.ssh/authorized_keys`. Gunakan `0700` untuk direktori `.ssh` dan `0600` untuk file, dengan pemilik `deploy`. Uji login `deploy` dari sesi kedua sebelum membatasi SSH root/password. Gunakan console Sumopod untuk operasi awal yang memerlukan root.
3. Buka TCP 80 dan 443 di firewall. Izinkan port SSH dari sumber yang diperlukan. Saat belum mengaktifkan CI, cukup izinkan akses SSH operator. Port 5000 dan 27017 tidak perlu dibuka.
4. Di VPS, pasang Git, Nginx, `curl`, Certbot dengan plugin Nginx, dan Node.js 24 LTS. Untuk paket Node di Ubuntu ikuti [panduan NodeSource](https://github.com/nodesource/distributions). Verifikasi `node --version`, lalu pasang PM2 dengan `sudo npm install -g pm2`.

## Siapkan kode dan Atlas

Eksekusi perintah ini setelah perubahan deployment sudah tersedia pada branch yang akan dipakai di VPS. Jika repo bersifat privat, siapkan akses clone dengan read-only deploy key terlebih dahulu.

```bash
sudo install -d -o deploy -g deploy -m 0750 /opt/dentalcare /var/log/dentalcare
sudo -iu deploy
git clone --branch setup-main --single-branch https://github.com/JakaxKato/dentalcare-clinic.git /opt/dentalcare
cd /opt/dentalcare
install -m 600 server/.env.production.example server/.env
nano server/.env
```

Di Atlas, gunakan cluster yang bisa diakses atau buat cluster baru. Tambahkan IP keluar VPS sebagai entri `/32` di Network Access, lalu buat database user dengan `readWrite` khusus `dentalcare_portfolio`. Pastikan database itu baru dan belum punya koleksi sebelum seeding. Tidak perlu menghapus database lama. [Panduan Atlas IP Access List](https://www.mongodb.com/docs/atlas/security/ip-access-list/).

Atur nilai berikut pada `server/.env`. Gunakan URI Atlas dengan username dan password yang sesuai serta nama database eksplisit. Buat JWT secret baru dengan `openssl rand -base64 48`. Simpan kedua rahasia langsung di server dan password manager.

```dotenv
NODE_ENV=production
APP_ENV=production
SEED_MODE=disabled
ALLOW_DEMO_ACCOUNTS=false
TRUST_PROXY=1
CLIENT_URL=https://www.smiledental.my.id,https://smiledental.my.id
DISABLE_REMINDER=true
MIDTRANS_IS_PRODUCTION=false
```

Isi `MONGO_URI` dan `JWT_SECRET` yang ada pada template. Pembayaran, SMTP, dan Fonnte boleh kosong untuk relaunch. Tambahkan Cloudinary bila ingin mengunggah gambar dari dashboard. Rahasia server tidak masuk ke variabel `VITE_*`.

## Isi data awal dan jalankan API

Lakukan satu kali sebelum menjalankan PM2. Seed ini membuat akun serta konten publik sintetis. Password admin diisi saat menjalankan perintah. Sediakan password unik minimum 16 karakter dan simpan di password manager. Akun dokter dan pasien tetap menggunakan kredensial contoh yang ditampilkan di frontend.

```bash
cd /opt/dentalcare
npm ci --prefix server --omit=dev
read -rsp 'Password admin demo: ' DEMO_ADMIN_PASSWORD
printf '\n'
DEMO_ADMIN_PASSWORD="$DEMO_ADMIN_PASSWORD" APP_ENV=demo SEED_MODE=demo ALLOW_DEMO_ACCOUNTS=true \
  npm run seed:demo --prefix server -- --fresh
unset DEMO_ADMIN_PASSWORD
```

Mode `--fresh` menolak database lain dan database yang sudah memiliki koleksi. Bila seed pertama berhenti di tengah jalan, periksa output sebelum melanjutkan. Jangan menjalankan seed lama yang menghapus koleksi sebagai cara memulihkan proses.

Setelah seed selesai sebagai `deploy`, jalankan:

```bash
bash deploy/deploy.sh
curl --fail-with-body http://127.0.0.1:5000/api/health
pm2 startup systemd
```

Jalankan perintah `sudo` yang diberikan oleh `pm2 startup` dari akun yang memiliki akses root. Setup dianggap siap ketika health mengembalikan HTTP 200 dengan `success: true` dan `database: "connected"`. Jika 503 atau API tidak merespons, cek `pm2 logs dentalcare-api --lines 30 --nostream` dan aturan IP Atlas.

## Nginx, DNS, dan uji profil demo

Setelah API lokal sehat, dari akun dengan akses sudo jalankan:

```bash
sudo install -m 644 /opt/dentalcare/deploy/nginx-dentalcare.conf /etc/nginx/sites-available/api-smiledental
sudo ln -sfn /etc/nginx/sites-available/api-smiledental /etc/nginx/sites-enabled/api-smiledental
sudo nginx -t && sudo systemctl reload nginx
curl --fail-with-body -H 'Host: api.smiledental.my.id' http://127.0.0.1/api/health
```

1. Di DNS, ganti record `A` untuk `api.smiledental.my.id` ke IPv4 VPS baru dan periksa apakah ada record `AAAA` lama untuk host API. Root domain dan `www` tetap mengarah ke frontend Vercel.
2. Setelah DNS mengarah ke VPS baru, terbitkan HTTPS dengan `sudo certbot --nginx -d api.smiledental.my.id --redirect`. Uji `curl --fail-with-body https://api.smiledental.my.id/api/health`.
3. Environment Production Vercel untuk frontend harus berisi `VITE_API_URL=https://api.smiledental.my.id/api`. Kalau nilai tersebut sudah benar, frontend bisa tersambung begitu API aktif. Buat deployment frontend baru bila variabel berubah atau saat memublikasikan perubahan UI.
4. Coba login sebagai pasien, dokter, dan admin, lalu buat satu booking sintetis, isi catatan perawatannya, dan unduh PDF invoice. Gunakan alamat dan data fiktif.
5. Catat tanggal jatuh tempo dan cek saldo di Sumopod. Aktifkan pengingat perpanjangan sesuai preferensi dan simpan salinan rahasia konfigurasi di password manager agar VPS bisa diganti lagi.

Untuk deploy berikutnya, `bash deploy/deploy.sh setup-main` menarik perubahan dengan fast-forward. Deploy otomatis dari GitHub Actions menunggu variabel `VPS_DEPLOY_ENABLED=true`. Sebelum mengaktifkannya, atur `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, dan `SSH_HOST_FINGERPRINT` untuk VPS baru serta pastikan runner memang bisa menjangkau port SSH yang dikonfigurasi. Workflow memakai port 22 jika secret `SSH_PORT` kosong. Deploy pertama dilakukan manual untuk memastikan API, DNS, HTTPS, dan login berfungsi sebelum mengaktifkan CI.

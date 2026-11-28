# Relaunch DentalCare di Sumopod

Vercel menyajikan frontend di `www.smiledental.my.id`. VPS Sumopod menjalankan API di `api.smiledental.my.id`. Nginx menangani HTTPS dan meneruskan request ke Express yang berjalan di `127.0.0.1:5000` melalui satu proses PM2. MongoDB tetap di Atlas. Untuk gambar yang perlu bertahan saat pindah VPS, gunakan Cloudinary.

VPS pengganti memakai IPv4 `149.41.202.194`. Jika API lokal sudah sehat dan `systemctl is-enabled pm2-deploy` menghasilkan `enabled`, lanjut ke [cutover Nginx, DNS, dan HTTPS](#cutover-nginx-dns-dan-https). Repo, `.env`, dan data Atlas yang sudah siap bisa dipakai langsung.

## Buat VPS dan siapkan akses

Pilih nama `dentalcare-api`, provider Tencent, region Jakarta, dan Ubuntu Server 24.04 LTS. Paket 2 vCPU, RAM 2 GB, dan disk 40 GB cukup untuk menjalankan API demo. Cocokkan total tagihan dan perpanjangan dengan batas Rp75.000/bulan di ringkasan Sumopod. Simpan password awal di password manager, lalu ambil IPv4, username, dan port SSH dari tab Access saat server berstatus Running.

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

Tambahkan IP keluar VPS sebagai entri `/32` di Atlas Network Access. Untuk relaunch ini, gunakan kembali `Cluster0`, database `dentalcare`, dan kredensial yang sudah berhasil diuji dari laptop. Gunakan nama database itu secara eksplisit dalam `MONGO_URI`. [Panduan Atlas IP Access List](https://www.mongodb.com/docs/atlas/security/ip-access-list/).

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

## Jalankan API

Saat memakai database `dentalcare` yang sudah berisi data, langsung lanjut ke `bash deploy/deploy.sh` di bawah. Lewati seluruh perintah seed.

Untuk instalasi lain yang memang membutuhkan database demo baru, sediakan `dentalcare_portfolio` tanpa koleksi dan database user dengan `readWrite` di sana. Jalankan seed satu kali sebelum menjalankan PM2. Seed membuat akun serta konten publik sintetis. Sediakan password admin unik minimum 16 karakter dan simpan di password manager.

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

Jalankan sebagai `deploy`:

```bash
bash deploy/deploy.sh
curl --fail-with-body http://127.0.0.1:5000/api/health
pm2 startup systemd
```

Jalankan perintah `sudo` yang diberikan oleh `pm2 startup` dari akun yang memiliki akses root. Setup dianggap siap ketika health mengembalikan HTTP 200 dengan `success: true` dan `database: "connected"`. Jika 503 atau API tidak merespons, cek `pm2 logs dentalcare-api --lines 30 --nostream` dan aturan IP Atlas.

## Cutover Nginx, DNS, dan HTTPS

### 1. Sambungkan Nginx ke API

Masuk lewat `ssh ubuntu@149.41.202.194` dan jalankan seluruh blok ini. Health lokal harus lulus sebelum Nginx dikonfigurasi.

```bash
(
  set -e
  curl -fsS --max-time 5 http://127.0.0.1:5000/api/health
  sudo install -m 644 /opt/dentalcare/deploy/nginx-dentalcare.conf /etc/nginx/sites-available/api-smiledental
  sudo ln -sfn /etc/nginx/sites-available/api-smiledental /etc/nginx/sites-enabled/api-smiledental
  sudo nginx -t
  sudo systemctl reload nginx
  curl -fsS --max-time 5 -H 'Host: api.smiledental.my.id' http://127.0.0.1/api/health
  printf '\n'
  systemctl is-enabled pm2-deploy
)
```

Kedua health check harus berisi `"success":true` dan `"database":"connected"`. Jika koneksi ke localhost port 5000 gagal, cek proses dengan `sudo -iu deploy pm2 status` dan `sudo -iu deploy pm2 logs dentalcare-api --lines 30 --nostream`.

### 2. Periksa port publik dan ubah DNS API

Di **Sumopod → VPS → Firewall**, pastikan TCP `80` dan `443` terbuka dari internet dan akses SSH Anda tetap tersedia. Jika `sudo ufw status` menunjukkan UFW aktif di VPS, izinkan HTTP dan HTTPS juga di UFW dengan `sudo ufw allow 'Nginx Full'`.

Dari PowerShell laptop, uji Nginx lewat IP baru sebelum DNS dipindahkan:

```powershell
curl.exe --fail-with-body --max-time 10 --resolve api.smiledental.my.id:80:149.41.202.194 http://api.smiledental.my.id/api/health
```

Jika hasilnya sehat, buka **Sumopod → Domains → smiledental.my.id → Manage → DNS Management**. Edit record `A` yang sudah ada untuk **`api`** dari `43.134.126.160` menjadi **`149.41.202.194`**. Sisakan satu record `A` aktif untuk API. Root domain `@` dan `www` tetap menggunakan konfigurasi Vercel. [Panduan DNS Sumopod](https://docs.sumopod.com/guides/domain/use-domain).

Di VPS, cek hasil DNS. Lanjutkan ketika semua IPv4 yang ditampilkan adalah `149.41.202.194`.

```bash
getent ahostsv4 api.smiledental.my.id | awk '{print $1}' | sort -u
```

### 3. Terbitkan sertifikat dan uji HTTPS

Jalankan sebagai `ubuntu` di VPS setelah DNS siap. Certbot dapat meminta email dan persetujuan syarat pada penggunaan pertama.

```bash
(
  set -e
  sudo certbot --nginx --cert-name api.smiledental.my.id -d api.smiledental.my.id --redirect
  sudo nginx -t
  curl -fsS --max-time 10 https://api.smiledental.my.id/api/health
  printf '\n'
  curl -sS -o /dev/null -w 'HTTP redirect: %{http_code} %{redirect_url}\n' http://api.smiledental.my.id/api/health
  curl -sS -i -X OPTIONS 'https://api.smiledental.my.id/api/auth/login' \
    -H 'Origin: https://www.smiledental.my.id' \
    -H 'Access-Control-Request-Method: POST' \
    -H 'Access-Control-Request-Headers: content-type'
  systemctl is-enabled certbot.timer
)
```

HTTPS health harus berhasil dan HTTP harus mengarah ke HTTPS. Pada respons `OPTIONS`, cek `Access-Control-Allow-Origin: https://www.smiledental.my.id` dan `Access-Control-Allow-Credentials: true`. Jika Certbot gagal, cek lagi IP hasil DNS dan tes HTTP publik pada langkah 2. Gunakan `sudo certbot renew --dry-run` sesudah website pulih untuk menguji jalur perpanjangan.

### 4. Uji frontend Vercel

Nilai Production Vercel adalah `VITE_API_URL=https://api.smiledental.my.id/api`. Perubahan environment terpasang pada build baru. Jika perlu mengulangnya, buka proyek `dentalcare-clinic` di Vercel, ubah nilai khusus Production, lalu redeploy deployment Production.

Buka `https://www.smiledental.my.id` di jendela privat, cek daftar layanan, lalu login dengan akun demo yang sudah ada. Untuk uji alur lengkap, buat booking dengan data fiktif, simpan catatan dari akun dokter, dan unduh invoice PDF. Pembayaran dan pengingat WhatsApp tetap nonaktif pada relaunch ini hingga masing-masing dikonfigurasi.

Catat tanggal jatuh tempo dan cek saldo di Sumopod. Simpan salinan rahasia konfigurasi di password manager agar VPS dapat diganti lagi jika diperlukan.

Pembaruan `server/package-lock.json` untuk menutup temuan kritis telah dipasang di VPS dan tersedia di workspace lokal. Sinkronkan lockfile ke branch GitHub sebelum mengaktifkan deploy otomatis agar checkout VPS kembali cocok dengan branch.

Untuk deploy berikutnya, `bash deploy/deploy.sh setup-main` menarik perubahan dengan fast-forward. Deploy otomatis dari GitHub Actions menunggu variabel `VPS_DEPLOY_ENABLED=true`. Sebelum mengaktifkannya, atur `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, dan `SSH_HOST_FINGERPRINT` untuk VPS baru serta pastikan runner memang bisa menjangkau port SSH yang dikonfigurasi. Workflow memakai port 22 jika secret `SSH_PORT` kosong. Deploy pertama dilakukan manual untuk memastikan API, DNS, HTTPS, dan login berfungsi sebelum mengaktifkan CI.

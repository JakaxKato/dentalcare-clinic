# ADR 001 · Reservasi jadwal dokter di MongoDB

Durasi layanan DentalCare bervariasi. Dua kunjungan dengan jam mulai berbeda tetap bisa bertumpuk. Sebelumnya API membaca ketersediaan lalu menyimpan kunjungan. Dua permintaan yang membaca jadwal pada saat yang sama dapat melihat slot yang sama-sama kosong.

## Keputusan

Satu dokumen appointment menyimpan durasi kunjungan, tanggal kalender klinik, dan menit yang dicakup. Slot 10.00–10.45 mencakup menit 10.00 sampai 10.44. Appointment berikutnya bisa mulai tepat pukul 10.45.

MongoDB membuat indeks unik multikey pada dokter, tanggal, dan menit. Indeks parsial berlaku untuk appointment berstatus `pending` atau `confirmed` yang sudah memiliki reservasi. Penulisan yang bertumpuk mendapat HTTP `409`. Reschedule menyimpan jadwal dan reservasi dalam satu operasi. Pembatalan dan penyelesaian kunjungan mengeluarkan reservasi dari indeks.

Indeks jam mulai tunggal hanya dapat mendeteksi bentrok dengan jam mulai persis sama. Koleksi jadwal terpisah akan memerlukan koordinasi transaksi dengan dokumen appointment. Indeks pada dokumen yang sama memberi jaminan lintas proses API dengan satu operasi tulis dan tetap kompatibel dengan MongoDB 7 yang dipakai di Docker dan CI.

## Data lama dan urutan rilis

API menunggu indeks tersedia ketika mulai. Setelah itu, kunjungan aktif yang tanggalnya hari ini atau sesudahnya mendapat snapshot durasi berdasarkan katalog saat migrasi. Tanggal, jam, dan status historis tetap tersimpan. Bila durasi asli kunjungan lama pernah berubah, snapshot memakai durasi yang tersedia saat migrasi. Jika layanan lama sudah hilang, dipakai durasi 30 menit.

Jika dua data lama sudah bertumpuk, API menyimpan snapshot durasi dan mencatat jumlah konflik di log startup. Kunjungan yang belum dapat dimasukkan ke indeks tetap diperhitungkan saat memeriksa ketersediaan. Admin bisa meninjau jadwal tersebut dan memilih waktu baru melalui reschedule. Log startup juga mencatat jumlah jadwal lama dengan jam yang tidak bisa dibaca.

Cadangkan basis data sebelum rilis dan hentikan proses API versi lama agar semua booking baru memakai aturan yang sama. Pastikan user database memiliki hak membuat indeks. Rilis backend, cek log startup dan `GET /api/health`, lalu rilis frontend yang memakai endpoint reschedule dan testimoni baru. Uji alur dengan akun fiktif sebelum membuka kembali booking.

## Verifikasi

`server/test/integration.appointments.test.js` menguji dua permintaan bersamaan, reservasi yang ditolak langsung oleh MongoDB, reschedule yang bertabrakan, pembatalan, perubahan durasi layanan, dan migrasi data lama. Jalankan `npm test --prefix server` dengan `MONGO_URI` mengarah ke database tes lokal.

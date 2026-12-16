SIPARKIR v2.0 — HTML + CSS + JS + PHP + JAVA + PYTHON + MYSQL
================================================================

PEMBARUAN UTAMA:
1. Halaman Login & Registrasi Interaktif (Split-Screen + Quick Demo Login 1-Klik).
2. Pemisahan Hak Akses & Tampilan Tegas antara ADMIN dan USER (Civitas Kampus):
   - ADMIN (admin / admin123):
     * Tema Indigo/Cyan Control Center.
     * Dashboard analitik + grafik okupansi & komposisi kendaraan.
     * Verifikasi / Tolak pendaftaran kendaraan mahasiswa & dosen.
     * Manajemen Area Parkir & Denah Slot Interaktif.
     * Kontrol Gerbang Masuk/Keluar + Kalkulasi Tarif Java + Struk QR.
     * Manajemen Parkir Tamu, Tindak Lanjut Pelanggaran/Laporan, Eco Point,
       Analisis Python, Ekspor CSV, serta Manajemen Akun Pengguna (RBAC).
   - USER (mahasiswa / user123, dosen / user123, atau daftar akun baru):
     * Tema Emerald/Teal Portal Civitas.
     * Beranda pribadi dengan Live Timer durasi parkir & estimasi tarif.
     * Pengajuan kendaraan pribadi & kartu digital E-Pass QR Code.
     * Monitor Area & Denah Slot Kosong secara real-time (Read-Only).
     * Riwayat Parkir pribadi, Lapor Kehilangan/Insiden, dan Eco Point Saya.
3. Mode Dual-Sync:
   - Terhubung penuh ke PHP Session + MySQL saat dijalankan via XAMPP.
   - Otomatis fallback ke Browser Storage (localStorage) jika dibuka tanpa XAMPP,
     sehingga seluruh fitur tetap dapat diuji langsung.

CARA MENJALANKAN (XAMPP + JAVA + PYTHON):
1. Salin folder SIPARKIR_Java_PHP_Python ke C:\xampp\htdocs\
2. Jalankan Apache dan MySQL melalui XAMPP Control Panel.
3. Buka http://localhost/SIPARKIR_Java_PHP_Python/setup.php lalu klik
   "Buat Database, Tabel & Akun Demo".
4. (Opsional) Jalankan start_java.bat agar service tarif Java aktif di port 8081.
5. Buka http://localhost/SIPARKIR_Java_PHP_Python/ di browser.

ANALISIS PYTHON:
  python python\analisis.py laporan-siparkir.csv
  python python\analisis.py laporan-siparkir.csv --json

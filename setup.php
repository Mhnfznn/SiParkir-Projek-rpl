<?php
require __DIR__ . '/config.php';
$message = '';
$error = '';

function seedDefaultState(PDO $pdo): void {
  $exists = (int)$pdo->query('SELECT COUNT(*) FROM app_state WHERE id = 1')->fetchColumn();
  if ($exists > 0) return;

  $now = time();
  $iso = static fn(int $offsetSec) => gmdate('Y-m-d\TH:i:s\Z', $now + $offsetSec);
  $today = date('Y-m-d');

  $state = [
    'areas' => [
      ['id' => 'area-motor-utama', 'name' => 'Parkir Motor Gedung Utama', 'type' => 'Motor', 'capacity' => 60, 'zoneCode' => 'A'],
      ['id' => 'area-mobil-basement', 'name' => 'Basement Mobil Rektorat', 'type' => 'Mobil', 'capacity' => 32, 'zoneCode' => 'B'],
      ['id' => 'area-campuran-ft', 'name' => 'Parkir Fakultas Ilmu Komputer', 'type' => 'Campuran', 'capacity' => 40, 'zoneCode' => 'C'],
      ['id' => 'area-eco-green', 'name' => 'Zona Kendaraan Listrik & Sepeda', 'type' => 'Motor', 'capacity' => 24, 'zoneCode' => 'E'],
    ],
    'vehicles' => [
      ['id' => 'veh-1', 'plate' => 'B 4821 UEU', 'owner' => 'Budi Santoso', 'ownerUsername' => 'mahasiswa', 'kind' => 'Motor', 'role' => 'Mahasiswa', 'identity' => '20240801042', 'brand' => 'Honda Vario 160', 'status' => 'Aktif', 'created' => $iso(-86400 * 10)],
      ['id' => 'veh-2', 'plate' => 'B 1945 DOS', 'owner' => 'Dr. Sinta Wijaya', 'ownerUsername' => 'dosen', 'kind' => 'Mobil', 'role' => 'Dosen', 'identity' => 'NIP-19870412', 'brand' => 'Toyota Yaris Cross', 'status' => 'Aktif', 'created' => $iso(-86400 * 8)],
      ['id' => 'veh-3', 'plate' => 'B 3390 KJB', 'owner' => 'Budi Santoso', 'ownerUsername' => 'mahasiswa', 'kind' => 'Motor', 'role' => 'Mahasiswa', 'identity' => '20240801042', 'brand' => 'Yamaha NMAX', 'status' => 'Aktif', 'created' => $iso(-3600 * 5)],
      ['id' => 'veh-4', 'plate' => 'B 2710 STF', 'owner' => 'Rizky Ramadhan', 'ownerUsername' => 'rizky', 'kind' => 'Mobil', 'role' => 'Mahasiswa', 'identity' => '20240801109', 'brand' => 'Honda Brio RS', 'status' => 'Aktif', 'created' => $iso(-86400 * 4)],
      ['id' => 'veh-5', 'plate' => 'B 6120 EVG', 'owner' => 'Ayu Lestari', 'ownerUsername' => 'ayu', 'kind' => 'Motor', 'role' => 'Tenaga Kependidikan', 'identity' => 'NIP-19920815', 'brand' => 'Alva Cervo EV', 'status' => 'Aktif', 'created' => $iso(-1800)],
    ],
    'transactions' => [
      ['id' => 'trx-1', 'vehicleId' => 'veh-1', 'plate' => 'B 4821 UEU', 'driver' => 'Budi Santoso', 'ownerUsername' => 'mahasiswa', 'kind' => 'Motor', 'areaId' => 'area-motor-utama', 'slotCode' => 'A-04', 'status' => 'Di Dalam', 'fee' => 0, 'inAt' => $iso(-5400), 'outAt' => null],
      ['id' => 'trx-2', 'vehicleId' => 'veh-2', 'plate' => 'B 1945 DOS', 'driver' => 'Dr. Sinta Wijaya', 'ownerUsername' => 'dosen', 'kind' => 'Mobil', 'areaId' => 'area-mobil-basement', 'slotCode' => 'B-02', 'status' => 'Di Dalam', 'fee' => 0, 'inAt' => $iso(-7800), 'outAt' => null],
      ['id' => 'trx-3', 'vehicleId' => 'veh-4', 'plate' => 'B 2710 STF', 'driver' => 'Rizky Ramadhan', 'ownerUsername' => 'rizky', 'kind' => 'Mobil', 'areaId' => 'area-campuran-ft', 'slotCode' => 'C-07', 'status' => 'Sudah Keluar', 'fee' => 5000, 'inAt' => $iso(-28800), 'outAt' => $iso(-18000)],
    ],
    'guests' => [
      ['id' => 'gst-1', 'vehicleId' => 'veh-guest-1', 'name' => 'Hendra Gunawan (Tamu Seminar)', 'plate' => 'B 8891 XYZ', 'kind' => 'Mobil', 'fee' => 5000, 'status' => 'Aktif', 'created' => $iso(-4200)],
    ],
    'violations' => [
      ['id' => 'vio-1', 'vehicleId' => 'veh-1', 'plate' => 'B 4821 UEU', 'reportedBy' => 'admin', 'type' => 'Pelanggaran', 'date' => $today, 'status' => 'Selesai', 'detail' => 'Parkir melewati garis batas blok A — sudah ditegur dan dirapikan.'],
      ['id' => 'vio-2', 'vehicleId' => 'veh-2', 'plate' => 'B 1945 DOS', 'reportedBy' => 'dosen', 'type' => 'Kehilangan', 'date' => $today, 'status' => 'Diproses', 'detail' => 'Laporan helm tertinggal di dekat pos pemeriksaan Basement B.'],
    ],
    'ecoActivities' => [
      ['id' => 'eco-1', 'participant' => 'Budi Santoso', 'username' => 'mahasiswa', 'activity' => 'Berjalan kaki / bersepeda', 'points' => 10, 'created' => $iso(-86400 * 2)],
      ['id' => 'eco-2', 'participant' => 'Budi Santoso', 'username' => 'mahasiswa', 'activity' => 'Transportasi umum', 'points' => 15, 'created' => $iso(-86400)],
      ['id' => 'eco-3', 'participant' => 'Dr. Sinta Wijaya', 'username' => 'dosen', 'activity' => 'Berbagi kendaraan', 'points' => 15, 'created' => $iso(-43200)],
      ['id' => 'eco-4', 'participant' => 'Ayu Lestari', 'username' => 'dosen', 'activity' => 'Kendaraan listrik', 'points' => 20, 'created' => $iso(-14400)],
    ],
  ];

  $stmt = $pdo->prepare('INSERT INTO app_state (id, state_json) VALUES (1, ?)');
  $stmt->execute([json_encode($state, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
  try {
    $pdo = new PDO('mysql:host=' . DB_HOST . ';charset=utf8mb4', DB_USER, DB_PASS, [
      PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    ]);
    $pdo->exec('CREATE DATABASE IF NOT EXISTS `' . DB_NAME . '` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    $pdo->exec('USE `' . DB_NAME . '`');
    $pdo->exec("CREATE TABLE IF NOT EXISTS app_state (
      id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
      state_json LONGTEXT NOT NULL,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

    $pdo->exec("CREATE TABLE IF NOT EXISTS users (
      id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      username VARCHAR(64) NOT NULL UNIQUE,
      full_name VARCHAR(120) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      role ENUM('admin', 'user') NOT NULL DEFAULT 'user',
      category VARCHAR(60) NOT NULL DEFAULT 'Mahasiswa',
      identity VARCHAR(64) NOT NULL DEFAULT '',
      is_active TINYINT(1) NOT NULL DEFAULT 1,
      last_login_at TIMESTAMP NULL DEFAULT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci");

    $count = (int)$pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
    if ($count === 0) {
      $ins = $pdo->prepare('INSERT INTO users (username, full_name, password_hash, role, category, identity, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)');
      $ins->execute(['admin', 'Administrator Parkir', password_hash('admin123', PASSWORD_DEFAULT), 'admin', 'Super Admin', 'ADM-001']);
      $ins->execute(['mahasiswa', 'Budi Santoso', password_hash('user123', PASSWORD_DEFAULT), 'user', 'Mahasiswa', '20240801042']);
      $ins->execute(['dosen', 'Dr. Sinta Wijaya', password_hash('user123', PASSWORD_DEFAULT), 'user', 'Dosen', 'NIP-19870412']);
    }

    seedDefaultState($pdo);
    $message = 'Database, tabel users, dan data awal SIPARKIR berhasil dibuat. Akun demo siap digunakan!';
  } catch (Throwable $e) {
    $error = $e->getMessage();
  }
}
?>
<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Setup SIPARKIR</title>
  <style>
    body{font-family:'Segoe UI',Arial,sans-serif;background:#0b1020;color:#e8eefc;display:grid;place-items:center;min-height:95vh;margin:0;padding:18px}
    .card{background:#151d34;border:1px solid #ffffff1a;padding:32px;border-radius:20px;max-width:540px;width:100%;box-shadow:0 24px 60px #0008}
    h2{margin:0 0 10px;font-size:22px}
    p{line-height:1.6;color:#9eb0d0;font-size:14px}
    .creds{background:#0f1629;border:1px solid #ffffff12;border-radius:12px;padding:14px;margin:16px 0;font-size:13px;line-height:1.8}
    .creds code{background:#4f7cff25;color:#8bb0ff;padding:2px 7px;border-radius:6px}
    button{background:linear-gradient(135deg,#4f7cff,#22d3ee);color:#fff;border:0;padding:12px 22px;border-radius:10px;cursor:pointer;font-weight:700;font-size:14px}
    a.btn-link{display:inline-block;margin-top:10px;color:#34d399;font-weight:700;text-decoration:none}
    .ok{background:#10b98120;border:1px solid #10b98140;color:#6ee7b7;padding:12px;border-radius:10px;margin:12px 0;font-size:13px}
    .err{background:#f43f5e20;border:1px solid #f43f5e40;color:#fda4af;padding:12px;border-radius:10px;margin:12px 0;font-size:13px}
  </style>
</head>
<body>
  <div class="card">
    <h2>Instalasi Database SIPARKIR</h2>
    <p>Langkah ini membuat database <b>siparkir</b>, tabel <code>app_state</code> &amp; <code>users</code>, serta akun demo Admin &amp; User.</p>
    <div class="creds">
      <div><strong>Status Akun Awal:</strong> Akun administrator dan pengguna awal telah diinisialisasi ke database. Demi keamanan, segera ubah password bawaan setelah login pertama.</div>
    </div>
    <?php if ($message): ?>
      <div class="ok"><?= htmlspecialchars($message) ?></div>
      <a class="btn-link" href="index.html">→ Buka Halaman Login SIPARKIR</a>
    <?php elseif ($error): ?>
      <div class="err"><?= htmlspecialchars($error) ?></div>
    <?php endif; ?>
    <form method="post" style="margin-top:14px"><button type="submit">Buat Database, Tabel &amp; Akun Demo</button></form>
    <p style="font-size:12px;margin-top:16px">Pastikan Apache dan MySQL di XAMPP sudah aktif.</p>
  </div>
</body>
</html>

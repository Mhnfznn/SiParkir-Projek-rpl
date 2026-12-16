<?php
require __DIR__ . '/config.php';

if (session_status() === PHP_SESSION_NONE) {
  session_set_cookie_params([
    'httponly' => true,
    'samesite' => 'Lax',
  ]);
  session_start();
}

header('Content-Type: application/json; charset=utf-8');

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

function jsonOut(int $code, array $payload): void {
  http_response_code($code);
  echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}

function readJsonBody(): array {
  $raw = file_get_contents('php://input');
  if ($raw === false || trim($raw) === '') return [];
  $decoded = json_decode($raw, true);
  return is_array($decoded) ? $decoded : [];
}

function ensureSchema(PDO $pdo): void {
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
}

function sanitizeUserRow(array $row): array {
  return [
    'id' => (int)$row['id'],
    'username' => (string)$row['username'],
    'fullName' => (string)$row['full_name'],
    'role' => (string)$row['role'],
    'category' => (string)$row['category'],
    'identity' => (string)$row['identity'],
    'isActive' => (bool)$row['is_active'],
    'lastLoginAt' => $row['last_login_at'] ?? null,
    'createdAt' => $row['created_at'] ?? null,
  ];
}

function currentUser(): ?array {
  return isset($_SESSION['user']) && is_array($_SESSION['user']) ? $_SESSION['user'] : null;
}

function requireAuth(): array {
  $u = currentUser();
  if (!$u) jsonOut(401, ['ok' => false, 'error' => 'Silakan login terlebih dahulu.']);
  return $u;
}

function requireAdmin(): array {
  $u = requireAuth();
  if (($u['role'] ?? '') !== 'admin') {
    jsonOut(403, ['ok' => false, 'error' => 'Akses ditolak. Fitur ini khusus Administrator.']);
  }
  return $u;
}

function checkJavaHealth(): array {
  $ctx = stream_context_create(['http' => ['timeout' => 1.5]]);
  $res = @file_get_contents(JAVA_SERVICE_URL . '/health', false, $ctx);
  if ($res === false) return ['online' => false, 'detail' => null];
  $data = json_decode($res, true);
  return ['online' => is_array($data) && !empty($data['ok']), 'detail' => $data];
}

function loadState(PDO $pdo): array {
  $row = $pdo->query('SELECT state_json FROM app_state WHERE id = 1')->fetch();
  if ($row && !empty($row['state_json'])) {
    $decoded = json_decode($row['state_json'], true);
    if (is_array($decoded)) return normalizeState($decoded);
  }
  return normalizeState([]);
}

function normalizeState(array $raw): array {
  $allowed = ['areas', 'vehicles', 'transactions', 'guests', 'violations', 'ecoActivities'];
  $state = [];
  foreach ($allowed as $key) {
    $state[$key] = isset($raw[$key]) && is_array($raw[$key]) ? array_values($raw[$key]) : [];
  }
  return $state;
}

function saveState(PDO $pdo, array $state): void {
  $json = json_encode(normalizeState($state), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  $st = $pdo->prepare('INSERT INTO app_state (id, state_json) VALUES (1, ?) ON DUPLICATE KEY UPDATE state_json = VALUES(state_json)');
  $st->execute([$json]);
}

function filterStateForUser(array $state, array $user): array {
  $uname = strtolower($user['username']);
  $myVehicleIds = [];
  $myPlates = [];
  $vehicles = [];
  foreach ($state['vehicles'] as $v) {
    $ownerU = strtolower((string)($v['ownerUsername'] ?? ''));
    $ownerId = (string)($v['identity'] ?? '');
    if ($ownerU === $uname || ($user['identity'] !== '' && $ownerId === $user['identity'])) {
      $vehicles[] = $v;
      if (!empty($v['id'])) $myVehicleIds[$v['id']] = true;
      if (!empty($v['plate'])) $myPlates[strtoupper($v['plate'])] = true;
    }
  }

  $transactions = [];
  foreach ($state['transactions'] as $t) {
    $tU = strtolower((string)($t['ownerUsername'] ?? ''));
    $tVid = (string)($t['vehicleId'] ?? '');
    $tPlate = strtoupper((string)($t['plate'] ?? ''));
    if ($tU === $uname || isset($myVehicleIds[$tVid]) || isset($myPlates[$tPlate])) {
      $transactions[] = $t;
    }
  }

  $violations = [];
  foreach ($state['violations'] as $vio) {
    $rBy = strtolower((string)($vio['reportedBy'] ?? ''));
    $vVid = (string)($vio['vehicleId'] ?? '');
    $vPlate = strtoupper((string)($vio['plate'] ?? ''));
    if ($rBy === $uname || isset($myVehicleIds[$vVid]) || isset($myPlates[$vPlate])) {
      $violations[] = $vio;
    }
  }

  // Hitung okupansi area tanpa membocorkan data pemilik kendaraan lain
  $areaOccupied = [];
  foreach ($state['transactions'] as $t) {
    if (in_array($t['status'] ?? '', ['Di Dalam', 'Menunggu Pembayaran'], true) && !empty($t['areaId'])) {
      $aid = $t['areaId'];
      $areaOccupied[$aid] = ($areaOccupied[$aid] ?? 0) + 1;
    }
  }
  $occupiedSlotsByArea = [];
  foreach ($state['transactions'] as $t) {
    if (($t['status'] ?? '') === 'Di Dalam' && !empty($t['areaId']) && !empty($t['slotCode'])) {
      $occupiedSlotsByArea[$t['areaId']][] = $t['slotCode'];
    }
  }

  return [
    'areas' => $state['areas'],
    'vehicles' => $vehicles,
    'transactions' => $transactions,
    'guests' => [],
    'violations' => $violations,
    'ecoActivities' => $state['ecoActivities'],
    'areaOccupied' => $areaOccupied,
    'occupiedSlotsByArea' => $occupiedSlotsByArea,
  ];
}

function computePhpAnalytics(array $state): array {
  $transactions = $state['transactions'] ?? [];
  $areas = $state['areas'] ?? [];
  $areaNames = [];
  foreach ($areas as $a) {
    if (!empty($a['id'])) $areaNames[$a['id']] = $a['name'] ?? 'Area';
  }
  $statusCounts = [];
  $areaCounts = [];
  $kindCounts = [];
  $totalRevenue = 0;

  foreach ($transactions as $t) {
    $st = $t['status'] ?? 'Tidak diketahui';
    $statusCounts[$st] = ($statusCounts[$st] ?? 0) + 1;
    $aName = $areaNames[$t['areaId'] ?? ''] ?? 'Area Lainnya';
    $areaCounts[$aName] = ($areaCounts[$aName] ?? 0) + 1;
    $k = $t['kind'] ?? 'Motor';
    $kindCounts[$k] = ($kindCounts[$k] ?? 0) + 1;
    $totalRevenue += (int)($t['fee'] ?? 0);
  }
  foreach ($state['guests'] ?? [] as $g) {
    $totalRevenue += (int)($g['fee'] ?? 0);
  }

  return [
    'ok' => true,
    'engine' => 'php',
    'total_transactions' => count($transactions),
    'active_count' => $statusCounts['Di Dalam'] ?? 0,
    'completed_count' => $statusCounts['Sudah Keluar'] ?? 0,
    'total_revenue' => $totalRevenue,
    'status_counts' => $statusCounts,
    'area_counts' => $areaCounts,
    'kind_counts' => $kindCounts,
  ];
}

// Java tariff proxy (boleh diakses oleh user terautentikasi maupun preview kalkulator)
if ($action === 'java_fee') {
  $hours = max(1, min(720, (int)($_GET['hours'] ?? 1)));
  $kind = preg_replace('/[^a-zA-Z]/', '', (string)($_GET['kind'] ?? 'Motor')) ?: 'Motor';
  $url = JAVA_SERVICE_URL . '/fee?hours=' . $hours . '&kind=' . urlencode($kind);
  $ctx = stream_context_create(['http' => ['timeout' => 2.5]]);
  $result = @file_get_contents($url, false, $ctx);
  if ($result === false) {
    $kLower = strtolower($kind);
    $flatFee = in_array($kLower, ['mobil', 'truk', 'tamu'], true) ? 5000 : 2000;
    jsonOut(200, [
      'ok' => true,
      'source' => 'php-fallback',
      'kind' => $kind,
      'hours' => $hours,
      'firstHour' => $flatFee,
      'nextHour' => 0,
      'fee' => $flatFee,
      'currency' => 'IDR',
      'note' => 'Tarif tetap berlaku (Motor Rp2.000, Mobil/Truk Rp5.000).',
    ]);
  }
  echo $result;
  exit;
}

if ($action === 'java_health') {
  jsonOut(200, ['ok' => true, 'java' => checkJavaHealth()]);
}

try {
  $pdo = db();
  ensureSchema($pdo);

  if ($action === 'public_telemetry' && $method === 'GET') {
    $state = loadState($pdo);
    $cap = 0;
    foreach ($state['areas'] as $a) $cap += (int)($a['capacity'] ?? 0);
    $used = 0;
    foreach ($state['transactions'] as $t) {
      if (in_array($t['status'] ?? '', ['Di Dalam', 'Menunggu Pembayaran'], true)) $used++;
    }
    $eco = 0;
    foreach ($state['ecoActivities'] as $e) $eco += (int)($e['points'] ?? 0);
    jsonOut(200, [
      'ok' => true,
      'telemetry' => [
        'totalCapacity' => $cap,
        'occupied' => $used,
        'available' => max(0, $cap - $used),
        'totalEcoPoints' => $eco,
        'areaCount' => count($state['areas']),
      ],
      'java' => checkJavaHealth(),
    ]);
  }

  if ($action === 'session' && $method === 'GET') {
    jsonOut(200, [
      'ok' => true,
      'user' => currentUser(),
      'java' => checkJavaHealth(),
    ]);
  }

  if ($action === 'login' && $method === 'POST') {
    $body = readJsonBody();
    $username = trim((string)($body['username'] ?? ''));
    $password = (string)($body['password'] ?? '');
    if ($username === '' || $password === '') {
      jsonOut(400, ['ok' => false, 'error' => 'Username dan password wajib diisi.']);
    }

    $stmt = $pdo->prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?) OR (identity <> "" AND LOWER(identity) = LOWER(?)) LIMIT 1');
    $stmt->execute([$username, $username]);
    $row = $stmt->fetch();
    if (!$row || !password_verify($password, $row['password_hash'])) {
      jsonOut(401, ['ok' => false, 'error' => 'Username / NIM atau password salah.']);
    }
    if (!(int)$row['is_active']) {
      jsonOut(403, ['ok' => false, 'error' => 'Akun dinonaktifkan oleh Administrator.']);
    }

    $pdo->prepare('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?')->execute([$row['id']]);
    session_regenerate_id(true);
    $safeUser = sanitizeUserRow($row);
    $_SESSION['user'] = $safeUser;
    jsonOut(200, ['ok' => true, 'user' => $safeUser]);
  }

  if ($action === 'register' && $method === 'POST') {
    $body = readJsonBody();
    $username = strtolower(trim((string)($body['username'] ?? '')));
    $fullName = trim((string)($body['fullName'] ?? ''));
    $password = (string)($body['password'] ?? '');
    $category = trim((string)($body['category'] ?? 'Mahasiswa'));
    $identity = trim((string)($body['identity'] ?? ''));

    if (!preg_match('/^[a-z0-9._-]{3,32}$/', $username)) {
      jsonOut(400, ['ok' => false, 'error' => 'Username harus 3-32 karakter (huruf, angka, titik, atau garis bawah).']);
    }
    if (strlen($fullName) < 3) {
      jsonOut(400, ['ok' => false, 'error' => 'Nama lengkap minimal 3 karakter.']);
    }
    if (strlen($password) < 6) {
      jsonOut(400, ['ok' => false, 'error' => 'Password minimal 6 karakter.']);
    }
    if (!in_array($category, ['Mahasiswa', 'Dosen', 'Tenaga Kependidikan'], true)) {
      $category = 'Mahasiswa';
    }

    $exists = $pdo->prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1');
    $exists->execute([$username]);
    if ($exists->fetch()) {
      jsonOut(409, ['ok' => false, 'error' => 'Username sudah terdaftar. Gunakan username lain.']);
    }

    $ins = $pdo->prepare('INSERT INTO users (username, full_name, password_hash, role, category, identity, is_active, last_login_at) VALUES (?, ?, ?, "user", ?, ?, 1, CURRENT_TIMESTAMP)');
    $ins->execute([$username, $fullName, password_hash($password, PASSWORD_DEFAULT), $category, $identity]);
    $newId = (int)$pdo->lastInsertId();
    $row = $pdo->query("SELECT * FROM users WHERE id = {$newId}")->fetch();
    session_regenerate_id(true);
    $safeUser = sanitizeUserRow($row);
    $_SESSION['user'] = $safeUser;
    jsonOut(201, ['ok' => true, 'user' => $safeUser]);
  }

  if ($action === 'logout' && $method === 'POST') {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
      $p = session_get_cookie_params();
      setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
    }
    session_destroy();
    jsonOut(200, ['ok' => true]);
  }

  // Ambil state sesuai role (Admin: penuh, User: terfilter milik sendiri + area publik)
  if ($action === '' && $method === 'GET') {
    $user = requireAuth();
    $state = loadState($pdo);
    if ($user['role'] === 'admin') {
      jsonOut(200, ['ok' => true, 'role' => 'admin', 'state' => $state]);
    }
    jsonOut(200, ['ok' => true, 'role' => 'user', 'state' => filterStateForUser($state, $user)]);
  }

  // Simpan penuh hanya oleh Admin
  if ($action === '' && $method === 'POST') {
    requireAdmin();
    $body = readJsonBody();
    if (!isset($body['state']) || !is_array($body['state'])) {
      jsonOut(400, ['ok' => false, 'error' => 'Format data tidak valid.']);
    }
    saveState($pdo, $body['state']);
    jsonOut(200, ['ok' => true, 'message' => 'Data tersimpan di MySQL']);
  }

  // Aksi khusus User yang aman terhadap state bersama
  if ($action === 'user_mutation' && $method === 'POST') {
    $user = requireAuth();
    $body = readJsonBody();
    $op = (string)($body['op'] ?? '');
    $payload = is_array($body['payload'] ?? null) ? $body['payload'] : [];
    $state = loadState($pdo);
    $uname = strtolower($user['username']);

    if ($op === 'save_vehicle') {
      $plate = strtoupper(trim((string)($payload['plate'] ?? '')));
      $kind = in_array($payload['kind'] ?? '', ['Motor', 'Mobil', 'Truk'], true) ? $payload['kind'] : 'Motor';
      $brand = trim((string)($payload['brand'] ?? ''));
      $energyType = in_array($payload['energyType'] ?? '', ['Bensin', 'Diesel', 'Listrik (EV)', 'Hybrid'], true) ? $payload['energyType'] : 'Bensin';
      $vid = trim((string)($payload['id'] ?? ''));
      if ($plate === '') jsonOut(400, ['ok' => false, 'error' => 'Nomor polisi wajib diisi.']);
      foreach ($state['vehicles'] as $v) {
        if (strtoupper($v['plate']) === $plate && ($v['id'] ?? '') !== $vid) {
          jsonOut(409, ['ok' => false, 'error' => 'Nomor polisi sudah terdaftar.']);
        }
      }
      if ($vid !== '') {
        $updated = false;
        foreach ($state['vehicles'] as &$v) {
          if ($v['id'] === $vid && strtolower((string)($v['ownerUsername'] ?? '')) === $uname) {
            $v['plate'] = $plate;
            $v['kind'] = $kind;
            $v['brand'] = $brand;
            $v['energyType'] = $energyType;
            $v['owner'] = $user['fullName'];
            $v['role'] = $user['category'];
            $v['identity'] = $user['identity'];
            $updated = true;
            break;
          }
        }
        unset($v);
        if (!$updated) jsonOut(403, ['ok' => false, 'error' => 'Kendaraan tidak ditemukan atau bukan milik Anda.']);
      } else {
        $state['vehicles'][] = [
          'id' => 'veh-' . bin2hex(random_bytes(4)),
          'plate' => $plate,
          'owner' => $user['fullName'],
          'ownerUsername' => $user['username'],
          'kind' => $kind,
          'role' => $user['category'],
          'identity' => $user['identity'],
          'brand' => $brand,
          'energyType' => $energyType,
          'status' => 'Aktif',
          'created' => gmdate('Y-m-d\TH:i:s\Z'),
        ];
      }
      saveState($pdo, $state);
      jsonOut(200, ['ok' => true, 'state' => filterStateForUser($state, $user)]);
    }

    if ($op === 'delete_vehicle') {
      $vid = (string)($payload['id'] ?? '');
      foreach ($state['transactions'] as $t) {
        if (($t['vehicleId'] ?? '') === $vid && ($t['status'] ?? '') === 'Di Dalam') {
          jsonOut(400, ['ok' => false, 'error' => 'Kendaraan sedang berada di area parkir.']);
        }
      }
      $before = count($state['vehicles']);
      $state['vehicles'] = array_values(array_filter(
        $state['vehicles'],
        static fn($v) => !(($v['id'] ?? '') === $vid && strtolower((string)($v['ownerUsername'] ?? '')) === $uname)
      ));
      if (count($state['vehicles']) === $before) {
        jsonOut(403, ['ok' => false, 'error' => 'Kendaraan tidak ditemukan atau bukan milik Anda.']);
      }
      saveState($pdo, $state);
      jsonOut(200, ['ok' => true, 'state' => filterStateForUser($state, $user)]);
    }

    if ($op === 'report_incident') {
      $type = in_array($payload['type'] ?? '', ['Kehilangan', 'Kerusakan', 'Keluhan', 'Pelanggaran', 'Lainnya'], true)
        ? $payload['type'] : 'Kehilangan';
      $detail = trim((string)($payload['detail'] ?? ''));
      $vid = (string)($payload['vehicleId'] ?? '');
      if ($detail === '') jsonOut(400, ['ok' => false, 'error' => 'Keterangan laporan wajib diisi.']);
      $plate = '';
      foreach ($state['vehicles'] as $v) {
        if (($v['id'] ?? '') === $vid && strtolower((string)($v['ownerUsername'] ?? '')) === $uname) {
          $plate = $v['plate'];
          break;
        }
      }
      array_unshift($state['violations'], [
        'id' => 'vio-' . bin2hex(random_bytes(4)),
        'vehicleId' => $plate !== '' ? $vid : '',
        'plate' => $plate,
        'reportedBy' => $user['username'],
        'type' => $type,
        'date' => date('Y-m-d'),
        'status' => 'Dilaporkan',
        'detail' => $detail,
      ]);
      saveState($pdo, $state);
      jsonOut(200, ['ok' => true, 'state' => filterStateForUser($state, $user)]);
    }

    if ($op === 'add_eco') {
      $awards = [
        'Berjalan kaki / bersepeda' => 10,
        'Transportasi umum' => 15,
        'Berbagi kendaraan' => 15,
        'Kendaraan listrik' => 20,
        'Aksi bersih kampus' => 20,
      ];
      $activity = (string)($payload['activity'] ?? '');
      if (!isset($awards[$activity])) {
        jsonOut(400, ['ok' => false, 'error' => 'Jenis aktivitas Eco Point tidak valid.']);
      }
      array_unshift($state['ecoActivities'], [
        'id' => 'eco-' . bin2hex(random_bytes(4)),
        'participant' => $user['fullName'],
        'username' => $user['username'],
        'activity' => $activity,
        'points' => $awards[$activity],
        'created' => gmdate('Y-m-d\TH:i:s\Z'),
      ]);
      saveState($pdo, $state);
      jsonOut(200, ['ok' => true, 'state' => filterStateForUser($state, $user)]);
    }

    if ($op === 'self_checkin') {
      $vid = (string)($payload['vehicleId'] ?? '');
      $aid = (string)($payload['areaId'] ?? '');
      $slotCode = strtoupper(trim((string)($payload['slotCode'] ?? '')));

      $vehicle = null;
      foreach ($state['vehicles'] as $v) {
        if (($v['id'] ?? '') === $vid && strtolower((string)($v['ownerUsername'] ?? '')) === $uname) {
          $vehicle = $v;
          break;
        }
      }
      if (!$vehicle) jsonOut(403, ['ok' => false, 'error' => 'Kendaraan tidak ditemukan atau bukan milik Anda.']);

      $area = null;
      foreach ($state['areas'] as $a) {
        if (($a['id'] ?? '') === $aid) { $area = $a; break; }
      }
      if (!$area) jsonOut(404, ['ok' => false, 'error' => 'Area parkir tidak ditemukan.']);
      $areaType = $area['type'] ?? '';
      $vehKind = $vehicle['kind'] ?? 'Motor';
      $kindMatch = $areaType === 'Campuran' || $areaType === $vehKind || ($vehKind === 'Truk' && $areaType === 'Mobil') || ($vehKind === 'Mobil' && $areaType === 'Truk');
      if (!$kindMatch) {
        jsonOut(400, ['ok' => false, 'error' => 'Jenis kendaraan tidak sesuai dengan area parkir.']);
      }

      $occupiedCount = 0;
      foreach ($state['transactions'] as $t) {
        if (in_array($t['status'] ?? '', ['Di Dalam', 'Menunggu Pembayaran'], true)) {
          if (($t['vehicleId'] ?? '') === $vid) {
            jsonOut(409, ['ok' => false, 'error' => 'Kendaraan Anda sudah tercatat di dalam area parkir.']);
          }
          if (($t['areaId'] ?? '') === $aid) {
            $occupiedCount++;
          }
        }
      }
      if ($occupiedCount >= (int)($area['capacity'] ?? 0)) {
        jsonOut(400, ['ok' => false, 'error' => 'Kapasitas area parkir sudah penuh.']);
      }

      $transactionId = 'trx-' . bin2hex(random_bytes(4));
      array_unshift($state['transactions'], [
        'id' => $transactionId,
        'vehicleId' => $vehicle['id'],
        'plate' => $vehicle['plate'],
        'driver' => $vehicle['owner'],
        'ownerUsername' => $user['username'],
        'kind' => $vehicle['kind'],
        'areaId' => $area['id'],
        'slotCode' => '',
        'status' => 'Di Dalam',
        'fee' => 0,
        'inAt' => gmdate('Y-m-d\TH:i:s\Z'),
        'outAt' => null,
      ]);
      $earnedEco = false;
      if (($vehicle['energyType'] ?? '') === 'Listrik (EV)') {
        array_unshift($state['ecoActivities'], [
          'id' => 'eco-' . bin2hex(random_bytes(4)),
          'participant' => $user['fullName'],
          'username' => $user['username'],
          'activity' => 'Kendaraan listrik',
          'points' => 20,
          'transactionId' => $transactionId,
          'created' => gmdate('Y-m-d\TH:i:s\Z'),
        ]);
        $earnedEco = true;
      }
      saveState($pdo, $state);
      jsonOut(200, ['ok' => true, 'state' => filterStateForUser($state, $user), 'earnedEco' => $earnedEco ?? false]);
    }

    if ($op === 'init_checkout_qris' || $op === 'self_checkout') {
      $trxId = (string)($payload['trxId'] ?? '');
      $found = false;
      $fee = 0;
      foreach ($state['transactions'] as &$t) {
        if (($t['id'] ?? '') === $trxId && in_array($t['status'] ?? '', ['Di Dalam', 'Menunggu Pembayaran'], true)) {
          $ownerMatch = strtolower((string)($t['ownerUsername'] ?? '')) === $uname;
          if (!$ownerMatch) {
            foreach ($state['vehicles'] as $v) {
              if (($v['id'] ?? '') === ($t['vehicleId'] ?? '') && strtolower((string)($v['ownerUsername'] ?? '')) === $uname) {
                $ownerMatch = true;
                break;
              }
            }
          }
          if ($ownerMatch) {
            $kLower = strtolower((string)($t['kind'] ?? 'Motor'));
            $fee = in_array($kLower, ['mobil', 'truk', 'tamu'], true) ? 5000 : 2000;
            $t['status'] = 'Menunggu Pembayaran';
            $t['paymentMethod'] = 'QRIS';
            $t['paymentStatus'] = 'pending';
            $t['qrisRef'] = $t['qrisRef'] ?? ('QRIS-' . strtoupper(bin2hex(random_bytes(3))));
            $t['fee'] = $fee;
            $t['gateOpen'] = false;
            $t['outAt'] = null;
            $found = true;
            break;
          }
        }
      }
      unset($t);
      if (!$found) jsonOut(404, ['ok' => false, 'error' => 'Transaksi parkir aktif tidak ditemukan.']);
      saveState($pdo, $state);
      jsonOut(200, ['ok' => true, 'paid' => false, 'gateOpen' => false, 'fee' => $fee, 'state' => filterStateForUser($state, $user)]);
    }

    if ($op === 'check_qris_status') {
      $trxId = (string)($payload['trxId'] ?? '');
      foreach ($state['transactions'] as $t) {
        if (($t['id'] ?? '') === $trxId) {
          $paid = (($t['paymentStatus'] ?? '') === 'paid') && (($t['status'] ?? '') === 'Sudah Keluar');
          jsonOut(200, [
            'ok' => true,
            'paid' => $paid,
            'gateOpen' => $paid,
            'status' => $t['status'] ?? 'Menunggu Pembayaran',
            'state' => filterStateForUser($state, $user),
          ]);
        }
      }
      jsonOut(404, ['ok' => false, 'error' => 'Transaksi tidak ditemukan.']);
    }

    if ($op === 'confirm_qris_payment') {
      $trxId = (string)($payload['trxId'] ?? '');
      $found = false;
      $fee = 0;
      foreach ($state['transactions'] as &$t) {
        if (($t['id'] ?? '') === $trxId && in_array($t['status'] ?? '', ['Di Dalam', 'Menunggu Pembayaran'], true)) {
          $ownerMatch = strtolower((string)($t['ownerUsername'] ?? '')) === $uname;
          if (!$ownerMatch) {
            foreach ($state['vehicles'] as $v) {
              if (($v['id'] ?? '') === ($t['vehicleId'] ?? '') && strtolower((string)($v['ownerUsername'] ?? '')) === $uname) {
                $ownerMatch = true;
                break;
              }
            }
          }
          if ($ownerMatch) {
            $kLower = strtolower((string)($t['kind'] ?? 'Motor'));
            $fee = in_array($kLower, ['mobil', 'truk', 'tamu'], true) ? 5000 : 2000;
            $nowIso = gmdate('Y-m-d\TH:i:s\Z');
            $t['paymentMethod'] = 'QRIS';
            $t['paymentStatus'] = 'paid';
            $t['paidAt'] = $nowIso;
            $t['outAt'] = $nowIso;
            $t['fee'] = $fee;
            $t['status'] = 'Sudah Keluar';
            $t['gateOpen'] = true;
            $found = true;
            break;
          }
        }
      }
      unset($t);
      if (!$found) jsonOut(404, ['ok' => false, 'error' => 'Transaksi menunggu pembayaran tidak ditemukan.']);
      saveState($pdo, $state);
      jsonOut(200, ['ok' => true, 'paid' => true, 'gateOpen' => true, 'fee' => $fee, 'state' => filterStateForUser($state, $user)]);
    }

    jsonOut(400, ['ok' => false, 'error' => 'Operasi user tidak dikenal.']);
  }

  // Manajemen Pengguna (Khusus Admin)
  if ($action === 'users' && $method === 'GET') {
    requireAdmin();
    $rows = $pdo->query('SELECT * FROM users ORDER BY role ASC, id ASC')->fetchAll();
    jsonOut(200, ['ok' => true, 'users' => array_map('sanitizeUserRow', $rows)]);
  }

  if ($action === 'user_create' && $method === 'POST') {
    requireAdmin();
    $body = readJsonBody();
    $username = strtolower(trim((string)($body['username'] ?? '')));
    $fullName = trim((string)($body['fullName'] ?? ''));
    $password = (string)($body['password'] ?? 'user123');
    $role = ($body['role'] ?? 'user') === 'admin' ? 'admin' : 'user';
    $category = trim((string)($body['category'] ?? ($role === 'admin' ? 'Administrator' : 'Mahasiswa')));
    $identity = trim((string)($body['identity'] ?? ''));

    if (!preg_match('/^[a-z0-9._-]{3,32}$/', $username) || strlen($fullName) < 3 || strlen($password) < 6) {
      jsonOut(400, ['ok' => false, 'error' => 'Data akun tidak valid (username min 3, nama min 3, password min 6).']);
    }
    $exists = $pdo->prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1');
    $exists->execute([$username]);
    if ($exists->fetch()) jsonOut(409, ['ok' => false, 'error' => 'Username sudah ada.']);

    $ins = $pdo->prepare('INSERT INTO users (username, full_name, password_hash, role, category, identity, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)');
    $ins->execute([$username, $fullName, password_hash($password, PASSWORD_DEFAULT), $role, $category, $identity]);
    $rows = $pdo->query('SELECT * FROM users ORDER BY role ASC, id ASC')->fetchAll();
    jsonOut(201, ['ok' => true, 'users' => array_map('sanitizeUserRow', $rows)]);
  }

  if ($action === 'user_toggle' && $method === 'POST') {
    $me = requireAdmin();
    $body = readJsonBody();
    $targetId = (int)($body['id'] ?? 0);
    if ($targetId === (int)$me['id']) {
      jsonOut(400, ['ok' => false, 'error' => 'Tidak dapat menonaktifkan akun Anda sendiri.']);
    }
    $pdo->prepare('UPDATE users SET is_active = 1 - is_active WHERE id = ?')->execute([$targetId]);
    $rows = $pdo->query('SELECT * FROM users ORDER BY role ASC, id ASC')->fetchAll();
    jsonOut(200, ['ok' => true, 'users' => array_map('sanitizeUserRow', $rows)]);
  }

  // Analisis Python / PHP (Khusus Admin)
  if ($action === 'python_analysis' && $method === 'GET') {
    requireAdmin();
    $state = loadState($pdo);
    $areaNames = [];
    foreach ($state['areas'] as $a) {
      $areaNames[$a['id'] ?? ''] = $a['name'] ?? 'Area';
    }

    $tmpCsv = tempnam(sys_get_temp_dir(), 'siparkir_');
    $fh = fopen($tmpCsv, 'w');
    fwrite($fh, "Plat,Pengendara,Jenis,Area,Masuk,Keluar,Tarif,Status\n");
    foreach ($state['transactions'] as $t) {
      fputcsv($fh, [
        $t['plate'] ?? '',
        $t['driver'] ?? '',
        $t['kind'] ?? 'Motor',
        $areaNames[$t['areaId'] ?? ''] ?? 'Area',
        $t['inAt'] ?? '',
        $t['outAt'] ?? '',
        $t['fee'] ?? 0,
        $t['status'] ?? '',
      ]);
    }
    fclose($fh);

    $script = __DIR__ . '/python/analisis.py';
    $output = null;
    if (function_exists('shell_exec') && file_exists($script)) {
      $cmd = 'python ' . escapeshellarg($script) . ' ' . escapeshellarg($tmpCsv) . ' --json 2>&1';
      $raw = @shell_exec($cmd);
      if (is_string($raw)) {
        $decoded = json_decode(trim($raw), true);
        if (is_array($decoded) && !empty($decoded['ok'])) {
          $output = $decoded;
        }
      }
    }
    @unlink($tmpCsv);
    jsonOut(200, $output ?: computePhpAnalytics($state));
  }

  jsonOut(404, ['ok' => false, 'error' => 'Endpoint tidak ditemukan.']);
} catch (Throwable $e) {
  jsonOut(500, ['ok' => false, 'error' => 'Database belum siap atau koneksi gagal. Jalankan setup.php atau gunakan Mode Lokal.']);
}

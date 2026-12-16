/* =========================================================
   SIPARKIR v2.0 — Auth, RBAC (Admin vs User), Animations & Sync
   ========================================================= */

const DATA_KEY = 'siparkir_data_v3';
const USERS_KEY = 'siparkir_users_v3';
const SESSION_KEY = 'siparkir_session_v3';
const THEME_KEY = 'siparkir_theme_v3';

const $ = (id) => document.getElementById(id);
const uid = (prefix = 'id') =>
  `${prefix}-${crypto.randomUUID ? crypto.randomUUID().slice(0, 8) : Date.now().toString(36) + Math.random().toString(16).slice(2, 6)}`;
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const todayISO = () => new Date().toISOString().slice(0, 10);
const fmtDate = (d) => (d ? new Date(d).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const fmtRp = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

let serverOnline = false;
let javaOnline = false;
let currentUser = null;
let currentPage = '';
let currentForm = '';
let trxFilter = 'all';
let userAreaFilter = 'all';
let liveTimerHandle = null;
let qrisModalTrxId = null;
let qrisVerifying = false;

// ===================== SEED & STORAGE =====================
function createDefaultUsers() {
  return [
    { id: 1, username: 'admin', password: 'admin123', fullName: 'Administrator Parkir', role: 'admin', category: 'Super Admin', identity: 'ADM-001', isActive: true },
    { id: 2, username: 'mahasiswa', password: 'user123', fullName: 'Budi Santoso', role: 'user', category: 'Mahasiswa', identity: '20240801042', isActive: true },
    { id: 3, username: 'dosen', password: 'user123', fullName: 'Dr. Sinta Wijaya', role: 'user', category: 'Dosen', identity: 'NIP-19870412', isActive: true },
  ];
}

function createDefaultState() {
  const now = Date.now();
  const iso = (offsetSec) => new Date(now + offsetSec * 1000).toISOString();
  const today = todayISO();
  return {
    areas: [
      { id: 'area-motor-utama', name: 'Parkir Motor Gedung Utama', type: 'Motor', capacity: 60, zoneCode: 'A' },
      { id: 'area-mobil-basement', name: 'Basement Mobil Rektorat', type: 'Mobil', capacity: 32, zoneCode: 'B' },
      { id: 'area-campuran-ft', name: 'Parkir Fakultas Ilmu Komputer', type: 'Campuran', capacity: 40, zoneCode: 'C' },
      { id: 'area-eco-green', name: 'Zona Kendaraan Listrik & Sepeda', type: 'Motor', capacity: 24, zoneCode: 'E' },
    ],
    vehicles: [
      { id: 'veh-1', plate: 'B 4821 UEU', owner: 'Budi Santoso', ownerUsername: 'mahasiswa', kind: 'Motor', role: 'Mahasiswa', identity: '20240801042', brand: 'Honda Vario 160', status: 'Aktif', created: iso(-86400 * 10) },
      { id: 'veh-2', plate: 'B 1945 DOS', owner: 'Dr. Sinta Wijaya', ownerUsername: 'dosen', kind: 'Mobil', role: 'Dosen', identity: 'NIP-19870412', brand: 'Toyota Yaris Cross', status: 'Aktif', created: iso(-86400 * 8) },
      { id: 'veh-3', plate: 'B 3390 KJB', owner: 'Budi Santoso', ownerUsername: 'mahasiswa', kind: 'Motor', role: 'Mahasiswa', identity: '20240801042', brand: 'Yamaha NMAX', status: 'Aktif', created: iso(-3600 * 5) },
      { id: 'veh-4', plate: 'B 2710 STF', owner: 'Rizky Ramadhan', ownerUsername: 'rizky', kind: 'Mobil', role: 'Mahasiswa', identity: '20240801109', brand: 'Honda Brio RS', status: 'Aktif', created: iso(-86400 * 4) },
      { id: 'veh-5', plate: 'B 6120 EVG', owner: 'Ayu Lestari', ownerUsername: 'ayu', kind: 'Motor', role: 'Tenaga Kependidikan', identity: 'NIP-19920815', brand: 'Alva Cervo EV', status: 'Aktif', created: iso(-1800) },
    ],
    transactions: [
      { id: 'trx-1', vehicleId: 'veh-1', plate: 'B 4821 UEU', driver: 'Budi Santoso', ownerUsername: 'mahasiswa', kind: 'Motor', areaId: 'area-motor-utama', slotCode: 'A-04', status: 'Di Dalam', fee: 0, inAt: iso(-5400), outAt: null },
      { id: 'trx-2', vehicleId: 'veh-2', plate: 'B 1945 DOS', driver: 'Dr. Sinta Wijaya', ownerUsername: 'dosen', kind: 'Mobil', areaId: 'area-mobil-basement', slotCode: 'B-02', status: 'Di Dalam', fee: 0, inAt: iso(-7800), outAt: null },
      { id: 'trx-3', vehicleId: 'veh-4', plate: 'B 2710 STF', driver: 'Rizky Ramadhan', ownerUsername: 'rizky', kind: 'Mobil', areaId: 'area-campuran-ft', slotCode: 'C-07', status: 'Sudah Keluar', fee: 5000, inAt: iso(-28800), outAt: iso(-18000) },
    ],
    guests: [
      { id: 'gst-1', vehicleId: 'veh-guest-1', name: 'Hendra Gunawan (Tamu Seminar)', plate: 'B 8891 XYZ', kind: 'Mobil', fee: 5000, status: 'Aktif', created: iso(-4200) },
    ],
    violations: [
      { id: 'vio-1', vehicleId: 'veh-1', plate: 'B 4821 UEU', reportedBy: 'admin', type: 'Pelanggaran', date: today, status: 'Selesai', detail: 'Parkir melewati garis batas blok A — sudah ditegur dan dirapikan.' },
      { id: 'vio-2', vehicleId: 'veh-2', plate: 'B 1945 DOS', reportedBy: 'dosen', type: 'Kehilangan', date: today, status: 'Diproses', detail: 'Laporan helm tertinggal di dekat pos pemeriksaan Basement B.' },
    ],
    ecoActivities: [
      { id: 'eco-1', participant: 'Budi Santoso', username: 'mahasiswa', activity: 'Berjalan kaki / bersepeda', points: 10, created: iso(-86400 * 2) },
      { id: 'eco-2', participant: 'Budi Santoso', username: 'mahasiswa', activity: 'Transportasi umum', points: 15, created: iso(-86400) },
      { id: 'eco-3', participant: 'Dr. Sinta Wijaya', username: 'dosen', activity: 'Berbagi kendaraan', points: 15, created: iso(-43200) },
      { id: 'eco-4', participant: 'Ayu Lestari', username: 'dosen', activity: 'Kendaraan listrik', points: 20, created: iso(-14400) },
    ],
  };
}

function loadLocalUsers() {
  let users = JSON.parse(localStorage.getItem(USERS_KEY) || 'null');
  if (!Array.isArray(users) || !users.length) {
    users = createDefaultUsers();
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }
  return users;
}

function loadLocalState() {
  let state = JSON.parse(localStorage.getItem(DATA_KEY) || 'null');
  if (!state || !Array.isArray(state.areas) || !state.areas.length) {
    const legacy = JSON.parse(localStorage.getItem('siparkir_data_v2') || 'null');
    state = legacy && Array.isArray(legacy.areas) && legacy.areas.length ? legacy : createDefaultState();
    localStorage.setItem(DATA_KEY, JSON.stringify(state));
  }
  state.ecoActivities = state.ecoActivities || [];
  state.violations = state.violations || [];
  state.guests = state.guests || [];
  return state;
}

let localUsers = loadLocalUsers();
let db = loadLocalState();

function persistLocal() {
  localStorage.setItem(DATA_KEY, JSON.stringify(db));
  localStorage.setItem(USERS_KEY, JSON.stringify(localUsers));
}

async function saveAdminState() {
  persistLocal();
  renderAll();
  if (serverOnline && currentUser?.role === 'admin') {
    try {
      const r = await fetch('api.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: db }),
      });
      const res = await r.json();
      if (!res.ok) throw new Error(res.error);
    } catch {
      toast('Tersimpan lokal (sinkronisasi MySQL tertunda)', 'warn');
    }
  }
}

// ===================== THEME =====================
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
  document.querySelectorAll('.theme-ico').forEach((el) => {
    el.textContent = theme === 'dark' ? '☀' : '🌙';
  });
}

function toggleTheme() {
  const cur = document.documentElement.getAttribute('data-theme') || 'dark';
  applyTheme(cur === 'dark' ? 'light' : 'dark');
}

// ===================== AUTH & LOGIN SCREEN =====================
function initAuthEvents() {
  document.querySelectorAll('.auth-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchAuthTab(btn.dataset.authTab));
  });

  $('auth-theme-btn')?.addEventListener('click', toggleTheme);
  $('toggle-login-pw')?.addEventListener('click', () => togglePw('login-password'));
  $('toggle-reg-pw')?.addEventListener('click', () => togglePw('reg-password'));

  $('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const u = $('login-username').value.trim();
    const p = $('login-password').value;
    await performLogin(u, p);
  });

  $('register-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      fullName: $('reg-fullname').value.trim(),
      username: $('reg-username').value.trim().toLowerCase(),
      category: $('reg-category').value,
      identity: $('reg-identity').value.trim(),
      password: $('reg-password').value,
    };
    await performRegister(payload);
  });
}

function switchAuthTab(tab) {
  hideAuthAlert();
  const isReg = tab === 'register';
  document.querySelector('.auth-tabs')?.classList.toggle('register-mode', isReg);
  document.querySelectorAll('.auth-tab').forEach((b) => {
    const active = b.dataset.authTab === tab;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
  $('login-form')?.classList.toggle('active', !isReg);
  $('register-form')?.classList.toggle('active', isReg);
}

function togglePw(id) {
  const input = $(id);
  if (input) input.type = input.type === 'password' ? 'text' : 'password';
}

function showAuthAlert(msg) {
  const box = $('auth-alert');
  if (!box) return;
  box.textContent = msg;
  box.classList.remove('hidden');
  box.style.animation = 'none';
  void box.offsetWidth;
  box.style.animation = '';
}

function hideAuthAlert() {
  $('auth-alert')?.classList.add('hidden');
}

// Quick demo login removed for security hardening

async function performLogin(username, password) {
  hideAuthAlert();
  if (!username || !password) {
    return showAuthAlert('Username / NIM dan password wajib diisi.');
  }

  let loggedUser = null;
  if (serverOnline) {
    try {
      const r = await fetch('api.php?action=login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const res = await r.json();
      if (!r.ok || !res.ok) return showAuthAlert(res.error || 'Login gagal.');
      loggedUser = res.user;
    } catch {
      serverOnline = false;
    }
  }

  if (!loggedUser) {
    const found = localUsers.find(
      (u) =>
        (u.username.toLowerCase() === username.toLowerCase() ||
          (u.identity && u.identity.toLowerCase() === username.toLowerCase())) &&
        u.password === password
    );
    if (!found) return showAuthAlert('Username / NIM atau password tidak sesuai.');
    if (found.isActive === false) return showAuthAlert('Akun ini sedang dinonaktifkan oleh Admin.');
    loggedUser = {
      id: found.id,
      username: found.username,
      fullName: found.fullName,
      role: found.role,
      category: found.category,
      identity: found.identity,
      isActive: found.isActive !== false,
    };
  }

  await enterWorkspace(loggedUser);
}

async function performRegister(payload) {
  hideAuthAlert();
  if (payload.fullName.length < 3) return showAuthAlert('Nama lengkap minimal 3 karakter.');
  if (!/^[a-z0-9._-]{3,32}$/.test(payload.username)) {
    return showAuthAlert('Username 3-32 karakter (huruf kecil, angka, titik, atau garis bawah).');
  }
  if (payload.password.length < 6) return showAuthAlert('Password minimal 6 karakter.');

  let createdUser = null;
  if (serverOnline) {
    try {
      const r = await fetch('api.php?action=register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const res = await r.json();
      if (!r.ok || !res.ok) return showAuthAlert(res.error || 'Pendaftaran gagal.');
      createdUser = res.user;
    } catch {
      serverOnline = false;
    }
  }

  if (!createdUser) {
    if (localUsers.some((u) => u.username.toLowerCase() === payload.username)) {
      return showAuthAlert('Username sudah terdaftar. Pilih username lain.');
    }
    const newId = localUsers.reduce((m, u) => Math.max(m, Number(u.id) || 0), 0) + 1;
    const record = {
      id: newId,
      username: payload.username,
      password: payload.password,
      fullName: payload.fullName,
      role: 'user',
      category: payload.category || 'Mahasiswa',
      identity: payload.identity || '',
      isActive: true,
    };
    localUsers.push(record);
    persistLocal();
    createdUser = { ...record };
    delete createdUser.password;
  }

  toast(`Akun ${createdUser.fullName} berhasil dibuat!`);
  await enterWorkspace(createdUser);
}

async function enterWorkspace(user) {
  const curtain = $('auth-curtain');
  const isAdmin = user.role === 'admin';
  $('curtain-title').textContent = isAdmin ? `Selamat Datang, ${user.fullName}` : `Halo, ${user.fullName}!`;
  $('curtain-sub').textContent = isAdmin
    ? 'Membuka Admin Control Center · Hak akses penuh aktif'
    : `Membuka Portal User (${user.category}) · Mode Civitas Kampus`;
  curtain.classList.add('show');

  currentUser = user;
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));

  if (serverOnline) {
    try {
      const r = await fetch('api.php', { cache: 'no-store' });
      const res = await r.json();
      if (res.ok && res.state) db = res.state;
    } catch {}
  }

  setTimeout(() => {
    setupRoleEnvironment(user);
    $('auth-screen').classList.add('hidden');
    $('app-shell').classList.remove('hidden');
    curtain.classList.remove('show');
    startLiveTimer();
    toast(isAdmin ? 'Login berhasil sebagai Administrator' : `Selamat datang di Portal User, ${user.fullName}`);
  }, 680);
}

async function logout() {
  if (serverOnline) {
    try {
      await fetch('api.php?action=logout', { method: 'POST' });
    } catch {}
  }
  stopLiveTimer();
  currentUser = null;
  localStorage.removeItem(SESSION_KEY);
  document.body.setAttribute('data-role', 'guest');
  $('app-shell').classList.add('hidden');
  $('auth-screen').classList.remove('hidden');
  toggleMobileSidebar(false);
  renderAuthTelemetry();
  toast('Anda telah keluar dari sesi SIPARKIR.');
}

// ===================== ROLE SETUP & NAVIGATION =====================
const ADMIN_MENUS = [
  { page: 'dashboard', icon: '▦', label: 'Dashboard' },
  { page: 'kendaraan', icon: '🛡', label: 'Data Kendaraan' },
  { page: 'area', icon: '🅿', label: 'Area & Slot Parkir' },
  { page: 'transaksi', icon: '⇄', label: 'Transaksi Gerbang' },
  { page: 'tamu', icon: '👤', label: 'Parkir Tamu' },
  { page: 'pelanggaran', icon: '⚑', label: 'Laporan', badgeFn: () => db.violations.filter((v) => v.status === 'Dilaporkan').length },
  { page: 'ecopoint', icon: '🌱', label: 'Eco Point' },
  { page: 'laporan', icon: '📊', label: 'Laporan & Analisis' },
  { page: 'users', icon: '👥', label: 'Manajemen Akun' },
];

const USER_MENUS = [
  { page: 'user-home', icon: '🏠', label: 'Beranda' },
  { page: 'user-vehicles', icon: '🚘', label: 'Kendaraan & E-Pass' },
  { page: 'user-areas', icon: '🅿', label: 'Cek Area & Slot Live' },
  { page: 'user-history', icon: '🕒', label: 'Riwayat Parkir' },
  { page: 'user-reports', icon: '📢', label: 'Laporan' },
  { page: 'user-eco', icon: '🌱', label: 'Eco Point' },
];

function setupRoleEnvironment(user) {
  const isAdmin = user.role === 'admin';
  document.body.setAttribute('data-role', isAdmin ? 'admin' : 'user');

  const initial = (user.fullName || user.username || 'U').charAt(0).toUpperCase();
  $('side-avatar').textContent = initial;
  $('top-avatar').textContent = initial;
  $('side-user-name').textContent = user.fullName;
  $('side-user-meta').textContent = `${user.category}${user.identity ? ' · ' + user.identity : ''}`;
  $('top-name').textContent = user.fullName;
  $('top-role').textContent = isAdmin ? 'Administrator' : user.category;
  $('crumb-role').textContent = isAdmin ? 'Admin Panel' : 'Portal User';

  const roleBadge = $('sidebar-role-text');
  if (roleBadge) roleBadge.textContent = isAdmin ? '🛡 ADMIN CONTROL' : `🎓 PORTAL ${user.category.toUpperCase()}`;
  $('nav-section-label').textContent = isAdmin ? 'Administrasi & Gerbang' : 'Menu Layanan Civitas';

  buildSidebarNav();
  go(isAdmin ? 'dashboard' : 'user-home');
}

function buildSidebarNav() {
  const isAdmin = currentUser?.role === 'admin';
  const menus = isAdmin ? ADMIN_MENUS : USER_MENUS;
  $('sidebar-nav').innerHTML = menus
    .map((m) => {
      const count = m.badgeFn ? m.badgeFn() : 0;
      const badge = count > 0 ? `<span class="nav-badge">${count}</span>` : '';
      return `<button type="button" class="${currentPage === m.page ? 'active' : ''}" data-page="${m.page}" onclick="go('${m.page}')">
        <span class="nav-ico">${m.icon}</span>
        <span class="nav-text">${m.label}</span>
        ${badge}
      </button>`;
    })
    .join('');
}

function go(page) {
  if (!currentUser) return;
  const isAdmin = currentUser.role === 'admin';
  const allowed = (isAdmin ? ADMIN_MENUS : USER_MENUS).map((m) => m.page);
  if (!allowed.includes(page)) page = allowed[0];

  currentPage = page;
  document.querySelectorAll('.page').forEach((p) => p.classList.remove('active'));
  $(`page-${page}`)?.classList.add('active');

  buildSidebarNav();
  const activeMenu = (isAdmin ? ADMIN_MENUS : USER_MENUS).find((m) => m.page === page);
  $('crumb').textContent = activeMenu ? activeMenu.label : page;
  toggleMobileSidebar(false);
  renderAll();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleMobileSidebar(force) {
  const sidebar = $('sidebar');
  const backdrop = $('sidebar-backdrop');
  if (!sidebar) return;
  const open = typeof force === 'boolean' ? force : !sidebar.classList.contains('open');
  sidebar.classList.toggle('open', open);
  backdrop?.classList.toggle('show', open);
}

// ===================== CONNECTIVITY CHECK =====================
async function probeServerAndSession() {
  try {
    const r = await fetch('api.php?action=public_telemetry', { cache: 'no-store' });
    if (!r.ok) throw new Error('offline');
    const res = await r.json();
    if (!res.ok) throw new Error('not-ready');
    serverOnline = true;
    javaOnline = Boolean(res.java?.online);


    if (javaOnline) {
      $('java-status')?.classList.add('connected');
      if ($('java-status-text')) $('java-status-text').textContent = 'Java Engine Online';
    }

    const ses = await fetch('api.php?action=session', { cache: 'no-store' }).then((x) => x.json());
    if (ses.ok && ses.user) {
      currentUser = ses.user;
      const st = await fetch('api.php', { cache: 'no-store' }).then((x) => x.json());
      if (st.ok && st.state) db = st.state;
      setupRoleEnvironment(currentUser);
      $('auth-screen').classList.add('hidden');
      $('app-shell').classList.remove('hidden');
      startLiveTimer();
      return;
    }
  } catch {
    serverOnline = false;
    javaOnline = false;
    if ($('java-status-text')) $('java-status-text').textContent = 'Tarif Engine: JS';

    const saved = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    if (saved && saved.username) {
      currentUser = saved;
      setupRoleEnvironment(currentUser);
      $('auth-screen').classList.add('hidden');
      $('app-shell').classList.remove('hidden');
      startLiveTimer();
      return;
    }
  }
  renderAuthTelemetry();
}

// ===================== HELPER SCOPES (ADMIN vs USER) =====================
function isStillInsideStatus(status) {
  return status === 'Di Dalam' || status === 'Menunggu Pembayaran';
}

function trxStatusPillClass(status) {
  if (status === 'Di Dalam') return 'green';
  if (status === 'Menunggu Pembayaran') return 'orange';
  return '';
}

function occupiedInArea(areaId) {
  if (currentUser?.role === 'user' && db.areaOccupied && typeof db.areaOccupied[areaId] === 'number') {
    return db.areaOccupied[areaId];
  }
  return db.transactions.filter((t) => t.areaId === areaId && isStillInsideStatus(t.status)).length;
}

function getMyVehicles() {
  if (!currentUser) return [];
  const uname = currentUser.username.toLowerCase();
  const ident = (currentUser.identity || '').toLowerCase();
  return db.vehicles.filter(
    (v) =>
      (v.ownerUsername || '').toLowerCase() === uname ||
      (ident && (v.identity || '').toLowerCase() === ident)
  );
}

function getMyTransactions() {
  const myIds = new Set(getMyVehicles().map((v) => v.id));
  const myPlates = new Set(getMyVehicles().map((v) => v.plate.toUpperCase()));
  const uname = (currentUser?.username || '').toLowerCase();
  return db.transactions.filter(
    (t) =>
      (t.ownerUsername || '').toLowerCase() === uname ||
      myIds.has(t.vehicleId) ||
      myPlates.has((t.plate || '').toUpperCase())
  );
}

function getMyViolations() {
  const myIds = new Set(getMyVehicles().map((v) => v.id));
  const myPlates = new Set(getMyVehicles().map((v) => v.plate.toUpperCase()));
  const uname = (currentUser?.username || '').toLowerCase();
  return db.violations.filter(
    (v) =>
      (v.reportedBy || '').toLowerCase() === uname ||
      myIds.has(v.vehicleId) ||
      myPlates.has((v.plate || '').toUpperCase())
  );
}

function calcFeeLocal(hours, kind = 'Motor') {
  const h = Math.max(1, Math.min(720, Math.ceil(hours || 1)));
  const k = String(kind || 'Motor').toLowerCase();
  const flatFee = (k === 'mobil' || k === 'truk' || k === 'mobil/truk' || k === 'tamu') ? 5000 : 2000;
  return { hours: h, kind, firstHour: flatFee, nextHour: 0, fee: flatFee };
}

async function fetchJavaFee(hours, kind = 'Motor') {
  const h = Math.max(1, Math.ceil(hours));
  if (serverOnline) {
    try {
      const r = await fetch(`api.php?action=java_fee&hours=${h}&kind=${encodeURIComponent(kind)}`);
      const res = await r.json();
      if (res.ok) return res;
    } catch {}
  }
  return { ok: true, source: 'js-fallback', ...calcFeeLocal(h, kind) };
}

// ===================== ANIMATIONS & UTILITIES =====================
function animateNumber(el, target, prefix = '') {
  if (!el) return;
  const current = parseInt(String(el.textContent).replace(/[^\d]/g, ''), 10) || 0;
  const startTime = performance.now();
  const dur = 480;
  function tick(now) {
    const t = Math.min((now - startTime) / dur, 1);
    const eased = 1 - Math.pow(1 - t, 3);
    const val = Math.round(current + (target - current) * eased);
    el.textContent = prefix ? `${prefix}${val.toLocaleString('id-ID')}` : String(val);
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

function toast(msg, type = 'success') {
  const stack = $('toast-stack');
  if (!stack) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const ico = type === 'error' ? '!' : type === 'warn' ? '⚠' : '✓';
  el.innerHTML = `<span class="toast-ico">${ico}</span><span>${esc(msg)}</span>`;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(10px)';
    el.style.transition = '0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 3000);
}

function emptyHtml(msg, sub = '') {
  return `<div class="empty"><span class="empty-ico">📂</span><b>${esc(msg)}</b>${sub ? `<p>${esc(sub)}</p>` : ''}</div>`;
}

function tableHtml(headers, rows) {
  if (!rows.length) return emptyHtml('Belum ada data tercatat.', 'Data akan tampil di sini secara otomatis.');
  return `<div class="table-wrap"><table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows
    .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`)
    .join('')}</tbody></table></div>`;
}

// Deterministic SVG QR Generator (Zero CDN dependency)
function renderQrSvg(seedText) {
  const size = 21;
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const rects = [];
  const isFinder = (r, c) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  const drawFinder = (r0, c0) => {
    rects.push(`<rect x="${c0}" y="${r0}" width="7" height="7" fill="#0f172a"/>`);
    rects.push(`<rect x="${c0 + 1}" y="${r0 + 1}" width="5" height="5" fill="#fff"/>`);
    rects.push(`<rect x="${c0 + 2}" y="${r0 + 2}" width="3" height="3" fill="#0f172a"/>`);
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (isFinder(r, c)) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      if ((hash >>> 3) & 1) {
        rects.push(`<rect x="${c}" y="${r}" width="1" height="1" fill="#0f172a"/>`);
      }
    }
  }
  return `<svg viewBox="0 0 ${size} ${size}" width="128" height="128" shape-rendering="crispEdges">${rects.join('')}</svg>`;
}

// ===================== AUTH SCREEN TELEMETRY =====================
function renderAuthTelemetry() {
  const cap = db.areas.reduce((n, a) => n + Number(a.capacity || 0), 0);
  const used = db.transactions.filter((t) => isStillInsideStatus(t.status)).length;
  const free = Math.max(0, cap - used);
  const eco = (db.ecoActivities || []).reduce((n, e) => n + Number(e.points || 0), 0);

  animateNumber($('pub-free'), free);
  animateNumber($('pub-used'), used);
  animateNumber($('pub-eco'), eco);
  if ($('pub-cap')) $('pub-cap').textContent = `dari ${cap} kapasitas`;

  const mini = $('auth-mini-slots');
  if (mini) {
    const busySet = new Set(db.transactions.filter((t) => t.status === 'Di Dalam').map((t) => t.slotCode));
    const items = [];
    for (let i = 1; i <= 12; i++) {
      const code = `A-${String(i).padStart(2, '0')}`;
      const busy = busySet.has(code) || (i <= Math.min(used, 4) && !busySet.size);
      items.push(`<div class="mini-slot ${busy ? 'busy' : ''}">${code}</div>`);
    }
    mini.innerHTML = items.join('');
  }
}

// ===================== ADMIN RENDERERS =====================
function renderAdminDashboard() {
  const cap = db.areas.reduce((n, a) => n + Number(a.capacity || 0), 0);
  const used = db.transactions.filter((t) => isStillInsideStatus(t.status)).length;
  const free = Math.max(0, cap - used);
  const pendingIncidents = db.violations.filter((v) => v.status === 'Dilaporkan').length;
  const trToday = db.transactions.filter((t) => (t.inAt || '').slice(0, 10) === todayISO()).length;
  const ecoTotal = (db.ecoActivities || []).reduce((n, x) => n + Number(x.points || 0), 0);

  animateNumber($('s-cap'), cap);
  animateNumber($('s-used'), used);
  animateNumber($('s-free'), free);
  animateNumber($('s-pending'), pendingIncidents);
  animateNumber($('dash-eco-total'), ecoTotal);

  if ($('s-occ-rate')) $('s-occ-rate').textContent = `${cap ? Math.round((used / cap) * 100) : 0}% okupansi`;
  if ($('s-today-badge')) $('s-today-badge').textContent = `${trToday} trx hari ini`;

  // Charts
  const chartsEl = $('dash-charts');
  if (chartsEl) {
    const areaBars = db.areas
      .map((a) => {
        const n = occupiedInArea(a.id);
        const pct = a.capacity ? Math.round((n / a.capacity) * 100) : 0;
        return `<div class="bar-row">
          <div class="bar-row-head"><span>${esc(a.name)}</span><b>${pct}% (${n}/${a.capacity})</b></div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>`;
      })
      .join('');

    const motorCount = db.vehicles.filter((v) => v.kind === 'Motor').length;
    const mobilCount = db.vehicles.filter((v) => v.kind === 'Mobil' || v.kind === 'Truk').length;
    const totalVeh = Math.max(1, motorCount + mobilCount);
    const motorPct = Math.round((motorCount / totalVeh) * 100);
    const circ = 2 * Math.PI * 44;
    const motorDash = (motorPct / 100) * circ;

    chartsEl.innerHTML = `
      <div>${areaBars || emptyHtml('Belum ada area parkir')}</div>
      <div class="donut-wrap">
        <svg width="124" height="124" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="44" fill="none" stroke="var(--line-2)" stroke-width="14"/>
          <circle cx="60" cy="60" r="44" fill="none" stroke="#22d3ee" stroke-width="14" stroke-dasharray="${circ}" stroke-dashoffset="0" transform="rotate(-90 60 60)"/>
          <circle cx="60" cy="60" r="44" fill="none" stroke="#4f7cff" stroke-width="14" stroke-dasharray="${motorDash} ${circ}" transform="rotate(-90 60 60)"/>
          <text x="60" y="57" text-anchor="middle" fill="var(--ink)" font-size="18" font-weight="800">${db.vehicles.length}</text>
          <text x="60" y="73" text-anchor="middle" fill="var(--muted)" font-size="9">KENDARAAN</text>
        </svg>
        <div class="donut-legend">
          <span><i style="background:#4f7cff"></i>Motor (${motorCount})</span>
          <span><i style="background:#22d3ee"></i>Mobil / Truk (${mobilCount})</span>
        </div>
      </div>`;
  }

  $('dash-areas').innerHTML = db.areas.length
    ? db.areas
        .map((a) => {
          const n = occupiedInArea(a.id);
          const p = a.capacity ? Math.round((n / a.capacity) * 100) : 0;
          const cls = p >= 100 ? 'full' : p >= 80 ? 'warn' : '';
          return `<div style="margin-bottom:16px">
            <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:5px">
              <b>${esc(a.name)}</b>
              <span style="color:var(--muted)">${n}/${a.capacity} slot</span>
            </div>
            <div class="progress"><span style="width:${p}%" class="${cls}"></span></div>
            <div class="area-meta"><span class="pill">${esc(a.type)}</span><b>${p}% terisi</b></div>
          </div>`;
        })
        .join('')
    : emptyHtml('Belum ada area parkir');

  $('dash-recent').innerHTML = tableHtml(
    ['PLAT NOMOR', 'PENGENDARA', 'MASUK', 'STATUS', 'AKSI'],
    db.transactions.slice(0, 6).map((t) => [
      `<b style="color:var(--ink)">${esc(t.plate)}</b>`,
      esc(t.driver),
      fmtDate(t.inAt),
      `<span class="pill ${trxStatusPillClass(t.status)}">${esc(t.status)}</span>`,
      t.status === 'Di Dalam'
        ? `<button class="btn btn-secondary btn-sm" onclick="exitVehicle('${t.id}')">⬆ Proses Keluar</button>`
        : t.status === 'Menunggu Pembayaran'
        ? `<button class="btn btn-secondary btn-sm" onclick="openQrisPaymentModal('${t.id}')">💳 Bayar QRIS</button>`
        : `<button class="btn btn-secondary btn-sm" onclick="showReceipt('${t.id}')">🧾 Struk</button>`,
    ])
  );
}

function renderVehicles() {
  const q = ($('vehicle-search')?.value || '').toLowerCase();
  const list = db.vehicles.filter((v) =>
    `${v.plate} ${v.owner} ${v.identity || ''} ${v.kind} ${v.role} ${v.energyType || ''}`.toLowerCase().includes(q)
  );

  $('vehicle-table').innerHTML = tableHtml(
    ['PLAT NOMOR', 'PEMILIK', 'JENIS', 'KATEGORI', 'SUMBER ENERGI', 'AKSI'],
    list.map((v) => {
      const energyLabel = v.energyType === 'Bensin/Diesel' ? 'Bensin' : (v.energyType || 'Bensin');
      const energyCls = energyLabel === 'Listrik (EV)' ? 'green' : energyLabel === 'Hybrid' ? 'orange' : '';
      return [
        `<b style="color:var(--ink)">${esc(v.plate)}</b><div style="font-size:11px;color:var(--muted)">${esc(v.brand || '-')}</div>`,
        `<b>${esc(v.owner)}</b><div style="font-size:11px;color:var(--muted)">${esc(v.identity || '-')}</div>`,
        esc(v.kind),
        `<span class="pill">${esc(v.role)}</span>`,
        `<span class="pill ${energyCls}">${esc(energyLabel)}</span>`,
        `<div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-secondary btn-sm" onclick="openModal('vehicle','${v.id}')">✏ Edit</button>
          <button class="btn btn-danger btn-sm" onclick="del('vehicles','${v.id}')">✕</button>
        </div>`,
      ];
    })
  );
}

function renderAreas() {
  $('area-list').innerHTML = db.areas.length
    ? db.areas
        .map((a) => {
          const n = occupiedInArea(a.id);
          const p = a.capacity ? Math.round((n / a.capacity) * 100) : 0;
          const cls = p >= 100 ? 'full' : p >= 80 ? 'warn' : '';
          return `<div class="area-card">
            <div class="area-card-top">
              <div>
                <h4>${esc(a.name)}</h4>
                <p>Zona ${esc(a.zoneCode || a.name.charAt(0))} · ${esc(a.type)}</p>
              </div>
              <button class="close" onclick="del('areas','${a.id}')" title="Hapus Area">×</button>
            </div>
            <div class="area-count">${n}<span> / ${a.capacity} slot</span></div>
            <div class="progress"><span style="width:${p}%" class="${cls}"></span></div>
            <div class="area-meta">
              <span>Terisi ${p}%</span>
              <b style="color:${p >= 80 ? 'var(--orange)' : 'var(--emerald)'}">${Math.max(0, a.capacity - n)} kosong</b>
            </div>
          </div>`;
        })
        .join('')
    : emptyHtml('Belum ada area parkir.');
}

function awardEcoPointForElectricVehicle(vehicle, transactionId) {
  if (!vehicle || vehicle.energyType !== 'Listrik (EV)') return false;
  if (db.ecoActivities.some((item) => item.transactionId === transactionId)) return false;
  db.ecoActivities.unshift({
    id: uid('eco'), participant: vehicle.owner || currentUser?.fullName || 'Pengendara',
    username: vehicle.ownerUsername || currentUser?.username || '',
    activity: 'Kendaraan listrik', points: 20, transactionId, created: new Date().toISOString(),
  });
  return true;
}

function setTrxFilter(filter) {
  trxFilter = filter;
  document.querySelectorAll('#trx-status-filters .f-pill').forEach((b) => {
    b.classList.toggle('active', b.dataset.filter === filter);
  });
  renderTransactions();
}

function renderTransactions() {
  const q = ($('trx-search')?.value || '').toLowerCase();
  const list = db.transactions.filter((t) => {
    const mText = `${t.plate} ${t.driver}`.toLowerCase().includes(q);
    const mStatus = trxFilter === 'all' || t.status === trxFilter;
    return mText && mStatus;
  });

  $('trx-table').innerHTML = tableHtml(
    ['PLAT', 'PENGENDARA', 'AREA', 'MASUK', 'KELUAR', 'TARIF', 'STATUS', 'AKSI'],
    list.map((t) => {
      const a = db.areas.find((x) => x.id === t.areaId);
      return [
        `<b style="color:var(--ink)">${esc(t.plate)}</b>`,
        esc(t.driver),
        esc(a?.name || '-'),
        fmtDate(t.inAt),
        fmtDate(t.outAt),
        t.fee ? `<b>${fmtRp(t.fee)}</b>` : '<span style="color:var(--muted)">—</span>',
        `<span class="pill ${trxStatusPillClass(t.status)}">${esc(t.status)}</span>`,
        t.status === 'Di Dalam'
          ? `<button class="btn btn-primary btn-sm" onclick="exitVehicle('${t.id}')">⬆ Proses Keluar</button>`
          : t.status === 'Menunggu Pembayaran'
          ? `<button class="btn btn-secondary btn-sm" onclick="openQrisPaymentModal('${t.id}')">💳 Status QRIS</button>`
          : `<button class="btn btn-secondary btn-sm" onclick="showReceipt('${t.id}')">🧾 Struk</button>`,
      ];
    })
  );
}

async function exitVehicle(id) {
  return startCheckoutQris(id, false);
}

function renderGuests() {
  $('guest-table').innerHTML = tableHtml(
    ['NAMA TAMU', 'PLAT NOMOR', 'JENIS', 'TARIF', 'WAKTU', 'STATUS', 'AKSI'],
    db.guests.map((g) => [
      esc(g.name),
      `<b style="color:var(--ink)">${esc(g.plate)}</b>`,
      esc(g.kind),
      `<b style="color:var(--orange)">${fmtRp(g.fee)}</b>`,
      fmtDate(g.created),
      `<span class="pill ${g.status === 'Aktif' ? 'green' : ''}">${esc(g.status)}</span>`,
      `<div style="display:flex;gap:6px">
        ${g.status === 'Aktif' ? `<button class="btn btn-secondary btn-sm" onclick="checkoutGuest('${g.id}')">✓ Selesai</button>` : ''}
        <button class="btn btn-danger btn-sm" onclick="del('guests','${g.id}')">✕</button>
      </div>`,
    ])
  );
}

function checkoutGuest(id) {
  const g = db.guests.find((x) => x.id === id);
  if (!g) return;
  g.status = 'Selesai';
  saveAdminState();
  toast(`Parkir tamu ${g.plate} ditandai selesai.`);
}

function renderViolations() {
  $('violation-table').innerHTML = tableHtml(
    ['TANGGAL', 'PLAT / PELAPOR', 'JENIS', 'STATUS', 'KETERANGAN & BALASAN ADMIN', 'AKSI'],
    db.violations.map((v) => {
      const stCls = v.status === 'Selesai' ? 'green' : v.status === 'Diproses' ? 'orange' : 'red';
      const replyBox = v.adminReply
        ? `<div style="margin-top:6px;padding:6px 10px;border-radius:8px;background:rgba(16,185,129,0.12);border:1px solid rgba(16,185,129,0.3);font-size:11.5px">
            <b style="color:var(--emerald)">💬 Balasan Admin${v.repliedBy ? ` (${esc(v.repliedBy)})` : ''}:</b>
            <div style="margin-top:2px">${esc(v.adminReply)}</div>
          </div>`
        : '';
      return [
        esc(v.date),
        `<b>${esc(v.plate || 'Umum')}</b><div style="font-size:11px;color:var(--muted)">Oleh: ${esc(v.reportedBy || 'admin')}</div>`,
        `<span class="pill red">${esc(v.type)}</span>`,
        `<span class="pill ${stCls}">${esc(v.status || 'Dilaporkan')}</span>`,
        `<div style="white-space:normal;min-width:240px">${esc(v.detail)}${replyBox}</div>`,
        `<div style="display:flex;gap:6px;flex-wrap:wrap">
          <button class="btn btn-emerald btn-sm" onclick="openModal('reply_report','${v.id}')">💬 ${v.adminReply ? 'Edit Balasan' : 'Balas'}</button>
          <button class="btn btn-secondary btn-sm" onclick="cycleViolationStatus('${v.id}')">↻ Ubah Status</button>
          <button class="btn btn-danger btn-sm" onclick="del('violations','${v.id}')">✕</button>
        </div>`,
      ];
    })
  );
}

function cycleViolationStatus(id) {
  const v = db.violations.find((x) => x.id === id);
  if (!v) return;
  const order = ['Dilaporkan', 'Diproses', 'Selesai'];
  v.status = order[(order.indexOf(v.status || 'Dilaporkan') + 1) % order.length];
  saveAdminState();
  toast(`Status laporan diperbarui menjadi "${v.status}".`);
}

function renderEcoAdmin() {
  const items = db.ecoActivities || [];
  const totals = {};
  items.forEach((x) => {
    totals[x.participant] = (totals[x.participant] || 0) + Number(x.points || 0);
  });
  const ranking = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const total = items.reduce((n, x) => n + Number(x.points || 0), 0);

  animateNumber($('eco-total'), total);
  animateNumber($('eco-participants'), ranking.length);
  animateNumber($('eco-count'), items.length);
  animateNumber($('eco-top'), ranking[0]?.[1] || 0);

  const rankCls = (i) => (i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : '');
  const rankLbl = (i) => (i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1);

  $('eco-leaderboard').innerHTML = ranking.length
    ? ranking
        .map(
          (x, i) => `<div class="eco-rank-card">
            <div class="rank-num ${rankCls(i)}">${rankLbl(i)}</div>
            <div class="rank-info"><div class="rank-name">${esc(x[0])}</div><div class="rank-sub">${items.filter((a) => a.participant === x[0]).length} aktivitas</div></div>
            <div class="rank-points">${x[1]} pts</div>
          </div>`
        )
        .join('')
    : emptyHtml('Belum ada peserta Eco Point.');

  $('eco-history').innerHTML = tableHtml(
    ['PESERTA', 'AKTIVITAS', 'POIN', 'TANGGAL', 'AKSI'],
    items.map((x) => [
      esc(x.participant),
      esc(x.activity),
      `<b style="color:var(--emerald)">+${x.points}</b>`,
      fmtDate(x.created),
      `<button class="btn btn-danger btn-sm" onclick="del('ecoActivities','${x.id}')">✕</button>`,
    ])
  );
}

function renderReports() {
  const trxRev = db.transactions.reduce((n, t) => n + Number(t.fee || 0), 0);
  const gstRev = db.guests.reduce((n, g) => n + Number(g.fee || 0), 0);
  animateNumber($('r-vehicle'), db.vehicles.length);
  animateNumber($('r-in'), db.transactions.length);
  animateNumber($('r-rev'), trxRev + gstRev, 'Rp ');
  animateNumber($('r-violation'), db.violations.length);

  $('report-table').innerHTML = tableHtml(
    ['PLAT', 'PENGENDARA', 'JENIS', 'AREA', 'MASUK', 'KELUAR', 'TARIF', 'STATUS'],
    db.transactions.map((t) => [
      `<b>${esc(t.plate)}</b>`,
      esc(t.driver),
      esc(t.kind || 'Motor'),
      esc(db.areas.find((a) => a.id === t.areaId)?.name || '—'),
      fmtDate(t.inAt),
      fmtDate(t.outAt),
      fmtRp(t.fee || 0),
      `<span class="pill ${t.status === 'Di Dalam' ? 'green' : ''}">${esc(t.status)}</span>`,
    ])
  );
}

async function runPythonAnalysis() {
  const box = $('python-analysis-box');
  if (!box) return;
  box.style.display = 'block';
  box.innerHTML = '<p class="sub">Menjalankan analisis transaksi...</p>';

  let data = null;
  if (serverOnline) {
    try {
      const r = await fetch('api.php?action=python_analysis');
      const res = await r.json();
      if (res.ok) data = res;
    } catch {}
  }
  if (!data) {
    const areaCounts = {};
    db.transactions.forEach((t) => {
      const name = db.areas.find((a) => a.id === t.areaId)?.name || 'Lainnya';
      areaCounts[name] = (areaCounts[name] || 0) + 1;
    });
    const rev = db.transactions.reduce((n, t) => n + Number(t.fee || 0), 0) + db.guests.reduce((n, g) => n + Number(g.fee || 0), 0);
    data = {
      engine: 'browser-analytics',
      total_transactions: db.transactions.length,
      active_count: db.transactions.filter((t) => t.status === 'Di Dalam').length,
      completed_count: db.transactions.filter((t) => t.status === 'Sudah Keluar').length,
      total_revenue: rev,
      area_counts: areaCounts,
    };
  }

  const areaItems = Object.entries(data.area_counts || {})
    .map(([k, v]) => `<span class="pill">${esc(k)}: ${v} trx</span>`)
    .join(' ');
  box.innerHTML = `
    <div class="panel-head">
      <div class="panel-title"><div class="panel-title-icon">🐍</div><h3>Hasil Analisis (${esc(data.engine)})</h3></div>
      <span class="pill green">Sukses</span>
    </div>
    <p class="sub" style="margin-bottom:10px">
      Total transaksi: <b>${data.total_transactions}</b> · Di Dalam: <b>${data.active_count}</b> · Sudah Keluar: <b>${data.completed_count}</b> · Total Pendapatan: <b>${fmtRp(data.total_revenue)}</b>
    </p>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${areaItems || '<span class="sub">Belum ada transaksi.</span>'}</div>`;
  toast('Analisis statistik selesai dijalankan!');
}

async function renderUsersPage() {
  let list = localUsers;
  if (serverOnline) {
    try {
      const r = await fetch('api.php?action=users');
      const res = await r.json();
      if (res.ok && Array.isArray(res.users)) list = res.users;
    } catch {}
  }

  $('users-table').innerHTML = tableHtml(
    ['NAMA LENGKAP', 'USERNAME', 'ROLE', 'KATEGORI / ID', 'STATUS', 'AKSI'],
    list.map((u) => [
      `<b>${esc(u.fullName)}</b>`,
      `<code>${esc(u.username)}</code>`,
      `<span class="pill ${u.role === 'admin' ? 'purple' : 'green'}">${u.role === 'admin' ? '🛡 Admin' : '🎓 User'}</span>`,
      `${esc(u.category)} ${u.identity ? '· ' + esc(u.identity) : ''}`,
      `<span class="pill ${u.isActive !== false ? 'green' : 'red'}">${u.isActive !== false ? 'Aktif' : 'Nonaktif'}</span>`,
      u.username === currentUser.username
        ? '<span class="sub">Akun aktif Anda</span>'
        : `<button class="btn btn-secondary btn-sm" onclick="toggleAccountActive(${u.id})">${u.isActive !== false ? 'Nonaktifkan' : 'Aktifkan'}</button>`,
    ])
  );
}

async function toggleAccountActive(userId) {
  if (serverOnline) {
    const r = await fetch('api.php?action=user_toggle', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: userId }),
    });
    const res = await r.json();
    if (!res.ok) return toast(res.error || 'Gagal mengubah status.', 'error');
    toast('Status akun diperbarui.');
    return renderUsersPage();
  }
  const u = localUsers.find((x) => x.id === userId);
  if (!u || u.username === currentUser.username) return;
  u.isActive = u.isActive === false;
  persistLocal();
  toast(`Akun ${u.username} ${u.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
  renderUsersPage();
}

// ===================== USER PORTAL RENDERERS =====================
function renderUserHome() {
  if (!currentUser) return;
  $('user-greeting').textContent = `Halo, ${currentUser.fullName}!`;
  $('user-subgreeting').textContent = `${currentUser.category}${currentUser.identity ? ' · ' + currentUser.identity : ''} — Pantau parkir Anda dan cek slot kosong real-time.`;

  const myVeh = getMyVehicles();
  const myTrx = getMyTransactions();
  const activeTrx = myTrx.find((t) => isStillInsideStatus(t.status));

  const cap = db.areas.reduce((n, a) => n + Number(a.capacity || 0), 0);
  const used = db.areas.reduce((n, a) => n + occupiedInArea(a.id), 0);
  const free = Math.max(0, cap - used);

  const totals = {};
  (db.ecoActivities || []).forEach((x) => {
    totals[x.participant] = (totals[x.participant] || 0) + Number(x.points || 0);
  });
  const ranking = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const myEco = totals[currentUser.fullName] || 0;
  const myRank = ranking.findIndex((r) => r[0] === currentUser.fullName);

  animateNumber($('u-veh-count'), myVeh.length);
  animateNumber($('u-free-slots'), free);
  animateNumber($('u-eco-points'), myEco);
  animateNumber($('u-trx-count'), myTrx.length);
  if ($('u-veh-verified')) $('u-veh-verified').textContent = `${myVeh.length} siap digunakan`;
  if ($('u-eco-rank')) $('u-eco-rank').textContent = myRank >= 0 ? `Peringkat #${myRank + 1} di kampus` : 'Belum ada peringkat';

  const card = $('user-active-parking-card');
  if (card) {
    if (activeTrx) {
      const area = db.areas.find((a) => a.id === activeTrx.areaId);
      const flatEst = Number(activeTrx.fee || 0) || calcFeeLocal(1, activeTrx.kind || 'Motor').fee;
      const isPendingPay = activeTrx.status === 'Menunggu Pembayaran';
      card.innerHTML = `
        <div class="active-session-card parked">
          <div>
            <div class="session-live-pill" ${isPendingPay ? 'style="background:rgba(245,158,11,0.16);color:#f59e0b;border-color:rgba(245,158,11,0.35)"' : ''}><span class="pulse-dot" ${isPendingPay ? 'style="background:#f59e0b"' : ''}></span> ${isPendingPay ? 'MENUNGGU PEMBAYARAN QRIS' : 'SEDANG PARKIR DI KAMPUS'}</div>
            <h3 style="font:800 20px 'Plus Jakarta Sans',sans-serif">${esc(activeTrx.plate)} · ${esc(area?.name || 'Area Kampus')}</h3>
            <p class="sub">Masuk ${fmtDate(activeTrx.inAt)} · ${isPendingPay ? 'Tagihan QRIS' : 'Tarif'}: <b id="live-fee-est">${fmtRp(flatEst)}</b></p>
          </div>
          <div style="text-align:right">
            <div class="session-timer" id="live-park-timer" data-inat="${esc(activeTrx.inAt)}" data-kind="${esc(activeTrx.kind || 'Motor')}">00j 00m 00d</div>
            <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px;flex-wrap:wrap">
              <button class="btn btn-secondary btn-sm" onclick="showEPass('${activeTrx.vehicleId}')">🎫 Buka E-Pass QR</button>
              ${isPendingPay
                ? `<button class="btn btn-primary btn-sm" onclick="openQrisPaymentModal('${activeTrx.id}')">💳 Selesaikan QRIS</button>`
                : `<button class="btn btn-primary btn-sm" onclick="userCheckout('${activeTrx.id}')">⬆ Check-Out</button>`}
            </div>
          </div>
        </div>`;
      updateLiveParkingTimer();
    } else {
      card.innerHTML = `
        <div class="active-session-card">
          <div>
            <span class="pill">Status Saat Ini</span>
            <h3 style="font:700 17px 'Plus Jakarta Sans',sans-serif;margin-top:8px">Tidak Ada Kendaraan yang Sedang Parkir</h3>
            <p class="sub">Saat tiba di kampus, gunakan Check-In atau tunjukkan E-Pass QR Anda kepada petugas gerbang.</p>
          </div>
          <button class="btn btn-emerald" onclick="openModal('user_checkin')">📷 Check-In</button>
        </div>`;
    }
  }

  $('user-home-areas').innerHTML = db.areas
    .map((a) => {
      const n = occupiedInArea(a.id);
      const p = a.capacity ? Math.round((n / a.capacity) * 100) : 0;
      const cls = p >= 100 ? 'full' : p >= 80 ? 'warn' : '';
      return `<div style="margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:5px">
          <b>${esc(a.name)}</b>
          <b style="color:${p >= 85 ? 'var(--orange)' : 'var(--emerald)'}">${Math.max(0, a.capacity - n)} slot kosong</b>
        </div>
        <div class="progress"><span style="width:${p}%" class="${cls}"></span></div>
      </div>`;
    })
    .join('');

  $('user-home-vehicles').innerHTML = myVeh.length
    ? myVeh
        .map((v) => `<div class="notif-item" style="display:flex;justify-content:space-between;align-items:center;gap:10px">
            <div>
              <b>${esc(v.plate)} · ${esc(v.kind)}</b>
              <small>${esc(v.brand || 'Kendaraan Civitas')} · <span class="pill green">Aktif</span></small>
            </div>
            <button class="btn btn-emerald btn-sm" onclick="showEPass('${v.id}')">🎫 QR Pass</button>
          </div>`)
        .join('')
    : emptyHtml('Belum ada kendaraan terdaftar.', 'Klik "Daftarkan Kendaraan" untuk menambahkan kendaraan Anda.');
}

function renderUserVehicles() {
  const myVeh = getMyVehicles();
  const grid = $('user-vehicles-grid');
  if (!grid) return;
  grid.innerHTML = myVeh.length
    ? myVeh
        .map((v) => `<div class="veh-card">
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span class="plate-badge">${esc(v.plate)}</span>
              <span class="pill green">Aktif</span>
            </div>
            <div>
              <b>${esc(v.brand || 'Kendaraan Pribadi')}</b>
              <p class="sub">${esc(v.kind)}${v.energyType ? ` · ${esc(v.energyType)}` : ''} · ${esc(v.role)} (${esc(v.identity || '-')})</p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto">
              <button class="btn btn-emerald btn-sm" onclick="showEPass('${v.id}')">🎫 Lihat E-Pass QR</button>
              <button class="btn btn-secondary btn-sm" onclick="openModal('user_vehicle','${v.id}')">✏ Edit</button>
              <button class="btn btn-danger btn-sm" onclick="deleteUserVehicle('${v.id}')">✕ Hapus</button>
            </div>
          </div>`)
        .join('')
    : `<div class="panel" style="grid-column:1/-1">${emptyHtml('Anda belum mendaftarkan kendaraan.', 'Klik "+ Daftarkan Kendaraan" untuk mendaftarkan kendaraan Anda.')}</div>`;
}

function setUserAreaFilter(kind) {
  userAreaFilter = kind;
  document.querySelectorAll('#user-area-kind-filter .f-pill').forEach((b) => {
    b.classList.toggle('active', b.textContent.includes(kind === 'all' ? 'Semua' : kind));
  });
  renderUserAreas();
}

function renderUserAreas() {
  const filtered = db.areas.filter(
    (a) =>
      userAreaFilter === 'all' ||
      a.type === userAreaFilter ||
      a.type === 'Campuran' ||
      (userAreaFilter === 'Mobil' && a.type === 'Truk')
  );
  $('user-area-list').innerHTML = filtered.length
    ? filtered
        .map((a) => {
          const n = occupiedInArea(a.id);
          const free = Math.max(0, a.capacity - n);
          const p = a.capacity ? Math.round((n / a.capacity) * 100) : 0;
          const cls = p >= 100 ? 'full' : p >= 80 ? 'warn' : '';
          return `<div class="area-card">
            <div class="area-card-top">
              <div><h4>${esc(a.name)}</h4><p>${esc(a.type)}</p></div>
              <span class="pill ${free > 0 ? 'green' : 'red'}">${free > 0 ? `${free} Kosong` : 'Penuh'}</span>
            </div>
            <div class="area-count">${free}<span> slot tersedia (${n}/${a.capacity})</span></div>
            <div class="progress"><span style="width:${p}%" class="${cls}"></span></div>
          </div>`;
        })
        .join('')
    : emptyHtml('Tidak ada area yang cocok dengan filter.');
}

function renderUserHistory() {
  const myTrx = getMyTransactions();
  $('user-history-table').innerHTML = tableHtml(
    ['PLAT', 'AREA', 'MASUK', 'KELUAR', 'TARIF', 'STATUS', 'AKSI'],
    myTrx.map((t) => {
      const a = db.areas.find((x) => x.id === t.areaId);
      return [
        `<b>${esc(t.plate)}</b>`,
        esc(a?.name || '-'),
        fmtDate(t.inAt),
        fmtDate(t.outAt),
        t.fee ? fmtRp(t.fee) : '—',
        `<span class="pill ${trxStatusPillClass(t.status)}">${esc(t.status)}</span>`,
        `<div style="display:flex;gap:6px;flex-wrap:wrap">
          ${t.status === 'Di Dalam' ? `<button class="btn btn-primary btn-sm" onclick="userCheckout('${t.id}')">⬆ Check-Out</button>` : ''}
          ${t.status === 'Menunggu Pembayaran' ? `<button class="btn btn-primary btn-sm" onclick="openQrisPaymentModal('${t.id}')">💳 Bayar QRIS</button>` : ''}
          <button class="btn btn-secondary btn-sm" onclick="showReceipt('${t.id}')">🧾 Lihat Tiket</button>
        </div>`,
      ];
    })
  );
}

function renderUserReports() {
  const list = getMyViolations();
  $('user-reports-table').innerHTML = tableHtml(
    ['TANGGAL', 'JENIS', 'PLAT TERKAIT', 'KETERANGAN', 'BALASAN ADMIN', 'STATUS'],
    list.map((v) => {
      const stCls = v.status === 'Selesai' ? 'green' : v.status === 'Diproses' ? 'orange' : 'red';
      const replyHtml = v.adminReply
        ? `<div style="white-space:normal;min-width:220px;padding:6px 10px;border-radius:8px;background:rgba(16,185,129,0.1);border:1px solid rgba(16,185,129,0.28)">
            <b style="color:var(--emerald);font-size:11px">💬 ${esc(v.repliedBy || 'Admin')}${v.repliedAt ? ' · ' + fmtDate(v.repliedAt) : ''}</b>
            <div style="font-size:12px;margin-top:2px">${esc(v.adminReply)}</div>
          </div>`
        : '<span style="color:var(--muted);font-size:12px">Belum ada balasan</span>';
      return [
        esc(v.date),
        `<span class="pill red">${esc(v.type)}</span>`,
        esc(v.plate || 'Umum'),
        `<span style="white-space:normal;min-width:200px;display:inline-block">${esc(v.detail)}</span>`,
        replyHtml,
        `<span class="pill ${stCls}">${esc(v.status || 'Dilaporkan')}</span>`,
      ];
    })
  );
}

function renderUserEco() {
  const items = db.ecoActivities || [];
  const totals = {};
  items.forEach((x) => {
    totals[x.participant] = (totals[x.participant] || 0) + Number(x.points || 0);
  });
  const ranking = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const myPts = totals[currentUser?.fullName] || 0;

  let level = 'Green Starter';
  let nextTarget = 30;
  if (myPts >= 60) { level = 'Campus Eco Guardian'; nextTarget = 100; }
  else if (myPts >= 30) { level = 'Eco Rider Silver'; nextTarget = 60; }
  const pct = Math.min(100, Math.round((myPts / nextTarget) * 100));

  const lvlBox = $('user-eco-level-card');
  if (lvlBox) {
    lvlBox.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:10px">
        <div>
          <span class="pill green">Lencana Saat Ini: ${level}</span>
          <h3 style="margin-top:8px;font:800 22px 'Plus Jakarta Sans',sans-serif">${myPts} Eco Points Terkumpul</h3>
        </div>
        <span class="sub">Target berikutnya: ${nextTarget} poin</span>
      </div>
      <div class="progress"><span style="width:${pct}%"></span></div>`;
  }

  $('user-eco-leaderboard').innerHTML = ranking.length
    ? ranking
        .map((x, i) => {
          const isMe = x[0] === currentUser?.fullName;
          return `<div class="eco-rank-card ${isMe ? 'me' : ''}">
            <div class="rank-num ${i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : ''}">${i < 3 ? ['🥇', '🥈', '🥉'][i] : i + 1}</div>
            <div class="rank-info"><div class="rank-name">${esc(x[0])} ${isMe ? '(Anda)' : ''}</div><div class="rank-sub">Civitas Kampus</div></div>
            <div class="rank-points">${x[1]} pts</div>
          </div>`;
        })
        .join('')
    : emptyHtml('Belum ada peringkat Eco Point.');

  const myHistory = items.filter(
    (x) => x.participant === currentUser?.fullName || (x.username && x.username === currentUser?.username)
  );
  $('user-eco-history').innerHTML = tableHtml(
    ['AKTIVITAS', 'POIN', 'TANGGAL'],
    myHistory.map((x) => [esc(x.activity), `<b style="color:var(--emerald)">+${x.points}</b>`, fmtDate(x.created)])
  );
}

// ===================== LIVE TIMER (USER PORTAL) =====================
function updateLiveParkingTimer() {
  const el = $('live-park-timer');
  if (!el) return;
  const inAt = new Date(el.dataset.inat).getTime();
  const diffSec = Math.max(0, Math.floor((Date.now() - inAt) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  el.textContent = `${String(h).padStart(2, '0')}j ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}d`;

  const feeEl = $('live-fee-est');
  if (feeEl) {
    const calc = calcFeeLocal(Math.max(1, Math.ceil(diffSec / 3600)), el.dataset.kind || 'Motor');
    feeEl.textContent = fmtRp(calc.fee);
  }
}

function startLiveTimer() {
  stopLiveTimer();
  liveTimerHandle = setInterval(updateLiveParkingTimer, 1000);
}

function stopLiveTimer() {
  if (liveTimerHandle) clearInterval(liveTimerHandle);
  liveTimerHandle = null;
}

// ===================== MODALS & FORMS =====================
const fieldHtml = (label, name, type = 'text', required = true, extra = '') =>
  `<div class="field"><label>${label}</label><input name="${name}" type="${type}" ${required ? 'required' : ''} ${extra}></div>`;

const selectHtml = (label, name, opts, required = true) =>
  `<div class="field"><label>${label}</label><select name="${name}" ${required ? 'required' : ''}>${opts}</select></div>`;

function openModal(type, id = null) {
  currentForm = type;
  let title = 'Form Data';
  let fields = '';
  let btnLabel = 'Simpan Data';

  if (type === 'vehicle' || type === 'user_vehicle') {
    const v = db.vehicles.find((x) => x.id === id) || {};
    const isUserForm = type === 'user_vehicle';
    title = id ? 'Edit Data Kendaraan' : 'Daftarkan Kendaraan';
    fields =
      fieldHtml('Nomor Polisi', 'plate', 'text', true, `value="${esc(v.plate || '')}"`) +
      fieldHtml('Merk / Tipe Kendaraan', 'brand', 'text', false, `value="${esc(v.brand || '')}"`) +
      selectHtml('Jenis Kendaraan', 'kind', `<option ${v.kind === 'Motor' ? 'selected' : ''}>Motor</option><option ${v.kind === 'Mobil' ? 'selected' : ''}>Mobil</option><option ${v.kind === 'Truk' ? 'selected' : ''}>Truk</option>`) +
      selectHtml(
        'Sumber Energi',
        'energyType',
        `<option value="Bensin" ${(!v.energyType || v.energyType === 'Bensin' || v.energyType === 'Bensin/Diesel') ? 'selected' : ''}>Bensin</option>` +
        `<option value="Diesel" ${v.energyType === 'Diesel' ? 'selected' : ''}>Diesel</option>` +
        `<option value="Listrik (EV)" ${v.energyType === 'Listrik (EV)' ? 'selected' : ''}>Listrik (EV) — berhak +20 Eco Point</option>` +
        `<option value="Hybrid" ${v.energyType === 'Hybrid' ? 'selected' : ''}>Hybrid</option>`
      ) +
      (isUserForm
        ? `<p class="sub">Pemilik otomatis tercatat atas nama <b>${esc(currentUser.fullName)}</b>. Kendaraan langsung aktif dan siap digunakan.</p>`
        : fieldHtml('Nama Pemilik', 'owner', 'text', true, `value="${esc(v.owner || '')}"`) +
          selectHtml('Kategori', 'role', `<option ${v.role === 'Mahasiswa' ? 'selected' : ''}>Mahasiswa</option><option ${v.role === 'Dosen' ? 'selected' : ''}>Dosen</option><option ${v.role === 'Tenaga Kependidikan' ? 'selected' : ''}>Tenaga Kependidikan</option><option ${v.role === 'Orang Luar' ? 'selected' : ''}>Orang Luar</option><option ${v.role === 'Karyawan' ? 'selected' : ''}>Karyawan</option>`) +
          fieldHtml('NIM / NIP', 'identity', 'text', false, `value="${esc(v.identity || '')}"`)) +
      `<input type="hidden" name="id" value="${esc(id || '')}">`;
  }

  if (type === 'area') {
    title = 'Tambah Area Parkir';
    fields =
      fieldHtml('Nama Area', 'name', 'text', true, '') +
      fieldHtml('Kode Zona', 'zoneCode', 'text', true, 'maxlength="2"') +
      selectHtml('Jenis Kendaraan', 'type', '<option>Motor</option><option>Mobil</option><option>Truk</option><option>Campuran</option>') +
      fieldHtml('Kapasitas Slot', 'capacity', 'number', true, 'min="1" max="500"');
  }

  if (type === 'entry' || type === 'user_checkin') {
    const isUser = type === 'user_checkin';
    title = isUser ? 'Check-In Parkir' : 'Catat Kendaraan Masuk';
    btnLabel = 'Catat Masuk Sekarang';
    const vehPool = isUser ? getMyVehicles() : db.vehicles;
    const areaOpts = db.areas.map((a) => `<option value="${esc(a.id)}">${esc(a.name)} (${a.type} · ${Math.max(0, a.capacity - occupiedInArea(a.id))} kosong)</option>`).join('');
    if (!vehPool.length || !db.areas.length) {
      fields = `<p class="sub">${isUser ? 'Anda belum memiliki kendaraan terdaftar. Silakan daftarkan kendaraan terlebih dahulu.' : 'Tambahkan kendaraan dan area terlebih dahulu.'}</p>`;
    } else {
      const vehOpts = vehPool.map((v) => `<option value="${esc(v.id)}">${esc(v.plate)} — ${esc(v.owner)} (${esc(v.kind)})</option>`).join('');
      fields = selectHtml('Pilih Kendaraan', 'vehicleId', `<option value="">Pilih kendaraan...</option>${vehOpts}`) +
               selectHtml('Area Parkir Tujuan', 'areaId', `<option value="">Pilih area...</option>${areaOpts}`);
    }
  }

  if (type === 'user_checkout') {
    title = 'Check-Out Parkir (QRIS)';
    const activeList = getMyTransactions().filter((t) => isStillInsideStatus(t.status));
    if (!activeList.length) {
      btnLabel = 'Mengerti';
      fields = '<p class="sub">Tidak ada kendaraan Anda yang sedang parkir di dalam area kampus saat ini.</p>';
    } else {
      btnLabel = 'Lanjut ke Pembayaran QRIS';
      const opts = activeList.map((t) => {
        const a = db.areas.find((x) => x.id === t.areaId);
        const flatFee = Number(t.fee || 0) || calcFeeLocal(1, t.kind || 'Motor').fee;
        const stLabel = t.status === 'Menunggu Pembayaran' ? ' · Menunggu QRIS' : '';
        return `<option value="${esc(t.id)}">${esc(t.plate)} (${esc(t.kind || 'Motor')}) — ${esc(a?.name || 'Kampus')} · Tarif ${fmtRp(flatFee)}${stLabel}</option>`;
      }).join('');
      fields = selectHtml('Pilih Kendaraan yang Keluar', 'trxId', opts) +
               '<p class="sub">Tarif: <b>Motor Rp 2.000</b> · <b>Mobil / Truk Rp 5.000</b>. Pembayaran dilakukan melalui <b>QRIS</b>; palang keluar hanya terbuka setelah pembayaran QRIS terkonfirmasi.</p>';
    }
  }

  if (type === 'guest') {
    title = 'Daftarkan Kendaraan Tamu';
    fields =
      fieldHtml('Nama Tamu', 'owner', 'text', true, '') +
      fieldHtml('Nomor Polisi', 'plate', 'text', true, '') +
      selectHtml('Jenis Kendaraan', 'kind', '<option>Motor</option><option>Mobil</option><option>Truk</option>') +
      fieldHtml('Tarif Parkir Tamu (Rp)', 'fee', 'number', true, 'min="0" value="5000"');
  }

  if (type === 'violation' || type === 'user_report') {
    const isUser = type === 'user_report';
    title = isUser ? 'Kirim Laporan' : 'Tambah Laporan';
    const vehPool = isUser ? getMyVehicles() : db.vehicles;
    const vehOpts = vehPool.map((v) => `<option value="${esc(v.id)}">${esc(v.plate)} — ${esc(v.owner)}</option>`).join('');
    fields =
      selectHtml('Kendaraan Terkait (Opsional)', 'vehicleId', `<option value="">Tidak terkait kendaraan tertentu</option>${vehOpts}`, false) +
      selectHtml('Jenis Laporan', 'type', '<option>Kehilangan</option><option>Kerusakan</option><option>Keluhan</option><option>Lainnya</option>') +
      fieldHtml('Tanggal Kejadian', 'date', 'date', true, `value="${todayISO()}"`) +
      `<div class="field"><label>Keterangan Lengkap</label><textarea name="detail" rows="3" required></textarea></div>`;
  }

  if (type === 'reply_report') {
    const v = db.violations.find((x) => x.id === id);
    if (!v) return;
    title = 'Balas Laporan Pelanggan';
    btnLabel = 'Kirim Balasan';
    fields =
      `<div class="notif-item" style="margin-bottom:12px">
        <b>${esc(v.plate || 'Umum')} · ${esc(v.type)} (${esc(v.reportedBy || 'User')})</b>
        <small style="display:block;margin-top:4px;white-space:normal">${esc(v.detail)}</small>
      </div>` +
      selectHtml(
        'Status Penanganan',
        'status',
        `<option ${v.status === 'Dilaporkan' ? 'selected' : ''}>Dilaporkan</option>` +
        `<option ${v.status === 'Diproses' ? 'selected' : ''}>Diproses</option>` +
        `<option ${v.status === 'Selesai' ? 'selected' : ''}>Selesai</option>`
      ) +
      `<div class="field"><label>Balasan Admin untuk Pelanggan</label><textarea name="adminReply" rows="3" placeholder="Tulis hasil penanganan atau balasan untuk pelanggan..." required>${esc(v.adminReply || '')}</textarea></div>` +
      `<input type="hidden" name="id" value="${esc(v.id)}">`;
  }

  if (type === 'eco' || type === 'user_eco') {
    const isUser = type === 'user_eco';
    title = isUser ? 'Eco Point Otomatis' : 'Catat Reward Kendaraan Listrik';
    fields = isUser
      ? `<div class="eco-auto-info"><div class="eco-auto-icon">🌱</div><div><span class="eco-auto-kicker">GREEN CAMPUS REWARDS</span><h3>Reward tanpa klaim manual</h3><p>Eco Point akan masuk otomatis ketika Anda check-in ke area kampus menggunakan kendaraan berenergi listrik yang terdaftar.</p><div class="eco-auto-points"><strong>+20</strong><span>Eco Point setiap check-in kendaraan listrik</span></div><small>Pastikan jenis energi kendaraan Anda dipilih sebagai <b>Listrik (EV)</b> saat mendaftarkan kendaraan.</small></div></div>`
      : fieldHtml('Nama Peserta', 'participant', 'text', true, '') +
        selectHtml('Kejadian Reward', 'activity', '<option value="Kendaraan listrik">Kendaraan listrik masuk kampus (+20 poin)</option>');
    if (isUser) btnLabel = 'Mengerti';
  }

  if (type === 'new_user') {
    title = 'Tambah Akun Pengguna Baru';
    fields =
      fieldHtml('Nama Lengkap', 'fullName', 'text', true, '') +
      fieldHtml('Username', 'username', 'text', true, '') +
      selectHtml('Role Hak Akses', 'role', '<option value="user">User (Civitas Kampus)</option><option value="admin">Admin (Pengelola)</option>') +
      selectHtml('Kategori', 'category', '<option>Mahasiswa</option><option>Dosen</option><option>Tenaga Kependidikan</option><option>Orang Luar</option><option>Karyawan</option><option>Super Admin</option>') +
      fieldHtml('NIM / NIP', 'identity', 'text', false, '') +
      fieldHtml('Password Awal', 'password', 'password', true, 'minlength="6" value="user123"');
  }

  $('modal-title').textContent = title;
  $('modal-fields').innerHTML = fields;
  $('modal-submit-btn').textContent = btnLabel;
  $('modal-back').classList.add('show');
}

function closeModal() {
  $('modal-back').classList.remove('show');
}

async function submitForm(e) {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target).entries());
  const now = new Date().toISOString();

  if (currentForm === 'user_vehicle') {
    if (serverOnline) {
      const r = await fetch('api.php?action=user_mutation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'save_vehicle', payload: d }),
      });
      const res = await r.json();
      if (!res.ok) return toast(res.error || 'Gagal menyimpan.', 'error');
      db = res.state;
      closeModal();
      renderAll();
      return toast('Kendaraan berhasil didaftarkan dan langsung aktif!');
    }
    const plate = d.plate.trim().toUpperCase();
    if (db.vehicles.some((v) => v.plate.toUpperCase() === plate && v.id !== d.id)) {
      return toast('Nomor polisi sudah terdaftar.', 'warn');
    }
    if (d.id) {
      const target = db.vehicles.find((v) => v.id === d.id);
      if (target) Object.assign(target, { plate, brand: d.brand || '', kind: d.kind, energyType: d.energyType || 'Bensin', status: 'Aktif' });
    } else {
      db.vehicles.push({
        id: uid('veh'),
        plate,
        brand: d.brand || '',
        kind: d.kind,
        energyType: d.energyType || 'Bensin',
        owner: currentUser.fullName,
        ownerUsername: currentUser.username,
        role: currentUser.category,
        identity: currentUser.identity || '',
        status: 'Aktif',
        created: now,
      });
    }
    closeModal();
    persistLocal();
    renderAll();
    return toast('Kendaraan tersimpan dan langsung aktif!');
  }

  if (currentForm === 'vehicle') {
    const plate = d.plate.trim().toUpperCase();
    if (db.vehicles.some((v) => v.plate.toUpperCase() === plate && v.id !== d.id)) {
      return toast('Nomor polisi sudah terdaftar.', 'warn');
    }
    if (d.id) Object.assign(db.vehicles.find((v) => v.id === d.id), d, { plate, status: 'Aktif' });
    else db.vehicles.push({ ...d, plate, status: 'Aktif', id: uid('veh'), ownerUsername: 'admin', created: now });
  }

  if (currentForm === 'area') {
    db.areas.push({ id: uid('area'), name: d.name.trim(), zoneCode: (d.zoneCode || 'Z').toUpperCase(), type: d.type, capacity: Number(d.capacity) });
  }

  if (currentForm === 'user_checkout') {
    if (!d.trxId) {
      closeModal();
      return;
    }
    closeModal();
    return userCheckout(d.trxId);
  }

  if (currentForm === 'entry' || currentForm === 'user_checkin') {
    if (!d.vehicleId || !d.areaId) return toast('Pilih kendaraan dan area.', 'warn');
    if (currentForm === 'user_checkin' && serverOnline) {
      const r = await fetch('api.php?action=user_mutation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'self_checkin', payload: d }),
      });
      const res = await r.json();
      if (!res.ok) return toast(res.error || 'Gagal check-in.', 'error');
      db = res.state;
      closeModal();
      renderAll();
      return toast(res.earnedEco ? 'Check-In berhasil! +20 Eco Point untuk kendaraan listrik.' : 'Check-In berhasil!');
    }
    const v = db.vehicles.find((x) => x.id === d.vehicleId);
    const a = db.areas.find((x) => x.id === d.areaId);
    if (!v || !a) return toast('Data kendaraan/area tidak ditemukan.', 'warn');
    const kindMatch =
      a.type === 'Campuran' ||
      a.type === v.kind ||
      (v.kind === 'Truk' && a.type === 'Mobil') ||
      (v.kind === 'Mobil' && a.type === 'Truk');
    if (!kindMatch) return toast('Jenis kendaraan tidak sesuai area.', 'warn');
    if (occupiedInArea(a.id) >= a.capacity) return toast('Area parkir sudah penuh.', 'warn');
    if (db.transactions.some((t) => t.vehicleId === v.id && isStillInsideStatus(t.status))) {
      return toast('Kendaraan ini masih berada di area parkir.', 'warn');
    }
    db.transactions.unshift({
      id: uid('trx'),
      vehicleId: v.id,
      plate: v.plate,
      driver: v.owner,
      ownerUsername: v.ownerUsername || currentUser.username,
      kind: v.kind,
      areaId: a.id,
      slotCode: '',
      status: 'Di Dalam',
      fee: 0,
      inAt: now,
      outAt: null,
    });
    if (currentForm === 'user_checkin') {
      const earnedEco = awardEcoPointForElectricVehicle(v, db.transactions[0]?.id);
      closeModal();
      persistLocal();
      renderAll();
      return toast(earnedEco ? 'Check-In berhasil! +20 Eco Point untuk kendaraan listrik.' : 'Check-In berhasil!');
    }
  }

  if (currentForm === 'guest') {
    const plate = d.plate.trim().toUpperCase();
    db.guests.unshift({ id: uid('gst'), name: d.owner, plate, kind: d.kind, fee: Number(d.fee), status: 'Aktif', created: now });
  }

  if (currentForm === 'violation' || currentForm === 'user_report') {
    if (currentForm === 'user_report' && serverOnline) {
      const r = await fetch('api.php?action=user_mutation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'report_incident', payload: d }),
      });
      const res = await r.json();
      if (!res.ok) return toast(res.error || 'Gagal mengirim laporan.', 'error');
      db = res.state;
      closeModal();
      renderAll();
      return toast('Laporan insiden terkirim ke Admin.');
    }
    const v = db.vehicles.find((x) => x.id === d.vehicleId);
    db.violations.unshift({
      id: uid('vio'),
      vehicleId: v?.id || '',
      plate: v?.plate || '',
      reportedBy: currentUser.username,
      type: d.type,
      date: d.date || todayISO(),
      status: 'Dilaporkan',
      detail: d.detail,
    });
    if (currentForm === 'user_report') {
      closeModal();
      persistLocal();
      renderAll();
      return toast('Laporan Anda berhasil dikirim.');
    }
  }

  if (currentForm === 'reply_report') {
    const target = db.violations.find((x) => x.id === d.id);
    if (!target) return toast('Laporan tidak ditemukan.', 'warn');
    target.adminReply = (d.adminReply || '').trim();
    target.status = d.status || target.status || 'Diproses';
    target.repliedBy = currentUser?.fullName || 'Administrator';
    target.repliedAt = now;
    closeModal();
    await saveAdminState();
    return toast('Balasan laporan berhasil dikirim ke pelanggan.');
  }

  if (currentForm === 'user_eco') {
    closeModal();
    return;
  }

  if (currentForm === 'eco') {
    if (false && currentForm === 'user_eco' && serverOnline) {
      const r = await fetch('api.php?action=user_mutation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'add_eco', payload: d }),
      });
      const res = await r.json();
      if (!res.ok) return toast(res.error || 'Gagal klaim Eco Point.', 'error');
      db = res.state;
      closeModal();
      renderAll();
      return toast('Eco Point berhasil ditambahkan!');
    }
    const participant = d.participant.trim();
    if (!participant) return toast('Nama peserta wajib diisi.', 'warn');
    db.ecoActivities.unshift({
      id: uid('eco'), participant, username: '',
      activity: 'Kendaraan listrik', points: 20, created: now,
    });
  }

  if (currentForm === 'new_user') {
    if (serverOnline) {
      const r = await fetch('api.php?action=user_create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(d),
      });
      const res = await r.json();
      if (!res.ok) return toast(res.error || 'Gagal membuat akun.', 'error');
      closeModal();
      renderUsersPage();
      return toast('Akun pengguna baru berhasil dibuat!');
    }
    const uname = d.username.trim().toLowerCase();
    if (localUsers.some((u) => u.username.toLowerCase() === uname)) {
      return toast('Username sudah digunakan.', 'warn');
    }
    const newId = localUsers.reduce((m, u) => Math.max(m, Number(u.id) || 0), 0) + 1;
    localUsers.push({ id: newId, username: uname, password: d.password, fullName: d.fullName.trim(), role: d.role, category: d.category, identity: d.identity || '', isActive: true });
    closeModal();
    persistLocal();
    renderUsersPage();
    return toast('Akun baru berhasil dibuat!');
  }

  closeModal();
  await saveAdminState();
  toast('Data berhasil disimpan!');
}

async function deleteUserVehicle(id) {
  if (!confirm('Hapus kendaraan ini dari daftar Anda?')) return;
  if (serverOnline) {
    const r = await fetch('api.php?action=user_mutation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'delete_vehicle', payload: { id } }),
    });
    const res = await r.json();
    if (!res.ok) return toast(res.error || 'Gagal menghapus.', 'error');
    db = res.state;
    renderAll();
    return toast('Kendaraan berhasil dihapus.');
  }
  if (db.transactions.some((t) => t.vehicleId === id && t.status === 'Di Dalam')) {
    return toast('Kendaraan sedang berada di area parkir.', 'warn');
  }
  db.vehicles = db.vehicles.filter((v) => v.id !== id);
  persistLocal();
  renderAll();
  toast('Kendaraan berhasil dihapus.');
}

function del(type, id) {
  if (currentUser?.role !== 'admin') return;
  if (type === 'areas' && db.transactions.some((t) => t.areaId === id && t.status === 'Di Dalam')) {
    return toast('Area masih digunakan kendaraan aktif.', 'warn');
  }
  if (type === 'vehicles' && db.transactions.some((t) => t.vehicleId === id && t.status === 'Di Dalam')) {
    return toast('Kendaraan masih berada di area parkir.', 'warn');
  }
  if (!confirm('Yakin ingin menghapus data ini?')) return;
  db[type] = db[type].filter((x) => x.id !== id);
  saveAdminState();
  toast('Data berhasil dihapus.');
}

// ===================== E-PASS QR, RECEIPT & JAVA CALC =====================
function showEPass(vehicleId) {
  const v = db.vehicles.find((x) => x.id === vehicleId);
  if (!v) return;
  $('pass-modal-title').textContent = 'E-Pass Parkir Kampus';
  $('pass-modal-body').innerHTML = `
    <div class="epass-card">
      <div class="epass-top">
        <div>
          <small style="color:#94a3b8;font-size:10px;letter-spacing:1.5px">UNIVERSITAS ESA UNGGUL</small>
          <div style="font:800 17px 'Plus Jakarta Sans',sans-serif">SIPARKIR DIGITAL PASS</div>
        </div>
        <span class="pill green">Aktif</span>
      </div>
      <div class="epass-qr">${renderQrSvg(`SIPARKIR|${v.id}|${v.plate}|${v.owner}`)}</div>
      <div style="text-align:center;margin-bottom:14px">
        <div style="font:800 22px 'Plus Jakarta Sans',sans-serif;letter-spacing:1.5px">${esc(v.plate)}</div>
        <div style="font-size:12px;color:#cbd5e1">${esc(v.brand || v.kind)}</div>
      </div>
      <div class="epass-meta">
        <div><small>Pemilik</small><b>${esc(v.owner)}</b></div>
        <div><small>Kategori / ID</small><b>${esc(v.role)} · ${esc(v.identity || '-')}</b></div>
      </div>
    </div>`;
  $('pass-modal-back').classList.add('show');
}

async function userCheckout(trxId) {
  return startCheckoutQris(trxId, true);
}

async function startCheckoutQris(trxId, isUserFlow = true) {
  const existing = db.transactions.find((x) => x.id === trxId);
  if (!existing) return toast('Transaksi parkir tidak ditemukan.', 'warn');
  if (existing.status === 'Sudah Keluar') {
    showReceipt(existing.id);
    return;
  }
  if (existing.status === 'Menunggu Pembayaran') {
    openQrisPaymentModal(existing.id);
    return;
  }

  if (isUserFlow && serverOnline) {
    const r = await fetch('api.php?action=user_mutation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'init_checkout_qris', payload: { trxId } }),
    });
    const res = await r.json();
    if (!res.ok) return toast(res.error || 'Gagal memulai pembayaran QRIS.', 'error');
    db = res.state;
    renderAll();
    toast('Menunggu pembayaran QRIS. Palang keluar belum terbuka.', 'warn');
    openQrisPaymentModal(trxId);
    return;
  }

  const calc = await fetchJavaFee(1, existing.kind || 'Motor');
  existing.status = 'Menunggu Pembayaran';
  existing.paymentMethod = 'QRIS';
  existing.paymentStatus = 'pending';
  existing.qrisRef = existing.qrisRef || `QRIS-${existing.id.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
  existing.fee = Number(calc.fee || 0);
  existing.gateOpen = false;
  existing.outAt = null;
  if (currentUser?.role === 'admin') await saveAdminState();
  else {
    persistLocal();
    renderAll();
  }
  toast('Tagihan QRIS dibuat. Selesaikan pembayaran untuk membuka palang keluar.', 'warn');
  openQrisPaymentModal(existing.id);
}

function openQrisPaymentModal(trxId) {
  const t = db.transactions.find((x) => x.id === trxId);
  if (!t) return;
  if (t.status === 'Sudah Keluar') {
    showReceipt(t.id);
    return;
  }
  const a = db.areas.find((x) => x.id === t.areaId);
  const fee = Number(t.fee || 0) || calcFeeLocal(1, t.kind || 'Motor').fee;
  if (!t.qrisRef) t.qrisRef = `QRIS-${t.id.toUpperCase()}`;
  qrisModalTrxId = t.id;
  qrisVerifying = false;

  $('pass-modal-title').textContent = 'Pembayaran QRIS & Keluar';
  $('pass-modal-body').innerHTML = `
    <div class="epass-card">
      <div class="epass-top">
        <div>
          <small style="color:#94a3b8;font-size:10px">QRIS CHECK-OUT SIPARKIR</small>
          <div style="font:800 17px 'Plus Jakarta Sans',sans-serif">${esc(t.plate)} · ${esc(t.kind || 'Motor')}</div>
        </div>
        <span class="pill orange">${esc(t.status)}</span>
      </div>
      <div class="epass-qr">${renderQrSvg(`QRIS|SIPARKIR|${t.qrisRef}|${t.plate}|${fee}`)}</div>
      <div style="text-align:center;margin-bottom:12px">
        <div style="font-size:11px;color:#94a3b8">Total Pembayaran QRIS</div>
        <div style="font:800 26px 'Plus Jakarta Sans',sans-serif;color:#22d3ee;margin:2px 0">${fmtRp(fee)}</div>
        <div style="font-size:11px;color:#cbd5e1">Ref: ${esc(t.qrisRef)} · ${esc(a?.name || 'Area Kampus')}</div>
      </div>
      <div id="qris-gate-box" class="notif-item" style="margin-bottom:12px;border-color:rgba(245,158,11,0.45);background:rgba(245,158,11,0.12)">
        <b style="color:#fbbf24">🔒 Palang Keluar: TERTUTUP</b>
        <small id="qris-pay-status">Scan QRIS lalu konfirmasi pembayaran. Palang keluar terbuka otomatis setelah pembayaran berhasil.</small>
      </div>
      <button id="qris-pay-btn" class="btn btn-emerald" style="width:100%" onclick="processQrisPayment('${t.id}')">📱 Bayar QRIS &amp; Keluar</button>
    </div>`;
  $('pass-modal-back').classList.add('show');
}

async function checkQrisPaymentStatus(trxId) {
  if (qrisVerifying) return;
  const t = db.transactions.find((x) => x.id === trxId);
  if (!t) return;
  const statusEl = $('qris-pay-status');

  if (serverOnline && currentUser?.role === 'user') {
    if (statusEl) statusEl.textContent = 'Memeriksa status ke sistem pembayaran QRIS...';
    const r = await fetch('api.php?action=user_mutation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'check_qris_status', payload: { trxId } }),
    });
    const res = await r.json();
    if (!res.ok) return toast(res.error || 'Gagal memeriksa status QRIS.', 'error');
    if (!res.paid) {
      if (statusEl) statusEl.textContent = 'Pembayaran QRIS belum berhasil / masih dalam proses. Palang keluar tetap tertutup.';
      toast('Pembayaran belum berhasil atau masih diproses. Palang keluar belum terbuka.', 'warn');
      return;
    }
    db = res.state;
    qrisModalTrxId = null;
    renderAll();
    toast('Pembayaran QRIS terkonfirmasi! Palang keluar terbuka & Check-Out berhasil.');
    showReceipt(trxId);
    return;
  }

  if (t.paymentStatus !== 'paid' || t.status !== 'Sudah Keluar') {
    t.status = 'Menunggu Pembayaran';
    t.gateOpen = false;
    if (statusEl) statusEl.textContent = 'Belum ada konfirmasi pembayaran dari sistem QRIS. Palang keluar tetap tertutup.';
    toast('Pembayaran belum berhasil atau masih diproses. Palang keluar tetap tertutup.', 'warn');
    return;
  }
  qrisModalTrxId = null;
  toast('Pembayaran QRIS sudah terkonfirmasi! Palang keluar terbuka.');
  showReceipt(t.id);
}

async function processQrisPayment(trxId) {
  if (qrisVerifying) return;
  const t = db.transactions.find((x) => x.id === trxId);
  if (!t || t.status === 'Sudah Keluar') return;

  qrisVerifying = true;
  const payBtn = $('qris-pay-btn');
  const statusEl = $('qris-pay-status');
  if (payBtn) { payBtn.disabled = true; payBtn.textContent = '⏳ Menunggu Konfirmasi Sistem QRIS...'; }
  t.paymentStatus = 'processing';
  t.gateOpen = false;
  if (statusEl) statusEl.textContent = 'Pembayaran sedang diproses — menunggu konfirmasi dari sistem pembayaran QRIS...';

  await new Promise((resolve) => setTimeout(resolve, 1200));

  if (serverOnline && currentUser?.role === 'user') {
    const r = await fetch('api.php?action=user_mutation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'confirm_qris_payment', payload: { trxId, qrisRef: t.qrisRef } }),
    });
    const res = await r.json();
    qrisVerifying = false;
    if (!res.ok || !res.paid) {
      t.paymentStatus = 'pending';
      t.gateOpen = false;
      if (payBtn) { payBtn.disabled = false; payBtn.textContent = '📱 Bayar QRIS & Keluar'; }
      if (statusEl) statusEl.textContent = 'Pembayaran QRIS belum terkonfirmasi. Palang keluar tetap tertutup.';
      return toast(res.error || 'Pembayaran QRIS belum berhasil. Palang keluar tetap tertutup.', 'warn');
    }
    db = res.state;
    qrisModalTrxId = null;
    closePassModal();
    renderAll();
    toast('Pembayaran QRIS berhasil dikonfirmasi! Palang keluar terbuka & Check-Out selesai.');
    return;
  }

  // Konfirmasi pembayaran QRIS berhasil (mode lokal / Admin)
  const outTime = new Date();
  const calc = await fetchJavaFee(1, t.kind || 'Motor');
  t.paymentMethod = 'QRIS';
  t.paymentStatus = 'paid';
  t.paidAt = outTime.toISOString();
  t.outAt = outTime.toISOString();
  t.fee = Number(calc.fee || t.fee || 0);
  t.status = 'Sudah Keluar';
  t.gateOpen = true;
  qrisVerifying = false;
  qrisModalTrxId = null;
  closePassModal();

  if (currentUser?.role === 'admin') await saveAdminState();
  else {
    persistLocal();
    renderAll();
  }
  toast(`Pembayaran QRIS ${fmtRp(t.fee)} terkonfirmasi! Palang keluar terbuka & Check-Out berhasil.`);
}

function showReceipt(trxId) {
  qrisModalTrxId = null;
  const t = db.transactions.find((x) => x.id === trxId);
  if (!t) return;
  if (t.status === 'Menunggu Pembayaran') {
    openQrisPaymentModal(t.id);
    return;
  }
  const a = db.areas.find((x) => x.id === t.areaId);
  const payLabel =
    t.status === 'Sudah Keluar'
      ? 'Lunas (QRIS)'
      : t.status === 'Menunggu Pembayaran'
      ? 'Menunggu Pembayaran QRIS'
      : 'Belum Dibayar';
  const gateLabel = t.status === 'Sudah Keluar' ? '🔓 Terbuka' : '🔒 Tertutup';
  $('pass-modal-title').textContent = 'Tiket / Struk Parkir Digital';
  $('pass-modal-body').innerHTML = `
    <div class="epass-card">
      <div class="epass-top">
        <div>
          <small style="color:#94a3b8;font-size:10px">TIKET GERBANG SIPARKIR</small>
          <div style="font:800 17px 'Plus Jakarta Sans',sans-serif">${esc(t.plate)}</div>
        </div>
        <span class="pill ${trxStatusPillClass(t.status)}">${esc(t.status)}</span>
      </div>
      <div class="epass-qr">${renderQrSvg(`TRX|${t.id}|${t.plate}`)}</div>
      <div class="epass-meta">
        <div><small>Pengendara</small><b>${esc(t.driver)}</b></div>
        <div><small>Area Parkir</small><b>${esc(a?.name || '-')}</b></div>
        <div><small>Waktu Masuk</small><b>${fmtDate(t.inAt)}</b></div>
        <div><small>Waktu Keluar</small><b>${fmtDate(t.outAt)}</b></div>
        <div><small>Pembayaran</small><b>${payLabel}</b></div>
        <div><small>Palang Keluar</small><b>${gateLabel}</b></div>
        <div><small>Jenis</small><b>${esc(t.kind || 'Motor')}</b></div>
        <div><small>Total Tarif</small><b>${t.fee ? fmtRp(t.fee) : 'Aktif / Rp 0'}</b></div>
      </div>
    </div>`;
  $('pass-modal-back').classList.add('show');
}

function closePassModal() {
  if (qrisVerifying) {
    toast('Pembayaran QRIS masih dalam proses. Palang keluar belum terbuka.', 'warn');
    return;
  }
  if (qrisModalTrxId) {
    const t = db.transactions.find((x) => x.id === qrisModalTrxId);
    if (t && t.status === 'Menunggu Pembayaran') {
      toast('Pembayaran QRIS belum selesai. Transaksi menunggu pembayaran & palang keluar tetap tertutup.', 'warn');
    }
    qrisModalTrxId = null;
  }
  $('pass-modal-back').classList.remove('show');
}

async function openFeeCalculator() {
  const sampleMotor = await fetchJavaFee(1, 'Motor');
  const sampleMobil = await fetchJavaFee(1, 'Mobil');
  $('pass-modal-title').textContent = 'Kalkulator Tarif Parkir';
  $('pass-modal-body').innerHTML = `
    <div class="field">
      <label>Jenis Kendaraan</label>
      <select id="calc-kind" onchange="updateFeeCalcPreview()">
        <option value="Motor">Motor (Tarif Tetap Rp 2.000)</option>
        <option value="Mobil">Mobil (Tarif Tetap Rp 5.000)</option>
        <option value="Truk">Truk (Tarif Tetap Rp 5.000)</option>
      </select>
    </div>
    <div class="field">
      <label>Durasi Parkir (Jam)</label>
      <input id="calc-hours" type="number" min="1" max="720" value="3" oninput="updateFeeCalcPreview()">
    </div>
    <div class="panel" style="margin-bottom:0">
      <div class="sub">Tarif Tetap (${javaOnline ? 'Java HTTP Service 8081' : 'Tarif Engine'}):</div>
      <div id="calc-result" style="font:800 28px 'Plus Jakarta Sans',sans-serif;margin-top:6px;color:var(--accent-2)">${fmtRp(sampleMotor.fee)}</div>
      <small class="sub" id="calc-source-note">Tarif tetap: Motor ${fmtRp(sampleMotor.fee)} · Mobil / Truk ${fmtRp(sampleMobil.fee)}</small>
    </div>`;
  $('pass-modal-back').classList.add('show');
}

async function updateFeeCalcPreview() {
  const kind = $('calc-kind')?.value || 'Motor';
  const hours = Number($('calc-hours')?.value || 1);
  const res = await fetchJavaFee(hours, kind);
  if ($('calc-result')) $('calc-result').textContent = fmtRp(res.fee);
}

function openProfileModal() {
  if (!currentUser) return;
  $('pass-modal-title').textContent = 'Profil Sesi Aktif';
  $('pass-modal-body').innerHTML = `
    <div class="notif-item">
      <b>${esc(currentUser.fullName)} (@${esc(currentUser.username)})</b>
      <small>Role: ${currentUser.role === 'admin' ? 'Administrator (Kontrol Penuh)' : `User (${esc(currentUser.category)})`}</small>
      ${currentUser.identity ? `<div style="margin-top:6px;font-size:12px">Nomor Identitas: <b>${esc(currentUser.identity)}</b></div>` : ''}
    </div>
    <button class="btn btn-danger btn-block" style="margin-top:12px" onclick="closePassModal();logout()">⎋ Keluar / Ganti Akun</button>`;
  $('pass-modal-back').classList.add('show');
}

// ===================== NOTIF DRAWER & EXPORT =====================
function toggleNotifDrawer(force) {
  const drawer = $('notif-drawer');
  if (!drawer) return;
  const show = typeof force === 'boolean' ? force : !drawer.classList.contains('show');
  drawer.classList.toggle('show', show);
  if (show) renderNotifList();
}

function renderNotifList() {
  const isAdmin = currentUser?.role === 'admin';
  const items = [];
  if (isAdmin) {
    db.violations
      .filter((v) => v.status === 'Dilaporkan')
      .forEach((v) => items.push({ title: `Laporan ${v.type} Baru`, sub: v.detail }));
  } else {
    getMyVehicles().forEach((v) =>
      items.push({ title: `Kendaraan ${v.plate}: Aktif`, sub: v.brand || v.kind })
    );
    getMyViolations().forEach((v) =>
      items.push({
        title: `Laporan ${v.type} (${v.status})`,
        sub: v.adminReply ? `Balasan Admin: ${v.adminReply}` : v.detail,
      })
    );
  }
  $('notif-dot')?.classList.toggle('has-items', items.length > 0);
  if ($('notif-list')) {
    $('notif-list').innerHTML = items.length
      ? items.map((i) => `<div class="notif-item"><b>${esc(i.title)}</b><small>${esc(i.sub)}</small></div>`).join('')
      : emptyHtml('Tidak ada notifikasi baru.');
  }
}

function exportCSV() {
  const rows = [
    ['Plat', 'Pengendara', 'Jenis', 'Area', 'Masuk', 'Keluar', 'Tarif', 'Status'],
    ...db.transactions.map((t) => [
      t.plate,
      t.driver,
      t.kind || 'Motor',
      db.areas.find((a) => a.id === t.areaId)?.name || '',
      t.inAt,
      t.outAt || '',
      t.fee || 0,
      t.status,
    ]),
  ];
  const csv = rows.map((r) => r.map((x) => `"${String(x ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.href = url;
  a.download = 'laporan-siparkir.csv';
  a.click();
  URL.revokeObjectURL(url);
  toast('Laporan CSV berhasil diunduh!');
}

// ===================== MASTER RENDER & INIT =====================
function renderAll() {
  if (!currentUser) return renderAuthTelemetry();
  buildSidebarNav();
  renderNotifList();

  if (currentUser.role === 'admin') {
    renderAdminDashboard();
    renderVehicles();
    renderAreas();
    renderTransactions();
    renderGuests();
    renderViolations();
    renderEcoAdmin();
    renderReports();
    if (currentPage === 'users') renderUsersPage();
  } else {
    renderUserHome();
    renderUserVehicles();
    renderUserAreas();
    renderUserHistory();
    renderUserReports();
    renderUserEco();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  applyTheme(localStorage.getItem(THEME_KEY) || 'dark');
  if ($('today')) {
    $('today').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  }
  initAuthEvents();
  probeServerAndSession();
});

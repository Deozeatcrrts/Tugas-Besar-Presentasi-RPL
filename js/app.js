// Application entry point: routing, auth, role-based navigation, idle timeout

const App = (() => {
  let currentUser = null;
  let currentRoute = 'dashboard';
  let badgeCounts = { pengajuan: 0, penarikan: 0 };

  const NAV_CONFIG = {
    ADMIN: [
      { id: 'dashboard', label: 'Dashboard', short: 'Home', icon: 'dashboard', render: AdminPages.renderDashboard },
      { id: 'nasabah', label: 'Data Nasabah', short: 'Nasabah', icon: 'users', render: CommonUI.renderKelolaNasabah },
      { id: 'jenis-sampah', label: 'Jenis Sampah & Harga', short: 'Jenis', icon: 'leaf', render: AdminPages.renderJenisSampah },
      { id: 'pengajuan-audit', label: 'Pengajuan Jual Nasabah', short: 'Pengajuan', icon: 'deposit', render: (c) => PetugasPages.renderPengajuanJual(c, true) },
      { id: 'penjualan', label: 'Penjualan Sampah', short: 'Jual', icon: 'sell', render: AdminPages.renderPenjualan },
      { id: 'laporan', label: 'Laporan', short: 'Laporan', icon: 'report', render: AdminPages.renderLaporan },
      { id: 'riwayat-setoran', label: 'Riwayat Setoran', short: 'Setoran', icon: 'history', render: PetugasPages.renderRiwayatSetoran },
      { id: 'penarikan-audit', label: 'Data Penarikan', short: 'Tarik', icon: 'withdraw', render: (c) => PetugasPages.renderProsesPenarikan(c, true) }
    ],
    PETUGAS: [
      { id: 'dashboard', label: 'Dashboard', short: 'Home', icon: 'dashboard', render: PetugasPages.renderDashboard },
      { id: 'setoran', label: 'Catat Setoran', short: 'Setor', icon: 'deposit', render: PetugasPages.renderSetoran },
      { id: 'pengajuan-jual', label: 'Pengajuan Jual', short: 'Ajuan', icon: 'sell', render: (c) => PetugasPages.renderPengajuanJual(c, false), badge: 'pengajuan' },
      { id: 'penarikan', label: 'Proses Penarikan', short: 'Tarik', icon: 'withdraw', render: (c) => PetugasPages.renderProsesPenarikan(c, false), badge: 'penarikan' },
      { id: 'nasabah', label: 'Data Nasabah', short: 'Nasabah', icon: 'users', render: CommonUI.renderKelolaNasabah },
      { id: 'daftar-harga', label: 'Daftar Harga', short: 'Harga', icon: 'leaf', render: NasabahPages.renderDaftarHarga }
    ],
NASABAH: [
      { id: 'dashboard', label: 'Dashboard', short: 'Home', icon: 'dashboard', render: NasabahPages.renderDashboard },
      { id: 'jual-sampah', label: 'Jual Sampah', short: 'Jual', icon: 'sell', render: NasabahPages.renderJualSampah },
      { id: 'ajukan-penarikan', label: 'Ajukan Penarikan', short: 'Tarik', icon: 'withdraw', render: NasabahPages.renderAjukanPenarikan },
      { id: 'riwayat', label: 'Saldo & Riwayat', short: 'Riwayat', icon: 'history', render: NasabahPages.renderRiwayat },
      { id: 'daftar-harga', label: 'Daftar Harga', short: 'Harga', icon: 'leaf', render: NasabahPages.renderDaftarHarga }
    ]
  };

  function getMenus() {
    if (!currentUser) return [];
    return NAV_CONFIG[currentUser.peran] || [];
  }

  function showLogin(message = '') {
    currentUser = null;
    document.getElementById('app-view').classList.add('hidden');
    document.getElementById('login-view').classList.remove('hidden');
    const alertBox = document.getElementById('login-alert');
    if (message) {
      alertBox.textContent = message;
      alertBox.classList.remove('hidden');
    } else {
      alertBox.classList.add('hidden');
    }
    document.getElementById('login-password').value = '';
    setTimeout(() => document.getElementById('login-username').focus(), 50);
  }

  function showApp(user) {
    currentUser = user;
    document.getElementById('login-view').classList.add('hidden');
    document.getElementById('app-view').classList.remove('hidden');

    document.getElementById('sidebar-user-name').textContent = user.nama;
    document.getElementById('sidebar-user-role').textContent = user.noRekening
      ? `Nasabah • ${user.noRekening}`
      : Utils.roleLabel(user.peran);
    document.getElementById('sidebar-avatar').textContent = (user.nama || 'U').charAt(0).toUpperCase();
    document.getElementById('topbar-role-badge').textContent = Utils.roleLabel(user.peran);
    document.getElementById('topbar-date').textContent = Utils.formatTanggal(Utils.todayISO());

    renderNav();
    refreshBadges();
    navigate('dashboard');
  }

  function renderNav() {
    const menus = getMenus();
    const sidebarNav = document.getElementById('sidebar-nav');
    const bottomNav = document.getElementById('bottom-nav');

    sidebarNav.innerHTML = menus.map(m => `
      <button type="button" class="nav-item ${m.id === currentRoute ? 'active' : ''}" data-route="${m.id}">
        ${CommonUI.Icons[m.icon] || ''}
        <span>${Utils.esc(m.label)}</span>
        ${m.badge && badgeCounts[m.badge] > 0 ? `<span class="nav-badge">${badgeCounts[m.badge]}</span>` : ''}
      </button>
    `).join('');

    const bottomItems = menus.slice(0, 5);
    bottomNav.innerHTML = bottomItems.map(m => `
      <button type="button" class="bottom-nav-item ${m.id === currentRoute ? 'active' : ''}" data-route="${m.id}">
        ${CommonUI.Icons[m.icon] || ''}
        <span>${Utils.esc(m.short)}</span>
      </button>
    `).join('');

    document.querySelectorAll('[data-route]').forEach(btn => {
      btn.addEventListener('click', () => {
        closeSidebarMobile();
        navigate(btn.getAttribute('data-route'));
      });
    });
  }

  async function navigate(routeId) {
    const menus = getMenus();
    const found = menus.find(m => m.id === routeId) || menus[0];
    if (!found) return;
    currentRoute = found.id;
    document.getElementById('page-title').textContent = found.label;
    renderNav();
    const content = document.getElementById('page-content');
    content.innerHTML = '';
    await found.render(content);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  async function refreshBadges() {
    if (!currentUser || currentUser.peran !== 'PETUGAS') return;
    try {
      const res = await API.get('/api/dashboard', { loading: false });
      badgeCounts = {
        pengajuan: res.data.pengajuanMenungguCount || 0,
        penarikan: res.data.penarikanMenungguCount || 0
      };
      renderNav();
    } catch (_) {
      // Ignore badge errors silently
    }
  }

  function openSidebarMobile() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebar-backdrop').classList.remove('hidden');
  }

  function closeSidebarMobile() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.add('hidden');
  }

  async function handleLogin(e) {
    e.preventDefault();
    const form = e.target;
    Utils.clearFormErrors(form);
    const alertBox = document.getElementById('login-alert');
    alertBox.classList.add('hidden');

    const username = document.getElementById('login-username').value.trim();
    const password = document.getElementById('login-password').value;

    let valid = true;
    if (!username) { Utils.setFieldError('login-username', 'Username wajib diisi.'); valid = false; }
    if (!password) { Utils.setFieldError('login-password', 'Password wajib diisi.'); valid = false; }
    if (!valid) return;

    const btn = document.getElementById('login-submit-btn');
    btn.disabled = true;
    try {
      if (!window.fbLogin) {
        throw new Error('Firebase belum siap. Coba refresh halaman.');
      }

      const userCredential = await window.fbLogin(username, password);
      const uid = userCredential.user.uid;

      let profile = null;
      try {
        if (window.fbGetUserProfile) {
          profile = await window.fbGetUserProfile(uid);
        } else {
          console.warn('window.fbGetUserProfile belum ada di firebase-config.js');
        }
      } catch (dbErr) {
        console.error('Gagal baca profil RTDB:', dbErr);
      }

      let rawRole = (profile?.role || profile?.peran || '').toUpperCase();
      if (!NAV_CONFIG[rawRole]) {
        console.warn('Role tidak ditemukan/tidak valid di RTDB untuk UID:', uid, profile);
        rawRole = 'NASABAH';
      }

      const userData = {
        uid: uid,
        username: profile?.username || username,
        nama: profile?.nama || username,
        peran: rawRole,
        noRekening: profile?.noRekening || '',
        email: userCredential.user.email
      };

      Utils.toast(`Selamat datang, ${userData.nama}!`, 'success');
      showApp(userData);
    } catch (err) {
      console.error('Error login:', err);
      alertBox.textContent = err.code || err.message || 'Username atau password salah';
      alertBox.classList.remove('hidden');
      document.getElementById('login-password').value = '';
      document.getElementById('login-password').focus();
    } finally {
      btn.disabled = false;
    }
  }

  async function handleLogout() {
    try {
      if (window.fbLogout) await window.fbLogout();
    } catch (_) {
      // Ignore
    }
    showLogin('Anda telah berhasil keluar.');
  }

  async function bootstrap() {
    API.setSessionExpiredHandler((msg) => {
      showLogin(msg || 'Sesi Anda telah berakhir karena tidak aktif selama 15 menit. Silakan login kembali.');
    });

    document.getElementById('login-form').addEventListener('submit', handleLogin);
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    document.getElementById('hamburger-btn').addEventListener('click', openSidebarMobile);
    document.getElementById('sidebar-close-btn').addEventListener('click', closeSidebarMobile);
    document.getElementById('sidebar-backdrop').addEventListener('click', closeSidebarMobile);

    // Demo login quick-fill chips
    document.querySelectorAll('.hint-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        document.getElementById('login-username').value = chip.getAttribute('data-user');
        document.getElementById('login-password').value = chip.getAttribute('data-pass');
        document.getElementById('login-alert').classList.add('hidden');
      });
    });

    showLogin('');
  }

  document.addEventListener('DOMContentLoaded', bootstrap);

  return { navigate, refreshBadges, showLogin };
})();

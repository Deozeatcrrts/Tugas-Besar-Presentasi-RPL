// Utility helpers for Sistem Informasi Pengelolaan Bank Sampah

const Utils = (() => {
  function esc(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRupiah(amount) {
    const n = Math.round(Number(amount) || 0);
    const sign = n < 0 ? '-' : '';
    const abs = Math.abs(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${sign}Rp ${abs}`;
  }

  function formatKg(gram, decimals = 2) {
    const g = Number(gram) || 0;
    const kg = g / 1000;
    const fixed = kg.toFixed(decimals);
    // Replace dot with comma for Indonesian locale, trim trailing zeros sensibly
    const trimmed = fixed.replace(/\.?0+$/, '');
    const parts = (trimmed === '' ? '0' : trimmed).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return `${parts.join(',')} kg`;
  }

  function kgInputToGram(val) {
    const normalized = String(val || '').trim().replace(',', '.');
    const num = Number(normalized);
    if (!Number.isFinite(num) || num <= 0) return 0;
    return Math.round(num * 1000);
  }

  function calcNilai(beratGram, hargaPerKg) {
    const g = Math.round(Number(beratGram) || 0);
    const h = Math.round(Number(hargaPerKg) || 0);
    if (g <= 0 || h <= 0) return 0;
    return Math.floor((g * h + 500) / 1000);
  }

  function formatTanggal(isoStr) {
    if (!isoStr) return '-';
    // Supports YYYY-MM-DD or YYYY-MM-DD HH:MM:SS
    const s = String(isoStr).trim();
    const datePart = s.slice(0, 10);
    const timePart = s.length >= 16 ? s.slice(11, 16) : '';
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
    if (!m) return s;
    const bulan = [
      'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
      'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
    ];
    const bIdx = parseInt(m[2], 10) - 1;
    const bNama = bulan[bIdx] || m[2];
    return timePart ? `${m[3]} ${bNama} ${m[1]}, ${timePart}` : `${m[3]} ${bNama} ${m[1]}`;
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function firstDayOfMonthISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}-01`;
  }

  function statusBadge(status) {
    const s = String(status || '').trim();
    const lower = s.toLowerCase();
    let cls = 'badge-neutral';
    if (lower === 'menunggu') cls = 'badge-menunggu';
    else if (lower === 'disetujui') cls = 'badge-disetujui';
    else if (lower === 'ditolak') cls = 'badge-ditolak';
    return `<span class="badge ${cls}">${esc(s || '-')}</span>`;
  }

  function roleLabel(role) {
    switch (role) {
      case 'ADMIN': return 'Administrator';
      case 'PETUGAS': return 'Petugas';
      case 'NASABAH': return 'Nasabah';
      default: return role || '-';
    }
  }

  function toast(message, type = 'success', durationMs = 4000) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.setAttribute('role', 'status');
    el.innerHTML = `
      <div>${esc(message)}</div>
      <button type="button" class="toast-close" aria-label="Tutup">&times;</button>
    `;
    const closeBtn = el.querySelector('.toast-close');
    const remove = () => {
      if (el.parentNode) el.parentNode.removeChild(el);
    };
    closeBtn.addEventListener('click', remove);
    container.appendChild(el);
    if (durationMs > 0) setTimeout(remove, durationMs);
  }

  let modalCallback = null;
  function openModal({ title, bodyHtml, footerHtml, onMount }) {
    const overlay = document.getElementById('modal-overlay');
    document.getElementById('modal-title').textContent = title || 'Dialog';
    document.getElementById('modal-body').innerHTML = bodyHtml || '';
    document.getElementById('modal-footer').innerHTML = footerHtml || '';
    overlay.classList.remove('hidden');
    if (typeof onMount === 'function') onMount(overlay);
    const firstFocusable = overlay.querySelector('input, select, textarea, button.btn-primary');
    if (firstFocusable) setTimeout(() => firstFocusable.focus(), 30);
  }

  function closeModal() {
    const overlay = document.getElementById('modal-overlay');
    overlay.classList.add('hidden');
    document.getElementById('modal-body').innerHTML = '';
    document.getElementById('modal-footer').innerHTML = '';
    modalCallback = null;
  }

  function confirmModal({ title = 'Konfirmasi', message, confirmText = 'Ya, Lanjutkan', danger = false }) {
    return new Promise((resolve) => {
      modalCallback = resolve;
      openModal({
        title,
        bodyHtml: `<p>${message}</p>`,
        footerHtml: `
          <button type="button" class="btn btn-secondary" id="modal-cancel-btn">Batal</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" id="modal-confirm-btn">${esc(confirmText)}</button>
        `,
        onMount: (overlay) => {
          overlay.querySelector('#modal-cancel-btn').addEventListener('click', () => {
            const cb = modalCallback;
            closeModal();
            if (cb) cb(false);
          });
          overlay.querySelector('#modal-confirm-btn').addEventListener('click', () => {
            const cb = modalCallback;
            closeModal();
            if (cb) cb(true);
          });
        }
      });
    });
  }

  function setLoading(show) {
    const el = document.getElementById('global-loading');
    if (!el) return;
    el.classList.toggle('hidden', !show);
  }

  function emptyState(title, subtitle = '') {
    return `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2"/>
          <line x1="3" y1="10" x2="21" y2="10"/>
          <line x1="8" y1="15" x2="16" y2="15"/>
        </svg>
        <strong>${esc(title)}</strong>
        ${subtitle ? `<p>${esc(subtitle)}</p>` : ''}
      </div>
    `;
  }

  function renderPagination(meta, onPage) {
    if (!meta || meta.total === 0) return '';
    const page = meta.page || 1;
    const totalPages = meta.totalPages || 1;
    const limit = meta.limit || 10;
    const start = (page - 1) * limit + 1;
    const end = Math.min(page * limit, meta.total);

    const wrap = document.createElement('div');
    wrap.className = 'pagination';
    wrap.innerHTML = `
      <div>Menampilkan <strong>${start}-${end}</strong> dari <strong>${meta.total}</strong> data</div>
      <div class="pagination-btns">
        <button type="button" class="btn btn-secondary btn-sm" data-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>Sebelumnya</button>
        <span>Hal. ${page} / ${totalPages}</span>
        <button type="button" class="btn btn-secondary btn-sm" data-page="${page + 1}" ${page >= totalPages ? 'disabled' : ''}>Berikutnya</button>
      </div>
    `;
    wrap.querySelectorAll('button[data-page]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = parseInt(btn.getAttribute('data-page'), 10);
        if (p >= 1 && p <= totalPages && p !== page) onPage(p);
      });
    });
    return wrap;
  }

  function clearFormErrors(form) {
    form.querySelectorAll('.field-error').forEach(el => { el.textContent = ''; });
    form.querySelectorAll('.invalid').forEach(el => { el.classList.remove('invalid'); });
  }

  function setFieldError(id, msg) {
    const errEl = document.getElementById(`err-${id}`);
    if (errEl) errEl.textContent = msg;
    const inputEl = document.getElementById(id);
    if (inputEl) inputEl.classList.add('invalid');
  }

  function debounce(fn, delay = 300) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  }

  function printHtml(html) {
    const printArea = document.getElementById('print-area');
    printArea.innerHTML = html;
    document.body.classList.add('printing-overlay');
    const cleanup = () => {
      document.body.classList.remove('printing-overlay');
      printArea.innerHTML = '';
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
      // Fallback cleanup for browsers that don't fire afterprint reliably
      setTimeout(cleanup, 1200);
    }, 80);
  }

  // Modal close handlers
  document.addEventListener('DOMContentLoaded', () => {
    const closeBtn = document.getElementById('modal-close-btn');
    const overlay = document.getElementById('modal-overlay');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        const cb = modalCallback;
        closeModal();
        if (cb) cb(false);
      });
    }
    if (overlay) {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          const cb = modalCallback;
          closeModal();
          if (cb) cb(false);
        }
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlay && !overlay.classList.contains('hidden')) {
        const cb = modalCallback;
        closeModal();
        if (cb) cb(false);
      }
    });
  });

  return {
    esc,
    formatRupiah,
    formatKg,
    kgInputToGram,
    calcNilai,
    formatTanggal,
    todayISO,
    firstDayOfMonthISO,
    statusBadge,
    roleLabel,
    toast,
    openModal,
    closeModal,
    confirmModal,
    setLoading,
    emptyState,
    renderPagination,
    clearFormErrors,
    setFieldError,
    debounce,
    printHtml
  };
})();

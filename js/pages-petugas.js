const PetugasPages = (() => {
  function openModal({ title, bodyHtml, confirmText = 'Simpan', confirmClass = 'btn-primary', onReady, onConfirm }) {
    const backdrop = document.createElement('div');
    backdrop.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.5);display:flex;align-items:center;justify-content:center;padding:16px;z-index:9999;';
    backdrop.innerHTML = `
      <div class="card" style="width:100%;max-width:520px;margin:0;max-height:90vh;overflow:auto;background:#fff;box-shadow:0 20px 50px rgba(0,0,0,0.2);">
        <div class="card-header">
          <h3 style="margin:0;">${Utils.esc(title)}</h3>
          <button type="button" class="btn btn-secondary btn-sm" data-close>&times;</button>
        </div>
        <div class="card-body">
          <div id="pm-error" class="alert alert-error hidden"></div>
          ${bodyHtml}
          <div class="form-actions" style="justify-content:flex-end;margin-top:18px;">
            <button type="button" class="btn btn-secondary" data-close>Batal</button>
            <button type="button" class="btn ${confirmClass}" id="pm-confirm">${Utils.esc(confirmText)}</button>
          </div>
        </div>
      </div>`;

    const errBox = backdrop.querySelector('#pm-error');
    const btnConfirm = backdrop.querySelector('#pm-confirm');

    function onEsc(e) {
      if (e.key === 'Escape') close();
    }
    function close() {
      document.removeEventListener('keydown', onEsc);
      backdrop.remove();
    }

    backdrop.querySelectorAll('[data-close]').forEach(el => el.addEventListener('click', close));
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) close(); });
    document.addEventListener('keydown', onEsc);

    document.body.appendChild(backdrop);
    if (typeof onReady === 'function') onReady(backdrop, errBox);

    btnConfirm.addEventListener('click', async () => {
      errBox.classList.add('hidden');
      errBox.textContent = '';
      btnConfirm.disabled = true;
      try {
        const keepOpen = await onConfirm(backdrop, errBox);
        if (keepOpen !== false) close();
      } catch (err) {
        errBox.textContent = err.message || 'Terjadi kesalahan.';
        errBox.classList.remove('hidden');
      } finally {
        btnConfirm.disabled = false;
      }
    });
  }

  async function loadJenisMap() {
    try {
      const res = await API.get('/api/jenis-sampah?all=1', { loading: false });
      return new Map((res.data.items || []).map(j => [Number(j.idJenis), j]));
    } catch {
      return new Map();
    }
  }

  function openApprovePengajuanModal(p, jenisMap, onDone) {
    const jenis = jenisMap.get(Number(p.idJenis));
    const hargaPerKg = jenis ? Number(jenis.hargaPerKg) : Number(p.hargaPerKgEstimasi || 0);
    const estKg = (Number(p.estimasiBeratGram || 0) / 1000).toFixed(3);

    openModal({
      title: `Terima & Timbang #${p.idPengajuan}`,
      confirmText: 'Setujui & Tambah Saldo',
      confirmClass: 'btn-primary',
      bodyHtml: `
        <div style="font-size:0.9rem;margin-bottom:14px;padding:12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;">
          <div><strong>Nasabah:</strong> ${Utils.esc(p.namaNasabah)} (${Utils.esc(p.noRekening)})</div>
          <div><strong>Jenis:</strong> ${Utils.esc(p.namaJenis)} &middot; ${Utils.formatRupiah(hargaPerKg)}/kg</div>
          <div><strong>Metode:</strong> ${Utils.esc(p.metode || 'Antar')}${p.metode === 'Jemput' && p.alamat ? ` &mdash; ${Utils.esc(p.alamat)}` : ''}</div>
          <div><strong>Estimasi Nasabah:</strong> ${Utils.formatKg(p.estimasiBeratGram, 3)} (${Utils.formatRupiah(p.estimasiNilai)})</div>
          ${p.catatan ? `<div><strong>Catatan Nasabah:</strong> ${Utils.esc(p.catatan)}</div>` : ''}
        </div>
        <div class="form-group">
          <label for="pm-berat">Berat Aktual Hasil Timbang (kg) <span class="required">*</span></label>
          <input type="number" id="pm-berat" min="0.001" step="0.001" value="${estKg}" required>
          <span class="field-hint">Saldo nasabah &amp; stok sampah dihitung berdasarkan berat aktual ini.</span>
        </div>
        <div class="form-group">
          <label for="pm-catatan">Catatan Petugas <span class="field-hint">(opsional)</span></label>
          <input type="text" id="pm-catatan" placeholder="Contoh: Sampah bersih, sudah ditimbang">
        </div>
        <div class="calc-preview">
          <span>Nilai Akhir Masuk Saldo Nasabah</span>
          <span class="calc-total" id="pm-nilai">Rp 0</span>
        </div>`,
      onReady: (el) => {
        const inp = el.querySelector('#pm-berat');
        const out = el.querySelector('#pm-nilai');
        const calc = () => {
          const gram = Utils.kgInputToGram(inp.value);
          out.textContent = Utils.formatRupiah(Utils.calcNilai(gram, hargaPerKg));
        };
        inp.addEventListener('input', calc);
        calc();
      },
      onConfirm: async (el, errBox) => {
        const beratGram = Utils.kgInputToGram(el.querySelector('#pm-berat').value);
        const catatanPetugas = el.querySelector('#pm-catatan').value.trim();
        if (beratGram <= 0) {
          errBox.textContent = 'Berat aktual harus lebih dari 0 kg.';
          errBox.classList.remove('hidden');
          return false;
        }
        const res = await API.post(`/api/pengajuan-setoran/${p.idPengajuan}/setujui`, { beratGram, catatanPetugas });
        Utils.toast(res.message || 'Pengajuan disetujui.', 'success', 5000);
        if (typeof onDone === 'function') onDone(res);
      }
    });
  }

  function openRejectPengajuanModal(p, onDone) {
    openModal({
      title: `Tolak Pengajuan #${p.idPengajuan}`,
      confirmText: 'Ya, Tolak Pengajuan',
      confirmClass: 'btn-outline-danger',
      bodyHtml: `
        <p style="margin-top:0;">Tolak pengajuan jual sampah dari <strong>${Utils.esc(p.namaNasabah)}</strong> (${Utils.esc(p.namaJenis)}, ${Utils.formatKg(p.estimasiBeratGram, 2)})? Saldo nasabah dan stok tidak akan berubah.</p>
        <div class="form-group">
          <label for="pm-catatan-tolak">Alasan Penolakan <span class="field-hint">(opsional)</span></label>
          <input type="text" id="pm-catatan-tolak" placeholder="Contoh: Sampah belum terpilah / kotor">
        </div>`,
      onConfirm: async (el) => {
        const catatanPetugas = el.querySelector('#pm-catatan-tolak').value.trim();
        const res = await API.post(`/api/pengajuan-setoran/${p.idPengajuan}/tolak`, { catatanPetugas });
        Utils.toast(res.message || 'Pengajuan ditolak.', 'success', 4000);
        if (typeof onDone === 'function') onDone(res);
      }
    });
  }

  async function renderDashboard(container) {
    container.innerHTML = `<div class="empty-state"><p>Memuat dashboard petugas...</p></div>`;
    try {
      const [res, jenisMap] = await Promise.all([API.get('/api/dashboard'), loadJenisMap()]);
      const d = res.data;
      const pendingPengajuan = d.pendingPengajuan || [];

      container.innerHTML = `
        <div class="stats-grid">
          <div class="stat-card">
            <span class="stat-label">Pengajuan Jual Menunggu</span>
            <span class="stat-value">${Utils.esc(d.pengajuanMenungguCount || 0)}</span>
            <span class="stat-sub">Est.: ${Utils.formatRupiah(d.pengajuanMenungguEstimasiNilai || 0)}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Penarikan Menunggu</span>
            <span class="stat-value">${Utils.esc(d.penarikanMenungguCount || 0)}</span>
            <span class="stat-sub">Total: ${Utils.formatRupiah(d.penarikanMenungguNominal || 0)}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Setoran Hari Ini</span>
            <span class="stat-value">${Utils.formatRupiah(d.setoranHariIniNilai || 0)}</span>
            <span class="stat-sub">${Utils.esc(d.setoranHariIniCount || 0)} kali &middot; ${Utils.formatKg(d.setoranHariIniGram || 0, 2)}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Total Nasabah</span>
            <span class="stat-value">${Utils.esc(d.totalNasabah || 0)}</span>
            <span class="stat-sub">Nasabah terdaftar</span>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3>Antrean Approval Pengajuan Jual Sampah</h3>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" data-goto="pengajuan-setoran">Lihat Semua</button>
              <button type="button" class="btn btn-secondary btn-sm" data-goto="setoran">Catat Setoran Langsung</button>
            </div>
          </div>
          ${pendingPengajuan.length === 0
            ? Utils.emptyState('Tidak ada antrean pengajuan', 'Semua pengajuan jual sampah sudah diproses.')
            : `<div class="table-wrap"><table>
                <thead><tr><th>ID</th><th>Tanggal</th><th>Nasabah</th><th>Jenis</th><th>Metode</th><th class="num">Est. Berat</th><th class="num">Est. Nilai</th><th>Aksi</th></tr></thead>
                <tbody>${pendingPengajuan.map(p => `<tr>
                  <td>#${Utils.esc(p.idPengajuan)}</td>
                  <td>${Utils.esc(Utils.formatTanggal(p.tanggalAjuan))}</td>
                  <td><strong>${Utils.esc(p.namaNasabah)}</strong><br><small style="color:var(--text-muted)">${Utils.esc(p.noRekening)}</small></td>
                  <td>${Utils.esc(p.namaJenis)}</td>
                  <td>${Utils.esc(p.metode || 'Antar')}</td>
                  <td class="num">${Utils.formatKg(p.estimasiBeratGram, 2)}</td>
                  <td class="num"><strong>${Utils.formatRupiah(p.estimasiNilai)}</strong></td>
                  <td style="white-space:nowrap;">
                    <button type="button" class="btn btn-primary btn-sm" data-approve="${p.idPengajuan}">Terima</button>
                    <button type="button" class="btn btn-outline-danger btn-sm" data-reject="${p.idPengajuan}">Tolak</button>
                  </td>
                </tr>`).join('')}</tbody>
              </table></div>`}
        </div>

        <div class="card-grid-2">
          <div class="card">
            <div class="card-header">
              <h3>Penarikan Menunggu</h3>
              <button type="button" class="btn btn-secondary btn-sm" data-goto="proses-penarikan">Proses</button>
            </div>
            ${!d.pendingPenarikan || d.pendingPenarikan.length === 0
              ? Utils.emptyState('Tidak ada penarikan menunggu')
              : `<div class="table-wrap"><table>
                  <thead><tr><th>Tanggal</th><th>Nasabah</th><th class="num">Jumlah</th><th class="num">Saldo</th></tr></thead>
                  <tbody>${d.pendingPenarikan.map(p => `<tr>
                    <td>${Utils.esc(Utils.formatTanggal(p.tanggalAjuan))}</td>
                    <td><strong>${Utils.esc(p.namaNasabah)}</strong><br><small style="color:var(--text-muted)">${Utils.esc(p.noRekening)}</small></td>
                    <td class="num"><strong>${Utils.formatRupiah(p.jumlah)}</strong></td>
                    <td class="num">${Utils.formatRupiah(p.saldoNasabah)}</td>
                  </tr>`).join('')}</tbody>
                </table></div>`}
          </div>

          <div class="card">
            <div class="card-header">
              <h3>Setoran Terbaru</h3>
              <button type="button" class="btn btn-secondary btn-sm" data-goto="riwayat-setoran">Lihat Semua</button>
            </div>
            ${!d.recentSetoran || d.recentSetoran.length === 0
              ? Utils.emptyState('Belum ada setoran')
              : `<div class="table-wrap"><table>
                  <thead><tr><th>Tanggal</th><th>Nasabah</th><th>Jenis</th><th class="num">Nilai</th></tr></thead>
                  <tbody>${d.recentSetoran.map(s => `<tr>
                    <td>${Utils.esc(Utils.formatTanggal(s.tanggal))}</td>
                    <td>${Utils.esc(s.namaNasabah)}</td>
                    <td>${Utils.esc(s.namaJenis)}</td>
                    <td class="num"><strong>${Utils.formatRupiah(s.nilaiSetoran)}</strong></td>
                  </tr>`).join('')}</tbody>
                </table></div>`}
          </div>
        </div>`;

      container.querySelectorAll('[data-goto]').forEach(btn => {
        btn.addEventListener('click', () => App.navigate(btn.getAttribute('data-goto')));
      });
      container.querySelectorAll('[data-approve]').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = pendingPengajuan.find(x => String(x.idPengajuan) === btn.getAttribute('data-approve'));
          if (item) openApprovePengajuanModal(item, jenisMap, () => renderDashboard(container));
        });
      });
      container.querySelectorAll('[data-reject]').forEach(btn => {
        btn.addEventListener('click', () => {
          const item = pendingPengajuan.find(x => String(x.idPengajuan) === btn.getAttribute('data-reject'));
          if (item) openRejectPengajuanModal(item, () => renderDashboard(container));
        });
      });
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${Utils.esc(err.message)}</div>`;
    }
  }

  async function renderPengajuanSetoran(container) {
    const state = { status: 'Menunggu', q: '', page: 1, limit: 10 };
    const jenisMap = await loadJenisMap();

    container.innerHTML = `
      <div class="card">
        <div class="card-header" style="flex-wrap:wrap;gap:12px;">
          <div class="tabs" style="border:none;margin:0;">
            ${[
              { val: 'Menunggu', label: 'Menunggu' },
              { val: 'Disetujui', label: 'Disetujui' },
              { val: 'Ditolak', label: 'Ditolak' },
              { val: '', label: 'Semua' }
            ].map(t => `<button type="button" class="tab-btn ${state.status === t.val ? 'active' : ''}" data-status="${t.val}">${t.label}</button>`).join('')}
          </div>
          <form id="pgj-search-form" style="display:flex;gap:8px;">
            <input type="text" id="pgj-search" placeholder="Cari nama / rek / jenis..." style="max-width:220px;">
            <button type="submit" class="btn btn-secondary btn-sm">Cari</button>
          </form>
        </div>
        <div id="pgj-table-area"></div>
        <div id="pgj-pagination"></div>
      </div>`;

    async function load() {
      const area = container.querySelector('#pgj-table-area');
      const pgArea = container.querySelector('#pgj-pagination');
      area.innerHTML = `<div class="empty-state"><p>Memuat pengajuan jual sampah...</p></div>`;
      try {
        const res = await API.get(`/api/pengajuan-setoran?status=${encodeURIComponent(state.status)}&q=${encodeURIComponent(state.q)}&page=${state.page}&limit=${state.limit}`);
        const { items, total, page, limit, totalPages } = res.data;
        if (!items || items.length === 0) {
          area.innerHTML = Utils.emptyState('Tidak ada pengajuan', 'Belum ada data untuk filter ini.');
          pgArea.innerHTML = '';
          return;
        }
        area.innerHTML = `<div class="table-wrap"><table>
          <thead><tr><th>ID</th><th>Tanggal</th><th>Nasabah</th><th>Jenis</th><th>Metode &amp; Info</th><th class="num">Berat</th><th class="num">Nilai</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>${items.map(p => `<tr>
            <td>#${Utils.esc(p.idPengajuan)}</td>
            <td>${Utils.esc(Utils.formatTanggal(p.tanggalAjuan))}</td>
            <td><strong>${Utils.esc(p.namaNasabah)}</strong><br><small style="color:var(--text-muted)">${Utils.esc(p.noRekening)}</small></td>
            <td>${Utils.esc(p.namaJenis)}</td>
            <td>
              <strong>${Utils.esc(p.metode || 'Antar')}</strong>
              ${p.metode === 'Jemput' && p.alamat ? `<br><small style="color:var(--text-muted)">${Utils.esc(p.alamat)}</small>` : ''}
              ${p.catatan ? `<br><small style="color:var(--text-muted)">Nasabah: ${Utils.esc(p.catatan)}</small>` : ''}
              ${p.catatanPetugas ? `<br><small style="color:var(--text-muted)">Petugas: ${Utils.esc(p.catatanPetugas)}</small>` : ''}
            </td>
            <td class="num">${p.status === 'Disetujui'
              ? `<strong>${Utils.formatKg(p.beratAktualGram, 3)}</strong><br><small style="color:var(--text-muted)">Est: ${Utils.formatKg(p.estimasiBeratGram, 2)}</small>`
              : Utils.formatKg(p.estimasiBeratGram, 3)}</td>
            <td class="num"><strong>${Utils.formatRupiah(p.status === 'Disetujui' ? p.nilaiAkhir : p.estimasiNilai)}</strong></td>
            <td>${Utils.statusBadge(p.status)}${p.namaPetugas ? `<br><small style="color:var(--text-muted)">${Utils.esc(p.namaPetugas)}</small>` : ''}</td>
            <td style="white-space:nowrap;">${p.status === 'Menunggu'
              ? `<button type="button" class="btn btn-primary btn-sm" data-approve="${p.idPengajuan}">Terima &amp; Timbang</button>
                 <button type="button" class="btn btn-outline-danger btn-sm" data-reject="${p.idPengajuan}">Tolak</button>`
              : (p.status === 'Disetujui' && p.idSetoran
                ? `<button type="button" class="btn btn-secondary btn-sm" data-print="${p.idSetoran}">${CommonUI.Icons.printer} Bukti</button>`
                : '-')}</td>
          </tr>`).join('')}</tbody>
        </table></div>`;

        pgArea.innerHTML = '';
        const pg = Utils.renderPagination({ total, page, limit, totalPages }, (pNum) => { state.page = pNum; load(); });
        if (pg) pgArea.appendChild(pg);

        area.querySelectorAll('[data-approve]').forEach(btn => {
          btn.addEventListener('click', () => {
            const item = items.find(x => String(x.idPengajuan) === btn.getAttribute('data-approve'));
            if (!item) return;
            openApprovePengajuanModal(item, jenisMap, (aprRes) => {
              load();
              const sid = aprRes?.data?.setoran?.idSetoran;
              if (sid && typeof CommonUI !== 'undefined' && CommonUI.showReceiptModal) {
                CommonUI.showReceiptModal(sid);
              }
            });
          });
        });

        area.querySelectorAll('[data-reject]').forEach(btn => {
          btn.addEventListener('click', () => {
            const item = items.find(x => String(x.idPengajuan) === btn.getAttribute('data-reject'));
            if (item) openRejectPengajuanModal(item, () => load());
          });
        });

        area.querySelectorAll('[data-print]').forEach(btn => {
          btn.addEventListener('click', () => CommonUI.showReceiptModal(btn.getAttribute('data-print')));
        });
      } catch (err) {
        area.innerHTML = `<div class="card-body"><div class="alert alert-error">${Utils.esc(err.message)}</div></div>`;
      }
    }

    container.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.status = btn.getAttribute('data-status');
        state.page = 1;
        load();
      });
    });

    container.querySelector('#pgj-search-form').addEventListener('submit', (e) => {
      e.preventDefault();
      state.q = container.querySelector('#pgj-search').value.trim();
      state.page = 1;
      load();
    });

    await load();
  }

  async function renderSetoran(container) {
    let jenisList = [];
    container.innerHTML = `
      <div class="card" style="max-width:680px;">
        <div class="card-header"><h3>Catat Setoran Sampah Langsung</h3></div>
        <div class="card-body">
          <div id="st-alert" class="alert alert-error hidden"></div>
          <div id="st-success" class="alert alert-success hidden"></div>
          <form id="st-form" novalidate>
            <div class="form-group">
              <label for="st-nasabah">Nasabah <span class="required">*</span></label>
              <select id="st-nasabah" required><option value="">Memuat daftar nasabah...</option></select>
              <span class="field-error" id="err-st-nasabah"></span>
            </div>
            <div class="form-grid">
              <div class="form-group">
                <label for="st-jenis">Jenis Sampah <span class="required">*</span></label>
                <select id="st-jenis" required><option value="">Memuat jenis sampah...</option></select>
                <span class="field-error" id="err-st-jenis"></span>
              </div>
              <div class="form-group">
                <label for="st-berat">Berat Aktual (kg) <span class="required">*</span></label>
                <input type="number" id="st-berat" min="0.001" step="0.001" placeholder="Contoh: 3.5" required>
                <span class="field-error" id="err-st-berat"></span>
              </div>
            </div>
            <div class="calc-preview">
              <span>Nilai Setoran Masuk Saldo</span>
              <span class="calc-total" id="st-total">Rp 0</span>
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary btn-lg" id="st-submit-btn">Simpan Setoran</button>
              <button type="reset" class="btn btn-secondary">Reset</button>
            </div>
          </form>
        </div>
      </div>`;

    const selNasabah = container.querySelector('#st-nasabah');
    const selJenis = container.querySelector('#st-jenis');
    const inpBerat = container.querySelector('#st-berat');
    const outTotal = container.querySelector('#st-total');
    const form = container.querySelector('#st-form');
    const alertBox = container.querySelector('#st-alert');
    const successBox = container.querySelector('#st-success');

    function updateTotal() {
      const jenis = jenisList.find(j => j.idJenis === Number(selJenis.value));
      const gram = Utils.kgInputToGram(inpBerat.value);
      outTotal.textContent = jenis ? Utils.formatRupiah(Utils.calcNilai(gram, jenis.hargaPerKg)) : 'Rp 0';
    }

    async function loadOptions() {
      const [nsbRes, jnsRes] = await Promise.all([
        API.get('/api/nasabah?page=1&limit=200'),
        API.get('/api/jenis-sampah?all=1')
      ]);
      const nasabahList = nsbRes.data.items || [];
      jenisList = jnsRes.data.items || [];
      selNasabah.innerHTML = `<option value="">-- Pilih Nasabah --</option>` +
        nasabahList.map(n => `<option value="${Utils.esc(n.noRekening)}">${Utils.esc(n.noRekening)} - ${Utils.esc(n.nama)} (Saldo: ${Utils.formatRupiah(n.saldo)})</option>`).join('');
      selJenis.innerHTML = `<option value="">-- Pilih Jenis Sampah --</option>` +
        jenisList.map(j => `<option value="${j.idJenis}">${Utils.esc(j.namaJenis)} (${Utils.formatRupiah(j.hargaPerKg)}/kg)</option>`).join('');
    }

    selJenis.addEventListener('change', updateTotal);
    inpBerat.addEventListener('input', updateTotal);
    form.addEventListener('reset', () => {
      Utils.clearFormErrors(form);
      alertBox.classList.add('hidden');
      setTimeout(updateTotal, 0);
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      Utils.clearFormErrors(form);
      alertBox.classList.add('hidden');
      successBox.classList.add('hidden');

      const noRekening = selNasabah.value;
      const idJenis = Number(selJenis.value);
      const beratGram = Utils.kgInputToGram(inpBerat.value);

      let valid = true;
      if (!noRekening) { Utils.setFieldError('st-nasabah', 'Pilih nasabah.'); valid = false; }
      if (!idJenis) { Utils.setFieldError('st-jenis', 'Pilih jenis sampah.'); valid = false; }
      if (beratGram <= 0) { Utils.setFieldError('st-berat', 'Berat harus lebih dari 0 kg.'); valid = false; }
      if (!valid) return;

      const btn = container.querySelector('#st-submit-btn');
      btn.disabled = true;
      try {
        const res = await API.post('/api/setoran', { noRekening, idJenis, beratGram });
        Utils.toast(res.message || 'Setoran tersimpan.', 'success');
        successBox.innerHTML = `Setoran <strong>#${Utils.esc(res.data.idSetoran)}</strong> berhasil dicatat (${Utils.formatRupiah(res.data.nilaiSetoran)}). <button type="button" class="btn btn-secondary btn-sm" id="st-print-new" style="margin-left:8px;">Cetak Bukti</button>`;
        successBox.classList.remove('hidden');
        container.querySelector('#st-print-new').addEventListener('click', () => CommonUI.showReceiptModal(res.data.idSetoran));
        form.reset();
        await loadOptions();
      } catch (err) {
        alertBox.textContent = err.message;
        alertBox.classList.remove('hidden');
      } finally {
        btn.disabled = false;
      }
    });

    try {
      await loadOptions();
    } catch (err) {
      alertBox.textContent = err.message;
      alertBox.classList.remove('hidden');
    }
  }

  async function renderRiwayatSetoran(container) {
    const state = { q: '', page: 1, limit: 10 };
    container.innerHTML = `
      <div class="card">
        <div class="card-header" style="flex-wrap:wrap;gap:12px;">
          <h3>Riwayat Semua Setoran</h3>
          <form id="rs-search-form" style="display:flex;gap:8px;">
            <input type="text" id="rs-search" placeholder="Cari nasabah / jenis / ID..." style="max-width:220px;">
            <button type="submit" class="btn btn-secondary btn-sm">Cari</button>
          </form>
        </div>
        <div id="rs-table-area"></div>
        <div id="rs-pagination"></div>
      </div>`;

    async function load() {
      const area = container.querySelector('#rs-table-area');
      const pgArea = container.querySelector('#rs-pagination');
      area.innerHTML = `<div class="empty-state"><p>Memuat riwayat setoran...</p></div>`;
      try {
        const res = await API.get(`/api/setoran?q=${encodeURIComponent(state.q)}&page=${state.page}&limit=${state.limit}`);
        const { items, total, page, limit, totalPages } = res.data;
        if (!items || items.length === 0) {
          area.innerHTML = Utils.emptyState('Belum ada transaksi setoran');
          pgArea.innerHTML = '';
          return;
        }
        area.innerHTML = `<div class="table-wrap"><table>
          <thead><tr><th>ID</th><th>Tanggal</th><th>Nasabah</th><th>Jenis</th><th class="num">Berat</th><th class="num">Nilai</th><th>Petugas</th><th>Bukti</th></tr></thead>
          <tbody>${items.map(s => `<tr>
            <td>#${Utils.esc(s.idSetoran)}</td>
            <td>${Utils.esc(Utils.formatTanggal(s.tanggal))}</td>
            <td><strong>${Utils.esc(s.namaNasabah)}</strong><br><small style="color:var(--text-muted)">${Utils.esc(s.noRekening)}</small></td>
            <td>${Utils.esc(s.namaJenis)}</td>
            <td class="num">${Utils.formatKg(s.beratGram, 3)}</td>
            <td class="num"><strong>${Utils.formatRupiah(s.nilaiSetoran)}</strong></td>
            <td>${Utils.esc(s.namaPetugas || '-')}</td>
            <td><button type="button" class="btn btn-secondary btn-sm" data-print="${s.idSetoran}">${CommonUI.Icons.printer}</button></td>
          </tr>`).join('')}</tbody>
        </table></div>`;
        pgArea.innerHTML = '';
        const pg = Utils.renderPagination({ total, page, limit, totalPages }, (pNum) => { state.page = pNum; load(); });
        if (pg) pgArea.appendChild(pg);
        area.querySelectorAll('[data-print]').forEach(btn => {
          btn.addEventListener('click', () => CommonUI.showReceiptModal(btn.getAttribute('data-print')));
        });
      } catch (err) {
        area.innerHTML = `<div class="card-body"><div class="alert alert-error">${Utils.esc(err.message)}</div></div>`;
      }
    }

    container.querySelector('#rs-search-form').addEventListener('submit', (e) => {
      e.preventDefault();
      state.q = container.querySelector('#rs-search').value.trim();
      state.page = 1;
      load();
    });

    await load();
  }

  async function renderProsesPenarikan(container) {
    const state = { status: 'Menunggu', q: '', page: 1, limit: 10 };
    container.innerHTML = `
      <div class="card">
        <div class="card-header" style="flex-wrap:wrap;gap:12px;">
          <div class="tabs" style="border:none;margin:0;">
            ${[
              { val: 'Menunggu', label: 'Menunggu' },
              { val: 'Disetujui', label: 'Disetujui' },
              { val: 'Ditolak', label: 'Ditolak' },
              { val: '', label: 'Semua' }
            ].map(t => `<button type="button" class="tab-btn ${state.status === t.val ? 'active' : ''}" data-status="${t.val}">${t.label}</button>`).join('')}
          </div>
          <form id="pp-search-form" style="display:flex;gap:8px;">
            <input type="text" id="pp-search" placeholder="Cari nama / rek / ID..." style="max-width:220px;">
            <button type="submit" class="btn btn-secondary btn-sm">Cari</button>
          </form>
        </div>
        <div id="pp-table-area"></div>
        <div id="pp-pagination"></div>
      </div>`;

    async function load() {
      const area = container.querySelector('#pp-table-area');
      const pgArea = container.querySelector('#pp-pagination');
      area.innerHTML = `<div class="empty-state"><p>Memuat pengajuan penarikan...</p></div>`;
      try {
        const res = await API.get(`/api/penarikan?status=${encodeURIComponent(state.status)}&q=${encodeURIComponent(state.q)}&page=${state.page}&limit=${state.limit}`);
        const { items, total, page, limit, totalPages } = res.data;
        if (!items || items.length === 0) {
          area.innerHTML = Utils.emptyState('Tidak ada pengajuan penarikan');
          pgArea.innerHTML = '';
          return;
        }
        area.innerHTML = `<div class="table-wrap"><table>
          <thead><tr><th>ID</th><th>Tanggal</th><th>Nasabah</th><th class="num">Jumlah Tarik</th><th class="num">Saldo Saat Ini</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>${items.map(p => {
            const kurang = p.status === 'Menunggu' && Number(p.jumlah) > Number(p.saldoNasabah);
            return `<tr>
              <td>#${Utils.esc(p.idPenarikan)}</td>
              <td>${Utils.esc(Utils.formatTanggal(p.tanggalAjuan))}</td>
              <td><strong>${Utils.esc(p.namaNasabah)}</strong><br><small style="color:var(--text-muted)">${Utils.esc(p.noRekening)}</small></td>
              <td class="num"><strong>${Utils.formatRupiah(p.jumlah)}</strong></td>
              <td class="num">${Utils.formatRupiah(p.saldoNasabah)}${kurang ? `<br><small style="color:#b91c1c;">Saldo kurang</small>` : ''}</td>
              <td>${Utils.statusBadge(p.status)}${p.tanggalProses ? `<br><small style="color:var(--text-muted)">${Utils.esc(Utils.formatTanggal(p.tanggalProses))}</small>` : ''}</td>
              <td style="white-space:nowrap;">${p.status === 'Menunggu'
                ? `<button type="button" class="btn btn-primary btn-sm" data-setujui="${p.idPenarikan}" ${kurang ? 'disabled' : ''}>Setujui</button>
                   <button type="button" class="btn btn-outline-danger btn-sm" data-tolak="${p.idPenarikan}">Tolak</button>`
                : Utils.esc(p.namaPetugas || '-')}</td>
            </tr>`;
          }).join('')}</tbody>
        </table></div>`;
        pgArea.innerHTML = '';
        const pg = Utils.renderPagination({ total, page, limit, totalPages }, (pNum) => { state.page = pNum; load(); });
        if (pg) pgArea.appendChild(pg);

        area.querySelectorAll('[data-setujui]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-setujui');
            const ok = await Utils.confirmModal({
              title: 'Setujui Penarikan',
              message: `Setujui penarikan <strong>#${Utils.esc(id)}</strong>? Saldo nasabah akan langsung berkurang.`,
              confirmText: 'Ya, Setujui'
            });
            if (!ok) return;
            try {
              const r = await API.post(`/api/penarikan/${id}/setujui`);
              Utils.toast(r.message || 'Penarikan disetujui.', 'success');
              load();
            } catch (err) {
              Utils.toast(err.message, 'error', 5000);
            }
          });
        });

        area.querySelectorAll('[data-tolak]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-tolak');
            const ok = await Utils.confirmModal({
              title: 'Tolak Penarikan',
              message: `Tolak penarikan <strong>#${Utils.esc(id)}</strong>? Saldo nasabah tidak berubah.`,
              confirmText: 'Ya, Tolak',
              danger: true
            });
            if (!ok) return;
            try {
              const r = await API.post(`/api/penarikan/${id}/tolak`);
              Utils.toast(r.message || 'Penarikan ditolak.', 'success');
              load();
            } catch (err) {
              Utils.toast(err.message, 'error', 5000);
            }
          });
        });
      } catch (err) {
        area.innerHTML = `<div class="card-body"><div class="alert alert-error">${Utils.esc(err.message)}</div></div>`;
      }
    }

    container.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.status = btn.getAttribute('data-status');
        state.page = 1;
        load();
      });
    });

    container.querySelector('#pp-search-form').addEventListener('submit', (e) => {
      e.preventDefault();
      state.q = container.querySelector('#pp-search').value.trim();
      state.page = 1;
      load();
    });

    await load();
  }

  return { renderDashboard, renderSetoran, renderRiwayatSetoran, renderProsesPenarikan, renderPengajuanSetoran };
})();

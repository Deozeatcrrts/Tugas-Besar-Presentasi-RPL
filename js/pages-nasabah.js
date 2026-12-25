// Nasabah pages: Dashboard, Jual Sampah, Ajukan Penarikan, Riwayat, Daftar Harga

const NasabahPages = (() => {
  async function renderDashboard(container) {
    container.innerHTML = `<div class="empty-state"><p>Memuat dashboard nasabah...</p></div>`;
    try {
      const res = await API.get('/api/dashboard');
      const d = res.data;
      container.innerHTML = `
        <div class="saldo-hero">
          <div>
            <div class="label">Saldo Tabungan Bank Sampah Anda</div>
            <div class="amount">${Utils.formatRupiah(d.saldo)}</div>
            <div class="meta">No. Rekening: <strong>${Utils.esc(d.noRekening)}</strong> &middot; ${Utils.esc(d.nama)}</div>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button type="button" class="btn btn-white" data-goto="jual-sampah">Jual Sampah</button>
            <button type="button" class="btn btn-secondary" data-goto="ajukan-penarikan">Ajukan Penarikan</button>
          </div>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <span class="stat-label">Total Setoran Saya</span>
            <span class="stat-value">${Utils.formatRupiah(d.totalSetoranNilai)}</span>
            <span class="stat-sub">${Utils.esc(d.totalSetoranCount)} kali &middot; ${Utils.formatKg(d.totalSetoranGram, 2)}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Pengajuan Jual Menunggu</span>
            <span class="stat-value">${Utils.esc(d.pengajuanMenungguCount || 0)}</span>
            <span class="stat-sub">Est.: ${Utils.formatRupiah(d.pengajuanMenungguEstimasiNilai || 0)}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Penarikan Menunggu</span>
            <span class="stat-value">${Utils.esc(d.penarikanMenungguCount)}</span>
            <span class="stat-sub">Total: ${Utils.formatRupiah(d.penarikanMenungguNominal)}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Total Penarikan Disetujui</span>
            <span class="stat-value">${Utils.formatRupiah(d.penarikanDisetujuiNilai)}</span>
            <span class="stat-sub">Saldo sudah dicairkan</span>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3>Pengajuan Jual Sampah Terbaru</h3>
            <button type="button" class="btn btn-primary btn-sm" data-goto="jual-sampah">Jual Sampah</button>
          </div>
          ${!d.recentPengajuan || d.recentPengajuan.length === 0
            ? Utils.emptyState('Belum ada pengajuan jual sampah', 'Klik "Jual Sampah" untuk menjadwalkan penyerahan atau penjemputan.')
            : `
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Tanggal</th>
                      <th>Jenis</th>
                      <th>Metode</th>
                      <th class="num">Berat</th>
                      <th class="num">Nilai</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${d.recentPengajuan.map(p => `
                      <tr>
                        <td>${Utils.esc(Utils.formatTanggal(p.tanggalAjuan))}</td>
                        <td><strong>${Utils.esc(p.namaJenis)}</strong></td>
                        <td>${Utils.esc(p.metode || 'Antar')}</td>
                        <td class="num">${Utils.formatKg(p.status === 'Disetujui' ? p.beratAktualGram : p.estimasiBeratGram, 2)}</td>
                        <td class="num"><strong>${Utils.formatRupiah(p.status === 'Disetujui' ? p.nilaiAkhir : p.estimasiNilai)}</strong></td>
                        <td>${Utils.statusBadge(p.status)}</td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            `}
        </div>

        <div class="card-grid-2">
          <div class="card">
            <div class="card-header">
              <h3>Setoran Terbaru</h3>
              <button type="button" class="btn btn-secondary btn-sm" data-goto="riwayat">Lihat Semua</button>
            </div>
            ${!d.recentSetoran || d.recentSetoran.length === 0
              ? Utils.emptyState('Belum ada transaksi', 'Setor sampah ke petugas untuk mulai menabung.')
              : `
                <div class="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Tanggal</th>
                        <th>Jenis</th>
                        <th class="num">Berat</th>
                        <th class="num">Nilai</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${d.recentSetoran.map(s => `
                        <tr>
                          <td>${Utils.esc(Utils.formatTanggal(s.tanggal))}</td>
                          <td>${Utils.esc(s.namaJenis)}</td>
                          <td class="num">${Utils.formatKg(s.beratGram, 2)}</td>
                          <td class="num"><strong>${Utils.formatRupiah(s.nilaiSetoran)}</strong></td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              `}
          </div>

          <div class="card">
            <div class="card-header">
              <h3>Penarikan Terbaru</h3>
              <button type="button" class="btn btn-secondary btn-sm" data-goto="riwayat">Lihat Semua</button>
            </div>
            ${!d.recentPenarikan || d.recentPenarikan.length === 0
              ? Utils.emptyState('Belum ada transaksi', 'Anda belum pernah mengajukan penarikan saldo.')
              : `
                <div class="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Tanggal</th>
                        <th class="num">Jumlah</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${d.recentPenarikan.map(p => `
                        <tr>
                          <td>${Utils.esc(Utils.formatTanggal(p.tanggalAjuan))}</td>
                          <td class="num"><strong>${Utils.formatRupiah(p.jumlah)}</strong></td>
                          <td>${Utils.statusBadge(p.status)}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              `}
          </div>
        </div>
      `;
      container.querySelectorAll('[data-goto]').forEach(btn => {
        btn.addEventListener('click', () => App.navigate(btn.getAttribute('data-goto')));
      });
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${Utils.esc(err.message)}</div>`;
    }
  }

  async function renderJualSampah(container) {
    let jenisList = [];
    let defaultAlamat = '';
    const state = { status: '', page: 1, limit: 10 };

    container.innerHTML = `
      <div class="card">
        <div class="card-header"><h3>Ajukan Penjualan / Setoran Sampah</h3></div>
        <div class="card-body">
          <div id="jls-alert" class="alert alert-error hidden"></div>
          <div id="jls-success" class="alert alert-success hidden"></div>
          <form id="jls-form" novalidate>
            <div class="form-grid">
              <div class="form-group">
                <label for="jls-jenis">Jenis Sampah <span class="required">*</span></label>
                <select id="jls-jenis" required><option value="">Memuat daftar harga...</option></select>
                <span class="field-hint" id="jls-harga-hint"></span>
                <span class="field-error" id="err-jls-jenis"></span>
              </div>
              <div class="form-group">
                <label for="jls-berat">Perkiraan Berat (kg) <span class="required">*</span></label>
                <input type="number" id="jls-berat" min="0.001" step="0.001" placeholder="Contoh: 2.5" required>
                <span class="field-error" id="err-jls-berat"></span>
              </div>
              <div class="form-group">
                <label for="jls-metode">Metode Penyerahan <span class="required">*</span></label>
                <select id="jls-metode">
                  <option value="Antar">Antar ke Bank Sampah</option>
                  <option value="Jemput">Minta Dijemput Petugas</option>
                </select>
              </div>
            </div>
            <div class="form-group hidden" id="jls-alamat-wrap">
              <label for="jls-alamat">Alamat Penjemputan <span class="required">*</span></label>
              <textarea id="jls-alamat" placeholder="Masukkan alamat lengkap dan patokan rumah"></textarea>
              <span class="field-error" id="err-jls-alamat"></span>
            </div>
            <div class="form-group">
              <label for="jls-catatan">Catatan untuk Petugas <span class="field-hint">(opsional)</span></label>
              <input type="text" id="jls-catatan" placeholder="Contoh: 2 karung bersih, siap diantar sore">
            </div>
            <div class="calc-preview">
              <div>
                <div style="font-size:0.86rem;color:var(--text-muted);">Estimasi Nilai Penjualan</div>
                <div style="font-size:0.82rem;color:var(--text-muted);">Saldo &amp; stok baru bertambah setelah ditimbang &amp; diverifikasi petugas.</div>
              </div>
              <span class="calc-total" id="jls-total-preview">Rp 0</span>
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary btn-lg" id="jls-submit-btn">Kirim Pengajuan Jual</button>
              <button type="reset" class="btn btn-secondary">Reset</button>
            </div>
          </form>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Status Pengajuan Jual Saya</h3>
          <div class="tabs" style="border:none;margin:0;">
            ${[
              { val: '', label: 'Semua' },
              { val: 'Menunggu', label: 'Menunggu' },
              { val: 'Disetujui', label: 'Disetujui' },
              { val: 'Ditolak', label: 'Ditolak' }
            ].map(t => `<button type="button" class="tab-btn ${state.status === t.val ? 'active' : ''}" data-status="${t.val}">${t.label}</button>`).join('')}
          </div>
        </div>
        <div id="jls-table-area"></div>
        <div id="jls-pagination"></div>
      </div>
    `;

    const selJenis = container.querySelector('#jls-jenis');
    const hargaHint = container.querySelector('#jls-harga-hint');
    const inputBerat = container.querySelector('#jls-berat');
    const selMetode = container.querySelector('#jls-metode');
    const alamatWrap = container.querySelector('#jls-alamat-wrap');
    const inputAlamat = container.querySelector('#jls-alamat');
    const totalPreview = container.querySelector('#jls-total-preview');
    const form = container.querySelector('#jls-form');
    const alertBox = container.querySelector('#jls-alert');
    const successBox = container.querySelector('#jls-success');

    function updatePreview() {
      const jenis = jenisList.find(j => j.idJenis === Number(selJenis.value));
      const gram = Utils.kgInputToGram(inputBerat.value);
      if (jenis) {
        hargaHint.textContent = `Harga beli saat ini: ${Utils.formatRupiah(jenis.hargaPerKg)} / kg`;
        totalPreview.textContent = Utils.formatRupiah(Utils.calcNilai(gram, jenis.hargaPerKg));
      } else {
        hargaHint.textContent = '';
        totalPreview.textContent = 'Rp 0';
      }
    }

    function toggleAlamat() {
      if (selMetode.value === 'Jemput') {
        alamatWrap.classList.remove('hidden');
        if (!inputAlamat.value && defaultAlamat) inputAlamat.value = defaultAlamat;
      } else {
        alamatWrap.classList.add('hidden');
      }
    }

    async function loadInit() {
      const [jenisRes, dashRes] = await Promise.all([
        API.get('/api/jenis-sampah?all=1'),
        API.get('/api/dashboard', { loading: false })
      ]);
      jenisList = jenisRes.data.items || [];
      defaultAlamat = dashRes.data.alamat || '';
      selJenis.innerHTML = `<option value="">-- Pilih Jenis Sampah --</option>` +
        jenisList.map(j => `<option value="${j.idJenis}">${Utils.esc(j.namaJenis)} (${Utils.formatRupiah(j.hargaPerKg)}/kg)</option>`).join('');
      updatePreview();
    }

    async function loadTable() {
      const area = container.querySelector('#jls-table-area');
      const pgArea = container.querySelector('#jls-pagination');
      area.innerHTML = `<div class="empty-state"><p>Memuat pengajuan...</p></div>`;
      try {
        const res = await API.get(`/api/pengajuan-setoran?status=${encodeURIComponent(state.status)}&page=${state.page}&limit=${state.limit}`);
        const { items, total, page, limit, totalPages } = res.data;
        if (!items || items.length === 0) {
          area.innerHTML = Utils.emptyState('Belum ada pengajuan jual sampah', 'Kirim pengajuan di atas agar bisa diverifikasi petugas.');
          pgArea.innerHTML = '';
          return;
        }
        area.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Tanggal</th>
                  <th>Jenis Sampah</th>
                  <th>Metode</th>
                  <th class="num">Berat</th>
                  <th class="num">Nilai</th>
                  <th>Status</th>
                  <th>Keterangan</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${items.map(p => `
                  <tr>
                    <td>#${Utils.esc(p.idPengajuan)}</td>
                    <td>${Utils.esc(Utils.formatTanggal(p.tanggalAjuan))}</td>
                    <td><strong>${Utils.esc(p.namaJenis)}</strong></td>
                    <td>${Utils.esc(p.metode || 'Antar')}</td>
                    <td class="num">
                      ${p.status === 'Disetujui'
                        ? `<strong>${Utils.formatKg(p.beratAktualGram, 3)}</strong><br><small style="color:var(--text-muted)">Est: ${Utils.formatKg(p.estimasiBeratGram, 2)}</small>`
                        : Utils.formatKg(p.estimasiBeratGram, 3)}
                    </td>
                    <td class="num">
                      ${p.status === 'Disetujui'
                        ? `<strong>${Utils.formatRupiah(p.nilaiAkhir)}</strong>`
                        : Utils.formatRupiah(p.estimasiNilai)}
                    </td>
                    <td>${Utils.statusBadge(p.status)}</td>
                    <td><small style="color:var(--text-muted)">${Utils.esc(p.catatanPetugas || p.catatan || '-')}</small></td>
                    <td>
                      ${p.status === 'Menunggu'
                        ? `<button type="button" class="btn btn-outline-danger btn-sm" data-cancel="${p.idPengajuan}">Batalkan</button>`
                        : (p.status === 'Disetujui' && p.idSetoran
                          ? `<button type="button" class="btn btn-secondary btn-sm" data-print="${p.idSetoran}">${CommonUI.Icons.printer} Bukti</button>`
                          : '-')}
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
        pgArea.innerHTML = '';
        const pg = Utils.renderPagination({ total, page, limit, totalPages }, (p) => { state.page = p; loadTable(); });
        if (pg) pgArea.appendChild(pg);

        area.querySelectorAll('[data-cancel]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const id = btn.getAttribute('data-cancel');
            const ok = await Utils.confirmModal({
              title: 'Batalkan Pengajuan',
              message: `Yakin ingin membatalkan pengajuan jual sampah <strong>#${Utils.esc(id)}</strong>?`,
              confirmText: 'Ya, Batalkan',
              danger: true
            });
            if (!ok) return;
            try {
              const delRes = await API.del(`/api/pengajuan-setoran/${id}`);
              Utils.toast(delRes.message || 'Pengajuan dibatalkan.', 'success');
              loadTable();
            } catch (err) {
              Utils.toast(err.message, 'error', 5000);
            }
          });
        });

        area.querySelectorAll('[data-print]').forEach(btn => {
          btn.addEventListener('click', () => CommonUI.showReceiptModal(btn.getAttribute('data-print')));
        });
      } catch (err) {
        area.innerHTML = `<div class="card-body"><div class="alert alert-error">${Utils.esc(err.message)}</div></div>`;
      }
    }

    selJenis.addEventListener('change', updatePreview);
    inputBerat.addEventListener('input', updatePreview);
    selMetode.addEventListener('change', toggleAlamat);

    form.addEventListener('reset', () => {
      Utils.clearFormErrors(form);
      alertBox.classList.add('hidden');
      setTimeout(() => { toggleAlamat(); updatePreview(); }, 0);
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      Utils.clearFormErrors(form);
      alertBox.classList.add('hidden');
      successBox.classList.add('hidden');

      const idJenis = Number(selJenis.value);
      const estimasiBeratGram = Utils.kgInputToGram(inputBerat.value);
      const metode = selMetode.value;
      const alamat = inputAlamat.value.trim();
      const catatan = container.querySelector('#jls-catatan').value.trim();

      let valid = true;
      if (!idJenis) { Utils.setFieldError('jls-jenis', 'Pilih jenis sampah terlebih dahulu.'); valid = false; }
      if (estimasiBeratGram <= 0) { Utils.setFieldError('jls-berat', 'Perkiraan berat harus lebih dari 0 kg.'); valid = false; }
      if (metode === 'Jemput' && !alamat) { Utils.setFieldError('jls-alamat', 'Alamat penjemputan wajib diisi.'); valid = false; }
      if (!valid) return;

      const btn = container.querySelector('#jls-submit-btn');
      btn.disabled = true;
      try {
        const res = await API.post('/api/pengajuan-setoran', {
          idJenis, estimasiBeratGram, metode, alamat, catatan
        });
        Utils.toast(res.message || 'Pengajuan berhasil dikirim.', 'success');
        successBox.textContent = `Pengajuan #${res.data.idPengajuan} berhasil dikirim dengan status "Menunggu". Petugas akan menimbang dan memverifikasi sampah Anda.`;
        successBox.classList.remove('hidden');
        form.reset();
        state.page = 1;
        loadTable();
      } catch (err) {
        alertBox.textContent = err.message;
        alertBox.classList.remove('hidden');
      } finally {
        btn.disabled = false;
      }
    });

    container.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.status = btn.getAttribute('data-status');
        state.page = 1;
        loadTable();
      });
    });

    try {
      await Promise.all([loadInit(), loadTable()]);
    } catch (err) {
      alertBox.textContent = err.message;
      alertBox.classList.remove('hidden');
    }
  }

  async function renderAjukanPenarikan(container) {
    container.innerHTML = `<div class="empty-state"><p>Memuat informasi saldo...</p></div>`;
    try {
      const dash = await API.get('/api/dashboard');
      let saldo = dash.data.saldo;
      const noRekening = dash.data.noRekening;

      container.innerHTML = `
        <div class="saldo-hero">
          <div>
            <div class="label">Saldo Tersedia untuk Ditarik</div>
            <div class="amount" id="ap-saldo-display">${Utils.formatRupiah(saldo)}</div>
            <div class="meta">No. Rekening: <strong>${Utils.esc(noRekening)}</strong></div>
          </div>
        </div>

        <div class="card" style="max-width:560px;">
          <div class="card-header"><h3>Ajukan Penarikan Saldo</h3></div>
          <div class="card-body">
            <div id="ap-alert" class="alert alert-error hidden"></div>
            <div id="ap-success" class="alert alert-success hidden"></div>
            <form id="ap-form" novalidate>
              <div class="form-group">
                <label for="ap-jumlah">Jumlah Penarikan (Rp) <span class="required">*</span></label>
                <input type="number" id="ap-jumlah" min="1" step="1" placeholder="Contoh: 10000" required>
                <span class="field-hint">Saldo baru berkurang setelah pengajuan disetujui petugas.</span>
                <span class="field-error" id="err-ap-jumlah"></span>
              </div>
              <div class="form-actions">
                <button type="submit" class="btn btn-primary btn-lg" id="ap-submit-btn">Kirim Pengajuan</button>
                <button type="button" class="btn btn-secondary" data-goto="riwayat">Lihat Riwayat</button>
              </div>
            </form>
          </div>
        </div>
      `;

      const form = container.querySelector('#ap-form');
      const alertBox = container.querySelector('#ap-alert');
      const successBox = container.querySelector('#ap-success');
      const inputJumlah = container.querySelector('#ap-jumlah');

      container.querySelector('[data-goto]').addEventListener('click', () => App.navigate('riwayat'));

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        Utils.clearFormErrors(form);
        alertBox.classList.add('hidden');
        successBox.classList.add('hidden');

        const jumlah = Math.round(Number(inputJumlah.value) || 0);
        if (jumlah <= 0) {
          Utils.setFieldError('ap-jumlah', 'Jumlah penarikan harus lebih dari Rp 0.');
          return;
        }
        if (jumlah > saldo) {
          Utils.setFieldError('ap-jumlah', `Jumlah melebihi saldo Anda (${Utils.formatRupiah(saldo)}).`);
          return;
        }

        const btn = container.querySelector('#ap-submit-btn');
        btn.disabled = true;
        try {
          const res = await API.post('/api/penarikan', { jumlah });
          Utils.toast(res.message || 'Pengajuan penarikan berhasil dikirim.', 'success');
          successBox.textContent = `Pengajuan sebesar ${Utils.formatRupiah(jumlah)} berhasil disimpan dengan status "Menunggu". Saldo belum berkurang sampai disetujui petugas.`;
          successBox.classList.remove('hidden');
          form.reset();
        } catch (err) {
          alertBox.textContent = err.message;
          alertBox.classList.remove('hidden');
        } finally {
          btn.disabled = false;
        }
      });
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${Utils.esc(err.message)}</div>`;
    }
  }

  async function renderRiwayat(container) {
    const state = { tab: 'setoran', page: 1, limit: 10 };
    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="tabs" style="border:none;margin:0;">
            <button type="button" class="tab-btn active" data-tab="setoran">Riwayat Setoran</button>
            <button type="button" class="tab-btn" data-tab="pengajuan">Pengajuan Jual</button>
            <button type="button" class="tab-btn" data-tab="penarikan">Riwayat Penarikan</button>
          </div>
          <div id="rw-saldo-pill" class="badge badge-green">Saldo: -</div>
        </div>
        <div id="rw-table-area"></div>
        <div id="rw-pagination"></div>
      </div>
    `;

    async function load() {
      const area = container.querySelector('#rw-table-area');
      const pgArea = container.querySelector('#rw-pagination');
      area.innerHTML = `<div class="empty-state"><p>Memuat riwayat...</p></div>`;
      try {
        const res = await API.get(`/api/riwayat?page=${state.page}&limit=${state.limit}`);
        const { nasabah, setoran, penarikan, pengajuan } = res.data;
        container.querySelector('#rw-saldo-pill').textContent = `Saldo: ${Utils.formatRupiah(nasabah.saldo)}`;

        if (state.tab === 'setoran') {
          if (!setoran.items || setoran.items.length === 0) {
            area.innerHTML = Utils.emptyState('Belum ada transaksi', 'Riwayat setoran Anda masih kosong.');
            pgArea.innerHTML = '';
            return;
          }
          area.innerHTML = `
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Tanggal</th>
                    <th>Jenis Sampah</th>
                    <th class="num">Berat</th>
                    <th class="num">Harga/kg</th>
                    <th class="num">Nilai Setoran</th>
                    <th>Bukti</th>
                  </tr>
                </thead>
                <tbody>
                  ${setoran.items.map(s => `
                    <tr>
                      <td>#${Utils.esc(s.idSetoran)}</td>
                      <td>${Utils.esc(Utils.formatTanggal(s.tanggal))}</td>
                      <td><strong>${Utils.esc(s.namaJenis)}</strong></td>
                      <td class="num">${Utils.formatKg(s.beratGram, 3)}</td>
                      <td class="num">${Utils.formatRupiah(s.hargaPerKg)}</td>
                      <td class="num"><strong>${Utils.formatRupiah(s.nilaiSetoran)}</strong></td>
                      <td><button type="button" class="btn btn-secondary btn-sm" data-print="${s.idSetoran}">${CommonUI.Icons.printer}</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `;
          pgArea.innerHTML = '';
          const pg = Utils.renderPagination(setoran, (p) => { state.page = p; load(); });
          if (pg) pgArea.appendChild(pg);
          area.querySelectorAll('[data-print]').forEach(btn => {
            btn.addEventListener('click', () => CommonUI.showReceiptModal(btn.getAttribute('data-print')));
          });
        } else if (state.tab === 'pengajuan') {
          if (!pengajuan || !pengajuan.items || pengajuan.items.length === 0) {
            area.innerHTML = Utils.emptyState('Belum ada pengajuan jual', 'Ajukan penjualan sampah melalui menu Jual Sampah.');
            pgArea.innerHTML = '';
            return;
          }
          area.innerHTML = `
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Tanggal</th>
                    <th>Jenis Sampah</th>
                    <th>Metode</th>
                    <th class="num">Berat</th>
                    <th class="num">Nilai</th>
                    <th>Status</th>
                    <th>Catatan Petugas</th>
                  </tr>
                </thead>
                <tbody>
                  ${pengajuan.items.map(p => `
                    <tr>
                      <td>#${Utils.esc(p.idPengajuan)}</td>
                      <td>${Utils.esc(Utils.formatTanggal(p.tanggalAjuan))}</td>
                      <td><strong>${Utils.esc(p.namaJenis)}</strong></td>
                      <td>${Utils.esc(p.metode || 'Antar')}</td>
                      <td class="num">${Utils.formatKg(p.status === 'Disetujui' ? p.beratAktualGram : p.estimasiBeratGram, 3)}</td>
                      <td class="num"><strong>${Utils.formatRupiah(p.status === 'Disetujui' ? p.nilaiAkhir : p.estimasiNilai)}</strong></td>
                      <td>${Utils.statusBadge(p.status)}</td>
                      <td><small style="color:var(--text-muted)">${Utils.esc(p.catatanPetugas || '-')}</small></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `;
          pgArea.innerHTML = '';
          const pg = Utils.renderPagination(pengajuan, (p) => { state.page = p; load(); });
          if (pg) pgArea.appendChild(pg);
        } else {
          if (!penarikan.items || penarikan.items.length === 0) {
            area.innerHTML = Utils.emptyState('Belum ada transaksi', 'Riwayat penarikan Anda masih kosong.');
            pgArea.innerHTML = '';
            return;
          }
          area.innerHTML = `
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Tanggal Ajuan</th>
                    <th class="num">Jumlah</th>
                    <th>Status</th>
                    <th>Tanggal Proses</th>
                  </tr>
                </thead>
                <tbody>
                  ${penarikan.items.map(p => `
                    <tr>
                      <td>#${Utils.esc(p.idPenarikan)}</td>
                      <td>${Utils.esc(Utils.formatTanggal(p.tanggalAjuan))}</td>
                      <td class="num"><strong>${Utils.formatRupiah(p.jumlah)}</strong></td>
                      <td>${Utils.statusBadge(p.status)}</td>
                      <td>${p.tanggalProses ? Utils.esc(Utils.formatTanggal(p.tanggalProses)) : '-'}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `;
          pgArea.innerHTML = '';
          const pg = Utils.renderPagination(penarikan, (p) => { state.page = p; load(); });
          if (pg) pgArea.appendChild(pg);
        }
      } catch (err) {
        area.innerHTML = `<div class="card-body"><div class="alert alert-error">${Utils.esc(err.message)}</div></div>`;
      }
    }

    container.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        state.tab = btn.getAttribute('data-tab');
        state.page = 1;
        load();
      });
    });

    await load();
  }

  async function renderDaftarHarga(container) {
    container.innerHTML = `<div class="empty-state"><p>Memuat daftar harga sampah...</p></div>`;
    try {
      const res = await API.get('/api/jenis-sampah?all=1');
      const items = res.data.items || [];
      container.innerHTML = `
        <div class="card">
          <div class="card-header"><h3>Daftar Harga Beli Sampah Saat Ini</h3></div>
          ${items.length === 0 ? Utils.emptyState('Belum ada daftar harga sampah') : `
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Jenis Sampah</th>
                    <th>Kategori</th>
                    <th class="num">Harga per kg</th>
                  </tr>
                </thead>
                <tbody>
                  ${items.map(j => `
                    <tr>
                      <td><strong>${Utils.esc(j.namaJenis)}</strong></td>
                      <td><span class="badge badge-green">${Utils.esc(j.kategori || 'Umum')}</span></td>
                      <td class="num"><strong>${Utils.formatRupiah(j.hargaPerKg)}</strong></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          `}
        </div>
      `;
    } catch (err) {
      container.innerHTML = `<div class="alert alert-error">${Utils.esc(err.message)}</div>`;
    }
  }

  return { renderDashboard, renderJualSampah, renderAjukanPenarikan, renderRiwayat, renderDaftarHarga };
})();

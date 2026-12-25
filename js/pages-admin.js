// Admin pages: Dashboard, Jenis Sampah, Penjualan, Laporan, Riwayat Setoran & Penarikan

const AdminPages = (() => {
  async function renderDashboard(container) {
    container.innerHTML = `<div class="empty-state"><p>Memuat dashboard admin...</p></div>`;
    try {
      const res = await API.get('/api/dashboard');
      const d = res.data;
      container.innerHTML = `
        <div class="stats-grid">
          <div class="stat-card accent">
            <span class="stat-label">Total Nasabah Terdaftar</span>
            <span class="stat-value big">${Utils.esc(d.totalNasabah)}</span>
            <span class="stat-sub">Total saldo beredar: ${Utils.formatRupiah(d.totalSaldoNasabah)}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Total Stok Sampah</span>
            <span class="stat-value">${Utils.formatKg(d.totalStokGram)}</span>
            <span class="stat-sub">${Utils.esc(d.totalJenisSampah)} jenis sampah aktif</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Setoran Bulan Ini</span>
            <span class="stat-value">${Utils.formatRupiah(d.setoranBulanIniNilai)}</span>
            <span class="stat-sub">${Utils.esc(d.setoranBulanIniCount)} transaksi &middot; ${Utils.formatKg(d.setoranBulanIniGram)}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Penjualan Bulan Ini</span>
            <span class="stat-value">${Utils.formatRupiah(d.penjualanBulanIniNilai)}</span>
            <span class="stat-sub">${Utils.formatKg(d.penjualanBulanIniGram)} terjual ke pengepul</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Penarikan Menunggu</span>
            <span class="stat-value">${Utils.esc(d.penarikanMenungguCount)}</span>
            <span class="stat-sub">Pengajuan menunggu proses petugas</span>
          </div>
        </div>

        <div class="card-grid-2">
          <div class="card">
            <div class="card-header">
              <h3>Stok Sampah Saat Ini</h3>
              <button type="button" class="btn btn-secondary btn-sm" data-goto="jenis-sampah">Kelola Jenis</button>
            </div>
            ${!d.stokList || d.stokList.length === 0 ? Utils.emptyState('Belum ada jenis sampah') : `
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Jenis Sampah</th>
                      <th class="num">Harga/kg</th>
                      <th class="num">Stok</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${d.stokList.map(j => `
                      <tr>
                        <td><strong>${Utils.esc(j.namaJenis)}</strong><br><small style="color:var(--text-muted)">${Utils.esc(j.kategori || '-')}</small></td>
                        <td class="num">${Utils.formatRupiah(j.hargaPerKg)}</td>
                        <td class="num"><strong>${Utils.formatKg(j.stokGram)}</strong></td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>

          <div class="card">
            <div class="card-header">
              <h3>Setoran Terbaru</h3>
              <button type="button" class="btn btn-secondary btn-sm" data-goto="laporan">Lihat Laporan</button>
            </div>
            ${!d.recentSetoran || d.recentSetoran.length === 0 ? Utils.emptyState('Belum ada transaksi setoran') : `
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Nasabah</th>
                      <th>Jenis</th>
                      <th class="num">Berat</th>
                      <th class="num">Nilai</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${d.recentSetoran.map(s => `
                      <tr>
                        <td><strong>${Utils.esc(s.namaNasabah)}</strong><br><small style="color:var(--text-muted)">${Utils.esc(Utils.formatTanggal(s.tanggal))}</small></td>
                        <td>${Utils.esc(s.namaJenis)}</td>
                        <td class="num">${Utils.formatKg(s.beratGram)}</td>
                        <td class="num"><strong>${Utils.formatRupiah(s.nilaiSetoran)}</strong></td>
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

  async function renderJenisSampah(container) {
    const state = { q: '', page: 1, limit: 15 };
    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="search-box">
            ${CommonUI.Icons.search}
            <input type="text" id="js-search" placeholder="Cari jenis atau kategori sampah..." aria-label="Cari jenis sampah">
          </div>
          <button type="button" class="btn btn-primary" id="js-add-btn">
            ${CommonUI.Icons.plus} Tambah Jenis Sampah
          </button>
        </div>
        <div id="js-table-area"></div>
        <div id="js-pagination"></div>
      </div>
    `;

    async function load() {
      const area = container.querySelector('#js-table-area');
      const pgArea = container.querySelector('#js-pagination');
      area.innerHTML = `<div class="empty-state"><p>Memuat daftar jenis sampah...</p></div>`;
      try {
        const res = await API.get(`/api/jenis-sampah?q=${encodeURIComponent(state.q)}&page=${state.page}&limit=${state.limit}`);
        const { items, total, page, limit, totalPages } = res.data;
        if (!items || items.length === 0) {
          area.innerHTML = Utils.emptyState('Belum ada jenis sampah', 'Tambahkan jenis sampah baru beserta harga belinya per kg.');
          pgArea.innerHTML = '';
          return;
        }
        area.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Nama Jenis</th>
                  <th>Kategori</th>
                  <th class="num">Harga / kg</th>
                  <th class="num">Stok Saat Ini</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${items.map(j => `
                  <tr>
                    <td>#${Utils.esc(j.idJenis)}</td>
                    <td><strong>${Utils.esc(j.namaJenis)}</strong></td>
                    <td><span class="badge badge-green">${Utils.esc(j.kategori || 'Umum')}</span></td>
                    <td class="num"><strong>${Utils.formatRupiah(j.hargaPerKg)}</strong></td>
                    <td class="num">${Utils.formatKg(j.stokGram)}</td>
                    <td>
                      <div class="action-group">
                        <button type="button" class="btn btn-secondary btn-sm" data-edit="${j.idJenis}">Ubah</button>
                        <button type="button" class="btn btn-outline-danger btn-sm" data-del="${j.idJenis}">Hapus</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
        pgArea.innerHTML = '';
        const pg = Utils.renderPagination({ total, page, limit, totalPages }, (p) => { state.page = p; load(); });
        if (pg) pgArea.appendChild(pg);

        area.querySelectorAll('[data-edit]').forEach(btn => {
          btn.addEventListener('click', () => {
            const id = Number(btn.getAttribute('data-edit'));
            const item = items.find(x => x.idJenis === id);
            if (item) openJenisForm(item, load);
          });
        });

        area.querySelectorAll('[data-del]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const id = Number(btn.getAttribute('data-del'));
            const item = items.find(x => x.idJenis === id);
            const ok = await Utils.confirmModal({
              title: 'Hapus Jenis Sampah',
              message: `Yakin ingin menghapus jenis sampah <strong>${Utils.esc(item.namaJenis)}</strong>?`,
              confirmText: 'Hapus',
              danger: true
            });
            if (!ok) return;
            try {
              const delRes = await API.del(`/api/jenis-sampah/${id}`);
              Utils.toast(delRes.message || 'Jenis sampah berhasil dihapus.', 'success');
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

    function openJenisForm(existing, onSaved) {
      const isEdit = Boolean(existing);
      Utils.openModal({
        title: isEdit ? 'Ubah Jenis Sampah' : 'Tambah Jenis Sampah',
        bodyHtml: `
          <form id="js-form" novalidate>
            <div id="js-form-alert" class="alert alert-error hidden"></div>
            <div class="form-group">
              <label for="js-nama">Nama Jenis Sampah <span class="required">*</span></label>
              <input type="text" id="js-nama" value="${Utils.esc(existing ? existing.namaJenis : '')}" placeholder="Contoh: Plastik PET" required>
              <span class="field-error" id="err-js-nama"></span>
            </div>
            <div class="form-group">
              <label for="js-kategori">Kategori</label>
              <select id="js-kategori">
                ${['Plastik', 'Kertas', 'Logam', 'Kaca', 'Organik', 'Elektronik', 'Lainnya'].map(k => `
                  <option value="${k}" ${existing && existing.kategori === k ? 'selected' : ''}>${k}</option>
                `).join('')}
              </select>
            </div>
            <div class="form-group">
              <label for="js-harga">Harga per kg (Rp) <span class="required">*</span></label>
              <input type="number" id="js-harga" min="1" step="1" value="${existing ? existing.hargaPerKg : ''}" placeholder="Contoh: 3000" required>
              <span class="field-error" id="err-js-harga"></span>
            </div>
          </form>
        `,
        footerHtml: `
          <button type="button" class="btn btn-secondary" id="js-cancel">Batal</button>
          <button type="button" class="btn btn-primary" id="js-save">${isEdit ? 'Simpan Perubahan' : 'Tambah'}</button>
        `,
        onMount: (overlay) => {
          overlay.querySelector('#js-cancel').addEventListener('click', Utils.closeModal);
          const form = overlay.querySelector('#js-form');
          const alertBox = overlay.querySelector('#js-form-alert');
          const saveBtn = overlay.querySelector('#js-save');
          async function submit() {
            Utils.clearFormErrors(form);
            alertBox.classList.add('hidden');
            const namaJenis = form.querySelector('#js-nama').value.trim();
            const kategori = form.querySelector('#js-kategori').value;
            const hargaVal = form.querySelector('#js-harga').value.trim();
            const hargaPerKg = Number(hargaVal);

            let valid = true;
            if (!namaJenis) { Utils.setFieldError('js-nama', 'Nama jenis sampah wajib diisi.'); valid = false; }
            if (!hargaVal || !Number.isFinite(hargaPerKg) || hargaPerKg <= 0) {
              Utils.setFieldError('js-harga', 'Harga per kg wajib diisi dan harus lebih dari 0.');
              valid = false;
            }
            if (!valid) return;

            saveBtn.disabled = true;
            try {
              const payload = { namaJenis, kategori, hargaPerKg: Math.round(hargaPerKg) };
              const res = isEdit
                ? await API.put(`/api/jenis-sampah/${existing.idJenis}`, payload)
                : await API.post('/api/jenis-sampah', payload);
              Utils.toast(res.message || 'Jenis sampah tersimpan.', 'success');
              Utils.closeModal();
              onSaved();
            } catch (err) {
              alertBox.textContent = err.message;
              alertBox.classList.remove('hidden');
            } finally {
              saveBtn.disabled = false;
            }
          }
          saveBtn.addEventListener('click', submit);
          form.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
        }
      });
    }

    container.querySelector('#js-add-btn').addEventListener('click', () => openJenisForm(null, load));
    container.querySelector('#js-search').addEventListener('input', Utils.debounce((e) => {
      state.q = e.target.value.trim();
      state.page = 1;
      load();
    }, 300));
    await load();
  }

  async function renderPenjualan(container) {
    let jenisList = [];
    const state = { q: '', page: 1, limit: 10 };

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h3>Catat Penjualan ke Pengepul</h3>
        </div>
        <div class="card-body">
          <div id="pj-alert" class="alert alert-error hidden"></div>
          <form id="pj-form" novalidate>
            <div class="form-grid">
              <div class="form-group">
                <label for="pj-jenis">Jenis Sampah <span class="required">*</span></label>
                <select id="pj-jenis" required><option value="">Memuat...</option></select>
                <span class="field-hint" id="pj-stok-hint"></span>
                <span class="field-error" id="err-pj-jenis"></span>
              </div>
              <div class="form-group">
                <label for="pj-berat">Berat Dijual (kg) <span class="required">*</span></label>
                <input type="number" id="pj-berat" min="0.001" step="0.001" placeholder="Contoh: 2.5" required>
                <span class="field-error" id="err-pj-berat"></span>
              </div>
              <div class="form-group">
                <label for="pj-pengepul">Nama Pengepul <span class="required">*</span></label>
                <input type="text" id="pj-pengepul" placeholder="Contoh: CV Daur Ulang Jaya" required>
                <span class="field-error" id="err-pj-pengepul"></span>
              </div>
              <div class="form-group">
                <label for="pj-harga">Harga Jual per kg (Rp) <span class="required">*</span></label>
                <input type="number" id="pj-harga" min="1" step="1" placeholder="Contoh: 3500" required>
                <span class="field-error" id="err-pj-harga"></span>
              </div>
            </div>
            <div class="calc-preview">
              <span>Estimasi Total Penjualan</span>
              <span class="calc-total" id="pj-total-preview">Rp 0</span>
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary" id="pj-submit-btn">Simpan Penjualan</button>
              <button type="reset" class="btn btn-secondary">Reset</button>
            </div>
          </form>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Riwayat Penjualan Sampah</h3>
          <div class="search-box">
            ${CommonUI.Icons.search}
            <input type="text" id="pj-search" placeholder="Cari pengepul atau jenis..." aria-label="Cari penjualan">
          </div>
        </div>
        <div id="pj-table-area"></div>
        <div id="pj-pagination"></div>
      </div>
    `;

    const selJenis = container.querySelector('#pj-jenis');
    const stokHint = container.querySelector('#pj-stok-hint');
    const inputBerat = container.querySelector('#pj-berat');
    const inputHarga = container.querySelector('#pj-harga');
    const totalPreview = container.querySelector('#pj-total-preview');

    function updatePreview() {
      const gram = Utils.kgInputToGram(inputBerat.value);
      const harga = Math.round(Number(inputHarga.value) || 0);
      totalPreview.textContent = Utils.formatRupiah(Utils.calcNilai(gram, harga));
    }

    function updateStokHint() {
      const id = Number(selJenis.value);
      const item = jenisList.find(j => j.idJenis === id);
      if (item) {
        stokHint.textContent = `Stok tersedia: ${Utils.formatKg(item.stokGram, 3)} | Harga beli nasabah: ${Utils.formatRupiah(item.hargaPerKg)}/kg`;
        if (!inputHarga.value) inputHarga.value = item.hargaPerKg;
      } else {
        stokHint.textContent = '';
      }
      updatePreview();
    }

    async function loadJenis() {
      const res = await API.get('/api/jenis-sampah?all=1');
      jenisList = res.data.items || [];
      selJenis.innerHTML = `<option value="">-- Pilih Jenis Sampah --</option>` +
        jenisList.map(j => `<option value="${j.idJenis}">${Utils.esc(j.namaJenis)} (Stok: ${Utils.formatKg(j.stokGram, 2)})</option>`).join('');
      updateStokHint();
    }

    async function loadTable() {
      const area = container.querySelector('#pj-table-area');
      const pgArea = container.querySelector('#pj-pagination');
      try {
        const res = await API.get(`/api/penjualan?q=${encodeURIComponent(state.q)}&page=${state.page}&limit=${state.limit}`);
        const { items, total, page, limit, totalPages } = res.data;
        if (!items || items.length === 0) {
          area.innerHTML = Utils.emptyState('Belum ada transaksi penjualan');
          pgArea.innerHTML = '';
          return;
        }
        area.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Jenis Sampah</th>
                  <th>Pengepul</th>
                  <th class="num">Berat</th>
                  <th class="num">Harga Jual/kg</th>
                  <th class="num">Total</th>
                  <th>Admin</th>
                </tr>
              </thead>
              <tbody>
                ${items.map(p => `
                  <tr>
                    <td>${Utils.esc(Utils.formatTanggal(p.tanggal))}</td>
                    <td><strong>${Utils.esc(p.namaJenis)}</strong></td>
                    <td>${Utils.esc(p.namaPengepul)}</td>
                    <td class="num">${Utils.formatKg(p.beratGram, 3)}</td>
                    <td class="num">${Utils.formatRupiah(p.hargaJual)}</td>
                    <td class="num"><strong>${Utils.formatRupiah(p.totalHarga)}</strong></td>
                    <td>${Utils.esc(p.namaAdmin || '-')}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
        pgArea.innerHTML = '';
        const pg = Utils.renderPagination({ total, page, limit, totalPages }, (p) => { state.page = p; loadTable(); });
        if (pg) pgArea.appendChild(pg);
      } catch (err) {
        area.innerHTML = `<div class="card-body"><div class="alert alert-error">${Utils.esc(err.message)}</div></div>`;
      }
    }

    selJenis.addEventListener('change', () => {
      inputHarga.value = '';
      updateStokHint();
    });
    inputBerat.addEventListener('input', updatePreview);
    inputHarga.addEventListener('input', updatePreview);

    const form = container.querySelector('#pj-form');
    const alertBox = container.querySelector('#pj-alert');
    form.addEventListener('reset', () => {
      Utils.clearFormErrors(form);
      alertBox.classList.add('hidden');
      setTimeout(() => { updateStokHint(); updatePreview(); }, 0);
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      Utils.clearFormErrors(form);
      alertBox.classList.add('hidden');
      const idJenis = Number(selJenis.value);
      const beratGram = Utils.kgInputToGram(inputBerat.value);
      const namaPengepul = container.querySelector('#pj-pengepul').value.trim();
      const hargaJual = Math.round(Number(inputHarga.value) || 0);
      const selected = jenisList.find(j => j.idJenis === idJenis);

      let valid = true;
      if (!idJenis || !selected) { Utils.setFieldError('pj-jenis', 'Pilih jenis sampah terlebih dahulu.'); valid = false; }
      if (beratGram <= 0) { Utils.setFieldError('pj-berat', 'Berat harus lebih dari 0 kg.'); valid = false; }
      else if (selected && beratGram > selected.stokGram) {
        Utils.setFieldError('pj-berat', `Berat melebihi stok tersedia (${Utils.formatKg(selected.stokGram, 3)}).`);
        valid = false;
      }
      if (!namaPengepul) { Utils.setFieldError('pj-pengepul', 'Nama pengepul wajib diisi.'); valid = false; }
      if (hargaJual <= 0) { Utils.setFieldError('pj-harga', 'Harga jual harus lebih dari 0.'); valid = false; }
      if (!valid) return;

      const btn = container.querySelector('#pj-submit-btn');
      btn.disabled = true;
      try {
        const res = await API.post('/api/penjualan', { idJenis, beratGram, namaPengepul, hargaJual });
        Utils.toast(res.message || 'Penjualan berhasil disimpan.', 'success');
        form.reset();
        await Promise.all([loadJenis(), loadTable()]);
      } catch (err) {
        alertBox.textContent = err.message;
        alertBox.classList.remove('hidden');
      } finally {
        btn.disabled = false;
      }
    });

    container.querySelector('#pj-search').addEventListener('input', Utils.debounce((e) => {
      state.q = e.target.value.trim();
      state.page = 1;
      loadTable();
    }, 300));

    await Promise.all([loadJenis(), loadTable()]);
  }

  async function renderLaporan(container) {
    container.innerHTML = `
      <div class="card no-print">
        <div class="card-body">
          <div id="lap-alert" class="alert alert-error hidden"></div>
          <form id="lap-form" class="toolbar" style="align-items:flex-end;">
            <div class="form-group" style="margin:0;min-width:180px;">
              <label for="lap-from">Tanggal Awal</label>
              <input type="date" id="lap-from" value="${Utils.firstDayOfMonthISO()}" required>
            </div>
            <div class="form-group" style="margin:0;min-width:180px;">
              <label for="lap-to">Tanggal Akhir</label>
              <input type="date" id="lap-to" value="${Utils.todayISO()}" required>
            </div>
            <button type="submit" class="btn btn-primary">Tampilkan Laporan</button>
            <button type="button" class="btn btn-secondary" id="lap-print-btn">${CommonUI.Icons.printer} Cetak Laporan</button>
          </form>
        </div>
      </div>
      <div id="lap-result"></div>
    `;

    const resultEl = container.querySelector('#lap-result');
    const alertEl = container.querySelector('#lap-alert');

    async function loadLaporan() {
      alertEl.classList.add('hidden');
      const from = container.querySelector('#lap-from').value;
      const to = container.querySelector('#lap-to').value;
      if (!from || !to) {
        alertEl.textContent = 'Tanggal awal dan tanggal akhir wajib diisi.';
        alertEl.classList.remove('hidden');
        return;
      }
      if (from > to) {
        alertEl.textContent = 'Tanggal awal tidak boleh melewati tanggal akhir.';
        alertEl.classList.remove('hidden');
        return;
      }
      resultEl.innerHTML = `<div class="card"><div class="empty-state"><p>Menyusun laporan...</p></div></div>`;
      try {
        const res = await API.get(`/api/laporan?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`);
        const d = res.data;
        const noticeHtml = !d.hasData
          ? `<div class="alert alert-info">Tidak ada data transaksi pada periode ${Utils.esc(Utils.formatTanggal(d.periode.from))} s.d. ${Utils.esc(Utils.formatTanggal(d.periode.to))}. Laporan transaksi ditampilkan kosong.</div>`
          : '';

        resultEl.innerHTML = `
          <div class="card">
            <div class="card-header">
              <div>
                <h3>Laporan Pengelolaan Bank Sampah</h3>
                <p style="font-size:0.86rem;color:var(--text-muted);">Periode: ${Utils.esc(Utils.formatTanggal(d.periode.from))} s.d. ${Utils.esc(Utils.formatTanggal(d.periode.to))}</p>
              </div>
            </div>
            <div class="card-body">
              ${noticeHtml}
              <div class="stats-grid">
                <div class="stat-card">
                  <span class="stat-label">Total Setoran Nasabah</span>
                  <span class="stat-value">${Utils.formatRupiah(d.setoran.totalNilai)}</span>
                  <span class="stat-sub">${d.setoran.jumlahTransaksi} transaksi &middot; ${Utils.formatKg(d.setoran.totalBeratGram, 2)}</span>
                </div>
                <div class="stat-card">
                  <span class="stat-label">Total Penjualan Pengepul</span>
                  <span class="stat-value">${Utils.formatRupiah(d.penjualan.totalNilai)}</span>
                  <span class="stat-sub">${d.penjualan.jumlahTransaksi} transaksi &middot; ${Utils.formatKg(d.penjualan.totalBeratGram, 2)}</span>
                </div>
                <div class="stat-card">
                  <span class="stat-label">Penarikan Disetujui</span>
                  <span class="stat-value">${Utils.formatRupiah(d.penarikan.disetujui.total)}</span>
                  <span class="stat-sub">${d.penarikan.disetujui.jumlah} pengajuan</span>
                </div>
                <div class="stat-card">
                  <span class="stat-label">Penarikan Menunggu / Ditolak</span>
                  <span class="stat-value">${d.penarikan.menunggu.jumlah} / ${d.penarikan.ditolak.jumlah}</span>
                  <span class="stat-sub">Menunggu: ${Utils.formatRupiah(d.penarikan.menunggu.total)}</span>
                </div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header"><h3>Rekap Setoran per Jenis Sampah</h3></div>
            ${!d.setoran.perJenis || d.setoran.perJenis.length === 0
              ? Utils.emptyState('Tidak ada setoran pada periode ini')
              : `
                <div class="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Jenis Sampah</th>
                        <th>Kategori</th>
                        <th class="num">Jumlah Transaksi</th>
                        <th class="num">Total Berat</th>
                        <th class="num">Total Nilai</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${d.setoran.perJenis.map(r => `
                        <tr>
                          <td><strong>${Utils.esc(r.namaJenis)}</strong></td>
                          <td>${Utils.esc(r.kategori || '-')}</td>
                          <td class="num">${r.jumlahTransaksi}</td>
                          <td class="num">${Utils.formatKg(r.totalBeratGram, 3)}</td>
                          <td class="num"><strong>${Utils.formatRupiah(r.totalNilai)}</strong></td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>
              `}
          </div>

          <div class="card-grid-2">
            <div class="card">
              <div class="card-header"><h3>Rekap Penjualan</h3></div>
              ${!d.penjualan.perJenis || d.penjualan.perJenis.length === 0
                ? Utils.emptyState('Tidak ada penjualan pada periode ini')
                : `
                  <div class="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Jenis Sampah</th>
                          <th class="num">Transaksi</th>
                          <th class="num">Total Berat</th>
                          <th class="num">Total Nilai</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${d.penjualan.perJenis.map(r => `
                          <tr>
                            <td><strong>${Utils.esc(r.namaJenis)}</strong></td>
                            <td class="num">${r.jumlahTransaksi}</td>
                            <td class="num">${Utils.formatKg(r.totalBeratGram, 3)}</td>
                            <td class="num"><strong>${Utils.formatRupiah(r.totalNilai)}</strong></td>
                          </tr>
                        `).join('')}
                      </tbody>
                    </table>
                  </div>
                `}
            </div>

            <div class="card">
              <div class="card-header"><h3>Stok Sampah Saat Ini</h3></div>
              ${!d.stokSaatIni || d.stokSaatIni.length === 0
                ? Utils.emptyState('Belum ada jenis sampah')
                : `
                  <div class="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Jenis Sampah</th>
                          <th class="num">Harga/kg</th>
                          <th class="num">Stok</th>
                        </tr>
                      </thead>
                      <tbody>
                        ${d.stokSaatIni.map(j => `
                          <tr>
                            <td><strong>${Utils.esc(j.namaJenis)}</strong></td>
                            <td class="num">${Utils.formatRupiah(j.hargaPerKg)}</td>
                            <td class="num"><strong>${Utils.formatKg(j.stokGram, 3)}</strong></td>
                          </tr>
                        `).join('')}
                      </tbody>
                    </table>
                  </div>
                `}
            </div>
          </div>
        `;
      } catch (err) {
        resultEl.innerHTML = '';
        alertEl.textContent = err.message;
        alertEl.classList.remove('hidden');
      }
    }

    container.querySelector('#lap-form').addEventListener('submit', (e) => {
      e.preventDefault();
      loadLaporan();
    });
    container.querySelector('#lap-print-btn').addEventListener('click', () => window.print());
    await loadLaporan();
  }

  return { renderDashboard, renderJenisSampah, renderPenjualan, renderLaporan };
})();

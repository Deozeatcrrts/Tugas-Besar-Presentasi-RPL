// Petugas pages: Dashboard, Catat Setoran (with Bukti Cetak), Riwayat Setoran, Proses Penarikan

const PetugasPages = (() => {
  async function renderDashboard(container) {
    container.innerHTML = `<div class="empty-state"><p>Memuat dashboard petugas...</p></div>`;
    try {
      const res = await API.get('/api/dashboard');
      const d = res.data;
      container.innerHTML = `
        <div class="stats-grid">
          <div class="stat-card accent">
            <span class="stat-label">Pengajuan Penarikan Menunggu</span>
            <span class="stat-value big">${Utils.esc(d.penarikanMenungguCount)}</span>
            <span class="stat-sub">Total nominal: ${Utils.formatRupiah(d.penarikanMenungguNominal)}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Setoran Hari Ini</span>
            <span class="stat-value">${Utils.esc(d.setoranHariIniCount)} transaksi</span>
            <span class="stat-sub">${Utils.formatKg(d.setoranHariIniGram, 2)} &middot; ${Utils.formatRupiah(d.setoranHariIniNilai)}</span>
          </div>
          <div class="stat-card">
            <span class="stat-label">Total Nasabah</span>
            <span class="stat-value">${Utils.esc(d.totalNasabah)}</span>
            <span class="stat-sub">Nasabah aktif terdaftar</span>
          </div>
        </div>

        <div class="card-grid-2">
          <div class="card">
            <div class="card-header">
              <h3>Antrian Penarikan Menunggu</h3>
              <button type="button" class="btn btn-primary btn-sm" data-goto="penarikan">Proses Semua</button>
            </div>
            ${!d.pendingPenarikan || d.pendingPenarikan.length === 0
              ? Utils.emptyState('Tidak ada pengajuan menunggu', 'Semua pengajuan penarikan sudah diproses.')
              : `
                <div class="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Nasabah</th>
                        <th class="num">Jumlah</th>
                        <th class="num">Saldo</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${d.pendingPenarikan.map(p => `
                        <tr>
                          <td><strong>${Utils.esc(p.namaNasabah)}</strong><br><small style="color:var(--text-muted)">${Utils.esc(p.noRekening)}</small></td>
                          <td class="num"><strong>${Utils.formatRupiah(p.jumlah)}</strong></td>
                          <td class="num">${Utils.formatRupiah(p.saldoNasabah)}</td>
                          <td>${Utils.statusBadge(p.status)}</td>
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
              <button type="button" class="btn btn-primary btn-sm" data-goto="setoran">Catat Setoran</button>
            </div>
            ${!d.recentSetoran || d.recentSetoran.length === 0
              ? Utils.emptyState('Belum ada transaksi setoran')
              : `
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

  async function renderSetoran(container) {
    let jenisList = [];
    let selectedNasabah = null;
    const state = { q: '', page: 1, limit: 10 };

    container.innerHTML = `
      <div class="card">
        <div class="card-header"><h3>Form Catat Setoran Sampah</h3></div>
        <div class="card-body">
          <div id="st-alert" class="alert alert-error hidden"></div>
          <form id="st-form" novalidate>
            <div class="form-grid">
              <div class="form-group autocomplete-wrap">
                <label for="st-rek">Nomor Rekening Nasabah <span class="required">*</span></label>
                <input type="text" id="st-rek" placeholder="Ketik no. rekening atau nama nasabah..." autocomplete="off" required>
                <div id="st-suggestions" class="autocomplete-list hidden"></div>
                <span class="field-hint" id="st-nasabah-info"></span>
                <span class="field-error" id="err-st-rek"></span>
              </div>
              <div class="form-group">
                <label for="st-jenis">Jenis Sampah <span class="required">*</span></label>
                <select id="st-jenis" required><option value="">Memuat...</option></select>
                <span class="field-hint" id="st-harga-info"></span>
                <span class="field-error" id="err-st-jenis"></span>
              </div>
              <div class="form-group">
                <label for="st-berat">Berat Sampah (kg) <span class="required">*</span></label>
                <input type="number" id="st-berat" min="0.001" step="0.001" placeholder="Contoh: 1.5" required>
                <span class="field-error" id="err-st-berat"></span>
              </div>
            </div>
            <div class="calc-preview">
              <div>
                <div style="font-size:0.86rem;color:var(--text-muted);">Perkiraan Nilai Setoran (dibulatkan ke rupiah)</div>
                <div style="font-size:0.82rem;color:var(--text-muted);" id="st-calc-formula">-</div>
              </div>
              <span class="calc-total" id="st-total-preview">Rp 0</span>
            </div>
            <div class="form-actions">
              <button type="submit" class="btn btn-primary btn-lg" id="st-submit-btn">Simpan Setoran & Cetak Bukti</button>
              <button type="reset" class="btn btn-secondary">Reset</button>
            </div>
          </form>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <h3>Riwayat Setoran</h3>
          <div class="search-box">
            ${CommonUI.Icons.search}
            <input type="text" id="st-search" placeholder="Cari nasabah, rekening, atau jenis..." aria-label="Cari setoran">
          </div>
        </div>
        <div id="st-table-area"></div>
        <div id="st-pagination"></div>
      </div>
    `;

    const inputRek = container.querySelector('#st-rek');
    const suggestions = container.querySelector('#st-suggestions');
    const nasabahInfo = container.querySelector('#st-nasabah-info');
    const selJenis = container.querySelector('#st-jenis');
    const hargaInfo = container.querySelector('#st-harga-info');
    const inputBerat = container.querySelector('#st-berat');
    const previewTotal = container.querySelector('#st-total-preview');
    const previewFormula = container.querySelector('#st-calc-formula');

    function updatePreview() {
      const id = Number(selJenis.value);
      const jenis = jenisList.find(j => j.idJenis === id);
      const gram = Utils.kgInputToGram(inputBerat.value);
      if (jenis) {
        hargaInfo.textContent = `Harga saat ini: ${Utils.formatRupiah(jenis.hargaPerKg)} / kg | Stok: ${Utils.formatKg(jenis.stokGram, 2)}`;
        const val = Utils.calcNilai(gram, jenis.hargaPerKg);
        previewTotal.textContent = Utils.formatRupiah(val);
        previewFormula.textContent = gram > 0
          ? `${Utils.formatKg(gram, 3)} × ${Utils.formatRupiah(jenis.hargaPerKg)}/kg`
          : '-';
      } else {
        hargaInfo.textContent = '';
        previewTotal.textContent = 'Rp 0';
        previewFormula.textContent = '-';
      }
    }

    async function loadJenis() {
      const res = await API.get('/api/jenis-sampah?all=1');
      jenisList = res.data.items || [];
      selJenis.innerHTML = `<option value="">-- Pilih Jenis Sampah --</option>` +
        jenisList.map(j => `<option value="${j.idJenis}">${Utils.esc(j.namaJenis)} (${Utils.formatRupiah(j.hargaPerKg)}/kg)</option>`).join('');
      updatePreview();
    }

    const searchNasabah = Utils.debounce(async (q) => {
      if (!q || q.length < 1) {
        suggestions.classList.add('hidden');
        return;
      }
      try {
        const res = await API.get(`/api/nasabah?q=${encodeURIComponent(q)}&limit=8`, { loading: false });
        const list = res.data.items || [];
        if (list.length === 0) {
          suggestions.innerHTML = `<div class="autocomplete-item" style="color:var(--text-muted)">Nasabah tidak ditemukan</div>`;
        } else {
          suggestions.innerHTML = list.map(n => `
            <div class="autocomplete-item" data-rek="${Utils.esc(n.noRekening)}" data-nama="${Utils.esc(n.nama)}" data-saldo="${n.saldo}">
              <strong>${Utils.esc(n.noRekening)}</strong> &mdash; ${Utils.esc(n.nama)}<br>
              <small style="color:var(--text-muted)">Saldo: ${Utils.formatRupiah(n.saldo)}</small>
            </div>
          `).join('');
          suggestions.querySelectorAll('[data-rek]').forEach(el => {
            el.addEventListener('click', () => {
              const rek = el.getAttribute('data-rek');
              const nama = el.getAttribute('data-nama');
              const saldo = Number(el.getAttribute('data-saldo'));
              selectedNasabah = { noRekening: rek, nama, saldo };
              inputRek.value = rek;
              nasabahInfo.textContent = `Nasabah: ${nama} (Saldo saat ini: ${Utils.formatRupiah(saldo)})`;
              suggestions.classList.add('hidden');
            });
          });
        }
        suggestions.classList.remove('hidden');
      } catch (_) {
        suggestions.classList.add('hidden');
      }
    }, 250);

    inputRek.addEventListener('input', (e) => {
      selectedNasabah = null;
      nasabahInfo.textContent = '';
      searchNasabah(e.target.value.trim());
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.autocomplete-wrap')) suggestions.classList.add('hidden');
    });

    async function loadTable() {
      const area = container.querySelector('#st-table-area');
      const pgArea = container.querySelector('#st-pagination');
      try {
        const res = await API.get(`/api/setoran?q=${encodeURIComponent(state.q)}&page=${state.page}&limit=${state.limit}`);
        const { items, total, page, limit, totalPages } = res.data;
        if (!items || items.length === 0) {
          area.innerHTML = Utils.emptyState('Belum ada transaksi setoran');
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
                  <th>Nasabah</th>
                  <th>Jenis Sampah</th>
                  <th class="num">Berat</th>
                  <th class="num">Nilai Setoran</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${items.map(s => `
                  <tr>
                    <td>#${Utils.esc(s.idSetoran)}</td>
                    <td>${Utils.esc(Utils.formatTanggal(s.tanggal))}</td>
                    <td><strong>${Utils.esc(s.namaNasabah)}</strong><br><small style="color:var(--text-muted)">${Utils.esc(s.noRekening)}</small></td>
                    <td>${Utils.esc(s.namaJenis)}</td>
                    <td class="num">${Utils.formatKg(s.beratGram, 3)}</td>
                    <td class="num"><strong>${Utils.formatRupiah(s.nilaiSetoran)}</strong></td>
                    <td>
                      <button type="button" class="btn btn-secondary btn-sm" data-print="${s.idSetoran}">${CommonUI.Icons.printer} Bukti</button>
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
        area.querySelectorAll('[data-print]').forEach(btn => {
          btn.addEventListener('click', () => CommonUI.showReceiptModal(btn.getAttribute('data-print')));
        });
      } catch (err) {
        area.innerHTML = `<div class="card-body"><div class="alert alert-error">${Utils.esc(err.message)}</div></div>`;
      }
    }

    selJenis.addEventListener('change', updatePreview);
    inputBerat.addEventListener('input', updatePreview);

    const form = container.querySelector('#st-form');
    const alertBox = container.querySelector('#st-alert');
    form.addEventListener('reset', () => {
      Utils.clearFormErrors(form);
      alertBox.classList.add('hidden');
      selectedNasabah = null;
      nasabahInfo.textContent = '';
      setTimeout(updatePreview, 0);
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      Utils.clearFormErrors(form);
      alertBox.classList.add('hidden');

      const noRekening = inputRek.value.trim();
      const idJenis = Number(selJenis.value);
      const beratGram = Utils.kgInputToGram(inputBerat.value);

      let valid = true;
      if (!noRekening) { Utils.setFieldError('st-rek', 'Nomor rekening nasabah wajib diisi.'); valid = false; }
      if (!idJenis) { Utils.setFieldError('st-jenis', 'Pilih jenis sampah.'); valid = false; }
      if (beratGram <= 0) { Utils.setFieldError('st-berat', 'Berat harus lebih dari 0 kg.'); valid = false; }
      if (!valid) return;

      const btn = container.querySelector('#st-submit-btn');
      btn.disabled = true;
      try {
        const res = await API.post('/api/setoran', { noRekening, idJenis, beratGram });
        Utils.toast(res.message || 'Setoran berhasil dicatat.', 'success');
        form.reset();
        await Promise.all([loadJenis(), loadTable()]);
        if (res.data) CommonUI.showReceiptModal(res.data);
      } catch (err) {
        alertBox.textContent = err.message;
        alertBox.classList.remove('hidden');
      } finally {
        btn.disabled = false;
      }
    });

    container.querySelector('#st-search').addEventListener('input', Utils.debounce((e) => {
      state.q = e.target.value.trim();
      state.page = 1;
      loadTable();
    }, 300));

    await Promise.all([loadJenis(), loadTable()]);
  }

  async function renderRiwayatSetoran(container) {
    const state = { q: '', page: 1, limit: 15 };
    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h3>Daftar Transaksi Setoran</h3>
          <div class="search-box">
            ${CommonUI.Icons.search}
            <input type="text" id="rs-search" placeholder="Cari nasabah, rekening, atau jenis...">
          </div>
        </div>
        <div id="rs-table-area"></div>
        <div id="rs-pagination"></div>
      </div>
    `;
    async function load() {
      const area = container.querySelector('#rs-table-area');
      const pgArea = container.querySelector('#rs-pagination');
      try {
        const res = await API.get(`/api/setoran?q=${encodeURIComponent(state.q)}&page=${state.page}&limit=${state.limit}`);
        const { items, total, page, limit, totalPages } = res.data;
        if (!items || items.length === 0) {
          area.innerHTML = Utils.emptyState('Belum ada transaksi setoran');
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
                  <th>Nasabah</th>
                  <th>Jenis Sampah</th>
                  <th class="num">Berat</th>
                  <th class="num">Harga/kg</th>
                  <th class="num">Nilai</th>
                  <th>Petugas</th>
                  <th>Bukti</th>
                </tr>
              </thead>
              <tbody>
                ${items.map(s => `
                  <tr>
                    <td>#${Utils.esc(s.idSetoran)}</td>
                    <td>${Utils.esc(Utils.formatTanggal(s.tanggal))}</td>
                    <td><strong>${Utils.esc(s.namaNasabah)}</strong><br><small style="color:var(--text-muted)">${Utils.esc(s.noRekening)}</small></td>
                    <td>${Utils.esc(s.namaJenis)}</td>
                    <td class="num">${Utils.formatKg(s.beratGram, 3)}</td>
                    <td class="num">${Utils.formatRupiah(s.hargaPerKg)}</td>
                    <td class="num"><strong>${Utils.formatRupiah(s.nilaiSetoran)}</strong></td>
                    <td>${Utils.esc(s.namaPetugas || '-')}</td>
                    <td><button type="button" class="btn btn-secondary btn-sm" data-print="${s.idSetoran}">${CommonUI.Icons.printer}</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
        pgArea.innerHTML = '';
        const pg = Utils.renderPagination({ total, page, limit, totalPages }, (p) => { state.page = p; load(); });
        if (pg) pgArea.appendChild(pg);
        area.querySelectorAll('[data-print]').forEach(btn => {
          btn.addEventListener('click', () => CommonUI.showReceiptModal(btn.getAttribute('data-print')));
        });
      } catch (err) {
        area.innerHTML = `<div class="card-body"><div class="alert alert-error">${Utils.esc(err.message)}</div></div>`;
      }
    }
    container.querySelector('#rs-search').addEventListener('input', Utils.debounce((e) => {
      state.q = e.target.value.trim();
      state.page = 1;
      load();
    }, 300));
    await load();
  }

  async function renderProsesPenarikan(container, readOnly = false) {
    const state = { status: readOnly ? '' : 'Menunggu', q: '', page: 1, limit: 10 };

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="tabs" style="border:none;margin:0;">
            ${[
              { val: 'Menunggu', label: 'Menunggu' },
              { val: 'Disetujui', label: 'Disetujui' },
              { val: 'Ditolak', label: 'Ditolak' },
              { val: '', label: 'Semua' }
            ].map(t => `<button type="button" class="tab-btn ${state.status === t.val ? 'active' : ''}" data-status="${t.val}">${t.label}</button>`).join('')}
          </div>
          <div class="search-box">
            ${CommonUI.Icons.search}
            <input type="text" id="pr-search" placeholder="Cari nama atau no. rekening...">
          </div>
        </div>
        <div id="pr-table-area"></div>
        <div id="pr-pagination"></div>
      </div>
    `;

    async function load() {
      const area = container.querySelector('#pr-table-area');
      const pgArea = container.querySelector('#pr-pagination');
      try {
        const res = await API.get(`/api/penarikan?status=${encodeURIComponent(state.status)}&q=${encodeURIComponent(state.q)}&page=${state.page}&limit=${state.limit}`);
        const { items, total, page, limit, totalPages } = res.data;
        if (!items || items.length === 0) {
          area.innerHTML = Utils.emptyState(
            state.status ? `Tidak ada pengajuan "${state.status}"` : 'Belum ada data penarikan'
          );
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
                  <th>Nasabah</th>
                  <th class="num">Jumlah Tarik</th>
                  <th class="num">Saldo Saat Ini</th>
                  <th>Status</th>
                  <th>Diproses</th>
                  ${!readOnly ? '<th>Aksi</th>' : ''}
                </tr>
              </thead>
              <tbody>
                ${items.map(p => `
                  <tr>
                    <td>#${Utils.esc(p.idPenarikan)}</td>
                    <td>${Utils.esc(Utils.formatTanggal(p.tanggalAjuan))}</td>
                    <td><strong>${Utils.esc(p.namaNasabah)}</strong><br><small style="color:var(--text-muted)">${Utils.esc(p.noRekening)}</small></td>
                    <td class="num"><strong>${Utils.formatRupiah(p.jumlah)}</strong></td>
                    <td class="num">${Utils.formatRupiah(p.saldoNasabah)}</td>
                    <td>${Utils.statusBadge(p.status)}</td>
                    <td>
                      ${p.tanggalProses ? `${Utils.esc(Utils.formatTanggal(p.tanggalProses))}<br><small style="color:var(--text-muted)">${Utils.esc(p.namaPetugas || '-')}</small>` : '-'}
                    </td>
                    ${!readOnly ? `
                      <td>
                        ${p.status === 'Menunggu' ? `
                          <div class="action-group">
                            <button type="button" class="btn btn-primary btn-sm" data-approve="${p.idPenarikan}">Setujui</button>
                            <button type="button" class="btn btn-outline-danger btn-sm" data-reject="${p.idPenarikan}">Tolak</button>
                          </div>
                        ` : '<span style="color:var(--text-muted);font-size:0.84rem;">Selesai</span>'}
                      </td>
                    ` : ''}
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
        pgArea.innerHTML = '';
        const pg = Utils.renderPagination({ total, page, limit, totalPages }, (p) => { state.page = p; load(); });
        if (pg) pgArea.appendChild(pg);

        if (!readOnly) {
          area.querySelectorAll('[data-approve]').forEach(btn => {
            btn.addEventListener('click', async () => {
              const id = Number(btn.getAttribute('data-approve'));
              const item = items.find(x => x.idPenarikan === id);
              const ok = await Utils.confirmModal({
                title: 'Setujui Penarikan Saldo',
                message: `Setujui penarikan sebesar <strong>${Utils.formatRupiah(item.jumlah)}</strong> untuk <strong>${Utils.esc(item.namaNasabah)}</strong>?<br><small>Saldo saat ini: ${Utils.formatRupiah(item.saldoNasabah)}.</small>`,
                confirmText: 'Ya, Setujui'
              });
              if (!ok) return;
              try {
                const actRes = await API.post(`/api/penarikan/${id}/setujui`, {});
                Utils.toast(actRes.message || 'Penarikan disetujui.', 'success');
                App.refreshBadges();
                load();
              } catch (err) {
                Utils.toast(err.message, 'error', 5000);
              }
            });
          });

          area.querySelectorAll('[data-reject]').forEach(btn => {
            btn.addEventListener('click', async () => {
              const id = Number(btn.getAttribute('data-reject'));
              const item = items.find(x => x.idPenarikan === id);
              const ok = await Utils.confirmModal({
                title: 'Tolak Penarikan Saldo',
                message: `Tolak pengajuan penarikan sebesar <strong>${Utils.formatRupiah(item.jumlah)}</strong> dari <strong>${Utils.esc(item.namaNasabah)}</strong>? Saldo nasabah tidak berubah.`,
                confirmText: 'Ya, Tolak',
                danger: true
              });
              if (!ok) return;
              try {
                const actRes = await API.post(`/api/penarikan/${id}/tolak`, {});
                Utils.toast(actRes.message || 'Penarikan ditolak.', 'success');
                App.refreshBadges();
                load();
              } catch (err) {
                Utils.toast(err.message, 'error', 5000);
              }
            });
          });
        }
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

    container.querySelector('#pr-search').addEventListener('input', Utils.debounce((e) => {
      state.q = e.target.value.trim();
      state.page = 1;
      load();
    }, 300));

    await load();
  }

  return { renderDashboard, renderSetoran, renderRiwayatSetoran, renderProsesPenarikan };
})();

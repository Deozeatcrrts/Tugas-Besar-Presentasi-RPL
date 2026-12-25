// Shared UI components & printable receipt / icons

const CommonUI = (() => {
  const Icons = {
    dashboard: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>`,
    users: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    leaf: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>`,
    deposit: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><polyline points="7 10 12 15 17 10"/><path d="M5 21h14"/></svg>`,
    withdraw: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V7"/><polyline points="7 12 12 7 17 12"/><rect x="3" y="3" width="18" height="4" rx="1"/></svg>`,
    sell: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
    report: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></svg>`,
    history: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    search: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
    printer: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>`,
    plus: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`
  };

  function buildReceiptHtml(s) {
    const e = Utils.esc;
    return `
      <div class="receipt-box">
        <div class="receipt-header">
          <h3>BANK SAMPAH HIJAU</h3>
          <p>Bukti Setoran Sampah</p>
          <p style="font-size:0.82rem;color:#55665d;">No. Transaksi: #${e(s.idSetoran)}</p>
        </div>
        <div class="receipt-row"><span>Tanggal</span><strong>${e(Utils.formatTanggal(s.tanggal))}</strong></div>
        <div class="receipt-row"><span>No. Rekening</span><strong>${e(s.noRekening)}</strong></div>
        <div class="receipt-row"><span>Nama Nasabah</span><strong>${e(s.namaNasabah || '-')}</strong></div>
        <div class="receipt-row"><span>Petugas Penerima</span><strong>${e(s.namaPetugas || '-')}</strong></div>
        <hr style="border:none;border-top:1px solid #d8e2dc;margin:10px 0;">
        <div class="receipt-row"><span>Jenis Sampah</span><strong>${e(s.namaJenis || '-')} ${s.kategori ? '(' + e(s.kategori) + ')' : ''}</strong></div>
        <div class="receipt-row"><span>Berat</span><strong>${e(Utils.formatKg(s.beratGram, 3))} (${e(s.beratGram)} gram)</strong></div>
        <div class="receipt-row"><span>Harga Satuan</span><strong>${e(Utils.formatRupiah(s.hargaPerKg))} / kg</strong></div>
        <div class="receipt-row total"><span>Total Nilai Setoran</span><span>${e(Utils.formatRupiah(s.nilaiSetoran))}</span></div>
        ${s.saldoSetelah !== undefined && s.saldoSetelah !== null ? `<div class="receipt-row"><span>Saldo Nasabah Setelah Setoran</span><strong>${e(Utils.formatRupiah(s.saldoSetelah))}</strong></div>` : ''}
        <div class="receipt-footer">
          <p>Terima kasih telah berpartisipasi menjaga kebersihan lingkungan.</p>
          <p>Simpan bukti ini sebagai tanda terima sah.</p>
        </div>
      </div>
    `;
  }

  async function showReceiptModal(idSetoranOrData) {
    let data = idSetoranOrData;
    if (typeof idSetoranOrData === 'number' || typeof idSetoranOrData === 'string') {
      try {
        const res = await API.get(`/api/setoran/${encodeURIComponent(idSetoranOrData)}`);
        data = res.data;
      } catch (err) {
        Utils.toast(err.message, 'error');
        return;
      }
    }
    const html = buildReceiptHtml(data);
    Utils.openModal({
      title: `Bukti Setoran #${data.idSetoran}`,
      bodyHtml: html,
      footerHtml: `
        <button type="button" class="btn btn-secondary" id="receipt-close">Tutup</button>
        <button type="button" class="btn btn-primary" id="receipt-print">${Icons.printer} Cetak Bukti</button>
      `,
      onMount: (overlay) => {
        overlay.querySelector('#receipt-close').addEventListener('click', Utils.closeModal);
        overlay.querySelector('#receipt-print').addEventListener('click', () => {
          Utils.printHtml(html);
        });
      }
    });
  }

  // Shared Kelola Nasabah page (used by Admin & Petugas)
  async function renderKelolaNasabah(container) {
    const state = { q: '', page: 1, limit: 10 };

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="toolbar" style="flex:1;">
            <div class="search-box">
              ${Icons.search}
              <input type="text" id="nsb-search" placeholder="Cari nama atau no. rekening..." aria-label="Cari nasabah">
            </div>
          </div>
          <button type="button" class="btn btn-primary" id="nsb-add-btn">
            ${Icons.plus} Tambah Nasabah
          </button>
        </div>
        <div id="nsb-table-area"></div>
        <div id="nsb-pagination"></div>
      </div>
    `;

    async function load() {
      const area = container.querySelector('#nsb-table-area');
      const pgArea = container.querySelector('#nsb-pagination');
      area.innerHTML = `<div class="empty-state"><p>Memuat data nasabah...</p></div>`;
      try {
        const res = await API.get(`/api/nasabah?q=${encodeURIComponent(state.q)}&page=${state.page}&limit=${state.limit}`);
        const { items, total, page, limit, totalPages } = res.data;
        if (!items || items.length === 0) {
          area.innerHTML = Utils.emptyState(
            state.q ? 'Nasabah tidak ditemukan' : 'Belum ada data nasabah',
            state.q ? 'Coba ubah kata kunci pencarian.' : 'Klik "Tambah Nasabah" untuk mendaftarkan nasabah baru.'
          );
          pgArea.innerHTML = '';
          return;
        }
        area.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>No. Rekening</th>
                  <th>Nama Lengkap</th>
                  <th>Username</th>
                  <th>Telepon</th>
                  <th>Alamat</th>
                  <th class="num">Saldo</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${items.map(n => `
                  <tr>
                    <td><code>${Utils.esc(n.noRekening)}</code></td>
                    <td><strong>${Utils.esc(n.nama)}</strong></td>
                    <td>${Utils.esc(n.username)}</td>
                    <td>${Utils.esc(n.noTelepon || '-')}</td>
                    <td>${Utils.esc(n.alamat || '-')}</td>
                    <td class="num"><strong>${Utils.formatRupiah(n.saldo)}</strong></td>
                    <td>
                      <div class="action-group">
                        <button type="button" class="btn btn-secondary btn-sm" data-edit="${Utils.esc(n.noRekening)}">Ubah</button>
                        <button type="button" class="btn btn-outline-danger btn-sm" data-del="${Utils.esc(n.noRekening)}">Hapus</button>
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `;
        pgArea.innerHTML = '';
        const pg = Utils.renderPagination({ total, page, limit, totalPages }, (p) => {
          state.page = p;
          load();
        });
        if (pg) pgArea.appendChild(pg);

        area.querySelectorAll('[data-edit]').forEach(btn => {
          btn.addEventListener('click', () => {
            const rek = btn.getAttribute('data-edit');
            const item = items.find(x => x.noRekening === rek);
            if (item) openNasabahForm(item, load);
          });
        });

        area.querySelectorAll('[data-del]').forEach(btn => {
          btn.addEventListener('click', async () => {
            const rek = btn.getAttribute('data-del');
            const item = items.find(x => x.noRekening === rek);
            const ok = await Utils.confirmModal({
              title: 'Hapus Nasabah',
              message: `Apakah Anda yakin ingin menghapus nasabah <strong>${Utils.esc(item.nama)}</strong> (${Utils.esc(rek)})?`,
              confirmText: 'Hapus',
              danger: true
            });
            if (!ok) return;
            try {
              const delRes = await API.del(`/api/nasabah/${encodeURIComponent(rek)}`);
              Utils.toast(delRes.message || 'Nasabah berhasil dihapus.', 'success');
              if (items.length === 1 && state.page > 1) state.page--;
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

    function openNasabahForm(existing, onSaved) {
      const isEdit = Boolean(existing);
      Utils.openModal({
        title: isEdit ? `Ubah Nasabah (${existing.noRekening})` : 'Tambah Nasabah Baru',
        bodyHtml: `
          <form id="nsb-form" novalidate>
            <div id="nsb-form-alert" class="alert alert-error hidden"></div>
            <div class="form-group">
              <label for="nsb-nama">Nama Lengkap <span class="required">*</span></label>
              <input type="text" id="nsb-nama" value="${Utils.esc(existing ? existing.nama : '')}" placeholder="Contoh: Budi Santoso" required>
              <span class="field-error" id="err-nsb-nama"></span>
            </div>
            <div class="form-group">
              <label for="nsb-telepon">No. Telepon</label>
              <input type="tel" id="nsb-telepon" value="${Utils.esc(existing ? existing.noTelepon : '')}" placeholder="Contoh: 081234567890">
              <span class="field-error" id="err-nsb-telepon"></span>
            </div>
            <div class="form-group">
              <label for="nsb-alamat">Alamat</label>
              <textarea id="nsb-alamat" placeholder="Alamat lengkap nasabah">${Utils.esc(existing ? existing.alamat : '')}</textarea>
              <span class="field-error" id="err-nsb-alamat"></span>
            </div>
            <div class="form-group">
              <label for="nsb-username">Username <span class="required">*</span></label>
              <input type="text" id="nsb-username" value="${Utils.esc(existing ? existing.username : '')}" placeholder="Username login unik" required>
              <span class="field-error" id="err-nsb-username"></span>
            </div>
            <div class="form-group">
              <label for="nsb-password">Password ${isEdit ? '<span class="field-hint">(kosongkan jika tidak diubah)</span>' : '<span class="required">*</span>'}</label>
              <input type="password" id="nsb-password" placeholder="${isEdit ? 'Biarkan kosong jika tidak diganti' : 'Minimal 6 karakter'}">
              <span class="field-error" id="err-nsb-password"></span>
            </div>
            ${!isEdit ? `<p class="field-hint">Nomor rekening akan dibuat secara otomatis dengan saldo awal Rp 0.</p>` : ''}
          </form>
        `,
        footerHtml: `
          <button type="button" class="btn btn-secondary" id="nsb-cancel">Batal</button>
          <button type="button" class="btn btn-primary" id="nsb-save">${isEdit ? 'Simpan Perubahan' : 'Daftarkan Nasabah'}</button>
        `,
        onMount: (overlay) => {
          overlay.querySelector('#nsb-cancel').addEventListener('click', Utils.closeModal);
          const form = overlay.querySelector('#nsb-form');
          const alertBox = overlay.querySelector('#nsb-form-alert');
          const saveBtn = overlay.querySelector('#nsb-save');

          async function submit() {
            Utils.clearFormErrors(form);
            alertBox.classList.add('hidden');
            const nama = form.querySelector('#nsb-nama').value.trim();
            const noTelepon = form.querySelector('#nsb-telepon').value.trim();
            const alamat = form.querySelector('#nsb-alamat').value.trim();
            const username = form.querySelector('#nsb-username').value.trim();
            const password = form.querySelector('#nsb-password').value;

            let valid = true;
            if (!nama) { Utils.setFieldError('nsb-nama', 'Nama wajib diisi.'); valid = false; }
            if (!username || username.length < 3) { Utils.setFieldError('nsb-username', 'Username minimal 3 karakter.'); valid = false; }
            if (!isEdit && password.length < 6) { Utils.setFieldError('nsb-password', 'Password minimal 6 karakter.'); valid = false; }
            if (isEdit && password.length > 0 && password.length < 6) { Utils.setFieldError('nsb-password', 'Password baru minimal 6 karakter.'); valid = false; }
            if (!valid) return;

            saveBtn.disabled = true;
            try {
              const payload = { nama, noTelepon, alamat, username, password };
              const res = isEdit
                ? await API.put(`/api/nasabah/${encodeURIComponent(existing.noRekening)}`, payload)
                : await API.post('/api/nasabah', payload);
              Utils.toast(res.message || 'Data nasabah berhasil disimpan.', 'success');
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

    container.querySelector('#nsb-add-btn').addEventListener('click', () => openNasabahForm(null, load));
    container.querySelector('#nsb-search').addEventListener('input', Utils.debounce((e) => {
      state.q = e.target.value.trim();
      state.page = 1;
      load();
    }, 300));

    await load();
  }

  return { Icons, buildReceiptHtml, showReceiptModal, renderKelolaNasabah };
})();

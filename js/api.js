// Firebase Realtime Database adapter replacing local /api/* REST calls

const API = (() => {
  let pendingCount = 0;
  let onSessionExpired = null;
  let syncPromise = null;

  function setSessionExpiredHandler(fn) {
    onSessionExpired = fn;
  }

  function makeError(message, status = 400) {
    const err = new Error(message);
    err.status = status;
    return err;
  }

  function ok(data = null, message = 'Berhasil') {
    return { success: true, message, data };
  }

  function todayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function currentMonthPrefix() {
    return todayISO().slice(0, 7);
  }

  function toNum(val) {
    const n = Number(val);
    return Number.isFinite(n) ? n : 0;
  }

  function calcNilai(beratGram, hargaPerKg) {
    return Math.round((toNum(beratGram) * toNum(hargaPerKg)) / 1000);
  }

  function asArray(obj) {
    if (!obj) return [];
    return Object.values(obj).filter(Boolean);
  }

  function paginate(list, pageRaw, limitRaw, allFlag = false) {
    if (allFlag) {
      return {
        items: list,
        total: list.length,
        page: 1,
        limit: list.length || 1,
        totalPages: 1
      };
    }
    const total = list.length;
    const limit = Math.max(1, toNum(limitRaw) || 10);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(Math.max(1, toNum(pageRaw) || 1), totalPages);
    const start = (page - 1) * limit;
    return {
      items: list.slice(start, start + limit),
      total,
      page,
      limit,
      totalPages
    };
  }

  function getNextNumericId(items, key) {
    return items.reduce((max, item) => Math.max(max, toNum(item[key])), 0) + 1;
  }

  function getNextNoRekening(items) {
    let maxNum = 0;
    for (const item of items) {
      const m = String(item.noRekening || '').match(/(\d+)$/);
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    }
    return `NSB${String(maxNum + 1).padStart(3, '0')}`;
  }

  async function waitForFirebase() {
    for (let i = 0; i < 100; i++) {
      if (window.firebaseAuth && window.firebaseDb && window.fbRtdb) {
        return window.fbRtdb;
      }
      await new Promise((r) => setTimeout(r, 50));
    }
    throw makeError('Firebase belum siap. Coba muat ulang halaman.', 503);
  }

  async function readNode(rtdb, path) {
    const snap = await rtdb.get(rtdb.ref(path));
    return snap.exists() ? snap.val() : null;
  }

  async function getCurrentContext(rtdb, ignoreAuthRedirect) {
    const authUser = window.firebaseAuth.currentUser;
    if (!authUser) {
      const msg = 'Sesi Anda telah berakhir. Silakan login kembali.';
      if (!ignoreAuthRedirect && typeof onSessionExpired === 'function') {
        onSessionExpired(msg);
      }
      throw makeError(msg, 401);
    }

    const profile = (await readNode(rtdb, `users/${authUser.uid}`)) || {};
    const peran = String(profile.role || profile.peran || 'NASABAH').toUpperCase();
    const fallbackUsername = (authUser.email || '').split('@')[0] || 'user';

    return {
      uid: authUser.uid,
      email: authUser.email || '',
      username: String(profile.username || fallbackUsername).trim(),
      nama: String(profile.nama || profile.username || fallbackUsername).trim(),
      peran,
      noRekening: String(profile.noRekening || '').trim()
    };
  }

  function requireRoles(ctx, allowed) {
    if (!allowed.includes(ctx.peran)) {
      throw makeError('Anda tidak memiliki izin untuk aksi ini.', 403);
    }
  }

  async function syncNasabahMap(rtdb) {
    if (syncPromise) return syncPromise;
    syncPromise = (async () => {
      const [usersRaw, nasabahRaw] = await Promise.all([
        readNode(rtdb, 'users'),
        readNode(rtdb, 'nasabah')
      ]);
      const usersObj = usersRaw || {};
      const nasabahMap = nasabahRaw ? { ...nasabahRaw } : {};
      const nasabahList = asArray(nasabahMap);

      for (const [uid, u] of Object.entries(usersObj)) {
        if (!u) continue;
        const role = String(u.role || u.peran || '').toUpperCase();
        if (role !== 'NASABAH') continue;

        const uname = String(u.username || '').trim();
        const exists = nasabahList.find(
          (n) =>
            n.uid === uid ||
            (u.noRekening && n.noRekening === u.noRekening) ||
            (uname && String(n.username || '').toLowerCase() === uname.toLowerCase())
        );

        if (!exists) {
          const rek = String(u.noRekening || getNextNoRekening(nasabahList)).trim();
          const record = {
            noRekening: rek,
            uid,
            nama: String(u.nama || uname || 'Nasabah').trim(),
            username: uname || rek.toLowerCase(),
            noTelepon: String(u.noTelepon || '').trim(),
            alamat: String(u.alamat || '').trim(),
            saldo: toNum(u.saldo),
            createdAt: Date.now()
          };
          await rtdb.set(rtdb.ref(`nasabah/${rek}`), record);
          if (!u.noRekening) {
            await rtdb.update(rtdb.ref(`users/${uid}`), { noRekening: rek });
          }
          nasabahMap[rek] = record;
          nasabahList.push(record);
        }
      }
      return nasabahMap;
    })().finally(() => {
      syncPromise = null;
    });
    return syncPromise;
  }

  async function resolveCurrentNasabah(rtdb, ctx) {
    const nasabahMap = await syncNasabahMap(rtdb);
    const list = asArray(nasabahMap);
    const found = list.find(
      (n) =>
        n.uid === ctx.uid ||
        (ctx.noRekening && n.noRekening === ctx.noRekening) ||
        String(n.username || '').toLowerCase() === ctx.username.toLowerCase()
    );
    if (found) return found;

    const rek = ctx.noRekening || getNextNoRekening(list);
    const record = {
      noRekening: rek,
      uid: ctx.uid,
      nama: ctx.nama || ctx.username,
      username: ctx.username,
      noTelepon: '',
      alamat: '',
      saldo: 0,
      createdAt: Date.now()
    };
    await rtdb.set(rtdb.ref(`nasabah/${rek}`), record);
    await rtdb.update(rtdb.ref(`users/${ctx.uid}`), {
      username: ctx.username,
      nama: ctx.nama,
      role: 'nasabah',
      noRekening: rek
    });
    return record;
  }

  async function routeRequest(rtdb, ctx, method, pathname, sp, body) {
    const today = todayISO();
    const monthPrefix = currentMonthPrefix();

    // ─── DASHBOARD ────────────────────────────────────────────────
    if (method === 'GET' && pathname === '/api/dashboard') {
      const [nasabahMap, jenisRaw, setoranRaw, penjualanRaw, penarikanRaw, pengajuanRaw] = await Promise.all([
        syncNasabahMap(rtdb),
        readNode(rtdb, 'jenis_sampah'),
        readNode(rtdb, 'setoran'),
        readNode(rtdb, 'penjualan'),
        readNode(rtdb, 'penarikan'),
        readNode(rtdb, 'pengajuan_setoran')
      ]);

      const nasabahList = asArray(nasabahMap);
      const jenisList = asArray(jenisRaw).sort((a, b) => toNum(a.idJenis) - toNum(b.idJenis));
      const setoranList = asArray(setoranRaw).sort((a, b) => toNum(b.idSetoran) - toNum(a.idSetoran));
      const penjualanList = asArray(penjualanRaw).sort((a, b) => toNum(b.idPenjualan) - toNum(a.idPenjualan));
      const penarikanList = asArray(penarikanRaw).sort((a, b) => toNum(b.idPenarikan) - toNum(a.idPenarikan));
      const pengajuanList = asArray(pengajuanRaw).sort((a, b) => toNum(b.idPengajuan) - toNum(a.idPengajuan));

      if (ctx.peran === 'ADMIN') {
        const setoranBulan = setoranList.filter((s) => String(s.tanggal || '').startsWith(monthPrefix));
        const penjualanBulan = penjualanList.filter((p) => String(p.tanggal || '').startsWith(monthPrefix));
        const penarikanMenunggu = penarikanList.filter((p) => p.status === 'Menunggu');

        return ok({
          totalNasabah: nasabahList.length,
          totalSaldoNasabah: nasabahList.reduce((sum, n) => sum + toNum(n.saldo), 0),
          totalStokGram: jenisList.reduce((sum, j) => sum + toNum(j.stokGram), 0),
          totalJenisSampah: jenisList.length,
          setoranBulanIniNilai: setoranBulan.reduce((sum, s) => sum + toNum(s.nilaiSetoran), 0),
          setoranBulanIniCount: setoranBulan.length,
          setoranBulanIniGram: setoranBulan.reduce((sum, s) => sum + toNum(s.beratGram), 0),
          penjualanBulanIniNilai: penjualanBulan.reduce((sum, p) => sum + toNum(p.totalHarga), 0),
          penjualanBulanIniGram: penjualanBulan.reduce((sum, p) => sum + toNum(p.beratGram), 0),
          penarikanMenungguCount: penarikanMenunggu.length,
          pengajuanMenungguCount: pengajuanList.filter((p) => p.status === 'Menunggu').length,
          stokList: jenisList,
          recentSetoran: setoranList.slice(0, 5)
        });
      }

      if (ctx.peran === 'PETUGAS') {
        const setoranHari = setoranList.filter((s) => s.tanggal === today);
        const penarikanMenunggu = penarikanList.filter((p) => p.status === 'Menunggu');
        const pengajuanMenunggu = pengajuanList.filter((p) => p.status === 'Menunggu');

        return ok({
          penarikanMenungguCount: penarikanMenunggu.length,
          penarikanMenungguNominal: penarikanMenunggu.reduce((sum, p) => sum + toNum(p.jumlah), 0),
          pengajuanMenungguCount: pengajuanMenunggu.length,
          pengajuanMenungguEstimasiNilai: pengajuanMenunggu.reduce((sum, p) => sum + toNum(p.estimasiNilai), 0),
          pendingPengajuan: pengajuanMenunggu.slice(0, 5),
          setoranHariIniCount: setoranHari.length,
          setoranHariIniGram: setoranHari.reduce((sum, s) => sum + toNum(s.beratGram), 0),
          setoranHariIniNilai: setoranHari.reduce((sum, s) => sum + toNum(s.nilaiSetoran), 0),
          totalNasabah: nasabahList.length,
          pendingPenarikan: penarikanMenunggu.slice(0, 5).map((p) => ({
            ...p,
            saldoNasabah: toNum(nasabahMap[p.noRekening]?.saldo)
          })),
          recentSetoran: setoranList.slice(0, 5)
        });
      }

      // NASABAH
      const myNasabah = await resolveCurrentNasabah(rtdb, ctx);
      const mySetoran = setoranList.filter((s) => s.noRekening === myNasabah.noRekening);
      const myPenarikan = penarikanList.filter((p) => p.noRekening === myNasabah.noRekening);
      const menunggu = myPenarikan.filter((p) => p.status === 'Menunggu');
      const disetujui = myPenarikan.filter((p) => p.status === 'Disetujui');
      const myPengajuan = pengajuanList.filter((p) => p.noRekening === myNasabah.noRekening);
      const pengajuanMenunggu = myPengajuan.filter((p) => p.status === 'Menunggu');

      return ok({
        saldo: toNum(myNasabah.saldo),
        noRekening: myNasabah.noRekening,
        nama: myNasabah.nama,
        alamat: myNasabah.alamat || '',
        totalSetoranNilai: mySetoran.reduce((sum, s) => sum + toNum(s.nilaiSetoran), 0),
        totalSetoranCount: mySetoran.length,
        totalSetoranGram: mySetoran.reduce((sum, s) => sum + toNum(s.beratGram), 0),
        pengajuanMenungguCount: pengajuanMenunggu.length,
        pengajuanMenungguEstimasiNilai: pengajuanMenunggu.reduce((sum, p) => sum + toNum(p.estimasiNilai), 0),
        recentPengajuan: myPengajuan.slice(0, 5),
        penarikanMenungguCount: menunggu.length,
        penarikanMenungguNominal: menunggu.reduce((sum, p) => sum + toNum(p.jumlah), 0),
        penarikanDisetujuiNilai: disetujui.reduce((sum, p) => sum + toNum(p.jumlah), 0),
        recentSetoran: mySetoran.slice(0, 5),
        recentPenarikan: myPenarikan.slice(0, 5)
      });
    }

    // ─── JENIS SAMPAH ─────────────────────────────────────────────
    if (method === 'GET' && pathname === '/api/jenis-sampah') {
      const q = (sp.get('q') || '').trim().toLowerCase();
      const allFlag = sp.get('all') === '1';
      let list = asArray(await readNode(rtdb, 'jenis_sampah'))
        .sort((a, b) => toNum(a.idJenis) - toNum(b.idJenis));

      if (q) {
        list = list.filter(
          (j) =>
            String(j.namaJenis || '').toLowerCase().includes(q) ||
            String(j.kategori || '').toLowerCase().includes(q)
        );
      }
      return ok(paginate(list, sp.get('page'), sp.get('limit'), allFlag));
    }

    if (method === 'POST' && pathname === '/api/jenis-sampah') {
      requireRoles(ctx, ['ADMIN']);
      const namaJenis = String(body?.namaJenis || '').trim();
      const kategori = String(body?.kategori || 'Lainnya').trim();
      const hargaPerKg = Math.round(toNum(body?.hargaPerKg));
      if (!namaJenis) throw makeError('Nama jenis sampah wajib diisi.');
      if (hargaPerKg <= 0) throw makeError('Harga per kg harus lebih dari 0.');

      const list = asArray(await readNode(rtdb, 'jenis_sampah'));
      const dup = list.find((j) => String(j.namaJenis || '').toLowerCase() === namaJenis.toLowerCase());
      if (dup) throw makeError(`Jenis sampah "${namaJenis}" sudah ada.`);

      const idJenis = getNextNumericId(list, 'idJenis');
      const item = { idJenis, namaJenis, kategori, hargaPerKg, stokGram: 0 };
      await rtdb.set(rtdb.ref(`jenis_sampah/${idJenis}`), item);
      return ok(item, 'Jenis sampah berhasil ditambahkan.');
    }

    const jenisMatch = pathname.match(/^\/api\/jenis-sampah\/([^/]+)$/);
    if (jenisMatch) {
      requireRoles(ctx, ['ADMIN']);
      const idJenis = toNum(decodeURIComponent(jenisMatch[1]));
      const existing = await readNode(rtdb, `jenis_sampah/${idJenis}`);
      if (!existing) throw makeError('Jenis sampah tidak ditemukan.', 404);

      if (method === 'PUT') {
        const namaJenis = String(body?.namaJenis || '').trim();
        const kategori = String(body?.kategori || existing.kategori || 'Lainnya').trim();
        const hargaPerKg = Math.round(toNum(body?.hargaPerKg));
        if (!namaJenis) throw makeError('Nama jenis sampah wajib diisi.');
        if (hargaPerKg <= 0) throw makeError('Harga per kg harus lebih dari 0.');

        const list = asArray(await readNode(rtdb, 'jenis_sampah'));
        const dup = list.find(
          (j) =>
            toNum(j.idJenis) !== idJenis &&
            String(j.namaJenis || '').toLowerCase() === namaJenis.toLowerCase()
        );
        if (dup) throw makeError(`Jenis sampah "${namaJenis}" sudah digunakan.`);

        const updated = { ...existing, idJenis, namaJenis, kategori, hargaPerKg };
        await rtdb.update(rtdb.ref(`jenis_sampah/${idJenis}`), {
          namaJenis,
          kategori,
          hargaPerKg
        });
        return ok(updated, 'Jenis sampah berhasil diperbarui.');
      }

      if (method === 'DELETE') {
        await rtdb.remove(rtdb.ref(`jenis_sampah/${idJenis}`));
        return ok(null, 'Jenis sampah berhasil dihapus.');
      }
    }

    // ─── NASABAH ──────────────────────────────────────────────────
    if (method === 'GET' && pathname === '/api/nasabah') {
      requireRoles(ctx, ['ADMIN', 'PETUGAS']);
      const q = (sp.get('q') || '').trim().toLowerCase();
      const nasabahMap = await syncNasabahMap(rtdb);
      let list = asArray(nasabahMap).sort((a, b) =>
        String(a.noRekening || '').localeCompare(String(b.noRekening || ''))
      );
      if (q) {
        list = list.filter(
          (n) =>
            String(n.nama || '').toLowerCase().includes(q) ||
            String(n.noRekening || '').toLowerCase().includes(q) ||
            String(n.username || '').toLowerCase().includes(q) ||
            String(n.noTelepon || '').toLowerCase().includes(q)
        );
      }
      return ok(paginate(list, sp.get('page'), sp.get('limit'), false));
    }

    if (method === 'POST' && pathname === '/api/nasabah') {
      requireRoles(ctx, ['ADMIN', 'PETUGAS']);
      const nama = String(body?.nama || '').trim();
      const noTelepon = String(body?.noTelepon || '').trim();
      const alamat = String(body?.alamat || '').trim();
      const username = String(body?.username || '').trim();
      const password = String(body?.password || '');

      if (!nama) throw makeError('Nama wajib diisi.');
      if (username.length < 3) throw makeError('Username minimal 3 karakter.');
      if (password.length < 6) throw makeError('Password minimal 6 karakter.');

      const [nasabahMap, usersRaw] = await Promise.all([
        syncNasabahMap(rtdb),
        readNode(rtdb, 'users')
      ]);
      const nasabahList = asArray(nasabahMap);
      const usersList = asArray(usersRaw);

      const unameLower = username.toLowerCase();
      if (
        nasabahList.some((n) => String(n.username || '').toLowerCase() === unameLower) ||
        usersList.some((u) => String(u.username || '').toLowerCase() === unameLower)
      ) {
        throw makeError(`Username "${username}" sudah digunakan.`);
      }

      if (!window.fbCreateAuthUser) {
        throw makeError('Fungsi pembuatan akun Firebase belum tersedia. Perbarui firebase-config.js.', 500);
      }

      let uid;
      try {
        uid = await window.fbCreateAuthUser(username, password);
      } catch (authErr) {
        if (authErr.code === 'auth/email-already-in-use') {
          throw makeError(`Username "${username}" sudah terdaftar di Firebase Authentication.`);
        }
        if (authErr.code === 'auth/weak-password') {
          throw makeError('Password terlalu lemah (minimal 6 karakter).');
        }
        throw makeError(authErr.message || 'Gagal membuat akun login nasabah.');
      }

      const noRekening = getNextNoRekening(nasabahList);
      const item = {
        noRekening,
        uid,
        nama,
        username,
        noTelepon,
        alamat,
        saldo: 0,
        createdAt: Date.now()
      };

      await Promise.all([
        rtdb.set(rtdb.ref(`nasabah/${noRekening}`), item),
        rtdb.set(rtdb.ref(`users/${uid}`), {
          username,
          nama,
          role: 'nasabah',
          peran: 'NASABAH',
          noRekening
        })
      ]);

      return ok(item, `Nasabah ${nama} berhasil didaftarkan (${noRekening}).`);
    }

    const nasabahMatch = pathname.match(/^\/api\/nasabah\/([^/]+)$/);
    if (nasabahMatch) {
      requireRoles(ctx, ['ADMIN', 'PETUGAS']);
      const rek = decodeURIComponent(nasabahMatch[1]);
      const existing = await readNode(rtdb, `nasabah/${rek}`);
      if (!existing) throw makeError('Data nasabah tidak ditemukan.', 404);

      if (method === 'PUT') {
        const nama = String(body?.nama || '').trim();
        const noTelepon = String(body?.noTelepon || '').trim();
        const alamat = String(body?.alamat || '').trim();
        const username = String(body?.username || '').trim();
        const password = String(body?.password || '');

        if (!nama) throw makeError('Nama wajib diisi.');
        if (username.length < 3) throw makeError('Username minimal 3 karakter.');

        const nasabahList = asArray(await readNode(rtdb, 'nasabah'));
        const dup = nasabahList.find(
          (n) =>
            n.noRekening !== rek &&
            String(n.username || '').toLowerCase() === username.toLowerCase()
        );
        if (dup) throw makeError(`Username "${username}" sudah digunakan nasabah lain.`);

        const updates = { nama, noTelepon, alamat, username };
        await rtdb.update(rtdb.ref(`nasabah/${rek}`), updates);
        if (existing.uid) {
          await rtdb.update(rtdb.ref(`users/${existing.uid}`), { nama, username });
        }

        const notes = [];
        if (password.length > 0) {
          notes.push('penggantian password akun lain perlu dilakukan di Firebase Console');
        }
        if (username.toLowerCase() !== String(existing.username || '').toLowerCase()) {
          notes.push('email login Firebase Auth tetap memakai username awal');
        }
        const message = notes.length
          ? `Data nasabah diperbarui (catatan: ${notes.join('; ')}).`
          : 'Data nasabah berhasil diperbarui.';

        return ok({ ...existing, ...updates }, message);
      }

      if (method === 'DELETE') {
        await rtdb.remove(rtdb.ref(`nasabah/${rek}`));
        if (existing.uid) {
          await rtdb.remove(rtdb.ref(`users/${existing.uid}`));
        }
        return ok(null, 'Nasabah berhasil dihapus.');
      }
    }

    // ─── SETORAN ──────────────────────────────────────────────────
    if (method === 'GET' && pathname === '/api/setoran') {
      requireRoles(ctx, ['ADMIN', 'PETUGAS']);
      const q = (sp.get('q') || '').trim().toLowerCase();
      let list = asArray(await readNode(rtdb, 'setoran'))
        .sort((a, b) => toNum(b.idSetoran) - toNum(a.idSetoran));

      if (q) {
        list = list.filter(
          (s) =>
            String(s.namaNasabah || '').toLowerCase().includes(q) ||
            String(s.noRekening || '').toLowerCase().includes(q) ||
            String(s.namaJenis || '').toLowerCase().includes(q) ||
            String(s.namaPetugas || '').toLowerCase().includes(q) ||
            String(s.idSetoran || '').includes(q)
        );
      }
      return ok(paginate(list, sp.get('page'), sp.get('limit'), false));
    }

    const setoranDetailMatch = pathname.match(/^\/api\/setoran\/([^/]+)$/);
    if (method === 'GET' && setoranDetailMatch) {
      const id = toNum(decodeURIComponent(setoranDetailMatch[1]));
      const item = await readNode(rtdb, `setoran/${id}`);
      if (!item) throw makeError('Transaksi setoran tidak ditemukan.', 404);
      if (ctx.peran === 'NASABAH') {
        const myNasabah = await resolveCurrentNasabah(rtdb, ctx);
        if (item.noRekening !== myNasabah.noRekening) {
          throw makeError('Anda tidak berhak melihat bukti setoran ini.', 403);
        }
      }
      return ok(item);
    }

    if (method === 'POST' && pathname === '/api/setoran') {
      requireRoles(ctx, ['PETUGAS', 'ADMIN']);
      const noRekening = String(body?.noRekening || '').trim();
      const idJenis = toNum(body?.idJenis);
      const beratGram = Math.round(toNum(body?.beratGram));

      if (!noRekening) throw makeError('Nomor rekening nasabah wajib diisi.');
      if (idJenis <= 0) throw makeError('Pilih jenis sampah.');
      if (beratGram <= 0) throw makeError('Berat harus lebih dari 0 kg.');

      const [nasabah, jenis, setoranRaw] = await Promise.all([
        readNode(rtdb, `nasabah/${noRekening}`),
        readNode(rtdb, `jenis_sampah/${idJenis}`),
        readNode(rtdb, 'setoran')
      ]);

      if (!nasabah) throw makeError(`Nasabah dengan no. rekening "${noRekening}" tidak ditemukan.`, 404);
      if (!jenis) throw makeError('Jenis sampah tidak ditemukan.', 404);

      const hargaPerKg = Math.round(toNum(jenis.hargaPerKg));
      const nilaiSetoran = calcNilai(beratGram, hargaPerKg);
      const saldoSetelah = toNum(nasabah.saldo) + nilaiSetoran;
      const stokSetelah = toNum(jenis.stokGram) + beratGram;
      const idSetoran = getNextNumericId(asArray(setoranRaw), 'idSetoran');

      const record = {
        idSetoran,
        tanggal: today,
        createdAt: Date.now(),
        noRekening,
        namaNasabah: nasabah.nama,
        idJenis,
        namaJenis: jenis.namaJenis,
        kategori: jenis.kategori || '',
        beratGram,
        hargaPerKg,
        nilaiSetoran,
        saldoSetelah,
        namaPetugas: ctx.nama || ctx.username
      };

      await Promise.all([
        rtdb.set(rtdb.ref(`setoran/${idSetoran}`), record),
        rtdb.update(rtdb.ref(`nasabah/${noRekening}`), { saldo: saldoSetelah }),
        rtdb.update(rtdb.ref(`jenis_sampah/${idJenis}`), { stokGram: stokSetelah })
      ]);

      return ok(record, `Setoran #${idSetoran} berhasil dicatat.`);
    }

    // ─── PENJUALAN ────────────────────────────────────────────────
    if (method === 'GET' && pathname === '/api/penjualan') {
      requireRoles(ctx, ['ADMIN']);
      const q = (sp.get('q') || '').trim().toLowerCase();
      let list = asArray(await readNode(rtdb, 'penjualan'))
        .sort((a, b) => toNum(b.idPenjualan) - toNum(a.idPenjualan));

      if (q) {
        list = list.filter(
          (p) =>
            String(p.namaPengepul || '').toLowerCase().includes(q) ||
            String(p.namaJenis || '').toLowerCase().includes(q) ||
            String(p.namaAdmin || '').toLowerCase().includes(q)
        );
      }
      return ok(paginate(list, sp.get('page'), sp.get('limit'), false));
    }

    if (method === 'POST' && pathname === '/api/penjualan') {
      requireRoles(ctx, ['ADMIN']);
      const idJenis = toNum(body?.idJenis);
      const beratGram = Math.round(toNum(body?.beratGram));
      const namaPengepul = String(body?.namaPengepul || '').trim();
      const hargaJual = Math.round(toNum(body?.hargaJual));

      if (idJenis <= 0) throw makeError('Pilih jenis sampah.');
      if (beratGram <= 0) throw makeError('Berat harus lebih dari 0 kg.');
      if (!namaPengepul) throw makeError('Nama pengepul wajib diisi.');
      if (hargaJual <= 0) throw makeError('Harga jual harus lebih dari 0.');

      const [jenis, penjualanRaw] = await Promise.all([
        readNode(rtdb, `jenis_sampah/${idJenis}`),
        readNode(rtdb, 'penjualan')
      ]);

      if (!jenis) throw makeError('Jenis sampah tidak ditemukan.', 404);
      const currentStok = toNum(jenis.stokGram);
      if (beratGram > currentStok) {
        throw makeError(`Stok tidak mencukupi. Stok tersedia: ${(currentStok / 1000).toFixed(3)} kg.`);
      }

      const totalHarga = calcNilai(beratGram, hargaJual);
      const stokSetelah = currentStok - beratGram;
      const idPenjualan = getNextNumericId(asArray(penjualanRaw), 'idPenjualan');

      const record = {
        idPenjualan,
        tanggal: today,
        createdAt: Date.now(),
        idJenis,
        namaJenis: jenis.namaJenis,
        namaPengepul,
        beratGram,
        hargaJual,
        totalHarga,
        namaAdmin: ctx.nama || ctx.username
      };

      await Promise.all([
        rtdb.set(rtdb.ref(`penjualan/${idPenjualan}`), record),
        rtdb.update(rtdb.ref(`jenis_sampah/${idJenis}`), { stokGram: stokSetelah })
      ]);

      return ok(record, `Penjualan #${idPenjualan} berhasil disimpan.`);
    }

    // ─── PENARIKAN ────────────────────────────────────────────────
    if (method === 'GET' && pathname === '/api/penarikan') {
      requireRoles(ctx, ['ADMIN', 'PETUGAS']);
      const statusFilter = (sp.get('status') || '').trim();
      const q = (sp.get('q') || '').trim().toLowerCase();

      const [nasabahMap, penarikanRaw] = await Promise.all([
        syncNasabahMap(rtdb),
        readNode(rtdb, 'penarikan')
      ]);

      let list = asArray(penarikanRaw)
        .sort((a, b) => toNum(b.idPenarikan) - toNum(a.idPenarikan))
        .map((p) => ({
          ...p,
          saldoNasabah: toNum(nasabahMap[p.noRekening]?.saldo)
        }));

      if (statusFilter) {
        list = list.filter((p) => p.status === statusFilter);
      }
      if (q) {
        list = list.filter(
          (p) =>
            String(p.namaNasabah || '').toLowerCase().includes(q) ||
            String(p.noRekening || '').toLowerCase().includes(q) ||
            String(p.idPenarikan || '').includes(q)
        );
      }
      return ok(paginate(list, sp.get('page'), sp.get('limit'), false));
    }

    if (method === 'POST' && pathname === '/api/penarikan') {
      requireRoles(ctx, ['NASABAH']);
      const jumlah = Math.round(toNum(body?.jumlah));
      if (jumlah <= 0) throw makeError('Jumlah penarikan harus lebih dari Rp 0.');

      const myNasabah = await resolveCurrentNasabah(rtdb, ctx);
      if (jumlah > toNum(myNasabah.saldo)) {
        throw makeError(`Saldo tidak mencukupi. Saldo Anda saat ini: Rp ${toNum(myNasabah.saldo).toLocaleString('id-ID')}.`);
      }

      const list = asArray(await readNode(rtdb, 'penarikan'));
      const idPenarikan = getNextNumericId(list, 'idPenarikan');

      const record = {
        idPenarikan,
        noRekening: myNasabah.noRekening,
        namaNasabah: myNasabah.nama,
        jumlah,
        status: 'Menunggu',
        tanggalAjuan: today,
        createdAt: Date.now(),
        tanggalProses: null,
        namaPetugas: null
      };

      await rtdb.set(rtdb.ref(`penarikan/${idPenarikan}`), record);
      return ok(record, `Pengajuan penarikan #${idPenarikan} berhasil dikirim.`);
    }

    const penarikanActionMatch = pathname.match(/^\/api\/penarikan\/([^/]+)\/(setujui|tolak)$/);
    if (method === 'POST' && penarikanActionMatch) {
      requireRoles(ctx, ['PETUGAS', 'ADMIN']);
      const id = toNum(decodeURIComponent(penarikanActionMatch[1]));
      const action = penarikanActionMatch[2];

      const p = await readNode(rtdb, `penarikan/${id}`);
      if (!p) throw makeError('Data pengajuan penarikan tidak ditemukan.', 404);
      if (p.status !== 'Menunggu') {
        throw makeError(`Pengajuan ini sudah diproses dengan status "${p.status}".`);
      }

      if (action === 'setujui') {
        const nasabah = await readNode(rtdb, `nasabah/${p.noRekening}`);
        if (!nasabah) throw makeError('Data nasabah tidak ditemukan.', 404);

        const saldoSaatIni = toNum(nasabah.saldo);
        const jumlah = toNum(p.jumlah);
        if (jumlah > saldoSaatIni) {
          throw makeError(`Saldo nasabah tidak mencukupi (saldo saat ini Rp ${saldoSaatIni.toLocaleString('id-ID')}).`);
        }

        const updated = {
          status: 'Disetujui',
          tanggalProses: today,
          namaPetugas: ctx.nama || ctx.username
        };
        await Promise.all([
          rtdb.update(rtdb.ref(`nasabah/${p.noRekening}`), { saldo: saldoSaatIni - jumlah }),
          rtdb.update(rtdb.ref(`penarikan/${id}`), updated)
        ]);
        return ok({ ...p, ...updated }, 'Penarikan disetujui dan saldo nasabah telah dikurangi.');
      }

      const updated = {
        status: 'Ditolak',
        tanggalProses: today,
        namaPetugas: ctx.nama || ctx.username
      };
      await rtdb.update(rtdb.ref(`penarikan/${id}`), updated);
      return ok({ ...p, ...updated }, 'Pengajuan penarikan ditolak. Saldo nasabah tidak berubah.');
    }

    // ─── PENGAJUAN JUAL SAMPAH (NASABAH) ──────────────────────────
    if (method === 'GET' && pathname === '/api/pengajuan-setoran') {
      requireRoles(ctx, ['ADMIN', 'PETUGAS', 'NASABAH']);
      const statusFilter = (sp.get('status') || '').trim();
      const q = (sp.get('q') || '').trim().toLowerCase();

      let list = asArray(await readNode(rtdb, 'pengajuan_setoran'))
        .sort((a, b) => toNum(b.idPengajuan) - toNum(a.idPengajuan));

      if (ctx.peran === 'NASABAH') {
        const myNasabah = await resolveCurrentNasabah(rtdb, ctx);
        list = list.filter((p) => p.noRekening === myNasabah.noRekening);
      }
      if (statusFilter) {
        list = list.filter((p) => p.status === statusFilter);
      }
      if (q) {
        list = list.filter(
          (p) =>
            String(p.namaNasabah || '').toLowerCase().includes(q) ||
            String(p.noRekening || '').toLowerCase().includes(q) ||
            String(p.namaJenis || '').toLowerCase().includes(q) ||
            String(p.metode || '').toLowerCase().includes(q) ||
            String(p.idPengajuan || '').includes(q)
        );
      }
      return ok(paginate(list, sp.get('page'), sp.get('limit'), false));
    }

    if (method === 'POST' && pathname === '/api/pengajuan-setoran') {
      requireRoles(ctx, ['NASABAH']);
      const idJenis = toNum(body?.idJenis);
      const estimasiBeratGram = Math.round(toNum(body?.estimasiBeratGram));
      const metode = body?.metode === 'Jemput' ? 'Jemput' : 'Antar';
      const catatan = String(body?.catatan || '').trim();

      if (idJenis <= 0) throw makeError('Pilih jenis sampah terlebih dahulu.');
      if (estimasiBeratGram <= 0) throw makeError('Perkiraan berat harus lebih dari 0 kg.');

      const myNasabah = await resolveCurrentNasabah(rtdb, ctx);
      const alamat = metode === 'Jemput'
        ? String(body?.alamat || myNasabah.alamat || '').trim()
        : '';
      if (metode === 'Jemput' && !alamat) {
        throw makeError('Alamat penjemputan wajib diisi untuk metode Minta Dijemput.');
      }

      const [jenis, pengajuanRaw] = await Promise.all([
        readNode(rtdb, `jenis_sampah/${idJenis}`),
        readNode(rtdb, 'pengajuan_setoran')
      ]);
      if (!jenis) throw makeError('Jenis sampah tidak ditemukan.', 404);

      const hargaPerKgEstimasi = Math.round(toNum(jenis.hargaPerKg));
      const estimasiNilai = calcNilai(estimasiBeratGram, hargaPerKgEstimasi);
      const idPengajuan = getNextNumericId(asArray(pengajuanRaw), 'idPengajuan');

      const record = {
        idPengajuan,
        tanggalAjuan: today,
        createdAt: Date.now(),
        noRekening: myNasabah.noRekening,
        namaNasabah: myNasabah.nama,
        idJenis,
        namaJenis: jenis.namaJenis,
        kategori: jenis.kategori || '',
        hargaPerKgEstimasi,
        estimasiBeratGram,
        estimasiNilai,
        metode,
        alamat,
        catatan,
        status: 'Menunggu',
        beratAktualGram: null,
        hargaPerKgAktual: null,
        nilaiAkhir: null,
        idSetoran: null,
        tanggalProses: null,
        namaPetugas: null,
        catatanPetugas: ''
      };

      await rtdb.set(rtdb.ref(`pengajuan_setoran/${idPengajuan}`), record);
      return ok(record, `Pengajuan jual sampah #${idPengajuan} berhasil dikirim.`);
    }

    const pengajuanDelMatch = pathname.match(/^\/api\/pengajuan-setoran\/([^/]+)$/);
    if (method === 'DELETE' && pengajuanDelMatch) {
      requireRoles(ctx, ['NASABAH']);
      const id = toNum(decodeURIComponent(pengajuanDelMatch[1]));
      const p = await readNode(rtdb, `pengajuan_setoran/${id}`);
      if (!p) throw makeError('Pengajuan tidak ditemukan.', 404);

      const myNasabah = await resolveCurrentNasabah(rtdb, ctx);
      if (p.noRekening !== myNasabah.noRekening) {
        throw makeError('Anda tidak berhak membatalkan pengajuan ini.', 403);
      }
      if (p.status !== 'Menunggu') {
        throw makeError(`Pengajuan sudah berstatus "${p.status}" dan tidak dapat dibatalkan.`);
      }
      await rtdb.remove(rtdb.ref(`pengajuan_setoran/${id}`));
      return ok(null, `Pengajuan #${id} berhasil dibatalkan.`);
    }

    const pengajuanActionMatch = pathname.match(/^\/api\/pengajuan-setoran\/([^/]+)\/(setujui|tolak)$/);
    if (method === 'POST' && pengajuanActionMatch) {
      requireRoles(ctx, ['PETUGAS', 'ADMIN']);
      const id = toNum(decodeURIComponent(pengajuanActionMatch[1]));
      const action = pengajuanActionMatch[2];
      const catatanPetugas = String(body?.catatanPetugas || '').trim();

      const p = await readNode(rtdb, `pengajuan_setoran/${id}`);
      if (!p) throw makeError('Data pengajuan jual sampah tidak ditemukan.', 404);
      if (p.status !== 'Menunggu') {
        throw makeError(`Pengajuan ini sudah diproses dengan status "${p.status}".`);
      }

      if (action === 'setujui') {
        const beratAktualGram = Math.round(toNum(body?.beratGram) || toNum(p.estimasiBeratGram));
        if (beratAktualGram <= 0) throw makeError('Berat aktual harus lebih dari 0 kg.');

        const [nasabah, jenis, setoranRaw] = await Promise.all([
          readNode(rtdb, `nasabah/${p.noRekening}`),
          readNode(rtdb, `jenis_sampah/${p.idJenis}`),
          readNode(rtdb, 'setoran')
        ]);
        if (!nasabah) throw makeError('Data nasabah tidak ditemukan.', 404);
        if (!jenis) throw makeError('Jenis sampah tidak ditemukan.', 404);

        const hargaPerKg = Math.round(toNum(jenis.hargaPerKg));
        const nilaiSetoran = calcNilai(beratAktualGram, hargaPerKg);
        const saldoSetelah = toNum(nasabah.saldo) + nilaiSetoran;
        const stokSetelah = toNum(jenis.stokGram) + beratAktualGram;
        const idSetoran = getNextNumericId(asArray(setoranRaw), 'idSetoran');

        const setoranRecord = {
          idSetoran,
          tanggal: today,
          createdAt: Date.now(),
          noRekening: p.noRekening,
          namaNasabah: nasabah.nama,
          idJenis: p.idJenis,
          namaJenis: jenis.namaJenis,
          kategori: jenis.kategori || '',
          beratGram: beratAktualGram,
          hargaPerKg,
          nilaiSetoran,
          saldoSetelah,
          namaPetugas: ctx.nama || ctx.username
        };

        const updatedPengajuan = {
          status: 'Disetujui',
          beratAktualGram,
          hargaPerKgAktual: hargaPerKg,
          nilaiAkhir: nilaiSetoran,
          idSetoran,
          tanggalProses: today,
          namaPetugas: ctx.nama || ctx.username,
          catatanPetugas
        };

        await Promise.all([
          rtdb.set(rtdb.ref(`setoran/${idSetoran}`), setoranRecord),
          rtdb.update(rtdb.ref(`nasabah/${p.noRekening}`), { saldo: saldoSetelah }),
          rtdb.update(rtdb.ref(`jenis_sampah/${p.idJenis}`), { stokGram: stokSetelah }),
          rtdb.update(rtdb.ref(`pengajuan_setoran/${id}`), updatedPengajuan)
        ]);

        return ok(
          { pengajuan: { ...p, ...updatedPengajuan }, setoran: setoranRecord },
          `Pengajuan #${id} diverifikasi. Saldo nasabah bertambah & bukti setoran #${idSetoran} dibuat.`
        );
      }

      const updated = {
        status: 'Ditolak',
        tanggalProses: today,
        namaPetugas: ctx.nama || ctx.username,
        catatanPetugas
      };
      await rtdb.update(rtdb.ref(`pengajuan_setoran/${id}`), updated);
      return ok({ ...p, ...updated }, `Pengajuan #${id} ditolak. Saldo dan stok tidak berubah.`);
    }

    // ─── RIWAYAT NASABAH ──────────────────────────────────────────
    if (method === 'GET' && pathname === '/api/riwayat') {
      requireRoles(ctx, ['NASABAH']);
      const myNasabah = await resolveCurrentNasabah(rtdb, ctx);
      const [setoranRaw, penarikanRaw, pengajuanRaw] = await Promise.all([
        readNode(rtdb, 'setoran'),
        readNode(rtdb, 'penarikan'),
        readNode(rtdb, 'pengajuan_setoran')
      ]);

      const mySetoran = asArray(setoranRaw)
        .filter((s) => s.noRekening === myNasabah.noRekening)
        .sort((a, b) => toNum(b.idSetoran) - toNum(a.idSetoran));

      const myPenarikan = asArray(penarikanRaw)
        .filter((p) => p.noRekening === myNasabah.noRekening)
        .sort((a, b) => toNum(b.idPenarikan) - toNum(a.idPenarikan));

      const myPengajuan = asArray(pengajuanRaw)
        .filter((p) => p.noRekening === myNasabah.noRekening)
        .sort((a, b) => toNum(b.idPengajuan) - toNum(a.idPengajuan));

      const page = sp.get('page');
      const limit = sp.get('limit');

      return ok({
        nasabah: {
          noRekening: myNasabah.noRekening,
          nama: myNasabah.nama,
          saldo: toNum(myNasabah.saldo)
        },
        setoran: paginate(mySetoran, page, limit, false),
        penarikan: paginate(myPenarikan, page, limit, false),
        pengajuan: paginate(myPengajuan, page, limit, false)
      });
    }

    // ─── LAPORAN ──────────────────────────────────────────────────
    if (method === 'GET' && pathname === '/api/laporan') {
      requireRoles(ctx, ['ADMIN']);
      const from = sp.get('from') || `${monthPrefix}-01`;
      const to = sp.get('to') || today;

      const [jenisRaw, setoranRaw, penjualanRaw, penarikanRaw, pengajuanRaw] = await Promise.all([
        readNode(rtdb, 'jenis_sampah'),
        readNode(rtdb, 'setoran'),
        readNode(rtdb, 'penjualan'),
        readNode(rtdb, 'penarikan'),
        readNode(rtdb, 'pengajuan_setoran')
      ]);

      const jenisList = asArray(jenisRaw).sort((a, b) => toNum(a.idJenis) - toNum(b.idJenis));
      const setoranInRange = asArray(setoranRaw).filter((s) => s.tanggal >= from && s.tanggal <= to);
      const penjualanInRange = asArray(penjualanRaw).filter((p) => p.tanggal >= from && p.tanggal <= to);
      const penarikanInRange = asArray(penarikanRaw).filter(
        (p) => p.tanggalAjuan >= from && p.tanggalAjuan <= to
      );
      const pengajuanInRange = asArray(pengajuanRaw).filter(
        (p) => p.tanggalAjuan >= from && p.tanggalAjuan <= to
      );

      const setoranByJenis = new Map();
      for (const s of setoranInRange) {
        const key = s.idJenis;
        const curr = setoranByJenis.get(key) || {
          idJenis: s.idJenis,
          namaJenis: s.namaJenis,
          kategori: s.kategori || '-',
          jumlahTransaksi: 0,
          totalBeratGram: 0,
          totalNilai: 0
        };
        curr.jumlahTransaksi += 1;
        curr.totalBeratGram += toNum(s.beratGram);
        curr.totalNilai += toNum(s.nilaiSetoran);
        setoranByJenis.set(key, curr);
      }

      const penjualanByJenis = new Map();
      for (const p of penjualanInRange) {
        const key = p.idJenis;
        const curr = penjualanByJenis.get(key) || {
          idJenis: p.idJenis,
          namaJenis: p.namaJenis,
          jumlahTransaksi: 0,
          totalBeratGram: 0,
          totalNilai: 0
        };
        curr.jumlahTransaksi += 1;
        curr.totalBeratGram += toNum(p.beratGram);
        curr.totalNilai += toNum(p.totalHarga);
        penjualanByJenis.set(key, curr);
      }

      const groupStatus = (status) => {
        const items = penarikanInRange.filter((p) => p.status === status);
        return {
          jumlah: items.length,
          total: items.reduce((sum, p) => sum + toNum(p.jumlah), 0)
        };
      };

      const groupPengajuan = (status) => {
        const items = pengajuanInRange.filter((p) => p.status === status);
        return {
          jumlah: items.length,
          total: items.reduce((sum, p) => sum + toNum(status === 'Disetujui' ? p.nilaiAkhir : p.estimasiNilai), 0)
        };
      };

      const hasData =
        setoranInRange.length > 0 ||
        penjualanInRange.length > 0 ||
        penarikanInRange.length > 0 ||
        pengajuanInRange.length > 0;

      return ok({
        periode: { from, to },
        hasData,
        setoran: {
          totalNilai: setoranInRange.reduce((sum, s) => sum + toNum(s.nilaiSetoran), 0),
          jumlahTransaksi: setoranInRange.length,
          totalBeratGram: setoranInRange.reduce((sum, s) => sum + toNum(s.beratGram), 0),
          perJenis: Array.from(setoranByJenis.values())
        },
        penjualan: {
          totalNilai: penjualanInRange.reduce((sum, p) => sum + toNum(p.totalHarga), 0),
          jumlahTransaksi: penjualanInRange.length,
          totalBeratGram: penjualanInRange.reduce((sum, p) => sum + toNum(p.beratGram), 0),
          perJenis: Array.from(penjualanByJenis.values())
        },
        penarikan: {
          disetujui: groupStatus('Disetujui'),
          menunggu: groupStatus('Menunggu'),
          ditolak: groupStatus('Ditolak')
        },
        pengajuanSetoran: {
          disetujui: groupPengajuan('Disetujui'),
          menunggu: groupPengajuan('Menunggu'),
          ditolak: groupPengajuan('Ditolak')
        },
        stokSaatIni: jenisList
      });
    }

    throw makeError(`Endpoint tidak ditemukan: ${method} ${pathname}`, 404);
  }

  async function request(method, path, body = null, opts = {}) {
    const showLoading = opts.loading !== false;
    if (showLoading) {
      pendingCount++;
      Utils.setLoading(true);
    }

    try {
      const rtdb = await waitForFirebase();
      const url = new URL(path, window.location.origin);
      const ctx = await getCurrentContext(rtdb, Boolean(opts.ignoreAuthRedirect));
      return await routeRequest(rtdb, ctx, method, url.pathname, url.searchParams, body);
    } catch (err) {
      console.error('API/Firebase error:', err);
      const msg = String(err?.message || '');
      if (msg.toLowerCase().includes('permission_denied')) {
        throw makeError('Akses ke Firebase Realtime Database ditolak. Periksa tab Rules.', 403);
      }
      throw err;
    } finally {
      if (showLoading) {
        pendingCount = Math.max(0, pendingCount - 1);
        if (pendingCount === 0) Utils.setLoading(false);
      }
    }
  }

  return {
    setSessionExpiredHandler,
    get: (path, opts) => request('GET', path, null, opts),
    post: (path, body, opts) => request('POST', path, body, opts),
    put: (path, body, opts) => request('PUT', path, body, opts),
    del: (path, opts) => request('DELETE', path, null, opts)
  };
})();

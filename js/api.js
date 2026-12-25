// REST API client using fetch (cookies automatically included)

const API = (() => {
  let pendingCount = 0;
  let onSessionExpired = null;

  function setSessionExpiredHandler(fn) {
    onSessionExpired = fn;
  }

  async function request(method, path, body = null, opts = {}) {
    const showLoading = opts.loading !== false;
    if (showLoading) {
      pendingCount++;
      Utils.setLoading(true);
    }

    const fetchOpts = {
      method,
      credentials: 'same-origin',
      headers: {
        'Accept': 'application/json'
      }
    };

    if (body !== null && method !== 'GET') {
      fetchOpts.headers['Content-Type'] = 'application/json';
      fetchOpts.body = JSON.stringify(body);
    }

    try {
      const res = await fetch(path, fetchOpts);
      let json = null;
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        json = await res.json();
      } else {
        const text = await res.text();
        json = { success: res.ok, message: text || res.statusText, data: null };
      }

      if (res.status === 401 && !opts.ignoreAuthRedirect) {
        if (typeof onSessionExpired === 'function') {
          onSessionExpired(json.message || 'Sesi Anda telah berakhir. Silakan login kembali.');
        }
      }

      if (!res.ok || !json.success) {
        const err = new Error(json.message || `Permintaan gagal (HTTP ${res.status})`);
        err.status = res.status;
        err.data = json.data;
        throw err;
      }

      return json;
    } catch (err) {
      if (err.name === 'TypeError' && !err.status) {
        const netErr = new Error('Tidak dapat terhubung ke server. Periksa koneksi Anda.');
        netErr.status = 0;
        throw netErr;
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

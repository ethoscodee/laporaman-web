/**
 * core.js — Mesin kecepatan frontend LaporAman (GAS Scale Turbo 2 §4.1–§4.6).
 * Mencakup: API client (POST text/plain, retry baca/SERVER_BUSY, _sesudah, hangatkan),
 * Lapisan Data (SWR 30 dtk, dedupe in-flight, epoch tulis, batcher per tik <=10, prefetch,
 * sessionStorage per user), Sesi + F5 0-ms boot, Router instan (skeleton tunda 90ms, seq guard,
 * segarkanDiam tanpa kedip, memuat-ulang meredup, HST state), dan UI utilitas.
 */
(function (w) {
  'use strict';

  var CFG = w.CONFIG || {};
  var BACA = {};
  var HST = {};

  function aksiBaca(daftar) {
    daftar.split(/\s+/).forEach(function (a) { if (a) BACA[a] = 1; });
  }

  aksiBaca(
    'public.config report.track report.receiptPdf report.evidencePelapor ' +
    'auth.boot notif.inapp dash.data laporan.list laporan.detail ' +
    'admin.list settings.get audit.list migrasi.pindai'
  );

  function debounce(fn, ms) {
    var t;
    return function () {
      var a = arguments, s = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(s, a); }, ms);
    };
  }

  function jeda(ms) {
    return new Promise(function (ok) { setTimeout(ok, ms); });
  }

  function hashData(d) {
    var s = JSON.stringify(d);
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return h;
  }

  function ApiError(code, message, fields) {
    this.code = code || 'SERVER';
    this.message = message || 'Terjadi kesalahan.';
    this.fields = fields || null;
  }
  ApiError.prototype = Object.create(Error.prototype);

  function isModeDemo() {
    if (CFG.USE_MOCK === true) return true;
    var u = String(CFG.GAS_API_URL || '').trim();
    return !u || u.indexOf('TEMPEL_URL') === 0 || !/^https?:\/\//.test(u);
  }

  // ============================================
  // BILAH PROGRES MUAT ATAS (Hanya untuk panggilan terlihat)
  // ============================================
  var Muat = {
    n: 0,
    el: function () { return document.getElementById('muat-bar'); },
    mulai: function () {
      this.n++;
      var e = this.el();
      if (e) { e.classList.add('aktif'); e.style.width = '68%'; }
    },
    selesai: function () {
      this.n = Math.max(0, this.n - 1);
      if (this.n === 0) {
        var e = this.el();
        if (e) {
          e.style.width = '100%';
          setTimeout(function () { e.classList.remove('aktif'); e.style.width = '0%'; }, 220);
        }
      }
    }
  };

  // ============================================
  // KLIEN API (POST text/plain — TANPA CORS PREFLIGHT)
  // ============================================
  var _demoSiap = null;
  function pastikanDemo() {
    if (_demoSiap) return _demoSiap;
    _demoSiap = new Promise(function (ok, gagal) {
      if (w.DemoServer) return ok(w.DemoServer);
      var s1 = document.createElement('script');
      s1.src = 'js/logika-inti.js?v=' + (CFG.APP_VERSION || '2.0.0');
      s1.onload = function () {
        var s2 = document.createElement('script');
        s2.src = 'js/demo.js?v=' + (CFG.APP_VERSION || '2.0.0');
        s2.onload = function () { ok(w.DemoServer); };
        s2.onerror = gagal;
        document.head.appendChild(s2);
      };
      s1.onerror = gagal;
      document.head.appendChild(s1);
    });
    return _demoSiap;
  }

  var API = {
    token: '',
    putus: false,
    lastMs: 0,
    versiServer: '',
    modeDemo: isModeDemo,
    panggil: function (action, payload, o) {
      o = o || {};
      var self = this;
      var req = { action: action, token: this.token, payload: Object.assign({}, payload || {}) };
      if (o.sesudah) req.payload._sesudah = o.sesudah;
      if (!o.diam) Muat.mulai();

      return this._kirim(req, o, 0).then(function (res) {
        if (!o.diam) Muat.selesai();
        if (res.tokenBaru) { self.token = res.tokenBaru; Sesi.simpanToken(res.tokenBaru); }
        if (res.ms != null) self.lastMs = res.ms;
        if (res.v) self.versiServer = res.v;
        if (res.nq > 0 && !isModeDemo()) kurasNotif();
        if (!res.ok) {
          var er = res.error || {};
          if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.berakhir(er.message);
          throw new ApiError(er.code, er.message, er.fields);
        }
        if (!BACA[action] && action !== 'batch') {
          Data.setelahTulis(o.sesudah, res.sesudah);
        }
        return o.lengkap ? res : res.data;
      }, function (err) {
        if (!o.diam) Muat.selesai();
        throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
      });
    },
    _kirim: function (req, o, coba) {
      var self = this;
      if (isModeDemo()) {
        return pastikanDemo().then(function (srv) { return srv.handle(req); });
      }
      var ctrl = w.AbortController ? new AbortController() : null;
      var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
      var bolehUlang = !!BACA[req.action] || req.action === 'batch';

      return fetch(CFG.GAS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // WAJIB text/plain: nol preflight OPTIONS
        body: JSON.stringify(req),
        redirect: 'follow',
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (r) {
        clearTimeout(batas);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      }).then(function (t) {
        try { return JSON.parse(t); }
        catch (e) { throw new Error('Respons server bukan JSON. Periksa URL /exec dan izin "Siapa saja".'); }
      }).then(function (res) {
        self.putus = false;
        if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) {
          return jeda(700 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        }
        return res;
      }, function (err) {
        clearTimeout(batas);
        if (bolehUlang && coba < 2) {
          return jeda(600 * (coba + 1)).then(function () { return self._kirim(req, o, coba + 1); });
        }
        self.putus = true;
        throw new ApiError('JARINGAN', err && err.name === 'AbortError'
          ? 'Server tidak merespons (batas waktu). Silakan coba lagi.'
          : 'Tidak dapat terhubung ke server LaporAman.');
      });
    },
    hangatkan: function (lingkup) {
      if (isModeDemo()) return;
      try {
        var k = 'la_warm_' + lingkup;
        var t = +sessionStorage.getItem(k) || 0;
        if (Date.now() - t < 240000) return;
        sessionStorage.setItem(k, String(Date.now()));
        fetch(CFG.GAS_API_URL + '?w=' + encodeURIComponent(lingkup), { mode: 'no-cors' }).catch(function () { });
      } catch (e) { }
    }
  };

  var kurasNotif = debounce(function () {
    API.panggil('notif.kuras', {}, { diam: true }).catch(function () { });
  }, 600);

  // ============================================
  // LAPISAN DATA: SWR 30s + DEDUPE + EPOCH + BATCHER + PREFETCH + SESSIONSTORAGE
  // ============================================
  var Data = {
    c: {},
    inflight: {},
    epoch: 0,
    dipakai: {},
    antre: null,
    SEGAR: 30000,
    kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
    ambil: function (a, p, o) {
      o = o || {};
      var k = this.kunci(a, p);
      var e = this.c[k];
      var segar = o.ttl == null ? this.SEGAR : o.ttl;
      this.dipakai[k] = 1;
      if (e && !o.paksa && !e.tulis) {
        if (e.basi || (Date.now() - e.t > segar)) {
          this._jaringan(a, p, k, true);
        }
        return Promise.resolve(e.d);
      }
      var pl = o.paksa ? Object.assign({ _fresh: true }, p || {}) : (p || {});
      return this._jaringan(a, pl, k, false);
    },
    _jaringan: function (a, p, k, latar) {
      var self = this;
      var ep = this.epoch;
      if (this.inflight[k]) return this.inflight[k];
      var pr = this._antre(a, p, latar).then(function (d) {
        delete self.inflight[k];
        if (ep !== self.epoch && latar) return d;
        var lama = self.c[k];
        var h = hashData(d);
        self.c[k] = { d: d, t: Date.now(), h: h };
        self.simpanSesi();
        if (latar && lama && lama.h !== h && self.dipakai[k]) {
          Router.segarkanDiam();
        }
        return d;
      }, function (er) {
        delete self.inflight[k];
        if (latar) return null;
        throw er;
      });
      this.inflight[k] = pr;
      return pr;
    },
    _antre: function (a, p, diam) {
      var self = this;
      return new Promise(function (ok, gagal) {
        if (!self.antre) {
          self.antre = [];
          setTimeout(function () { self._kirimAntre(); }, 0);
        }
        self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
      });
    },
    _kirimAntre: function () {
      var q = this.antre;
      this.antre = null;
      while (q && q.length) {
        var paket = q.splice(0, 10);
        if (paket.length === 1) {
          var j = paket[0];
          API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal);
          continue;
        }
        (function (paket) {
          API.panggil(
            'batch',
            { calls: paket.map(function (item) { return { action: item.a, payload: item.p }; }) },
            { diam: paket.every(function (item) { return item.diam; }) }
          ).then(function (hasil) {
            paket.forEach(function (item, i) {
              var r = (hasil && hasil[i]) || {};
              if (r.tokenBaru) { API.token = r.tokenBaru; Sesi.simpanToken(r.tokenBaru); }
              if (r.ok) item.ok(r.data);
              else {
                if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message);
                item.gagal(new ApiError((r.error || {}).code, (r.error || {}).message));
              }
            });
          }, function (er) {
            paket.forEach(function (item) { item.gagal(er); });
          });
        })(paket);
      }
    },
    setelahTulis: function (minta, hasil) {
      this.epoch++;
      var c = this.c, self = this;
      Object.keys(c).forEach(function (k) { c[k].basi = true; c[k].tulis = true; });
      (hasil || []).forEach(function (r, i) {
        var q = minta && minta[i];
        if (r && r.ok && q) {
          var k = self.kunci(q[0], q[1]);
          self.c[k] = { d: r.data, t: Date.now(), h: hashData(r.data) };
        }
      });
      this.simpanSesi();
    },
    hapusSemua: function () {
      this.c = {};
      this.inflight = {};
      this.dipakai = {};
      this.epoch++;
      try { sessionStorage.removeItem('la_swr_' + (Sesi.uid || 'pub')); } catch (e) { }
    },
    prefetch: function (daftar, segera) {
      if (!daftar || !daftar.length) return;
      var self = this;
      var f = function () {
        daftar.forEach(function (x) {
          var k = self.kunci(x[0], x[1]);
          if (!self.c[k] && !self.inflight[k]) {
            self._jaringan(x[0], x[1] || {}, k, true);
          }
        });
      };
      if (segera) f();
      else if (w.requestIdleCallback) requestIdleCallback(f, { timeout: 2200 });
      else setTimeout(f, 800);
    },
    simpanSesi: debounce(function () {
      try {
        var o = {};
        Object.keys(Data.c)
          .sort(function (a, b) { return Data.c[b].t - Data.c[a].t; })
          .slice(0, 30)
          .forEach(function (k) { o[k] = Data.c[k]; });
        sessionStorage.setItem('la_swr_' + (Sesi.uid || 'pub'), JSON.stringify(o));
      } catch (e) { }
    }, 900),
    pulihkanSesi: function () {
      try {
        var o = JSON.parse(sessionStorage.getItem('la_swr_' + (Sesi.uid || 'pub')) || '{}');
        Object.keys(o).forEach(function (k) {
          o[k].basi = true;
          delete o[k].tulis;
          Data.c[k] = o[k];
        });
      } catch (e) { }
    }
  };

  function Q(a, p, o) { return Data.ambil(a, p, o); }
  function T(a, p, o) { return API.panggil(a, p, o); }

  // ============================================
  // SESI ADMIN (sessionStorage saja — aman, 0-wait F5)
  // ============================================
  var Sesi = {
    uid: 'pub',
    me: null,
    boot: null,
    muatDariStorage: function () {
      try {
        var tok = sessionStorage.getItem('la_tok') || '';
        var me = JSON.parse(sessionStorage.getItem('la_me') || 'null');
        if (tok && me && me.id) {
          API.token = tok;
          this.me = me;
          this.uid = me.id;
          return true;
        }
      } catch (e) { }
      return false;
    },
    bootTersimpan: function () {
      try {
        return JSON.parse(sessionStorage.getItem('la_boot_' + this.uid) || 'null');
      } catch (e) { return null; }
    },
    simpan: function (token, me) {
      API.token = token;
      this.me = me;
      this.uid = me.id;
      try {
        sessionStorage.setItem('la_tok', token);
        sessionStorage.setItem('la_me', JSON.stringify(me));
      } catch (e) { }
    },
    simpanToken: function (token) {
      API.token = token;
      try { sessionStorage.setItem('la_tok', token); } catch (e) { }
    },
    terapkanBoot: function (b) {
      this.boot = b;
      if (b && b.me) this.me = b.me;
      try {
        sessionStorage.setItem('la_boot_' + this.uid, JSON.stringify(b));
      } catch (e) { }
    },
    hapus: function () {
      var prevUid = this.uid;
      API.token = '';
      this.me = null;
      this.boot = null;
      this.uid = 'pub';
      HST = {};
      Data.hapusSemua();
      try {
        sessionStorage.removeItem('la_tok');
        sessionStorage.removeItem('la_me');
        sessionStorage.removeItem('la_boot_' + prevUid);
        sessionStorage.removeItem('la_swr_' + prevUid);
      } catch (e) { }
    },
    berakhir: function (pesan) {
      this.hapus();
      UI.toast(pesan || 'Sesi berakhir. Silakan masuk kembali.', 'warn');
      Router.ke('#/admin/login');
    },
    keluar: function () {
      var self = this;
      T('auth.logout', {}, { diam: true }).catch(function () { }).finally(function () {
        self.hapus();
        UI.toast('Anda berhasil keluar dari Panel Admin.', 'info');
        Router.ke('#/admin/login');
      });
    },
    masuk: function (email, password) {
      Data.hapusSemua();
      var dashDef = Router.halaman['admin-dashboard'];
      var muatDash = (dashDef && dashDef.muat) ? dashDef.muat({}) : [];
      var sesudah = [['auth.boot', {}]].concat(muatDash);
      return T('auth.login', { email: email, password: password }, { lengkap: true, sesudah: sesudah }).then(function (res) {
        Sesi.simpan(res.data.token, res.data.me);
        Data.simpanSesi();
        var b = res.sesudah && res.sesudah[0];
        if (b && b.ok) {
          Sesi.terapkanBoot(b.data);
          return b.data;
        }
        return T('auth.boot', {}).then(function (bootData) {
          Sesi.terapkanBoot(bootData);
          return bootData;
        });
      });
    }
  };

  // ============================================
  // UI UTILITAS (Escape, Toast, Modal, Badge, Format, Download)
  // ============================================
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var UI = {
    esc: esc,
    toast: function (msg, tipe) {
      var root = document.getElementById('toast-root');
      if (!root) return;
      var el = document.createElement('div');
      el.className = 'toast toast-' + (tipe || 'info');
      var ic = tipe === 'ok' ? 'check-circle' : tipe === 'err' ? 'alert-circle' : tipe === 'warn' ? 'alert-triangle' : 'info';
      el.innerHTML = ikon(ic, 'ic-sm') + '<span>' + esc(msg) + '</span>';
      root.appendChild(el);
      setTimeout(function () { el.classList.add('show'); }, 15);
      setTimeout(function () {
        el.classList.remove('show');
        setTimeout(function () { el.remove(); }, 250);
      }, 3400);
    },
    modal: function (opts) {
      var root = document.getElementById('modal-root');
      if (!root) return;
      root.innerHTML =
        '<div class="modal-backdrop" id="modal-bg" role="dialog" aria-modal="true" aria-label="' + esc(opts.judul || 'Dialog') + '">' +
          '<div class="modal-card ' + (opts.lebar ? 'modal-' + opts.lebar : '') + '">' +
            '<div class="modal-head">' +
              '<h3>' + esc(opts.judul || '') + '</h3>' +
              '<button type="button" class="btn-icon" id="modal-close" aria-label="Tutup">' + ikon('x') + '</button>' +
            '</div>' +
            '<div class="modal-body" id="modal-body">' + (opts.html || '') + '</div>' +
            (opts.footer ? '<div class="modal-foot">' + opts.footer + '</div>' : '') +
          '</div>' +
        '</div>';
      var bg = document.getElementById('modal-bg');
      var close = function () { root.innerHTML = ''; document.removeEventListener('keydown', onEsc); };
      var onEsc = function (e) { if (e.key === 'Escape') close(); };
      document.getElementById('modal-close').onclick = close;
      bg.addEventListener('click', function (e) { if (e.target === bg) close(); });
      document.addEventListener('keydown', onEsc);
      if (opts.onMount) opts.onMount(bg, close);
      return close;
    },
    tutupModal: function () {
      var root = document.getElementById('modal-root');
      if (root) root.innerHTML = '';
    },
    salin: function (teks, label) {
      var ok = function () { UI.toast((label || 'Teks') + ' berhasil disalin.', 'ok'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(teks).then(ok, function () { UI.toast('Gagal menyalin otomatis. Salin secara manual.', 'warn'); });
      } else {
        var ta = document.createElement('textarea');
        ta.value = teks;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); ok(); } catch (e) { }
        ta.remove();
      }
    },
    unduhBase64Pdf: function (res) {
      if (res.htmlFallback) {
        var win = window.open('', '_blank', 'width=840,height=720');
        if (win) {
          win.document.write(res.htmlFallback);
          win.document.close();
          setTimeout(function () { win.print(); }, 350);
          return;
        }
      }
      var bin = atob(res.base64Pdf);
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var blob = new Blob([bytes], { type: res.mimeType || 'application/pdf' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = res.fileName || 'dokumen.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    },
    unduhTeks: function (konten, namaFile, mime) {
      var blob = new Blob([konten], { type: mime || 'text/csv;charset=utf-8;' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = namaFile;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
    },
    fmtTgl: function (iso, denganJam) {
      if (!iso) return '-';
      var d = new Date(iso);
      if (isNaN(d.getTime())) return String(iso).slice(0, 10);
      var bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      var base = d.getDate() + ' ' + bln[d.getMonth()] + ' ' + d.getFullYear();
      if (!denganJam) return base;
      var hh = (d.getHours() < 10 ? '0' : '') + d.getHours();
      var mm = (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
      return base + ', ' + hh + ':' + mm;
    },
    fmtHariIni: function () {
      var d = new Date();
      var hari = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
      return hari[d.getDay()] + ', ' + UI.fmtTgl(d.toISOString(), false);
    },
    badgeUrgensi: function (u) {
      var cls = u === 'Darurat' ? 'b-err' : u === 'Tinggi' ? 'b-orange' : u === 'Sedang' ? 'b-blue' : 'b-slate';
      return '<span class="badge ' + cls + '">' + esc(u || 'Sedang') + '</span>';
    },
    badgeStatus: function (s) {
      var cls = s === 'Diterima' ? 'b-blue'
        : s === 'Verifikasi' ? 'b-orange'
        : (s === 'Investigasi' || s === 'Tindak Lanjut') ? 'b-amber'
        : (s === 'Selesai' || s === 'Ditutup') ? 'b-green' : 'b-slate';
      return '<span class="badge ' + cls + '">' + esc(s || 'Diterima') + '</span>';
    },
    badgeSla: function (kode, label) {
      var cls = kode === 'OVERDUE' || kode === 'TERLAMBAT' ? 'sla-err'
        : kode === 'MENDEKATI' ? 'sla-warn' : 'sla-ok';
      return '<span class="sla-pill ' + cls + '"><i class="dot"></i>' + esc(label || '-') + '</span>';
    },
    skeleton: function (jenis) {
      if (jenis === 'dashboard') {
        return '<div class="skel-wrap">' +
          '<div class="bento-top">' +
            '<div class="kpi-grid"><div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div><div class="skel skel-card"></div></div>' +
            '<div class="skel skel-chart"></div>' +
          '</div>' +
          '<div class="bento-mid"><div class="skel skel-chart"></div><div class="skel skel-chart"></div></div>' +
        '</div>';
      }
      if (jenis === 'tabel') {
        var rows = '';
        for (var i = 0; i < 6; i++) rows += '<div class="skel skel-row"></div>';
        return '<div class="skel-wrap"><div class="strip-grid"><div class="skel skel-mini"></div><div class="skel skel-mini"></div><div class="skel skel-mini"></div><div class="skel skel-mini"></div></div><div class="card" style="padding:16px">' + rows + '</div></div>';
      }
      return '<div class="skel-wrap"><div class="skel skel-hero"></div><div class="skel skel-row"></div><div class="skel skel-row"></div></div>';
    }
  };

  // ============================================
  // SHELL PUBLIK & ADMIN
  // ============================================
  var Shell = {
    mode: '',
    renderPublik: function (activeRoute) {
      var demoBanner = isModeDemo()
        ? '<div class="demo-bar"><span>Mode Pratinjau Demo aktif (data contoh lokal). Isi <code>GAS_API_URL</code> di <code>js/config.js</code> untuk terhubung ke Google Sheets Anda.</span></div>'
        : '';
      return demoBanner +
        '<header class="pub-header">' +
          '<nav class="pub-nav" aria-label="Navigasi Utama">' +
            '<a href="#/" class="brand-link">' +
              '<span class="brand-ic">' + ikon('shield-check') + '</span>' +
              '<span class="brand-txt"><b>LaporAman</b><small>Kanal Aduan Terenkripsi</small></span>' +
            '</a>' +
            '<div class="pub-links">' +
              '<a href="#/" class="' + (activeRoute === 'beranda' ? 'on' : '') + '">Beranda</a>' +
              '<a href="#/buat-aduan" class="' + (activeRoute === 'buat-aduan' ? 'on' : '') + '">Buat Aduan</a>' +
              '<a href="#/lacak" class="' + (activeRoute === 'lacak' ? 'on' : '') + '">Lacak Laporan</a>' +
            '</div>' +
            '<div class="pub-acts">' +
              '<a href="#/admin/login" class="pub-admin-link">' + ikon('lock', 'ic-xs') + '<span>Portal Admin</span></a>' +
              '<a href="#/buat-aduan" class="btn btn-accent btn-pill"><span>Buat Aduan</span>' + ikon('arrow-right', 'ic-xs') + '</a>' +
            '</div>' +
          '</nav>' +
          '<nav class="mob-menubar" aria-label="Menu Navigasi Mobile">' +
            '<a href="#/" class="' + (activeRoute === 'beranda' ? 'on' : '') + '">' + ikon('home', 'ic-sm') + '<span>Beranda</span></a>' +
            '<a href="#/buat-aduan" class="' + (activeRoute === 'buat-aduan' ? 'on' : '') + '">' + ikon('file-text', 'ic-sm') + '<span>Buat Aduan</span></a>' +
            '<a href="#/lacak" class="' + (activeRoute === 'lacak' ? 'on' : '') + '">' + ikon('search', 'ic-sm') + '<span>Lacak Laporan</span></a>' +
            '<a href="#/admin/login" class="' + (activeRoute === 'admin-login' ? 'on' : '') + '">' + ikon('lock', 'ic-sm') + '<span>Portal Admin</span></a>' +
          '</nav>' +
        '</header>' +
        '<main id="isi" class="pub-main"></main>' +
        '<footer class="pub-footer">' +
          '<div class="container pub-footer-in">' +
            '<div class="pub-ft-brand">' + ikon('shield-check', 'ic-sm') + ' <b>LaporAman</b> · Kanal Pengaduan Karyawan Terenkripsi</div>' +
            '<div class="pub-ft-links">' +
              '<a href="#/buat-aduan">Buat Aduan</a>' +
              '<a href="#/lacak">Lacak Laporan</a>' +
              '<a href="#/admin/login">Portal Tim Independen</a>' +
            '</div>' +
          '</div>' +
        '</footer>';
    },
    renderAdmin: function (activeRoute) {
      var b = Sesi.boot || { me: Sesi.me || { nama: 'Admin', role: 'INVESTIGATOR' }, menu: [], badge: {} };
      var me = b.me || Sesi.me || { nama: 'Admin', role: 'INVESTIGATOR' };
      var init = (me.nama || 'A').split(' ').map(function (x) { return x[0]; }).join('').slice(0, 2).toUpperCase();
      var unread = (b.badge && b.badge.pesan_belum_dibaca) || 0;
      var verif = (b.badge && b.badge.menunggu_verifikasi) || 0;
      var menuHtml = (b.menu || []).map(function (m) {
        var routeMap = {
          'admin-dashboard': '#/admin/dashboard',
          'admin-laporan': '#/admin/laporan',
          'admin-tatakelola': '#/admin/tatakelola'
        };
        var href = routeMap[m.id] || '#/admin/dashboard';
        var on = activeRoute === m.id || (activeRoute === 'admin-detail' && m.id === 'admin-laporan');
        var badge = (m.id === 'admin-laporan' && verif > 0) ? '<span class="nav-badge tnum">' + verif + '</span>' : '';
        return '<a href="' + href + '" class="adm-nav-item ' + (on ? 'on' : '') + '">' +
          ikon(m.ikon) + '<span>' + esc(m.label) + '</span>' + badge +
        '</a>';
      }).join('');

      var demoBanner = isModeDemo()
        ? '<div class="demo-bar"><span>Mode Demo Aktif — seluruh perubahan tersimpan lokal di tab ini.</span></div>'
        : '';

      return demoBanner +
        '<div class="adm-shell" id="adm-shell">' +
          '<div class="drawer-overlay" id="drawer-ov"></div>' +
          '<aside class="adm-side" id="adm-side" aria-label="Navigasi Admin">' +
            '<div class="adm-side-top">' +
              '<a href="#/admin/dashboard" class="adm-brand">' +
                '<span class="adm-brand-ic">' + ikon('shield-check') + '</span>' +
                '<span><b>LaporAman</b><small>Panel Admin</small></span>' +
              '</a>' +
              '<nav class="adm-nav" id="adm-nav">' + menuHtml + '</nav>' +
            '</div>' +
            '<div class="adm-side-foot">' +
              '<a href="#/" class="adm-nav-item">' + ikon('globe') + '<span>Portal Publik</span></a>' +
              '<button type="button" class="adm-nav-item adm-logout" id="btn-logout">' + ikon('log-out') + '<span>Keluar</span></button>' +
            '</div>' +
          '</aside>' +
          '<div class="adm-body">' +
            '<header class="adm-top">' +
              '<div class="adm-top-l">' +
                '<button type="button" class="btn-icon mob-menu-btn" id="btn-mob-menu" aria-label="Buka menu">' + ikon('menu') + '</button>' +
                '<form class="global-search" id="global-search-form">' +
                  ikon('search', 'ic-xs') +
                  '<input type="search" id="global-search-in" placeholder="Cari kode tiket, judul, divisi…" aria-label="Cari laporan">' +
                '</form>' +
              '</div>' +
              '<div class="adm-top-r">' +
                '<span class="adm-date tnum">' + esc(UI.fmtHariIni()) + '</span>' +
                '<button type="button" class="btn-icon" id="btn-refresh-page" title="Segarkan data terbaru">' + ikon('refresh', 'ic-sm') + '</button>' +
                '<a href="#/admin/laporan?unread=1" class="btn-icon notif-btn" title="Pesan pelapor belum dibaca">' +
                  ikon('bell', 'ic-sm') +
                  '<span class="notif-dot" id="notif-dot" style="' + (unread > 0 ? '' : 'display:none') + '"></span>' +
                '</a>' +
                '<div class="adm-user">' +
                  '<span class="avatar">' + esc(init) + '</span>' +
                  '<div class="adm-user-meta"><b>' + esc(me.nama) + '</b><small>' + esc(me.role === 'SUPER_ADMIN' ? 'Super Admin' : 'Investigator') + '</small></div>' +
                '</div>' +
              '</div>' +
            '</header>' +
            '<main id="isi" class="adm-main"></main>' +
          '</div>' +
        '</div>';
    },
    pasang: function (mode, activeRoute) {
      var app = document.getElementById('app');
      if (!app) return;
      if (this.mode !== mode) {
        this.mode = mode;
        app.innerHTML = mode === 'admin' ? this.renderAdmin(activeRoute) : (mode === 'bare' ? '<main id="isi"></main>' : this.renderPublik(activeRoute));
        if (mode === 'admin') this.bindAdminShell();
      } else if (mode === 'admin') {
        this.gambarMenu(activeRoute);
      } else if (mode === 'publik') {
        var links = app.querySelectorAll('.pub-links a, .mob-menubar a');
        links.forEach(function (a) {
          var h = a.getAttribute('href');
          var on = (activeRoute === 'beranda' && h === '#/') ||
                   (activeRoute === 'buat-aduan' && h === '#/buat-aduan') ||
                   (activeRoute === 'lacak' && h === '#/lacak') ||
                   (activeRoute === 'admin-login' && h === '#/admin/login');
          a.classList.toggle('on', on);
        });
      }
    },
    gambarMenu: function (activeRoute) {
      var b = Sesi.boot;
      if (!b) return;
      var nav = document.getElementById('adm-nav');
      if (nav) {
        var verif = (b.badge && b.badge.menunggu_verifikasi) || 0;
        var cur = activeRoute || Router.ruteAktif;
        nav.innerHTML = (b.menu || []).map(function (m) {
          var routeMap = {
            'admin-dashboard': '#/admin/dashboard',
            'admin-laporan': '#/admin/laporan',
            'admin-tatakelola': '#/admin/tatakelola'
          };
          var href = routeMap[m.id] || '#/admin/dashboard';
          var on = cur === m.id || (cur === 'admin-detail' && m.id === 'admin-laporan');
          var badge = (m.id === 'admin-laporan' && verif > 0) ? '<span class="nav-badge tnum">' + verif + '</span>' : '';
          return '<a href="' + href + '" class="adm-nav-item ' + (on ? 'on' : '') + '">' +
            ikon(m.ikon) + '<span>' + esc(m.label) + '</span>' + badge +
          '</a>';
        }).join('');
      }
      var dot = document.getElementById('notif-dot');
      if (dot && b.badge) {
        dot.style.display = b.badge.pesan_belum_dibaca > 0 ? '' : 'none';
      }
    },
    bindAdminShell: function () {
      var btnOut = document.getElementById('btn-logout');
      if (btnOut) btnOut.onclick = function () { Sesi.keluar(); };
      var btnMob = document.getElementById('btn-mob-menu');
      var side = document.getElementById('adm-side');
      var ov = document.getElementById('drawer-ov');
      var toggle = function (open) {
        if (!side || !ov) return;
        side.classList.toggle('open', open);
        ov.classList.toggle('open', open);
      };
      if (btnMob) btnMob.onclick = function () { toggle(!side.classList.contains('open')); };
      if (ov) ov.onclick = function () { toggle(false); };
      if (side) side.addEventListener('click', function (e) {
        if (e.target.closest('a')) toggle(false);
      });
      var btnRef = document.getElementById('btn-refresh-page');
      if (btnRef) btnRef.onclick = function () {
        Router.muatUlang(true);
        UI.toast('Menyegarkan data terbaru dari server…', 'info');
      };
      var gForm = document.getElementById('global-search-form');
      if (gForm) gForm.onsubmit = function (e) {
        e.preventDefault();
        var v = (document.getElementById('global-search-in').value || '').trim();
        HST['admin-laporan'] = Object.assign(HST['admin-laporan'] || {}, { search: v, page: 1 });
        Router.ke('#/admin/laporan');
        if (Router.ruteAktif === 'admin-laporan') Router.tampilkan();
      };
    }
  };

  // ============================================
  // ROUTER INSTAN (Skeleton tunda 90ms, seq guard, off-DOM swap, segarkanDiam)
  // ============================================
  var Router = {
    halaman: {},
    seq: 0,
    ruteAktif: '',
    qAktif: {},
    daftar: function (id, def) {
      this.halaman[id] = def;
    },
    ke: function (hash) {
      if (w.location.hash === hash) {
        this.tampilkan();
      } else {
        w.location.hash = hash;
      }
    },
    parseHash: function () {
      var raw = (w.location.hash || '#/').replace(/^#/, '');
      if (!raw || raw === '/') return { id: 'beranda', params: {}, q: {} };
      var parts = raw.split('?');
      var path = parts[0].replace(/^\/+|\/+$/g, '');
      var q = {};
      if (parts[1]) {
        parts[1].split('&').forEach(function (kv) {
          var p = kv.split('=');
          if (p[0]) q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || '');
        });
      }
      if (path === 'buat-aduan') return { id: 'buat-aduan', params: {}, q: q };
      if (path === 'konfirmasi') return { id: 'konfirmasi', params: {}, q: q };
      if (path === 'lacak') return { id: 'lacak', params: {}, q: q };
      if (path === 'admin' || path === 'admin/login') return { id: 'admin-login', params: {}, q: q };
      if (path === 'admin/dashboard') return { id: 'admin-dashboard', params: {}, q: q };
      if (path === 'admin/laporan') return { id: 'admin-laporan', params: {}, q: q };
      if (path.indexOf('admin/kasus/') === 0) return { id: 'admin-detail', params: { id: decodeURIComponent(path.slice(12)) }, q: q };
      if (path === 'admin/tatakelola') return { id: 'admin-tatakelola', params: {}, q: q };
      return { id: 'beranda', params: {}, q: q };
    },
    tampilkan: function (opts) {
      opts = opts || {};
      var parsed = this.parseHash();
      var def = this.halaman[parsed.id];
      if (!def) {
        parsed = { id: 'beranda', params: {}, q: {} };
        def = this.halaman.beranda;
      }

      // Penjaga autentikasi rute admin
      if (def.shell === 'admin') {
        if (!API.token || !Sesi.me) {
          this.ke('#/admin/login');
          return;
        }
        if (def.role && Sesi.me.role !== def.role) {
          UI.toast('Menu ini khusus Super Admin.', 'warn');
          this.ke('#/admin/dashboard');
          return;
        }
      }

      this.ruteAktif = parsed.id;
      this.qAktif = parsed.q;
      Shell.pasang(def.shell || 'publik', parsed.id);
      document.title = (def.judul ? def.judul + ' — ' : '') + 'LaporAman';

      var isi = document.getElementById('isi');
      if (!isi) return;

      var mySeq = ++this.seq;
      Data.dipakai = {};
      var scrollY = opts.diam ? w.scrollY : 0;
      var skelTimer = null;

      if (opts.redup && isi.firstElementChild) {
        isi.firstElementChild.classList.add('memuat-ulang');
      } else if (!opts.diam) {
        // Skeleton tertunda 90ms agar hit cache tampil seketika tanpa kedip (Turbo 2 §4.5)
        skelTimer = setTimeout(function () {
          if (Router.seq === mySeq) {
            isi.innerHTML = '<div class="isi-hal">' + UI.skeleton(def.kerangka || 'umum') + '</div>';
          }
        }, 90);
      }

      var offEl = document.createElement('div');
      offEl.className = 'isi-hal' + (opts.diam ? '' : ' hal-masuk');
      var nantiFns = [];
      var ctx = {
        el: offEl,
        params: parsed.params,
        q: parsed.q,
        paksa: !!opts.paksa,
        diam: !!opts.diam,
        basi: function () { return Router.seq !== mySeq; },
        nanti: function (fn) { nantiFns.push(fn); },
        on: function (ev, sel, fn) {
          offEl.addEventListener(ev, function (e) {
            var target = e.target.closest(sel);
            if (target && offEl.contains(target)) fn(e, target);
          });
        }
      };

      Promise.resolve().then(function () {
        return def.render(ctx);
      }).then(function () {
        clearTimeout(skelTimer);
        if (ctx.basi()) return;
        isi.innerHTML = '';
        isi.appendChild(offEl);
        if (opts.diam) w.scrollTo(0, scrollY);
        else w.scrollTo(0, 0);
        nantiFns.forEach(function (fn) { try { fn(); } catch (e) { } });
      }, function (err) {
        clearTimeout(skelTimer);
        if (ctx.basi()) return;
        isi.innerHTML = '<div class="isi-hal"><div class="card empty-box">' +
          '<div class="empty-ic err">' + ikon('alert-triangle') + '</div>' +
          '<h3>Gagal Memuat Halaman</h3>' +
          '<p>' + esc((err && err.message) || 'Terjadi gangguan koneksi ke server.') + '</p>' +
          '<button type="button" class="btn btn-primary" onclick="Router.muatUlang(true)">Coba Muat Ulang</button>' +
        '</div></div>';
      });
    },
    segarkanDiam: debounce(function () {
      Router.tampilkan({ diam: true });
    }, 120),
    muatUlang: function (paksa) {
      this.tampilkan({ redup: true, paksa: !!paksa });
    }
  };

  w.CFG = CFG;
  w.HST = HST;
  w.API = API;
  w.Data = Data;
  w.Sesi = Sesi;
  w.Shell = Shell;
  w.Router = Router;
  w.UI = UI;
  w.Q = Q;
  w.T = T;
  w.hashData = hashData;
  w.debounce = debounce;
})(window);

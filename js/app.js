/**
 * app.js — Bootstrap LaporAman v2.0 (GAS Scale Turbo 2 §4.3, §4.4, §4.6, §4.7).
 * - F5 tanpa menunggu (pulihkan boot & cache SWR dari sessionStorage, validasi diam di latar)
 * - Prefetch idle per peran + prefetch niat (hover / touchstart / focusin)
 * - Polling adaptif notif.inapp (60 dtk aktif / 180 dtk diam, hanya saat tab terlihat)
 * - Registrasi Service Worker untuk aset statis saja
 */
(function (w) {
  'use strict';

  function prefetchRole() {
    var b = Sesi.boot;
    if (!b || !b.menu) return;
    var daftar = [];
    b.menu.slice(0, 4).forEach(function (m) {
      var def = Router.halaman[m.id];
      if (def && def.muat) daftar = daftar.concat(def.muat({}));
    });
    Data.prefetch(daftar, false);
  }

  // Prefetch berbasis niat (kursor mendekat / jari menyentuh / fokus keyboard -> ambil 100-300ms sebelum klik)
  var niatTerakhir = {};
  var routeHrefToId = {
    '': 'beranda',
    'buat-aduan': 'buat-aduan',
    'admin/dashboard': 'admin-dashboard',
    'admin/laporan': 'admin-laporan',
    'admin/tatakelola': 'admin-tatakelola'
  };

  function pasangPrefetchNiat() {
    ['mouseover', 'touchstart', 'focusin'].forEach(function (ev) {
      document.addEventListener(ev, function (e) {
        var a = e.target && e.target.closest ? e.target.closest('a[href^="#/"]') : null;
        if (!a) return;
        var path = a.getAttribute('href').slice(2).split('?')[0].replace(/^\/+|\/+$/g, '');
        var id = routeHrefToId[path];
        if (!id) return;
        var def = Router.halaman[id];
        if (!def || !def.muat) return;
        if (def.shell === 'admin' && !API.token) return;
        if (Date.now() - (niatTerakhir[id] || 0) < 30000) return;
        niatTerakhir[id] = Date.now();
        Data.prefetch(def.muat({}), true);
      }, { passive: true });
    });
  }

  // Polling adaptif ringan notif.inapp (Turbo 2 §4.6)
  var lastAktif = Date.now();
  var pollTimer = null;
  function catatAktivitas() { lastAktif = Date.now(); }

  function jadwalPoll() {
    clearTimeout(pollTimer);
    var diam = (Date.now() - lastAktif) > 120000;
    var jedaMs = diam ? 180000 : 60000;
    pollTimer = setTimeout(function () {
      if (document.visibilityState === 'visible' && API.token && Sesi.me && !API.modeDemo()) {
        API.panggil('notif.inapp', {}, { diam: true }).then(function (n) {
          if (Sesi.boot && n) {
            Sesi.boot.badge = Object.assign(Sesi.boot.badge || {}, n);
            Shell.gambarMenu();
          }
        }).catch(function () { });
      }
      jadwalPoll();
    }, jedaMs);
  }

  function mulai() {
    PagesPublic.register();
    PagesAdmin.register();
    pasangPrefetchNiat();

    ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'].forEach(function (ev) {
      w.addEventListener(ev, catatAktivitas, { passive: true });
    });
    jadwalPoll();

    // Hangatkan cache GAS saat aplikasi dibuka
    API.hangatkan('public');

    // F5 tanpa menunggu (Turbo 2 §4.3): pulihkan sesi + boot + SWR cache dari sessionStorage
    var punyaSesi = Sesi.muatDariStorage();
    var bootLama = punyaSesi ? Sesi.bootTersimpan() : null;

    if (punyaSesi && bootLama) {
      Sesi.terapkanBoot(bootLama);
      Data.pulihkanSesi();
      Router.tampilkan(); // 0ms menunggu!
      API.panggil('auth.boot', {}, { diam: true }).then(function (b) {
        if (hashData(b) !== hashData(bootLama)) {
          Sesi.terapkanBoot(b);
          Shell.gambarMenu();
        }
        prefetchRole();
      }).catch(function (er) {
        if (er && er.code === 'AUTH_REQUIRED') Sesi.berakhir(er.message);
      });
    } else if (punyaSesi) {
      Data.pulihkanSesi();
      API.panggil('auth.boot', {}, { diam: true }).then(function (b) {
        Sesi.terapkanBoot(b);
        Router.tampilkan();
        prefetchRole();
      }).catch(function () {
        Sesi.hapus();
        Router.tampilkan();
      });
    } else {
      Data.pulihkanSesi();
      Router.tampilkan();
      Data.prefetch([['public.config', {}]], false);
    }

    w.addEventListener('hashchange', function () {
      Router.tampilkan();
    });

    // Daftarkan Service Worker hanya untuk aset statis (bukan file://)
    if ('serviceWorker' in navigator && /^https?:/.test(w.location.protocol)) {
      navigator.serviceWorker.register('./sw.js?v=' + (CFG.APP_VERSION || '2.0.0')).catch(function () { });
    }
  }

  w.AppBootstrap = { prefetchRole: prefetchRole };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mulai);
  else mulai();
})(window);

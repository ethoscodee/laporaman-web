/**
 * pages-admin.js — 5 Layar Panel Admin LaporAman:
 * 5) Login Panel Admin + Akses Darurat (#/admin/login)
 * 6) Dashboard Eksekutif Admin (#/admin/dashboard)
 * 7) Manajemen Laporan Aduan CRUD & Filter Chips (#/admin/laporan)
 * 8) Detail Kasus, Chat, Catatan Internal & Break-Glass (#/admin/kasus/:id)
 * 9) Tata Kelola Super Admin: Pengguna, SLA/Pengaturan, Audit Log & Migrasi DB (#/admin/tatakelola)
 */
(function (w) {
  'use strict';

  // ============================================
  // 5. LOGIN PANEL ADMIN (1 panggilan: login + boot + dashboard)
  // ============================================
  function renderAdminLogin(ctx) {
    if (API.token && Sesi.me) {
      Router.ke('#/admin/dashboard');
      return;
    }
    API.hangatkan('admin');

    var demoBox = API.modeDemo()
      ? '<div class="callout callout-info" style="margin-top:16px;font-size:12.5px">' + ikon('info', 'ic-sm') +
        '<div><b>Akun Pratinjau Demo:</b><br>' +
        'Super Admin: <code>ketua@laporaman.demo</code> / <code>Admin123!</code><br>' +
        'Investigator: <code>investigator@laporaman.demo</code> / <code>Invest123!</code><br>' +
        '<div style="display:flex;gap:6px;margin-top:8px">' +
          '<button type="button" class="btn btn-sm btn-outline-primary" id="demo-sa">Isi Super Admin</button>' +
          '<button type="button" class="btn btn-sm btn-outline" id="demo-inv">Isi Investigator</button>' +
        '</div></div></div>'
      : '';

    ctx.el.innerHTML =
      '<div class="login-page">' +
        '<div class="login-brand">' +
          '<div>' +
            '<a href="#/" class="brand-link">' +
              Branding.logoHtml('pub') +
              '<span class="brand-txt"><b>LaporAman</b><small>Portal Independen</small></span>' +
            '</a>' +
            '<h1>Panel Independen LaporAman</h1>' +
            '<p>Kelola laporan aduan karyawan secara profesional, terukur SLA, dan terlindungi kontrol akses berbasis peran (RBAC).</p>' +
            '<ul class="login-bullets">' +
              '<li>' + ikon('lock', 'ic-sm') + '<span>Identitas pelapor disamarkan otomatis untuk seluruh investigator reguler</span></li>' +
              '<li>' + ikon('shield-alert', 'ic-sm') + '<span>Protokol darurat Break-Glass eksklusif Super Admin &amp; tercatat Audit Log</span></li>' +
              '<li>' + ikon('activity', 'ic-sm') + '<span>Dashboard analitik eksekutif real-time dengan cache berlapis tanpa jeda</span></li>' +
            '</ul>' +
          '</div>' +
          '<div style="font-size:12.5px;opacity:.75">© LaporAman v' + UI.esc(CFG.APP_VERSION || '2.0.0') + ' · Enkripsi &amp; Audit Penuh</div>' +
        '</div>' +
        '<div class="login-main">' +
          '<div class="card card-xl login-card">' +
            '<h2 style="font-size:24px;margin-bottom:4px">Masuk Panel Admin</h2>' +
            '<p style="color:var(--muted);font-size:13.5px;margin-bottom:22px">Gunakan email Tim Independen atau username <code>darurat</code> untuk Akses Darurat.</p>' +
            '<form id="form-adm-login">' +
              '<div class="field">' +
                '<label for="al-email">Email Admin / Username Darurat</label>' +
                '<input id="al-email" type="text" required placeholder="nama@perusahaan.co.id atau darurat" autocomplete="username">' +
              '</div>' +
              '<div class="field">' +
                '<label for="al-pass">Kata Sandi</label>' +
                '<input id="al-pass" type="password" required placeholder="Masukkan kata sandi" autocomplete="current-password">' +
              '</div>' +
              '<div id="al-err" class="callout callout-err" style="display:none;margin-bottom:14px"></div>' +
              '<button type="submit" class="btn btn-primary btn-lg btn-block" id="btn-al-go">' + ikon('lock', 'ic-sm') + '<span>Masuk ke Dashboard</span></button>' +
            '</form>' +
            demoBox +
            '<div style="text-align:center;margin-top:18px">' +
              '<a href="#/" class="btn btn-ghost btn-sm">' + ikon('arrow-left', 'ic-xs') + '<span>Kembali ke Portal Publik</span></a>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var btnSa = ctx.el.querySelector('#demo-sa');
    if (btnSa) btnSa.onclick = function () {
      ctx.el.querySelector('#al-email').value = 'ketua@laporaman.demo';
      ctx.el.querySelector('#al-pass').value = 'Admin123!';
    };
    var btnInv = ctx.el.querySelector('#demo-inv');
    if (btnInv) btnInv.onclick = function () {
      ctx.el.querySelector('#al-email').value = 'investigator@laporaman.demo';
      ctx.el.querySelector('#al-pass').value = 'Invest123!';
    };

    ctx.el.querySelector('#form-adm-login').onsubmit = function (e) {
      e.preventDefault();
      var email = ctx.el.querySelector('#al-email').value.trim();
      var pass = ctx.el.querySelector('#al-pass').value;
      var errEl = ctx.el.querySelector('#al-err');
      var btn = ctx.el.querySelector('#btn-al-go');
      errEl.style.display = 'none';
      btn.disabled = true;
      btn.innerHTML = '<span>Memverifikasi &amp; Menyiapkan Dashboard…</span>';

      Sesi.masuk(email, pass).then(function () {
        UI.toast('Selamat datang kembali, ' + (Sesi.me.nama || 'Admin') + '!', 'ok');
        Router.ke('#/admin/dashboard');
        // Prefetch menu teratas saat idle (Turbo 2 §4.4)
        if (w.AppBootstrap && w.AppBootstrap.prefetchRole) w.AppBootstrap.prefetchRole();
      }).catch(function (err) {
        btn.disabled = false;
        btn.innerHTML = ikon('lock', 'ic-sm') + '<span>Masuk ke Dashboard</span>';
        errEl.textContent = (err && err.message) || 'Email atau kata sandi tidak valid.';
        errEl.style.display = 'flex';
      });
    };
  }

  // ============================================
  // 6. DASHBOARD EKSEKUTIF ADMIN (Bento Grid)
  // ============================================
  function dashState() {
    HST['admin-dashboard'] = HST['admin-dashboard'] || { periode: 'bulan' };
    return HST['admin-dashboard'];
  }

  function renderDashboard(ctx) {
    var st = dashState();
    var p = { periode: st.periode || 'bulan' };
    return Q('dash.data', p, { paksa: ctx.paksa }).then(function (d) {
      if (ctx.basi()) return;
      var k = d.kpi;
      var me = Sesi.me || { nama: 'Admin' };

      var trendPill = function (v, invert) {
        var pos = invert ? v <= 0 : v >= 0;
        var cls = pos ? 'b-green' : 'b-err';
        var sign = v > 0 ? '+' : '';
        return '<span class="badge ' + cls + ' tnum">' + sign + v + '%</span>';
      };

      var prioRows = (d.prioritas || []).length
        ? d.prioritas.map(function (r) {
            return '<tr>' +
              '<td><a href="#/admin/kasus/' + encodeURIComponent(r.id_laporan) + '" class="ticket-link">' + UI.esc(r.id_laporan) + '</a><div class="cell-sub">' + UI.esc(r.judul.slice(0, 44)) + (r.judul.length > 44 ? '…' : '') + '</div></td>' +
              '<td>' + UI.badgeUrgensi(r.urgensi) + '</td>' +
              '<td>' + UI.badgeSla(r.sla_kode, r.sla_label) + '</td>' +
              '<td style="text-align:right"><a href="#/admin/kasus/' + encodeURIComponent(r.id_laporan) + '" class="btn btn-primary btn-sm">Tangani</a></td>' +
            '</tr>';
          }).join('')
        : '<tr><td colspan="4" class="empty-mini">Semua kasus prioritas sudah tertangani dengan baik.</td></tr>';

      ctx.el.innerHTML =
        '<div class="page-head">' +
          '<div>' +
            '<h1>Selamat datang, ' + UI.esc(me.nama) + '</h1>' +
            '<p>Ringkasan eksekutif kanal aduan terenkripsi ' + UI.esc((Sesi.boot && Sesi.boot.org_name) || 'LaporAman') + '</p>' +
          '</div>' +
          '<div style="display:flex;gap:10px;align-items:center">' +
            '<select id="dash-periode" style="height:38px;padding:0 14px;border-radius:999px;border:1.5px solid var(--outline-strong);background:var(--surface);font-weight:600;font-size:13.5px" aria-label="Filter Periode">' +
              '<option value="minggu"' + (st.periode === 'minggu' ? ' selected' : '') + '>Minggu Ini</option>' +
              '<option value="bulan"' + (st.periode === 'bulan' ? ' selected' : '') + '>Bulan Ini</option>' +
              '<option value="kuartal"' + (st.periode === 'kuartal' ? ' selected' : '') + '>Kuartal Ini</option>' +
              '<option value="tahun"' + (st.periode === 'tahun' ? ' selected' : '') + '>Tahun Ini</option>' +
              '<option value="semua"' + (st.periode === 'semua' ? ' selected' : '') + '>Semua Waktu</option>' +
            '</select>' +
          '</div>' +
        '</div>' +

        '<div class="bento-top">' +
          '<div class="kpi-grid">' +
            '<a href="#/admin/laporan" class="kpi-card featured">' +
              '<div class="kpi-top"><span class="kpi-lbl">Total Aduan</span><span class="kpi-arrow">' + ikon('arrow-up-right', 'ic-xs') + '</span></div>' +
              '<div class="kpi-val tnum">' + k.total + '</div>' +
              '<div class="kpi-foot">' + trendPill(k.total_delta) + '<span>vs periode lalu</span></div>' +
            '</a>' +
            '<a href="#/admin/laporan?status=Aktif" class="kpi-card">' +
              '<div class="kpi-top"><span class="kpi-lbl">Kasus Aktif</span><span class="kpi-arrow">' + ikon('arrow-up-right', 'ic-xs') + '</span></div>' +
              '<div class="kpi-val tnum">' + k.aktif + '</div>' +
              '<div class="kpi-foot">' + trendPill(k.aktif_delta, true) + '<span>sedang berjalan</span></div>' +
            '</a>' +
            '<a href="#/admin/laporan?status=Selesai_All" class="kpi-card">' +
              '<div class="kpi-top"><span class="kpi-lbl">Tingkat Penyelesaian</span><span class="kpi-arrow">' + ikon('arrow-up-right', 'ic-xs') + '</span></div>' +
              '<div class="kpi-val tnum">' + k.penyelesaian_pct + '%</div>' +
              '<div class="kpi-foot">' + trendPill(k.penyelesaian_delta) + '<span>tuntas</span></div>' +
            '</a>' +
            '<a href="#/admin/laporan?sla=OVERDUE" class="kpi-card">' +
              '<div class="kpi-top"><span class="kpi-lbl">Kepatuhan SLA</span><span class="kpi-arrow">' + ikon('arrow-up-right', 'ic-xs') + '</span></div>' +
              '<div class="kpi-val tnum">' + k.sla_pct + '%</div>' +
              '<div class="kpi-foot">' + (k.overdue > 0 ? '<span class="badge b-err tnum">' + k.overdue + ' Overdue</span>' : '<span class="badge b-green">0 Overdue</span>') + '</div>' +
            '</a>' +
          '</div>' +
          '<div class="card card-xl card-pad">' +
            '<div class="chart-head"><h3>Tren Aduan Masuk vs Selesai</h3><span class="badge b-slate">6 Bulan Terakhir</span></div>' +
            Charts.bar(d.tren) +
          '</div>' +
        '</div>' +

        '<div class="bento-mid">' +
          '<div class="quick-grid">' +
            '<a href="#/admin/laporan?status=Diterima" class="quick-card">' +
              '<div class="kpi-top"><span class="badge b-orange">Aksi Cepat</span><span class="kpi-arrow">' + ikon('arrow-up-right', 'ic-xs') + '</span></div>' +
              '<div><div class="quick-num orange tnum">' + d.aksi_cepat.menunggu_verifikasi + '</div><div style="font-weight:700;margin-top:6px">Menunggu Verifikasi</div><p style="font-size:12.5px;color:var(--muted);margin-top:2px">Klik untuk meninjau laporan baru masuk</p></div>' +
            '</a>' +
            '<a href="#/admin/laporan?unread=1" class="quick-card">' +
              '<div class="kpi-top"><span class="badge b-blue">Klarifikasi</span><span class="kpi-arrow">' + ikon('arrow-up-right', 'ic-xs') + '</span></div>' +
              '<div><div class="quick-num blue tnum">' + d.aksi_cepat.pesan_belum_dibaca + '</div><div style="font-weight:700;margin-top:6px">Pesan Belum Dibaca</div><p style="font-size:12.5px;color:var(--muted);margin-top:2px">Balasan baru dari pelapor anonim</p></div>' +
            '</a>' +
          '</div>' +
          '<div class="card card-xl card-pad">' +
            '<div class="chart-head"><h3>Distribusi Kategori Masalah</h3></div>' +
            Charts.donut(d.kategori) +
          '</div>' +
        '</div>' +

        '<div class="bento-bot">' +
          '<div class="card card-xl card-pad">' +
            '<div class="chart-head"><h3>Lingkup &amp; Tingkat Urgensi</h3></div>' +
            Charts.scopeUrgency(d.lingkup, d.urgensi) +
          '</div>' +
          '<div class="card card-xl card-pad">' +
            '<div class="chart-head"><h3>Kasus Prioritas &amp; Mendekati SLA</h3><a href="#/admin/laporan?sort=sla" class="btn btn-ghost btn-sm">Lihat Semua</a></div>' +
            '<div class="tbl-wrap"><table class="tbl" style="min-width:480px"><thead><tr><th>Tiket &amp; Judul</th><th>Urgensi</th><th>Status SLA</th><th></th></tr></thead><tbody>' + prioRows + '</tbody></table></div>' +
          '</div>' +
        '</div>';

      ctx.el.querySelector('#dash-periode').onchange = function () {
        st.periode = this.value;
        Router.muatUlang(false);
      };
    });
  }

  // ============================================
  // 7. MANAJEMEN LAPORAN ADUAN (CRUD, FILTER CHIPS, EKSPOR)
  // ============================================
  function lapState(q) {
    var st = HST['admin-laporan'] = HST['admin-laporan'] || {
      search: '', status: '', urgensi: '', lingkup: '', kategori: '', sla: '', unreadOnly: false, sort: 'terbaru', page: 1, perPage: 10
    };
    if (q && Object.keys(q).length) {
      if (q.status !== undefined) { st.status = q.status; st.page = 1; }
      if (q.sla !== undefined) { st.sla = q.sla; st.page = 1; }
      if (q.unread !== undefined) { st.unreadOnly = q.unread === '1'; st.page = 1; }
      if (q.sort !== undefined) { st.sort = q.sort; st.page = 1; }
    }
    return st;
  }

  function lapQuery(st) {
    return {
      search: st.search || '',
      status: st.status || '',
      urgensi: st.urgensi || '',
      lingkup: st.lingkup || '',
      kategori: st.kategori || '',
      sla: st.sla || '',
      unreadOnly: !!st.unreadOnly,
      sort: st.sort || 'terbaru',
      page: st.page || 1,
      perPage: st.perPage || 10
    };
  }

  function renderLaporanList(ctx) {
    var st = lapState(ctx.q);
    var qParams = lapQuery(st);
    return Q('laporan.list', qParams, { paksa: ctx.paksa }).then(function (data) {
      if (ctx.basi()) return;
      var rg = data.ringkasan;
      var boot = Sesi.boot || {};
      var allKat = (boot.kategori_internal || []).concat(boot.kategori_eksternal || []).filter(function (v, i, a) { return a.indexOf(v) === i; });

      var chips = [];
      if (st.status) chips.push({ k: 'status', lbl: 'Status: ' + st.status.replace('_All', '') });
      if (st.urgensi) chips.push({ k: 'urgensi', lbl: 'Urgensi: ' + st.urgensi });
      if (st.lingkup) chips.push({ k: 'lingkup', lbl: 'Lingkup: ' + st.lingkup });
      if (st.kategori) chips.push({ k: 'kategori', lbl: 'Kategori: ' + st.kategori });
      if (st.sla) chips.push({ k: 'sla', lbl: 'SLA: ' + st.sla });
      if (st.unreadOnly) chips.push({ k: 'unreadOnly', lbl: 'Pesan Belum Dibaca' });
      if (st.search) chips.push({ k: 'search', lbl: 'Cari: "' + st.search + '"' });

      var chipsHtml = chips.length
        ? '<div class="chips-row">' +
            chips.map(function (c) {
              return '<span class="chip">' + UI.esc(c.lbl) + '<button type="button" data-rm-filter="' + c.k + '" aria-label="Hapus filter">' + ikon('x', 'ic-xs') + '</button></span>';
            }).join('') +
            '<button type="button" class="btn btn-ghost btn-sm" id="btn-clear-filters" style="color:var(--primary)">Hapus semua</button>' +
          '</div>'
        : '';

      var rowsHtml = (data.items || []).length
        ? data.items.map(function (r) {
            var stOpts = ['Diterima', 'Verifikasi', 'Investigasi', 'Tindak Lanjut', 'Selesai', 'Ditutup'].map(function (s) {
              return '<option value="' + s + '"' + (r.status === s ? ' selected' : '') + '>' + s + '</option>';
            }).join('');
            return '<tr>' +
              '<td><a href="#/admin/kasus/' + encodeURIComponent(r.id_laporan) + '" class="ticket-link">' + UI.esc(r.id_laporan) + '</a>' +
                (r.unread_admin_count > 0 ? ' <span class="badge b-orange" title="Pesan pelapor belum dibaca">' + r.unread_admin_count + ' baru</span>' : '') +
              '</td>' +
              '<td><a href="#/admin/kasus/' + encodeURIComponent(r.id_laporan) + '" class="cell-title">' + UI.esc(r.judul) + '</a>' +
                '<div class="cell-sub">' + ikon('lock', 'ic-xs') + '<span>' + UI.esc(r.email_masked) + ' · ' + UI.esc(r.divisi || 'Tanpa Divisi') + '</span></div>' +
              '</td>' +
              '<td><div style="font-weight:500">' + UI.esc(r.kategori) + '</div><div class="cell-sub">' + UI.esc(r.lingkup_isu) + '</div></td>' +
              '<td>' + UI.badgeUrgensi(r.urgensi) + '</td>' +
              '<td><div class="tnum" style="font-size:12.5px">' + UI.fmtTgl(r.created_at) + '</div>' + UI.badgeSla(r.sla_kode, r.sla_label) + '</td>' +
              '<td><select class="status-select st-' + UI.esc(r.status) + '" data-quick-status="' + UI.esc(r.id_laporan) + '" aria-label="Ubah status ' + UI.esc(r.id_laporan) + '">' + stOpts + '</select></td>' +
              '<td style="text-align:right;white-space:nowrap">' +
                '<a href="#/admin/kasus/' + encodeURIComponent(r.id_laporan) + '" class="btn btn-outline btn-sm">Detail</a> ' +
                '<button type="button" class="btn btn-ghost btn-sm" data-pdf-case="' + UI.esc(r.id_laporan) + '" title="Unduh Berita Acara PDF">' + ikon('download', 'ic-xs') + '</button>' +
              '</td>' +
            '</tr>';
          }).join('')
        : '<tr><td colspan="7"><div class="empty-box"><div class="empty-ic">' + ikon('search') + '</div><h3>Tidak Ada Laporan yang Cocok</h3><p style="color:var(--muted)">Ubah kata kunci atau reset filter aktif untuk melihat seluruh aduan.</p><button type="button" class="btn btn-outline-primary btn-sm" id="btn-empty-reset">Reset Filter</button></div></td></tr>';

      ctx.el.innerHTML =
        '<div class="page-head">' +
          '<div><h1>Manajemen Laporan Aduan</h1><p>Kelola seluruh aduan masuk, filter multi-kriteria, ubah status cepat, dan ekspor data aman.</p></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="button" class="btn btn-outline-primary" id="btn-export-csv">' + ikon('download', 'ic-sm') + '<span>Ekspor CSV/Excel</span></button>' +
            '<button type="button" class="btn btn-dark" id="btn-catat-manual">' + ikon('plus', 'ic-sm') + '<span>Catat Aduan</span></button>' +
          '</div>' +
        '</div>' +

        '<div class="strip-grid">' +
          '<div class="strip-card ' + (st.status === 'Diterima' ? 'active' : '') + '" data-strip="Diterima"><div class="strip-top blue"></div><div class="strip-body"><div class="strip-lbl">Diterima</div><div class="strip-val tnum">' + rg.diterima.jumlah + '</div><span class="badge b-blue tnum">' + (rg.diterima.delta >= 0 ? '+' : '') + rg.diterima.delta + '% minggu ini</span></div></div>' +
          '<div class="strip-card ' + (st.status === 'Verifikasi' ? 'active' : '') + '" data-strip="Verifikasi"><div class="strip-top orange"></div><div class="strip-body"><div class="strip-lbl">Verifikasi</div><div class="strip-val tnum">' + rg.verifikasi.jumlah + '</div><span class="badge b-orange tnum">' + (rg.verifikasi.delta >= 0 ? '+' : '') + rg.verifikasi.delta + '% minggu ini</span></div></div>' +
          '<div class="strip-card ' + (st.status === 'Investigasi_All' ? 'active' : '') + '" data-strip="Investigasi_All"><div class="strip-top amber"></div><div class="strip-body"><div class="strip-lbl">Investigasi &amp; Tindak Lanjut</div><div class="strip-val tnum">' + rg.investigasi.jumlah + '</div><span class="badge b-amber tnum">' + (rg.investigasi.delta >= 0 ? '+' : '') + rg.investigasi.delta + '% minggu ini</span></div></div>' +
          '<div class="strip-card ' + (st.status === 'Selesai_All' ? 'active' : '') + '" data-strip="Selesai_All"><div class="strip-top emerald"></div><div class="strip-body"><div class="strip-lbl">Selesai / Ditutup</div><div class="strip-val tnum">' + rg.selesai.jumlah + '</div><span class="badge b-green tnum">' + (rg.selesai.delta >= 0 ? '+' : '') + rg.selesai.delta + '% minggu ini</span></div></div>' +
        '</div>' +

        '<div class="card card-pad" style="margin-bottom:16px">' +
          '<div class="toolbar">' +
            '<div class="toolbar-l">' +
              '<div class="search-box">' + ikon('search', 'ic-xs') + '<input id="lap-search" type="search" placeholder="Cari tiket, judul, divisi, PIC…" value="' + UI.esc(st.search) + '"></div>' +
              '<span class="badge b-slate tnum">' + data.total + ' laporan</span>' +
            '</div>' +
            '<div class="toolbar-r filter-selects">' +
              '<select id="flt-urgensi"><option value="">Semua Urgensi</option>' + ['Darurat', 'Tinggi', 'Sedang', 'Rendah'].map(function (u) { return '<option value="' + u + '"' + (st.urgensi === u ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select>' +
              '<select id="flt-lingkup"><option value="">Semua Lingkup</option><option value="Lingkungan Kerja"' + (st.lingkup === 'Lingkungan Kerja' ? ' selected' : '') + '>Lingkungan Kerja</option><option value="Luar Lingkungan Kerja"' + (st.lingkup === 'Luar Lingkungan Kerja' ? ' selected' : '') + '>Luar Lingkungan Kerja</option></select>' +
              '<select id="flt-kategori"><option value="">Semua Kategori</option>' + allKat.map(function (k) { return '<option value="' + UI.esc(k) + '"' + (st.kategori === k ? ' selected' : '') + '>' + UI.esc(k) + '</option>'; }).join('') + '</select>' +
              '<select id="flt-sla"><option value="">Semua SLA</option><option value="OVERDUE"' + (st.sla === 'OVERDUE' ? ' selected' : '') + '>Overdue</option><option value="MENDEKATI"' + (st.sla === 'MENDEKATI' ? ' selected' : '') + '>Mendekati (&le;24j)</option><option value="AMAN"' + (st.sla === 'AMAN' ? ' selected' : '') + '>Aman</option></select>' +
              '<select id="flt-sort"><option value="terbaru"' + (st.sort === 'terbaru' ? ' selected' : '') + '>Urut: Terbaru</option><option value="terlama"' + (st.sort === 'terlama' ? ' selected' : '') + '>Urut: Terlama</option><option value="urgensi"' + (st.sort === 'urgensi' ? ' selected' : '') + '>Urut: Urgensi Tertinggi</option><option value="sla"' + (st.sort === 'sla' ? ' selected' : '') + '>Urut: SLA Terdekat</option></select>' +
            '</div>' +
          '</div>' +
          chipsHtml +
          '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Kode Tiket</th><th>Judul &amp; Pelapor (Masked)</th><th>Kategori &amp; Lingkup</th><th>Urgensi</th><th>Masuk &amp; SLA</th><th>Status</th><th></th></tr></thead><tbody>' + rowsHtml + '</tbody></table></div>' +
          '<div class="pager">' +
            '<span class="tnum">Halaman <b>' + data.page + '</b> dari <b>' + data.totalPages + '</b> · Total ' + data.total + ' laporan</span>' +
            '<div class="pager-acts">' +
              '<button type="button" class="btn btn-outline btn-sm" id="pg-prev"' + (data.page <= 1 ? ' disabled' : '') + '>' + ikon('chevron-left', 'ic-xs') + ' Sebelumnya</button>' +
              '<button type="button" class="btn btn-outline btn-sm" id="pg-next"' + (data.page >= data.totalPages ? ' disabled' : '') + '>Berikutnya ' + ikon('chevron-right', 'ic-xs') + '</button>' +
            '</div>' +
          '</div>' +
        '</div>';

      // Delegated events (Turbo 2 §4.5: tanpa ratusan listener)
      ctx.on('click', '[data-strip]', function (e, el) {
        var val = el.getAttribute('data-strip');
        st.status = st.status === val ? '' : val;
        st.page = 1;
        Router.ke('#/admin/laporan');
      });
      ctx.on('click', '[data-rm-filter]', function (e, el) {
        var k = el.getAttribute('data-rm-filter');
        st[k] = k === 'unreadOnly' ? false : '';
        st.page = 1;
        Router.ke('#/admin/laporan');
      });
      var resetAll = function () {
        HST['admin-laporan'] = { search: '', status: '', urgensi: '', lingkup: '', kategori: '', sla: '', unreadOnly: false, sort: 'terbaru', page: 1, perPage: 10 };
        Router.ke('#/admin/laporan');
      };
      var btnClr = ctx.el.querySelector('#btn-clear-filters');
      if (btnClr) btnClr.onclick = resetAll;
      var btnEmp = ctx.el.querySelector('#btn-empty-reset');
      if (btnEmp) btnEmp.onclick = resetAll;

      var inCari = ctx.el.querySelector('#lap-search');
      inCari.oninput = debounce(function () { st.search = inCari.value.trim(); st.page = 1; Router.muatUlang(false); }, 320);

      ['urgensi', 'lingkup', 'kategori', 'sla', 'sort'].forEach(function (k) {
        var sel = ctx.el.querySelector('#flt-' + k);
        if (sel) sel.onchange = function () { st[k] = sel.value; st.page = 1; Router.muatUlang(false); };
      });

      ctx.el.querySelector('#pg-prev').onclick = function () { if (st.page > 1) { st.page--; Router.muatUlang(false); } };
      ctx.el.querySelector('#pg-next').onclick = function () { if (st.page < data.totalPages) { st.page++; Router.muatUlang(false); } };

      // Inline quick status change (1 panggilan lewat _sesudah!)
      ctx.on('change', '[data-quick-status]', function (e, sel) {
        var id = sel.getAttribute('data-quick-status');
        var statusBaru = sel.value;
        sel.disabled = true;
        T('laporan.update', { id_laporan: id, status: statusBaru }, {
          sesudah: [['laporan.list', lapQuery(st)], ['auth.boot', {}]]
        }).then(function () {
          UI.toast('Status ' + id + ' diubah menjadi ' + statusBaru + '.', 'ok');
          Router.muatUlang(false);
        }).catch(function (err) {
          sel.disabled = false;
          UI.toast(err.message || 'Gagal memperbarui status.', 'err');
          Router.muatUlang(false);
        });
      });

      // Export Berita Acara PDF per baris
      ctx.on('click', '[data-pdf-case]', function (e, btn) {
        var id = btn.getAttribute('data-pdf-case');
        btn.disabled = true;
        T('laporan.exportPdf', { id_laporan: id }).then(function (pdf) {
          UI.unduhBase64Pdf(pdf);
          UI.toast('Berita Acara PDF ' + id + ' siap.', 'ok');
        }).catch(function (err) { UI.toast(err.message, 'err'); }).finally(function () { btn.disabled = false; });
      });

      // Export CSV
      ctx.el.querySelector('#btn-export-csv').onclick = function () {
        var btn = this; btn.disabled = true;
        T('laporan.exportCsv', lapQuery(st)).then(function (res) {
          UI.unduhTeks(res.csv, res.fileName, 'text/csv;charset=utf-8;');
          UI.toast('Berhasil mengekspor ' + res.jumlah + ' laporan (kontak tersamar).', 'ok');
        }).catch(function (err) { UI.toast(err.message, 'err'); }).finally(function () { btn.disabled = false; });
      };

      // Modal Catat Aduan Manual (CRUD Create)
      ctx.el.querySelector('#btn-catat-manual').onclick = function () {
        var divs = (boot.divisi || ['Operasional', 'HR & GA', 'Keuangan', 'IT', 'Lainnya']);
        UI.modal({
          judul: 'Catat Aduan Manual (Jalur Luring / Telepon)',
          lebar: 'lg',
          html:
            '<form id="form-manual-aduan">' +
              '<div class="grid-2">' +
                '<div class="field"><label>Email Pelapor *</label><input name="email" type="email" required placeholder="pelapor@perusahaan.co.id"></div>' +
                '<div class="field"><label>No. WhatsApp Pelapor *</label><input name="wa" type="tel" required placeholder="081234567890"></div>' +
              '</div>' +
              '<div class="grid-3">' +
                '<div class="field"><label>Lingkup *</label><select name="lingkup_isu"><option>Lingkungan Kerja</option><option>Luar Lingkungan Kerja</option></select></div>' +
                '<div class="field"><label>Kategori *</label><select name="kategori">' + allKat.map(function (k) { return '<option>' + UI.esc(k) + '</option>'; }).join('') + '</select></div>' +
                '<div class="field"><label>Urgensi *</label><select name="urgensi"><option>Sedang</option><option>Tinggi</option><option>Darurat</option><option>Rendah</option></select></div>' +
              '</div>' +
              '<div class="field"><label>Judul Laporan *</label><input name="judul" type="text" required minlength="10" maxlength="150" placeholder="Minimal 10 karakter"></div>' +
              '<div class="field"><label>Kronologi Masalah *</label><textarea name="kronologi" required minlength="30" placeholder="Jelaskan kronologi lengkap minimal 30 karakter…"></textarea></div>' +
              '<div class="grid-2">' +
                '<div class="field"><label>Divisi</label><select name="divisi"><option value="">-- Opsional --</option>' + divs.map(function (x) { return '<option>' + UI.esc(x) + '</option>'; }).join('') + '</select></div>' +
                '<div class="field"><label>Lokasi Kejadian</label><input name="lokasi_kejadian" type="text" placeholder="Opsional"></div>' +
              '</div>' +
              '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px">' +
                '<button type="button" class="btn btn-outline" id="cm-batal">Batal</button>' +
                '<button type="submit" class="btn btn-primary" id="cm-save">Simpan Aduan</button>' +
              '</div>' +
            '</form>',
          onMount: function (bg, close) {
            bg.querySelector('#cm-batal').onclick = close;
            bg.querySelector('#form-manual-aduan').onsubmit = function (e) {
              e.preventDefault();
              var fd = new FormData(this);
              var pl = {};
              fd.forEach(function (v, k) { pl[k] = v; });
              var btn = bg.querySelector('#cm-save'); btn.disabled = true;
              T('laporan.createManual', pl, {
                sesudah: [['laporan.list', lapQuery(st)], ['auth.boot', {}]]
              }).then(function (r) {
                close();
                UI.toast('Aduan manual ' + r.id_laporan + ' berhasil dicatat (Kunci: ' + r.secret_key + ').', 'ok');
                Router.muatUlang(false);
              }).catch(function (err) {
                btn.disabled = false;
                UI.toast(err.message || 'Periksa kembali isian formulir.', 'err');
              });
            };
          }
        });
      };
    });
  }

  // ============================================
  // 8. DETAIL KASUS, CHAT, CATATAN INTERNAL & BREAK-GLASS
  // ============================================
  function renderCaseDetail(ctx) {
    var id = ctx.params.id;
    return Q('laporan.detail', { id_laporan: id }, { paksa: ctx.paksa, ttl: 15000 }).then(function (d) {
      if (ctx.basi()) return;
      var l = d.laporan;
      var pesan = d.pesan || [];
      var catatan = d.catatan || [];
      var isSA = Sesi.me && Sesi.me.role === 'SUPER_ADMIN';
      var pics = (Sesi.boot && Sesi.boot.pic_list) || [];
      var tabAktif = (HST['detail-tab'] || 'balas');

      var stOpts = ['Diterima', 'Verifikasi', 'Investigasi', 'Tindak Lanjut', 'Selesai', 'Ditutup'].map(function (s) {
        return '<option value="' + s + '"' + (l.status === s ? ' selected' : '') + '>' + s + '</option>';
      }).join('');
      var picOpts = '<option value="">-- Belum ditugaskan --</option>' + pics.map(function (p) {
        return '<option value="' + UI.esc(p.nama) + '"' + (l.pic_admin === p.nama ? ' selected' : '') + '>' + UI.esc(p.nama) + '</option>';
      }).join('');

      var chatHtml = pesan.length
        ? pesan.map(function (m) {
            var isAdm = m.pengirim_role === 'ADMIN';
            return '<div class="msg ' + (isAdm ? 'msg-pelapor' : 'msg-admin') + '">' +
              '<div class="msg-meta"><span>' + UI.esc(isAdm ? 'Tim Independen (Anda)' : 'Pelapor Anonim') + '</span><span>' + UI.fmtTgl(m.created_at, true) + '</span></div>' +
              '<div>' + UI.esc(m.isi_pesan).replace(/\n/g, '<br>') + '</div>' +
            '</div>';
          }).join('')
        : '<div class="empty-mini">Belum ada percakapan dengan pelapor.</div>';

      var notesHtml = catatan.length
        ? catatan.map(function (c) {
            return '<div class="note-item"><div class="note-item-h"><span>' + UI.esc(c.admin_nama) + '</span><span>' + UI.fmtTgl(c.created_at, true) + '</span></div><div>' + UI.esc(c.isi_catatan).replace(/\n/g, '<br>') + '</div></div>';
          }).join('')
        : '<div class="empty-mini">Belum ada catatan internal tim untuk kasus ini.</div>';

      ctx.el.innerHTML =
        '<div class="page-head">' +
          '<div>' +
            '<div class="crumb"><a href="#/admin/laporan">' + ikon('arrow-left', 'ic-xs') + ' Manajemen Laporan</a> / <span>' + UI.esc(l.id_laporan) + '</span></div>' +
            '<h1 style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
              '<span class="mono" style="color:var(--primary)">' + UI.esc(l.id_laporan) + '</span>' +
              UI.badgeUrgensi(l.urgensi) + UI.badgeSla(l.sla_kode, l.sla_label) +
            '</h1>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
            '<select id="dt-status" class="status-select st-' + UI.esc(l.status) + '" style="height:38px;padding:0 12px" aria-label="Status kasus">' + stOpts + '</select>' +
            '<select id="dt-pic" style="height:38px;padding:0 12px;border-radius:10px;border:1.5px solid var(--outline-strong);background:var(--surface);font-size:13px" aria-label="PIC Penangan">' + picOpts + '</select>' +
            '<button type="button" class="btn btn-outline-primary btn-sm" id="dt-pdf">' + ikon('download', 'ic-xs') + '<span>Berita Acara PDF</span></button>' +
            (isSA ? '<button type="button" class="btn btn-outline-danger btn-sm" id="dt-archive">' + ikon('archive', 'ic-xs') + '<span>Arsipkan</span></button>' : '') +
          '</div>' +
        '</div>' +

        '<div class="detail-grid">' +
          '<div style="display:grid;gap:18px">' +
            '<div class="card card-pad">' +
              '<h2 style="font-size:19px;margin-bottom:14px">' + UI.esc(l.judul) + '</h2>' +
              '<div class="meta-grid">' +
                '<div class="meta-item"><small>Lingkup Isu</small><b>' + UI.esc(l.lingkup_isu) + '</b></div>' +
                '<div class="meta-item"><small>Kategori</small><b>' + UI.esc(l.kategori) + '</b></div>' +
                '<div class="meta-item"><small>Divisi Terkait</small><b>' + UI.esc(l.divisi || '-') + '</b></div>' +
                '<div class="meta-item"><small>Tanggal &amp; Lokasi Kejadian</small><b>' + UI.esc(l.tanggal_kejadian || '-') + ' · ' + UI.esc(l.lokasi_kejadian || '-') + '</b></div>' +
                '<div class="meta-item"><small>Diterima Pada</small><b>' + UI.fmtTgl(l.created_at, true) + '</b></div>' +
                '<div class="meta-item"><small>Target SLA</small><b>' + UI.fmtTgl(l.sla_due_at, true) + '</b></div>' +
              '</div>' +
              '<div style="font-size:12.5px;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:6px">Kronologi Lengkap</div>' +
              '<div class="kron-box">' + UI.esc(l.kronologi) + '</div>' +
            '</div>' +

            '<div class="card card-pad">' +
              '<h3 style="font-size:15.5px;margin-bottom:12px">Bukti Pendukung (PDF Privat)</h3>' +
              (l.bukti_ada
                ? '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 14px;background:var(--primary-soft);border:1px solid var(--primary-border);border-radius:12px">' +
                    '<div><div style="font-weight:700">' + ikon('file-text', 'ic-sm') + ' ' + UI.esc(l.bukti_nama_file) + '</div><small style="color:var(--muted)">Akses bukti ini otomatis dicatat pada Audit Log (VIEW_EVIDENCE).</small></div>' +
                    '<button type="button" class="btn btn-primary btn-sm" id="dt-view-ev">' + ikon('download', 'ic-xs') + '<span>Pratinjau / Unduh PDF</span></button>' +
                  '</div>'
                : '<p style="color:var(--subtle);font-size:13.5px">Pelapor tidak melampirkan dokumen bukti PDF.</p>') +
            '</div>' +

            '<div class="card card-pad">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px">' +
                '<h3 style="font-size:15.5px;display:flex;align-items:center;gap:8px">' + ikon('shield-check', 'ic-sm') + '<span>Identitas Pelapor (Terlindungi)</span></h3>' +
                '<span class="badge b-blue">Terenkripsi &amp; Masked</span>' +
              '</div>' +
              '<div class="grid-2" style="background:var(--bg);padding:14px;border-radius:12px;border:1px solid var(--outline)">' +
                '<div class="meta-item"><small>Email Tersamar</small><b class="mono">' + UI.esc(l.email_masked) + '</b></div>' +
                '<div class="meta-item"><small>WhatsApp Tersamar</small><b class="mono">' + UI.esc(l.wa_masked) + '</b></div>' +
              '</div>' +
              (isSA
                ? '<div style="margin-top:14px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
                    '<small style="color:var(--muted)">Khusus Super Admin: Pembukaan kontak darurat mewajibkan alasan resmi dan tercatat permanen di Audit Log.</small>' +
                    '<button type="button" class="btn btn-outline-danger btn-sm" id="dt-break-glass">' + ikon('unlock', 'ic-xs') + '<span>Buka Kontak Darurat (Break-Glass)</span></button>' +
                  '</div>'
                : '<p style="margin-top:10px;font-size:12.5px;color:var(--subtle)">Kontak asli pelapor disembunyikan demi perlindungan identitas. Hubungi Super Admin untuk ekskalasi darurat.</p>') +
            '</div>' +
          '</div>' +

          '<div class="card card-pad">' +
            '<div class="tabs">' +
              '<button type="button" class="tab-btn ' + (tabAktif === 'balas' ? 'on' : '') + '" data-dtab="balas">' + ikon('message-square', 'ic-xs') + '<span>Balas Pelapor</span><span class="badge b-blue">' + pesan.length + '</span></button>' +
              '<button type="button" class="tab-btn ' + (tabAktif === 'catatan' ? 'on-amber' : '') + '" data-dtab="catatan">' + ikon('lock', 'ic-xs') + '<span>Catatan Internal Tim</span><span class="badge b-amber">' + catatan.length + '</span></button>' +
            '</div>' +

            '<div id="pane-balas" style="' + (tabAktif === 'balas' ? '' : 'display:none') + '">' +
              '<div class="callout callout-info" style="margin-bottom:12px;padding:10px 12px;font-size:12.5px">' + ikon('info', 'ic-xs') + '<span>Pesan di tab ini <b>terlihat oleh pelapor</b> di halaman Lacak Laporan dan memicu email notifikasi netral.</span></div>' +
              '<div class="chat-box" id="adm-chat-box">' + chatHtml + '</div>' +
              '<form class="chat-form" id="form-adm-reply">' +
                '<textarea id="adm-reply-in" required maxlength="2000" placeholder="Tulis balasan klarifikasi untuk pelapor…"></textarea>' +
                '<button type="submit" class="btn btn-primary" id="btn-adm-reply">' + ikon('send', 'ic-xs') + '<span>Kirim</span></button>' +
              '</form>' +
            '</div>' +

            '<div id="pane-catatan" style="' + (tabAktif === 'catatan' ? '' : 'display:none') + '">' +
              '<div class="callout callout-warn" style="margin-bottom:12px;padding:10px 12px;font-size:12.5px">' + ikon('lock', 'ic-xs') + '<span><b>Rahasia Internal:</b> Hanya terlihat oleh Tim Independen, tidak pernah tampil ke pelapor.</span></div>' +
              '<div style="display:grid;gap:10px;max-height:380px;overflow-y:auto;margin-bottom:12px">' + notesHtml + '</div>' +
              '<form class="chat-form" id="form-adm-note">' +
                '<textarea id="adm-note-in" required maxlength="2500" placeholder="Catat temuan investigasi atau koordinasi internal tim…"></textarea>' +
                '<button type="submit" class="btn btn-amber" id="btn-adm-note">Simpan</button>' +
              '</form>' +
            '</div>' +
          '</div>' +
        '</div>';

      // Tab switch instan (0ms, no network)
      ctx.on('click', '[data-dtab]', function (e, btn) {
        var t = btn.getAttribute('data-dtab');
        HST['detail-tab'] = t;
        ctx.el.querySelector('#pane-balas').style.display = t === 'balas' ? '' : 'none';
        ctx.el.querySelector('#pane-catatan').style.display = t === 'catatan' ? '' : 'none';
        ctx.el.querySelectorAll('[data-dtab]').forEach(function (b) {
          var bt = b.getAttribute('data-dtab');
          b.className = 'tab-btn' + (bt === t ? (bt === 'catatan' ? ' on-amber' : ' on') : '');
        });
      });

      // Update status & PIC
      ctx.el.querySelector('#dt-status').onchange = function () {
        var stBaru = this.value;
        T('laporan.update', { id_laporan: id, status: stBaru }, {
          sesudah: [['laporan.detail', { id_laporan: id }], ['auth.boot', {}]]
        }).then(function () {
          UI.toast('Status diperbarui ke ' + stBaru + ' & email netral dijadwalkan.', 'ok');
          Router.muatUlang(false);
        }).catch(function (err) { UI.toast(err.message, 'err'); Router.muatUlang(false); });
      };

      ctx.el.querySelector('#dt-pic').onchange = function () {
        var picBaru = this.value;
        T('laporan.update', { id_laporan: id, pic_admin: picBaru }, {
          sesudah: [['laporan.detail', { id_laporan: id }]]
        }).then(function () {
          UI.toast('PIC kasus diperbarui.', 'ok');
          Router.muatUlang(false);
        }).catch(function (err) { UI.toast(err.message, 'err'); });
      };

      // Berita Acara PDF
      ctx.el.querySelector('#dt-pdf').onclick = function () {
        var b = this; b.disabled = true;
        T('laporan.exportPdf', { id_laporan: id }).then(function (pdf) {
          UI.unduhBase64Pdf(pdf);
          UI.toast('Berita Acara PDF siap.', 'ok');
        }).catch(function (err) { UI.toast(err.message, 'err'); }).finally(function () { b.disabled = false; });
      };

      // View Evidence PDF (Audited)
      var bEv = ctx.el.querySelector('#dt-view-ev');
      if (bEv) bEv.onclick = function () {
        bEv.disabled = true;
        T('laporan.evidencePdf', { id_laporan: id }).then(function (pdf) {
          UI.unduhBase64Pdf(pdf);
          UI.toast('Akses bukti dicatat di Audit Log.', 'info');
        }).catch(function (err) { UI.toast(err.message, 'err'); }).finally(function () { bEv.disabled = false; });
      };

      // Balas Pelapor
      ctx.el.querySelector('#form-adm-reply').onsubmit = function (e) {
        e.preventDefault();
        var teks = ctx.el.querySelector('#adm-reply-in').value.trim();
        if (teks.length < 2) return;
        var b = ctx.el.querySelector('#btn-adm-reply'); b.disabled = true;
        T('laporan.replyAdmin', { id_laporan: id, pesan: teks }, {
          sesudah: [['laporan.detail', { id_laporan: id }]]
        }).then(function () {
          UI.toast('Balasan terkirim & email notifikasi netral dijadwalkan.', 'ok');
          Router.muatUlang(false);
        }).catch(function (err) { b.disabled = false; UI.toast(err.message, 'err'); });
      };

      // Catatan Internal
      ctx.el.querySelector('#form-adm-note').onsubmit = function (e) {
        e.preventDefault();
        var teks = ctx.el.querySelector('#adm-note-in').value.trim();
        if (teks.length < 3) return;
        var b = ctx.el.querySelector('#btn-adm-note'); b.disabled = true;
        T('laporan.addNote', { id_laporan: id, catatan: teks }, {
          sesudah: [['laporan.detail', { id_laporan: id }]]
        }).then(function () {
          HST['detail-tab'] = 'catatan';
          UI.toast('Catatan internal disimpan.', 'ok');
          Router.muatUlang(false);
        }).catch(function (err) { b.disabled = false; UI.toast(err.message, 'err'); });
      };

      // Break-Glass Modal (Super Admin Only)
      var bBg = ctx.el.querySelector('#dt-break-glass');
      if (bBg) bBg.onclick = function () {
        UI.modal({
          judul: 'Protokol Darurat: Break-Glass Buka Kontak',
          html:
            '<div class="callout callout-err" style="margin-bottom:14px">' + ikon('shield-alert') +
              '<div><b>Peringatan Audit Keamanan Tinggi</b>Tindakan ini akan mendekripsi email &amp; nomor WhatsApp asli pelapor secara sementara dan <b>mencatat identitas Anda beserta alasannya secara permanen di Audit Log</b>.</div>' +
            '</div>' +
            '<form id="form-bg">' +
              '<div class="field"><label for="bg-alasan">Alasan Resmi Pembukaan Kontak (Minimal 15 karakter) *</label>' +
              '<textarea id="bg-alasan" required minlength="15" placeholder="Contoh: Ekskalasi ancaman keselamatan jiwa (K3) yang memerlukan verifikasi darurat langsung dengan pelapor…"></textarea></div>' +
              '<div id="bg-result"></div>' +
              '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px">' +
                '<button type="button" class="btn btn-outline" id="bg-close">Tutup</button>' +
                '<button type="submit" class="btn btn-danger" id="bg-submit">' + ikon('unlock', 'ic-xs') + '<span>Konfirmasi &amp; Catat Audit Log</span></button>' +
              '</div>' +
            '</form>',
          onMount: function (bg, close) {
            bg.querySelector('#bg-close').onclick = close;
            bg.querySelector('#form-bg').onsubmit = function (e) {
              e.preventDefault();
              var alasan = bg.querySelector('#bg-alasan').value.trim();
              if (alasan.length < 15) { UI.toast('Alasan wajib minimal 15 karakter.', 'err'); return; }
              var btn = bg.querySelector('#bg-submit'); btn.disabled = true;
              T('laporan.unmask', { id_laporan: id, alasan: alasan }).then(function (r) {
                btn.style.display = 'none';
                bg.querySelector('#bg-alasan').disabled = true;
                bg.querySelector('#bg-result').innerHTML =
                  '<div class="callout callout-ok" style="margin-top:12px;display:block">' +
                    '<b>Kontak Terdekripsi (Hanya Tampil di Sesi Modal Ini):</b>' +
                    '<div style="margin-top:8px;display:grid;gap:6px">' +
                      '<div style="display:flex;justify-content:space-between;align-items:center"><span>Email: <b class="mono">' + UI.esc(r.email) + '</b></span><button type="button" class="btn btn-sm btn-outline" id="cp-em">Salin</button></div>' +
                      '<div style="display:flex;justify-content:space-between;align-items:center"><span>WhatsApp: <b class="mono">' + UI.esc(r.wa) + '</b></span><button type="button" class="btn btn-sm btn-outline" id="cp-wa">Salin</button></div>' +
                    '</div>' +
                  '</div>';
                bg.querySelector('#cp-em').onclick = function () { UI.salin(r.email, 'Email'); };
                bg.querySelector('#cp-wa').onclick = function () { UI.salin(r.wa, 'Nomor WhatsApp'); };
                UI.toast('Akses Break-Glass dicatat pada Audit Log.', 'warn');
              }).catch(function (err) {
                btn.disabled = false;
                UI.toast(err.message, 'err');
              });
            };
          }
        });
      };

      // Archive Soft Delete (Super Admin Only)
      var bArc = ctx.el.querySelector('#dt-archive');
      if (bArc) bArc.onclick = function () {
        UI.modal({
          judul: 'Arsipkan Laporan ' + id,
          html:
            '<p style="color:var(--muted);margin-bottom:12px">Laporan yang diarsipkan akan disembunyikan dari daftar aktif (soft-delete) dan tetap tercatat pada Audit Log.</p>' +
            '<form id="form-arc">' +
              '<div class="field"><label>Alasan Pengarsipan (Minimal 10 karakter) *</label><textarea id="arc-alasan" required minlength="10" placeholder="Mis. Laporan duplikat dari tiket LA-2026-0040"></textarea></div>' +
              '<div style="display:flex;justify-content:flex-end;gap:10px;margin-top:14px">' +
                '<button type="button" class="btn btn-outline" id="arc-batal">Batal</button>' +
                '<button type="submit" class="btn btn-danger" id="arc-ok">Arsipkan Kasus</button>' +
              '</div>' +
            '</form>',
          onMount: function (bg, close) {
            bg.querySelector('#arc-batal').onclick = close;
            bg.querySelector('#form-arc').onsubmit = function (e) {
              e.preventDefault();
              var alasan = bg.querySelector('#arc-alasan').value.trim();
              var btn = bg.querySelector('#arc-ok'); btn.disabled = true;
              T('laporan.archive', { id_laporan: id, alasan: alasan }, {
                sesudah: [['auth.boot', {}]]
              }).then(function () {
                close();
                UI.toast('Laporan ' + id + ' diarsipkan.', 'ok');
                Router.ke('#/admin/laporan');
              }).catch(function (err) { btn.disabled = false; UI.toast(err.message, 'err'); });
            };
          }
        });
      };
    });
  }

  // ============================================
  // 9. TATA KELOLA SUPER ADMIN (Pengguna, Pengaturan SLA, Audit Log, Migrasi DB)
  // ============================================
  function renderTataKelola(ctx) {
    var tab = HST['tk-tab'] || 'pengguna';
    var auditFilter = HST['tk-audit'] || { aksi: '', id_laporan: '', page: 1 };

    // 1 batch untuk 3 data tab sekaligus (Turbo 2 §1 & §4.2!)
    return Promise.all([
      Q('admin.list', {}, { paksa: ctx.paksa }),
      Q('settings.get', {}, { paksa: ctx.paksa }),
      Q('audit.list', auditFilter, { paksa: ctx.paksa })
    ]).then(function (hasil) {
      if (ctx.basi()) return;
      var admins = hasil[0] || [];
      var set = hasil[1] || {};
      var audit = hasil[2] || { items: [], total: 0, page: 1, totalPages: 1 };

      var admRows = admins.map(function (a) {
        return '<tr>' +
          '<td><b>' + UI.esc(a.nama_lengkap) + '</b><div class="cell-sub">' + UI.esc(a.id_admin) + '</div></td>' +
          '<td class="mono" style="font-size:13px">' + UI.esc(a.email) + '</td>' +
          '<td><span class="badge ' + (a.role === 'SUPER_ADMIN' ? 'b-purple' : 'b-blue') + '">' + UI.esc(a.role) + '</span></td>' +
          '<td><span class="badge ' + (a.status_aktif ? 'b-green' : 'b-err') + '">' + (a.status_aktif ? 'Aktif' : 'Nonaktif') + '</span></td>' +
          '<td class="tnum">' + UI.fmtTgl(a.last_login, true) + '</td>' +
          '<td style="text-align:right;white-space:nowrap">' +
            '<button type="button" class="btn btn-outline btn-sm" data-adm-reset="' + UI.esc(a.id_admin) + '" data-adm-em="' + UI.esc(a.email) + '">Reset Sandi</button> ' +
            '<button type="button" class="btn btn-outline-danger btn-sm" data-adm-toggle="' + UI.esc(a.id_admin) + '">' + (a.status_aktif ? 'Nonaktifkan' : 'Aktifkan') + '</button>' +
          '</td>' +
        '</tr>';
      }).join('');

      var auditRows = (audit.items || []).length
        ? audit.items.map(function (r) {
            var bCls = r.aksi === 'UNMASK_CONTACT' ? 'b-err' : (r.aksi === 'ARCHIVE_CASE' ? 'b-orange' : 'b-blue');
            return '<tr>' +
              '<td class="mono tnum" style="font-size:12px;white-space:nowrap">' + UI.esc(String(r.timestamp).replace('T', ' ').slice(0, 19)) + '</td>' +
              '<td><b>' + UI.esc(r.actor_email) + '</b><div class="cell-sub">' + UI.esc(r.actor_role) + '</div></td>' +
              '<td><span class="badge ' + bCls + '">' + UI.esc(r.aksi) + '</span></td>' +
              '<td class="mono" style="font-size:12.5px">' + UI.esc(r.id_laporan) + '</td>' +
              '<td>' + UI.esc(r.detail_alasan) + '</td>' +
            '</tr>';
          }).join('')
        : '<tr><td colspan="5" class="empty-mini">Belum ada aktivitas audit untuk filter ini.</td></tr>';

      ctx.el.innerHTML =
        '<div class="page-head">' +
          '<div><h1>Tata Kelola Super Admin</h1><p>Kelola akun Tim Independen, target SLA, Security Audit Log, dan utilitas migrasi database.</p></div>' +
          '<button type="button" class="btn btn-outline btn-sm" id="btn-clear-srv-cache">' + ikon('refresh', 'ic-xs') + '<span>Segarkan Cache Server</span></button>' +
        '</div>' +

        '<div class="card card-pad">' +
          '<div class="tabs">' +
            '<button type="button" class="tab-btn ' + (tab === 'pengguna' ? 'on' : '') + '" data-tktab="pengguna">' + ikon('users', 'ic-xs') + '<span>1. Pengguna Admin</span></button>' +
            '<button type="button" class="tab-btn ' + (tab === 'pengaturan' ? 'on' : '') + '" data-tktab="pengaturan">' + ikon('settings', 'ic-xs') + '<span>2. Pengaturan, Logo &amp; SLA</span></button>' +
            '<button type="button" class="tab-btn ' + (tab === 'audit' ? 'on' : '') + '" data-tktab="audit">' + ikon('activity', 'ic-xs') + '<span>3. Security Audit Log</span></button>' +
            '<button type="button" class="tab-btn ' + (tab === 'migrasi' ? 'on' : '') + '" data-tktab="migrasi">' + ikon('database', 'ic-xs') + '<span>4. Migrasi Database</span></button>' +
          '</div>' +

          // TAB 1: PENGGUNA
          '<div data-tkpane="pengguna" style="' + (tab === 'pengguna' ? '' : 'display:none') + '">' +
            '<div class="toolbar"><h3 style="font-size:16px">Daftar Akun Tim Independen</h3><button type="button" class="btn btn-primary btn-sm" id="btn-add-adm">' + ikon('plus', 'ic-xs') + '<span>Tambah Admin</span></button></div>' +
            '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Nama</th><th>Email</th><th>Peran</th><th>Status</th><th>Login Terakhir</th><th></th></tr></thead><tbody>' + admRows + '</tbody></table></div>' +
          '</div>' +

          // TAB 2: PENGATURAN, LOGO & SLA
          '<div data-tkpane="pengaturan" style="' + (tab === 'pengaturan' ? '' : 'display:none') + '">' +
            '<form id="form-settings">' +
              '<div class="logo-cfg-sec">' +
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">' +
                  '<div><h3 style="font-size:15.5px">Identitas Visual: Brand Logo &amp; Favicon</h3><p style="font-size:12.5px;color:var(--muted)">Unggah berkas gambar (PNG/SVG/ICO/WebP, otomatis dikompres tajam) atau tempel URL gambar HTTPS.</p></div>' +
                '</div>' +
                '<div class="grid-2">' +
                  // 1) BRAND LOGO / HEADER LOGO
                  '<div class="logo-cfg-box">' +
                    '<div class="logo-cfg-head"><b>1. Brand Logo / Header Logo</b><small>Tampil di Navbar Beranda LaporAman, Footer, &amp; Sidebar Admin</small></div>' +
                    '<div class="logo-prev-dual">' +
                      '<div class="logo-prev-navy" id="prev-brand-navy"></div>' +
                      '<div class="logo-prev-light" id="prev-brand-light"></div>' +
                    '</div>' +
                    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
                      '<label class="btn btn-outline-primary btn-sm" style="cursor:pointer">' + ikon('upload', 'ic-xs') + '<span>Unggah Logo</span><input type="file" id="up-brand-logo" accept="image/*" hidden></label>' +
                      '<button type="button" class="btn btn-outline btn-sm" id="rst-brand-logo">Reset Bawaan</button>' +
                    '</div>' +
                    '<div class="field" style="margin:0"><input id="in-brand-logo" name="BRAND_LOGO_URL" type="text" placeholder="https://.../logo.png atau unggah gambar di atas" value="' + UI.esc(set.BRAND_LOGO_URL || '') + '"></div>' +
                  '</div>' +

                  // 2) FAVICON & APP ICON
                  '<div class="logo-cfg-box">' +
                    '<div class="logo-cfg-head"><b>2. Favicon &amp; App Icon</b><small>Ikon di Tab Browser (mengganti ikon bola dunia) &amp; Shortcut HP</small></div>' +
                    '<div class="tab-mock-wrap">' +
                      '<div class="tab-mock">' +
                        '<span class="tab-mock-ic" id="prev-favicon-ic"></span>' +
                        '<span class="tab-mock-txt">Beranda — LaporAman</span>' +
                        '<span class="tab-mock-x">×</span>' +
                      '</div>' +
                    '</div>' +
                    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
                      '<label class="btn btn-outline-primary btn-sm" style="cursor:pointer">' + ikon('upload', 'ic-xs') + '<span>Unggah Favicon</span><input type="file" id="up-favicon" accept="image/*,.ico" hidden></label>' +
                      '<button type="button" class="btn btn-outline btn-sm" id="rst-favicon">Reset Bawaan</button>' +
                    '</div>' +
                    '<div class="field" style="margin:0"><input id="in-favicon" name="FAVICON_URL" type="text" placeholder="https://.../favicon.png atau unggah ikon di atas" value="' + UI.esc(set.FAVICON_URL || '') + '"></div>' +
                  '</div>' +
                '</div>' +
              '</div>' +

              '<div class="grid-2">' +
                '<div class="field"><label>Nama Perusahaan / Organisasi</label><input name="APP_ORG_NAME" type="text" value="' + UI.esc(set.APP_ORG_NAME) + '"></div>' +
                '<div class="field"><label>Email Penerima Alert Darurat &amp; SLA (pisah koma)</label><input name="ALERT_EMAILS" type="text" value="' + UI.esc(set.ALERT_EMAILS) + '"></div>' +
              '</div>' +
              '<h3 style="font-size:15px;margin:14px 0 10px">Target SLA Respon Awal (Hari Kerja)</h3>' +
              '<div class="grid-3" style="grid-template-columns:repeat(4,minmax(0,1fr))">' +
                '<div class="field"><label>Darurat (hari)</label><input name="SLA_DARURAT_HARI" type="number" min="1" max="30" value="' + UI.esc(set.SLA_DARURAT_HARI) + '"></div>' +
                '<div class="field"><label>Tinggi (hari)</label><input name="SLA_TINGGI_HARI" type="number" min="1" max="30" value="' + UI.esc(set.SLA_TINGGI_HARI) + '"></div>' +
                '<div class="field"><label>Sedang (hari)</label><input name="SLA_SEDANG_HARI" type="number" min="1" max="60" value="' + UI.esc(set.SLA_SEDANG_HARI) + '"></div>' +
                '<div class="field"><label>Rendah (hari)</label><input name="SLA_RENDAH_HARI" type="number" min="1" max="90" value="' + UI.esc(set.SLA_RENDAH_HARI) + '"></div>' +
              '</div>' +
              '<div class="field"><label>Daftar Divisi (pisah koma)</label><input name="DAFTAR_DIVISI" type="text" value="' + UI.esc(set.DAFTAR_DIVISI) + '"></div>' +
              '<div class="field"><label>Kategori Lingkungan Kerja (pisah koma)</label><input name="DAFTAR_KATEGORI_INTERNAL" type="text" value="' + UI.esc(set.DAFTAR_KATEGORI_INTERNAL) + '"></div>' +
              '<div class="field"><label>Kategori Luar Lingkungan Kerja (pisah koma)</label><input name="DAFTAR_KATEGORI_EKSTERNAL" type="text" value="' + UI.esc(set.DAFTAR_KATEGORI_EKSTERNAL) + '"></div>' +
              '<div class="field"><label>Pengumuman Beranda Publik</label><input name="PENGUMUMAN_KANAL" type="text" value="' + UI.esc(set.PENGUMUMAN_KANAL) + '"></div>' +
              '<div style="display:flex;justify-content:flex-end;margin-top:14px"><button type="submit" class="btn btn-accent" id="btn-save-set">Simpan Pengaturan</button></div>' +
            '</form>' +
          '</div>' +

          // TAB 3: AUDIT LOG
          '<div data-tkpane="audit" style="' + (tab === 'audit' ? '' : 'display:none') + '">' +
            '<div class="toolbar">' +
              '<div class="toolbar-l filter-selects">' +
                '<select id="aud-aksi"><option value="">Semua Aksi</option>' +
                  ['LOGIN', 'CREATE_MANUAL', 'UPDATE_STATUS', 'EDIT_CASE', 'VIEW_EVIDENCE', 'UNMASK_CONTACT', 'EXPORT_DATA', 'ARCHIVE_CASE', 'MANAGE_ADMIN', 'UPDATE_SETTINGS', 'MIGRATE_DB']
                    .map(function (x) { return '<option value="' + x + '"' + (auditFilter.aksi === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') +
                '</select>' +
                '<input id="aud-tiket" type="text" placeholder="Filter Kode Tiket…" value="' + UI.esc(auditFilter.id_laporan || '') + '" style="height:34px;padding:0 10px;border-radius:9px;border:1px solid var(--outline-strong)">' +
              '</div>' +
              '<button type="button" class="btn btn-outline-primary btn-sm" id="btn-aud-csv">' + ikon('download', 'ic-xs') + '<span>Ekspor Log CSV</span></button>' +
            '</div>' +
            '<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Waktu</th><th>Aktor</th><th>Aksi</th><th>ID Laporan</th><th>Detail / Alasan</th></tr></thead><tbody>' + auditRows + '</tbody></table></div>' +
            '<div class="pager"><span class="tnum">Halaman ' + audit.page + ' dari ' + audit.totalPages + ' (' + audit.total + ' log)</span>' +
              '<div class="pager-acts">' +
                '<button type="button" class="btn btn-outline btn-sm" id="aud-prev"' + (audit.page <= 1 ? ' disabled' : '') + '>Sebelumnya</button>' +
                '<button type="button" class="btn btn-outline btn-sm" id="aud-next"' + (audit.page >= audit.totalPages ? ' disabled' : '') + '>Berikutnya</button>' +
              '</div></div>' +
          '</div>' +

          // TAB 4: MIGRASI DATABASE SPREADSHEET
          '<div data-tkpane="migrasi" style="' + (tab === 'migrasi' ? '' : 'display:none') + '">' +
            '<div class="callout callout-info" style="margin-bottom:16px">' + ikon('database') +
              '<div><b>Migrasi &amp; Delta-Sync Aman Antar-Spreadsheet (Read-Only Sumber)</b>' +
              'Spreadsheet lama hanya dibaca dan tidak pernah diubah. Pencocokan dilakukan berdasarkan nama header secara idempoten (aman diulang sebelum cutover tanpa duplikasi).</div>' +
            '</div>' +
            '<div class="field">' +
              '<label for="mig-src">ID atau URL Spreadsheet LaporAman Lama</label>' +
              '<input id="mig-src" type="text" placeholder="https://docs.google.com/spreadsheets/d/1AbCdEf.../edit atau ID saja">' +
              '<span class="field-hint">Pastikan spreadsheet lama berada di akun Google yang sama agar ID file bukti Drive tetap valid.</span>' +
            '</div>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">' +
              '<button type="button" class="btn btn-primary" id="btn-mig-scan">' + ikon('search', 'ic-xs') + '<span>1. Pindai (Dry-Run)</span></button>' +
              '<button type="button" class="btn btn-accent" id="btn-mig-run" disabled>' + ikon('database', 'ic-xs') + '<span>2. Eksekusi Delta-Sync</span></button>' +
            '</div>' +
            '<div id="mig-out" style="margin-top:18px"></div>' +
          '</div>' +
        '</div>';

      // Tab switcher
      ctx.on('click', '[data-tktab]', function (e, btn) {
        var t = btn.getAttribute('data-tktab');
        HST['tk-tab'] = t;
        ctx.el.querySelectorAll('[data-tktab]').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tktab') === t); });
        ctx.el.querySelectorAll('[data-tkpane]').forEach(function (p) { p.style.display = p.getAttribute('data-tkpane') === t ? '' : 'none'; });
      });

      // Clear server cache
      ctx.el.querySelector('#btn-clear-srv-cache').onclick = function () {
        T('system.clearCache', {}).then(function () {
          Data.hapusSemua();
          UI.toast('Cache L1/L2 server & peramban telah dibersihkan.', 'ok');
          Router.muatUlang(true);
        }).catch(function (err) { UI.toast(err.message, 'err'); });
      };

      // Tambah admin modal
      ctx.el.querySelector('#btn-add-adm').onclick = function () {
        UI.modal({
          judul: 'Tambah Akun Admin Tim Independen',
          html:
            '<form id="form-new-adm">' +
              '<div class="field"><label>Nama Lengkap *</label><input name="nama_lengkap" type="text" required minlength="3"></div>' +
              '<div class="field"><label>Email Login *</label><input name="email" type="email" required></div>' +
              '<div class="field"><label>Peran *</label><select name="role"><option value="INVESTIGATOR">INVESTIGATOR (Kontak Masked)</option><option value="SUPER_ADMIN">SUPER_ADMIN (Akses Penuh)</option></select></div>' +
              '<div class="field"><label>Kata Sandi Awal (Min. 8 karakter) *</label><input name="password" type="password" required minlength="8"></div>' +
              '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" class="btn btn-outline" id="na-batal">Batal</button><button type="submit" class="btn btn-primary" id="na-ok">Simpan Admin</button></div>' +
            '</form>',
          onMount: function (bg, close) {
            bg.querySelector('#na-batal').onclick = close;
            bg.querySelector('#form-new-adm').onsubmit = function (e) {
              e.preventDefault();
              var fd = new FormData(this);
              var pl = { mode: 'create' };
              fd.forEach(function (v, k) { pl[k] = v; });
              var b = bg.querySelector('#na-ok'); b.disabled = true;
              T('admin.save', pl, { sesudah: [['admin.list', {}]] }).then(function () {
                close();
                UI.toast('Akun admin baru berhasil ditambahkan.', 'ok');
                Router.muatUlang(false);
              }).catch(function (err) { b.disabled = false; UI.toast(err.message, 'err'); });
            };
          }
        });
      };

      // Toggle aktif & Reset password admin
      ctx.on('click', '[data-adm-toggle]', function (e, btn) {
        var idAdm = btn.getAttribute('data-adm-toggle');
        btn.disabled = true;
        T('admin.save', { mode: 'toggleActive', id_admin: idAdm }, { sesudah: [['admin.list', {}]] }).then(function () {
          UI.toast('Status akun admin diperbarui.', 'ok');
          Router.muatUlang(false);
        }).catch(function (err) { btn.disabled = false; UI.toast(err.message, 'err'); });
      });

      ctx.on('click', '[data-adm-reset]', function (e, btn) {
        var idAdm = btn.getAttribute('data-adm-reset');
        var em = btn.getAttribute('data-adm-em');
        UI.modal({
          judul: 'Reset Kata Sandi: ' + em,
          html:
            '<form id="form-rp">' +
              '<div class="field"><label>Kata Sandi Baru (Min. 8 karakter) *</label><input id="rp-val" type="password" required minlength="8"></div>' +
              '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" class="btn btn-outline" id="rp-batal">Batal</button><button type="submit" class="btn btn-primary" id="rp-ok">Simpan Sandi Baru</button></div>' +
            '</form>',
          onMount: function (bg, close) {
            bg.querySelector('#rp-batal').onclick = close;
            bg.querySelector('#form-rp').onsubmit = function (e) {
              e.preventDefault();
              var b = bg.querySelector('#rp-ok'); b.disabled = true;
              T('admin.save', { mode: 'resetPassword', id_admin: idAdm, password: bg.querySelector('#rp-val').value }).then(function () {
                close();
                UI.toast('Kata sandi direset & sesi lama dicabut.', 'ok');
              }).catch(function (err) { b.disabled = false; UI.toast(err.message, 'err'); });
            };
          }
        });
      });

      // Live preview & upload Brand Logo + Favicon
      var inBrand = ctx.el.querySelector('#in-brand-logo');
      var inFav = ctx.el.querySelector('#in-favicon');
      var renderLogoPreviews = function () {
        var bVal = (inBrand.value || '').trim();
        var fVal = (inFav.value || '').trim();
        var bOk = Branding.isAman(bVal);
        var fOk = Branding.isAman(fVal);

        var brandImg = bOk
          ? '<span class="brand-ic has-img"><img src="' + UI.esc(bVal) + '" alt="Logo" class="brand-logo-img"></span>'
          : '<span class="brand-ic">' + ikon('shield-check') + '</span>';
        var admImg = bOk
          ? '<span class="adm-brand-ic has-img"><img src="' + UI.esc(bVal) + '" alt="Logo" class="brand-logo-img"></span>'
          : '<span class="adm-brand-ic">' + ikon('shield-check') + '</span>';

        ctx.el.querySelector('#prev-brand-navy').innerHTML = brandImg + '<span style="line-height:1.15"><b style="color:#fff;font-size:13.5px;display:block">LaporAman</b><small style="color:#DBEAFE;font-size:10px">Header Beranda</small></span>';
        ctx.el.querySelector('#prev-brand-light').innerHTML = admImg + '<span style="line-height:1.15"><b style="color:#0F172A;font-size:13.5px;display:block">LaporAman</b><small style="color:#64748B;font-size:10px">Sidebar Admin</small></span>';

        ctx.el.querySelector('#prev-favicon-ic').innerHTML = fOk
          ? '<img src="' + UI.esc(fVal) + '" alt="Favicon" style="width:16px;height:16px;object-fit:contain;display:block;border-radius:3px">'
          : ikon('shield-check', 'ic-xs');
      };
      renderLogoPreviews();

      inBrand.oninput = renderLogoPreviews;
      inFav.oninput = renderLogoPreviews;

      ctx.el.querySelector('#up-brand-logo').onchange = function () {
        var f = this.files && this.files[0];
        if (!f) return;
        var inp = this;
        Branding.kompresGambar(f, 180, 64, false).then(function (dataUrl) {
          inBrand.value = dataUrl;
          renderLogoPreviews();
          UI.toast('Logo siap disimpan (' + Math.round(dataUrl.length * 0.75 / 1024) + ' KB). Klik Simpan Pengaturan.', 'info');
        }).catch(function (err) {
          UI.toast(err.message, 'err');
        }).finally(function () { inp.value = ''; });
      };

      ctx.el.querySelector('#up-favicon').onchange = function () {
        var f = this.files && this.files[0];
        if (!f) return;
        var inp = this;
        Branding.kompresGambar(f, 64, 64, true).then(function (dataUrl) {
          inFav.value = dataUrl;
          renderLogoPreviews();
          UI.toast('Favicon siap disimpan (' + Math.round(dataUrl.length * 0.75 / 1024) + ' KB). Klik Simpan Pengaturan.', 'info');
        }).catch(function (err) {
          UI.toast(err.message, 'err');
        }).finally(function () { inp.value = ''; });
      };

      ctx.el.querySelector('#rst-brand-logo').onclick = function () {
        inBrand.value = '';
        renderLogoPreviews();
      };
      ctx.el.querySelector('#rst-favicon').onclick = function () {
        inFav.value = '';
        renderLogoPreviews();
      };

      // Simpan pengaturan, logo & SLA
      ctx.el.querySelector('#form-settings').onsubmit = function (e) {
        e.preventDefault();
        var fd = new FormData(this);
        var pl = {};
        fd.forEach(function (v, k) { pl[k] = v; });
        var b = ctx.el.querySelector('#btn-save-set'); b.disabled = true;
        T('settings.save', pl, { sesudah: [['settings.get', {}], ['auth.boot', {}], ['public.config', {}]] }).then(function () {
          b.disabled = false;
          Branding.terapkan({ brand_logo_url: pl.BRAND_LOGO_URL, favicon_url: pl.FAVICON_URL });
          UI.toast('Pengaturan, Logo & Favicon berhasil disimpan!', 'ok');
        }).catch(function (err) { b.disabled = false; UI.toast(err.message, 'err'); });
      };

      // Audit Log filter & CSV
      ctx.el.querySelector('#aud-aksi').onchange = function () {
        HST['tk-audit'] = Object.assign({}, auditFilter, { aksi: this.value, page: 1 });
        Router.muatUlang(false);
      };
      ctx.el.querySelector('#aud-tiket').onchange = function () {
        HST['tk-audit'] = Object.assign({}, auditFilter, { id_laporan: this.value.trim(), page: 1 });
        Router.muatUlang(false);
      };
      ctx.el.querySelector('#aud-prev').onclick = function () {
        if (audit.page > 1) { HST['tk-audit'] = Object.assign({}, auditFilter, { page: audit.page - 1 }); Router.muatUlang(false); }
      };
      ctx.el.querySelector('#aud-next').onclick = function () {
        if (audit.page < audit.totalPages) { HST['tk-audit'] = Object.assign({}, auditFilter, { page: audit.page + 1 }); Router.muatUlang(false); }
      };
      ctx.el.querySelector('#btn-aud-csv').onclick = function () {
        var b = this; b.disabled = true;
        T('audit.list', Object.assign({}, auditFilter, { exportCsv: true })).then(function (r) {
          UI.unduhTeks(r.csv, r.fileName, 'text/csv;charset=utf-8;');
          UI.toast('Log audit (' + r.total + ' baris) diekspor.', 'ok');
        }).catch(function (err) { UI.toast(err.message, 'err'); }).finally(function () { b.disabled = false; });
      };

      // Migrasi Database: Dry-Run Pindai & Eksekusi Delta-Sync
      var renderMigResult = function (r) {
        var rows = (r.detail || []).map(function (x) {
          return '<tr><td><b>' + UI.esc(x.sheet) + '</b></td><td class="tnum">' + (x.sourceCount || 0) + '</td><td class="tnum" style="color:var(--ok-ink)">+' + x.inserted + '</td><td class="tnum" style="color:var(--primary)">' + x.updated + '</td><td class="tnum">' + x.skipped + '</td><td>' + UI.esc(x.note || 'Siap') + '</td></tr>';
        }).join('');
        ctx.el.querySelector('#mig-out').innerHTML =
          '<div class="callout ' + (r.mode === 'EKSEKUSI' ? 'callout-ok' : 'callout-warn') + '" style="margin-bottom:12px">' +
            '<div><b>' + (r.mode === 'EKSEKUSI' ? 'Delta-Sync Selesai' : 'Hasil Pindai (Dry-Run — Belum Menulis Data)') + ' · Sumber: ' + UI.esc(r.sumberNama) + '</b>' +
            'Tambah: +' + r.ringkasan.inserted + ' · Perbarui: ' + r.ringkasan.updated + ' · Lewati (sudah ada): ' + r.ringkasan.skipped + '</div>' +
          '</div>' +
          '<div class="tbl-wrap"><table class="tbl" style="min-width:520px"><thead><tr><th>Sheet</th><th>Sumber</th><th>Tambah</th><th>Perbarui</th><th>Lewati</th><th>Keterangan</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
      };

      var btnScan = ctx.el.querySelector('#btn-mig-scan');
      var btnRun = ctx.el.querySelector('#btn-mig-run');
      btnScan.onclick = function () {
        var srcId = ctx.el.querySelector('#mig-src').value.trim();
        if (!srcId) { UI.toast('Masukkan ID atau URL Spreadsheet lama terlebih dahulu.', 'warn'); return; }
        btnScan.disabled = true;
        T('migrasi.pindai', { sourceId: srcId }).then(function (r) {
          renderMigResult(r);
          btnRun.disabled = false;
          UI.toast('Pindai selesai. Periksa tabel sebelum menjalankan Eksekusi.', 'info');
        }).catch(function (err) { UI.toast(err.message, 'err'); }).finally(function () { btnScan.disabled = false; });
      };
      btnRun.onclick = function () {
        var srcId = ctx.el.querySelector('#mig-src').value.trim();
        if (!srcId) return;
        btnRun.disabled = true;
        T('migrasi.eksekusi', { sourceId: srcId }).then(function (r) {
          renderMigResult(r);
          UI.toast('Migrasi delta-sync berhasil dijalankan!', 'ok');
        }).catch(function (err) { btnRun.disabled = false; UI.toast(err.message, 'err'); });
      };
    });
  }

  w.PagesAdmin = {
    register: function () {
      Router.daftar('admin-login', {
        judul: 'Masuk Panel Admin', shell: 'bare', kerangka: 'umum',
        render: renderAdminLogin
      });
      Router.daftar('admin-dashboard', {
        judul: 'Dashboard Eksekutif', shell: 'admin', kerangka: 'dashboard',
        muat: function () { return [['dash.data', { periode: (HST['admin-dashboard'] && HST['admin-dashboard'].periode) || 'bulan' }]]; },
        render: renderDashboard
      });
      Router.daftar('admin-laporan', {
        judul: 'Manajemen Laporan', shell: 'admin', kerangka: 'tabel',
        muat: function (q) { return [['laporan.list', lapQuery(lapState(q || {}))]]; },
        render: renderLaporanList
      });
      Router.daftar('admin-detail', {
        judul: 'Detail Kasus', shell: 'admin', kerangka: 'umum',
        render: renderCaseDetail
      });
      Router.daftar('admin-tatakelola', {
        judul: 'Tata Kelola Super Admin', shell: 'admin', role: 'SUPER_ADMIN', kerangka: 'tabel',
        muat: function () { return [['admin.list', {}], ['settings.get', {}], ['audit.list', { aksi: '', id_laporan: '', page: 1 }]]; },
        render: renderTataKelola
      });
    }
  };
})(window);

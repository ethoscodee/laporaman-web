/**
 * pages-public.js — 4 Layar Portal Publik LaporAman:
 * 1) Beranda Portal Publik (#/)
 * 2) Buat Aduan Rahasia (#/buat-aduan)
 * 3) Konfirmasi & Bukti Tanda Terima (#/konfirmasi)
 * 4) Lacak Laporan & Chat Dua Arah (#/lacak)
 */
(function (w) {
  'use strict';

  var _lastSubmission = null;
  var _trackCred = null;

  function renderBeranda(ctx) {
    return Q('public.config', {}, { paksa: ctx.paksa }).then(function (cfg) {
      if (ctx.basi()) return;
      cfg = cfg || {};
      var sla = cfg.sla || { Darurat: 1, Tinggi: 2, Sedang: 5, Rendah: 7 };

      ctx.el.innerHTML =
        '<section class="hero-wrap">' +
          '<div class="hero-banner">' +
            '<div class="hero-pill">' + ikon('shield-check', 'ic-xs') + ' <span>' + UI.esc(cfg.org_name || 'PT Ethos Kreatif Indonesia') + ' · Enkripsi Server-Side</span></div>' +
            '<h1>Sampaikan Aduan dengan Aman, Terlindungi &amp; Transparan</h1>' +
            '<p class="hero-sub">Kanal pengaduan independen tanpa login akun kantor. Email dan nomor WhatsApp Anda dienkripsi otomatis di server, disamarkan dari investigator reguler, dan dilengkapi ruang klarifikasi dua arah anonim.</p>' +
            '<div class="hero-cta">' +
              '<a href="#/buat-aduan" class="btn btn-accent btn-lg btn-pill"><span>Buat Aduan Aman</span>' + ikon('arrow-right', 'ic-sm') + '</a>' +
              '<a href="#/lacak" class="btn btn-glass btn-lg btn-pill">' + ikon('search', 'ic-sm') + '<span>Lacak Laporan</span></a>' +
            '</div>' +
          '</div>' +
        '</section>' +

        '<section class="float-grid" aria-label="Jaminan Privasi">' +
          '<a href="#/buat-aduan" class="feat-card">' +
            '<div class="feat-top"><span class="feat-ic blue">' + ikon('lock') + '</span>' + ikon('arrow-right', 'ic-sm') + '</div>' +
            '<h3>Kontak Terenkripsi</h3>' +
            '<p>Email &amp; WhatsApp dienkripsi otomatis di server dan disamarkan pada seluruh tampilan reguler.</p>' +
          '</a>' +
          '<a href="#/lacak" class="feat-card">' +
            '<div class="feat-top"><span class="feat-ic teal">' + ikon('message-square') + '</span>' + ikon('arrow-right', 'ic-sm') + '</div>' +
            '<h3>Chat Dua Arah Anonim</h3>' +
            '<p>Pantau progres &amp; balas klarifikasi Tim Independen memakai Kode Pelacakan + Kunci Rahasia.</p>' +
          '</a>' +
          '<a href="#/buat-aduan" class="feat-card">' +
            '<div class="feat-top"><span class="feat-ic orange">' + ikon('clock') + '</span>' + ikon('arrow-right', 'ic-sm') + '</div>' +
            '<h3>Penanganan &amp; SLA</h3>' +
            '<p>Target respon awal terukur: Darurat ≤ ' + sla.Darurat + ' hari, Tinggi ≤ ' + sla.Tinggi + ' hari, Sedang ≤ ' + sla.Sedang + ' hari.</p>' +
          '</a>' +
          '<a href="#/admin/login" class="feat-card">' +
            '<div class="feat-top"><span class="feat-ic indigo">' + ikon('users') + '</span>' + ikon('arrow-right', 'ic-sm') + '</div>' +
            '<h3>Tim Independen &amp; Audit</h3>' +
            '<p>Setiap akses bukti &amp; tindakan penanganan direkam otomatis dalam Audit Log yang akuntabel.</p>' +
          '</a>' +
        '</section>' +

        '<section class="sec-block">' +
          '<div class="container">' +
            '<div class="sec-head">' +
              '<h2>Alur Pelaporan dalam 3 Langkah Mudah</h2>' +
              '<p>Dirancang agar karyawan dapat melapor dari ponsel kapan saja dengan tenang dan pasti ditindaklanjuti.</p>' +
            '</div>' +
            '<div class="steps-grid">' +
              '<div class="card step-card"><span class="step-num">1</span><div><h3>Isi Aduan Rahasia</h3><p>Masukkan kontak aktif (dienkripsi), pilih lingkup &amp; kategori, tuliskan kronologi 5W+1H, serta bukti PDF opsional.</p></div></div>' +
              '<div class="card step-card"><span class="step-num">2</span><div><h3>Simpan Kode &amp; Kunci</h3><p>Sistem menerbitkan Kode Pelacakan unik dan Kunci Rahasia sekali tampil beserta Bukti Tanda Terima PDF.</p></div></div>' +
              '<div class="card step-card"><span class="step-num">3</span><div><h3>Pantau &amp; Balas Klarifikasi</h3><p>Cek status real-time dan lakukan komunikasi dua arah terenkripsi dengan Tim Independen tanpa mengekspos identitas.</p></div></div>' +
            '</div>' +
          '</div>' +
        '</section>' +

        '<section class="sec-block" style="padding-top:0">' +
          '<div class="container">' +
            '<div class="sec-head">' +
              '<h2>Lingkup &amp; Kategori Masalah yang Dapat Dilaporkan</h2>' +
              '<p>Mencakup pelanggaran di dalam lingkungan kerja maupun isu eksternal di luar lingkungan kerja.</p>' +
            '</div>' +
            '<div class="scope-grid">' +
              '<div class="scope-card"><span class="feat-ic blue">' + ikon('scale') + '</span><h3>Etika &amp; Kepatuhan</h3><p>Pelanggaran kode etik perusahaan, konflik kepentingan, atau ketidakpatuhan SOP.</p></div>' +
              '<div class="scope-card"><span class="feat-ic orange">' + ikon('shield-alert') + '</span><h3>Pelecehan &amp; Perundungan</h3><p>Intimidasi verbal, perundungan rekan/atasan, atau pelecehan dalam bentuk apa pun.</p></div>' +
              '<div class="scope-card"><span class="feat-ic teal">' + ikon('hard-hat') + '</span><h3>Keselamatan Kerja (K3)</h3><p>Kondisi kerja tidak aman, bahaya fasilitas, atau kelalaian prosedur keselamatan.</p></div>' +
              '<div class="scope-card"><span class="feat-ic indigo">' + ikon('briefcase') + '</span><h3>Kecurangan / Dana</h3><p>Dugaan fraud, mark-up pengadaan, manipulasi laporan, atau penyalahgunaan aset.</p></div>' +
              '<div class="scope-card"><span class="feat-ic blue">' + ikon('users') + '</span><h3>Diskriminasi</h3><p>Perlakuan tidak adil berbasis SARA, gender, kondisi fisik, atau status personal.</p></div>' +
              '<div class="scope-card"><span class="feat-ic orange">' + ikon('globe') + '</span><h3>Luar Lingkungan Kerja</h3><p>Suap/gratifikasi mitra eksternal atau isu di luar kantor yang berdampak pada integritas perusahaan.</p></div>' +
            '</div>' +
            '<div class="notice-bar" style="margin-top:26px">' +
              '<div class="notice-bar-l">' + ikon('shield-check') + '<span>' + UI.esc(cfg.pengumuman || 'Kanal pelaporan aktif 24/7 dan diawasi langsung oleh Tim Independen.') + '</span></div>' +
              '<a href="#/buat-aduan" class="btn btn-primary btn-sm btn-pill">Buat Aduan Sekarang</a>' +
            '</div>' +
          '</div>' +
        '</section>';
    });
  }

  function renderBuatAduan(ctx) {
    return Q('public.config', {}, { paksa: ctx.paksa }).then(function (cfg) {
      if (ctx.basi()) return;
      cfg = cfg || {};
      var sla = cfg.sla || { Darurat: 1, Tinggi: 2, Sedang: 5, Rendah: 7 };
      var katInt = cfg.kategori_internal || ['Pelanggaran Etika & Kepatuhan', 'Pelecehan & Perundungan', 'Risiko Keselamatan Kerja (K3)', 'Kecurangan / Penyimpangan Dana', 'Diskriminasi', 'Lainnya'];
      var katEks = cfg.kategori_eksternal || ['Isu di Luar Lingkungan Kerja', 'Konflik Kepentingan Eksternal', 'Dugaan Suap / Gratifikasi Mitra', 'Lainnya'];
      var divisi = cfg.divisi || ['HR & GA', 'Keuangan', 'Operasional', 'IT', 'Pemasaran', 'Produksi', 'Lainnya'];
      var today = new Date().toISOString().slice(0, 10);

      var optKat = function (arr) {
        return '<option value="">-- Pilih kategori masalah --</option>' + arr.map(function (k) {
          return '<option value="' + UI.esc(k) + '">' + UI.esc(k) + '</option>';
        }).join('');
      };

      ctx.el.innerHTML =
        '<div class="container-md page-pad">' +
          '<div class="crumb"><a href="#/">Beranda</a> <span>/</span> <span>Buat Aduan</span></div>' +
          '<h1 style="font-size:28px;margin-bottom:4px">Buat Aduan Rahasia</h1>' +
          '<p style="color:var(--muted);margin-bottom:20px">Kolom bertanda <span style="color:var(--err)">*</span> wajib diisi. Seluruh komunikasi dilindungi enkripsi.</p>' +

          '<div class="card card-xl card-pad">' +
            '<div class="callout callout-info" style="margin-bottom:6px">' +
              ikon('shield-check', 'ic-lg') +
              '<div><b>Jaminan Kerahasiaan Data Kontak</b>' +
              'Data Email dan Nomor WhatsApp Anda dijaga kerahasiaannya menggunakan enkripsi sistem. Informasi ini tidak ditampilkan secara terbuka kepada investigator reguler dan hanya digunakan untuk notifikasi pembaruan aman serta verifikasi darurat yang tercatat.</div>' +
            '</div>' +

            '<form id="form-aduan" novalidate>' +
              '<div class="form-sec">' +
                '<div class="form-sec-h"><span class="sec-badge">1</span><h2>Kontak Pelapor (Wajib &amp; Terenkripsi)</h2></div>' +
                '<div class="grid-2">' +
                  '<div class="field" data-f="email">' +
                    '<label for="f-email">Email Aktif <span class="req">*</span></label>' +
                    '<input id="f-email" name="email" type="email" maxlength="120" required placeholder="nama@email.com" autocomplete="email">' +
                    '<span class="field-hint">Untuk notifikasi status netral &amp; pemulihan kunci rahasia.</span>' +
                    '<span class="field-err" data-err="email"></span>' +
                  '</div>' +
                  '<div class="field" data-f="wa">' +
                    '<label for="f-wa">Nomor WhatsApp Aktif <span class="req">*</span></label>' +
                    '<input id="f-wa" name="wa" type="tel" maxlength="18" required placeholder="081234567890">' +
                    '<span class="field-hint">10–15 digit, diawali 08 atau 62. Disimpan terenkripsi.</span>' +
                    '<span class="field-err" data-err="wa"></span>' +
                  '</div>' +
                '</div>' +
              '</div>' +

              '<div class="form-sec">' +
                '<div class="form-sec-h"><span class="sec-badge">2</span><h2>Klasifikasi &amp; Tingkat Urgensi</h2></div>' +
                '<div class="field" data-f="lingkup_isu">' +
                  '<label>Lingkup Masalah <span class="req">*</span></label>' +
                  '<div class="radio-cards">' +
                    '<label class="radio-card on"><input type="radio" name="lingkup_isu" value="Lingkungan Kerja" checked><span><b>Lingkungan Kerja</b><br><small style="color:var(--muted)">Isu etika, K3, pelecehan, fraud di kantor/site</small></span></label>' +
                    '<label class="radio-card"><input type="radio" name="lingkup_isu" value="Luar Lingkungan Kerja"><span><b>Luar Lingkungan Kerja</b><br><small style="color:var(--muted)">Suap mitra, konflik eksternal, di luar kantor</small></span></label>' +
                  '</div>' +
                  '<span class="field-err" data-err="lingkup_isu"></span>' +
                '</div>' +
                '<div class="field" data-f="kategori">' +
                  '<label for="f-kategori">Kategori Masalah <span class="req">*</span></label>' +
                  '<select id="f-kategori" name="kategori" required>' + optKat(katInt) + '</select>' +
                  '<span class="field-err" data-err="kategori"></span>' +
                '</div>' +
                '<div class="field" data-f="urgensi">' +
                  '<label>Tingkat Urgensi <span class="req">*</span></label>' +
                  '<div class="urg-grid" id="urg-grid">' +
                    '<label class="urg-card" data-u="Rendah"><input type="radio" name="urgensi" value="Rendah"><b>Rendah</b><small>SLA ≤ ' + sla.Rendah + ' hari</small></label>' +
                    '<label class="urg-card on-Sedang" data-u="Sedang"><input type="radio" name="urgensi" value="Sedang" checked><b>Sedang</b><small>SLA ≤ ' + sla.Sedang + ' hari</small></label>' +
                    '<label class="urg-card" data-u="Tinggi"><input type="radio" name="urgensi" value="Tinggi"><b>Tinggi</b><small>SLA ≤ ' + sla.Tinggi + ' hari</small></label>' +
                    '<label class="urg-card" data-u="Darurat"><input type="radio" name="urgensi" value="Darurat"><b style="color:var(--err)">Darurat</b><small>SLA ≤ ' + sla.Darurat + ' hari (24j)</small></label>' +
                  '</div>' +
                  '<span class="field-err" data-err="urgensi"></span>' +
                '</div>' +
              '</div>' +

              '<div class="form-sec">' +
                '<div class="form-sec-h"><span class="sec-badge">3</span><h2>Detail Kronologi Kejadian</h2></div>' +
                '<div class="field" data-f="judul">' +
                  '<label for="f-judul"><span>Judul Laporan <span class="req">*</span></span><span class="field-hint tnum" id="cnt-judul">0/150</span></label>' +
                  '<input id="f-judul" name="judul" type="text" maxlength="150" required placeholder="Ringkasan singkat masalah (minimal 10 karakter)">' +
                  '<span class="field-err" data-err="judul"></span>' +
                '</div>' +
                '<div class="field" data-f="kronologi">' +
                  '<label for="f-kronologi"><span>Kronologi Masalah (5W+1H) <span class="req">*</span></span><span class="field-hint tnum" id="cnt-kron">0/5000</span></label>' +
                  '<textarea id="f-kronologi" name="kronologi" maxlength="5000" required placeholder="Jelaskan apa yang terjadi, siapa pihak terkait, kapan, di mana, dan bagaimana kejadiannya (minimal 30 karakter)…"></textarea>' +
                  '<span class="field-err" data-err="kronologi"></span>' +
                '</div>' +
                '<div class="grid-3">' +
                  '<div class="field" data-f="divisi">' +
                    '<label for="f-divisi">Divisi Terkait (Opsional)</label>' +
                    '<select id="f-divisi" name="divisi"><option value="">-- Pilih divisi --</option>' + divisi.map(function (d) { return '<option value="' + UI.esc(d) + '">' + UI.esc(d) + '</option>'; }).join('') + '</select>' +
                  '</div>' +
                  '<div class="field" data-f="tanggal_kejadian">' +
                    '<label for="f-tgl">Tanggal Kejadian (Opsional)</label>' +
                    '<input id="f-tgl" name="tanggal_kejadian" type="date" max="' + today + '">' +
                    '<span class="field-err" data-err="tanggal_kejadian"></span>' +
                  '</div>' +
                  '<div class="field" data-f="lokasi_kejadian">' +
                    '<label for="f-lokasi">Lokasi Kejadian (Opsional)</label>' +
                    '<input id="f-lokasi" name="lokasi_kejadian" type="text" maxlength="150" placeholder="Mis. Gudang B / Kantor Pusat">' +
                  '</div>' +
                '</div>' +
              '</div>' +

              '<div class="form-sec">' +
                '<div class="form-sec-h"><span class="sec-badge">4</span><h2>Bukti Pendukung (PDF Opsional)</h2></div>' +
                '<div class="field" data-f="bukti">' +
                  '<div class="dropzone" id="pdf-drop" tabindex="0" role="button" aria-label="Unggah file bukti PDF">' +
                    ikon('upload', 'ic-lg') +
                    '<div style="font-weight:600;margin-top:6px">Klik atau seret berkas PDF ke sini</div>' +
                    '<div class="field-hint">Hanya format <b>.pdf</b> · Ukuran maksimal <b>10 MB</b> · Disimpan dengan nama anonim di Drive privat</div>' +
                    '<input type="file" id="f-pdf" accept="application/pdf,.pdf" hidden>' +
                  '</div>' +
                  '<div id="pdf-chip"></div>' +
                  '<span class="field-err" data-err="bukti"></span>' +
                '</div>' +
                '<div class="field" data-f="persetujuan" style="margin-top:16px">' +
                  '<label class="check-box">' +
                    '<input type="checkbox" id="f-setuju" name="persetujuan">' +
                    '<span>Saya menyatakan laporan ini disampaikan dengan itikad baik dan menyetujui penyimpanan kontak terenkripsi sesuai kebijakan privasi LaporAman.</span>' +
                  '</label>' +
                  '<span class="field-err" data-err="persetujuan"></span>' +
                '</div>' +
                '<div class="form-foot">' +
                  '<a href="#/" class="btn btn-outline">Batal</a>' +
                  '<button type="submit" class="btn btn-accent btn-lg" id="btn-kirim-aduan">' + ikon('lock', 'ic-sm') + '<span>Kirim Aduan Rahasia</span></button>' +
                '</div>' +
              '</div>' +
            '</form>' +
          '</div>' +
        '</div>';

      var selectedFile = null;
      var form = ctx.el.querySelector('#form-aduan');
      var setErr = function (key, msg) {
        var f = form.querySelector('[data-f="' + key + '"]');
        var e = form.querySelector('[data-err="' + key + '"]');
        if (f) f.classList.toggle('has-err', !!msg);
        if (e) e.textContent = msg || '';
      };
      var clearErrs = function () {
        form.querySelectorAll('.field.has-err').forEach(function (x) { x.classList.remove('has-err'); });
        form.querySelectorAll('.field-err').forEach(function (x) { x.textContent = ''; });
      };

      // Counter judul & kronologi
      var inJudul = ctx.el.querySelector('#f-judul');
      var inKron = ctx.el.querySelector('#f-kronologi');
      inJudul.oninput = function () { ctx.el.querySelector('#cnt-judul').textContent = inJudul.value.length + '/150'; };
      inKron.oninput = function () { ctx.el.querySelector('#cnt-kron').textContent = inKron.value.length + '/5000'; };

      // Lingkup radio -> ganti daftar kategori
      ctx.el.querySelectorAll('input[name="lingkup_isu"]').forEach(function (r) {
        r.onchange = function () {
          ctx.el.querySelectorAll('.radio-card').forEach(function (c) { c.classList.toggle('on', c.querySelector('input').checked); });
          ctx.el.querySelector('#f-kategori').innerHTML = optKat(r.value === 'Luar Lingkungan Kerja' ? katEks : katInt);
        };
      });

      // Urgensi card radio highlight
      ctx.el.querySelectorAll('input[name="urgensi"]').forEach(function (r) {
        r.onchange = function () {
          ctx.el.querySelectorAll('.urg-card').forEach(function (c) {
            c.className = 'urg-card' + (c.querySelector('input').checked ? ' on-' + c.getAttribute('data-u') : '');
          });
        };
      });

      // PDF Dropzone
      var drop = ctx.el.querySelector('#pdf-drop');
      var fileIn = ctx.el.querySelector('#f-pdf');
      var chipWrap = ctx.el.querySelector('#pdf-chip');

      var handleFile = function (file) {
        setErr('bukti', '');
        if (!file) return;
        var isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
        if (!isPdf) {
          setErr('bukti', 'Hanya berkas PDF (.pdf) yang diperbolehkan.');
          fileIn.value = '';
          return;
        }
        if (file.size > 10 * 1024 * 1024) {
          setErr('bukti', 'Ukuran berkas melebihi 10 MB (' + (file.size / 1048576).toFixed(1) + ' MB).');
          fileIn.value = '';
          return;
        }
        var reader = new FileReader();
        reader.onload = function () {
          selectedFile = { name: file.name, size: file.size, base64: String(reader.result || '').split(',')[1] || '' };
          chipWrap.innerHTML = '<div class="file-chip">' + ikon('file-text', 'ic-sm') +
            '<span><b>' + UI.esc(file.name) + '</b> (' + (file.size / 1048576).toFixed(2) + ' MB)</span>' +
            '<button type="button" class="btn-icon" style="width:28px;height:28px;color:var(--err)" id="rm-pdf" aria-label="Hapus berkas">' + ikon('x', 'ic-xs') + '</button></div>';
          chipWrap.querySelector('#rm-pdf').onclick = function () {
            selectedFile = null; fileIn.value = ''; chipWrap.innerHTML = '';
          };
        };
        reader.readAsDataURL(file);
      };

      drop.onclick = function () { fileIn.click(); };
      drop.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileIn.click(); } };
      drop.ondragover = function (e) { e.preventDefault(); drop.classList.add('drag'); };
      drop.ondragleave = function () { drop.classList.remove('drag'); };
      drop.ondrop = function (e) { e.preventDefault(); drop.classList.remove('drag'); handleFile(e.dataTransfer.files[0]); };
      fileIn.onchange = function () { handleFile(fileIn.files[0]); };

      // Submit handler (wajib preventDefault)
      form.onsubmit = function (e) {
        e.preventDefault();
        clearErrs();
        var fd = new FormData(form);
        var payload = {
          email: String(fd.get('email') || '').trim(),
          wa: String(fd.get('wa') || '').trim(),
          lingkup_isu: String(fd.get('lingkup_isu') || 'Lingkungan Kerja'),
          kategori: String(fd.get('kategori') || ''),
          urgensi: String(fd.get('urgensi') || 'Sedang'),
          judul: String(fd.get('judul') || '').trim(),
          kronologi: String(fd.get('kronologi') || '').trim(),
          divisi: String(fd.get('divisi') || ''),
          tanggal_kejadian: String(fd.get('tanggal_kejadian') || ''),
          lokasi_kejadian: String(fd.get('lokasi_kejadian') || '').trim(),
          persetujuan: !!ctx.el.querySelector('#f-setuju').checked,
          fileBase64: selectedFile ? selectedFile.base64 : '',
          fileName: selectedFile ? selectedFile.name : ''
        };

        // Validasi instan sisi klien
        var ok = true;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(payload.email)) { setErr('email', 'Format email aktif tidak valid.'); ok = false; }
        var waD = payload.wa.replace(/[^\d]/g, '');
        if (waD.length < 10 || waD.length > 15 || (!/^08/.test(waD) && !/^628/.test(waD))) { setErr('wa', 'Nomor WA harus 10–15 digit, diawali 08 atau 62/+62.'); ok = false; }
        if (!payload.kategori) { setErr('kategori', 'Pilih kategori masalah.'); ok = false; }
        if (payload.judul.length < 10) { setErr('judul', 'Judul minimal 10 karakter.'); ok = false; }
        if (payload.kronologi.length < 30) { setErr('kronologi', 'Kronologi minimal 30 karakter.'); ok = false; }
        if (payload.tanggal_kejadian && payload.tanggal_kejadian > today) { setErr('tanggal_kejadian', 'Tanggal tidak boleh melebihi hari ini.'); ok = false; }
        if (!payload.persetujuan) { setErr('persetujuan', 'Anda wajib menyetujui pernyataan privasi.'); ok = false; }
        if (!ok) {
          UI.toast('Mohon lengkapi isian yang ditandai merah.', 'err');
          var firstErr = form.querySelector('.has-err input, .has-err select, .has-err textarea');
          if (firstErr) firstErr.focus();
          return;
        }

        var btn = ctx.el.querySelector('#btn-kirim-aduan');
        btn.disabled = true;
        btn.innerHTML = '<span>Mengenkripsi &amp; Mengirim…</span>';

        T('report.submit', payload).then(function (res) {
          _lastSubmission = res;
          UI.toast('Aduan berhasil dikirim & dienkripsi!', 'ok');
          Router.ke('#/konfirmasi');
        }).catch(function (err) {
          btn.disabled = false;
          btn.innerHTML = ikon('lock', 'ic-sm') + '<span>Kirim Aduan Rahasia</span>';
          if (err && err.fields) {
            Object.keys(err.fields).forEach(function (k) { setErr(k, err.fields[k]); });
          }
          UI.toast((err && err.message) || 'Gagal mengirim aduan.', 'err');
        });
      };
    });
  }

  function renderKonfirmasi(ctx) {
    if (!_lastSubmission) {
      ctx.el.innerHTML = '<div class="container-md page-pad"><div class="card empty-box">' +
        '<div class="empty-ic">' + ikon('shield-check') + '</div>' +
        '<h3>Tidak Ada Sesi Pengiriman Aktif</h3>' +
        '<p style="color:var(--muted)">Silakan buat aduan baru atau lacak laporan Anda menggunakan Kode Pelacakan &amp; Kunci Rahasia.</p>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">' +
          '<a href="#/buat-aduan" class="btn btn-accent">Buat Aduan Baru</a>' +
          '<a href="#/lacak" class="btn btn-outline-primary">Lacak Laporan</a>' +
        '</div></div></div>';
      return;
    }

    var d = _lastSubmission;
    ctx.el.innerHTML =
      '<div class="container-md page-pad">' +
        '<div class="card card-xl card-pad" style="text-align:center">' +
          '<div style="width:62px;height:62px;border-radius:50%;background:var(--ok-bg);color:var(--ok);display:grid;place-items:center;margin:0 auto 14px">' + ikon('check-circle', 'ic-lg') + '</div>' +
          '<h1 style="font-size:26px">Aduan Berhasil Dikirim &amp; Dienkripsi</h1>' +
          '<p style="color:var(--muted);margin-top:6px">Laporan Anda telah tersimpan aman. Simpan kredensial pelacakan berikut sekarang juga.</p>' +

          '<div class="vault-card" style="text-align:left">' +
            '<div class="vault-grid">' +
              '<div class="vault-box"><small>Kode Pelacakan</small><div class="vault-code">' + UI.esc(d.id_laporan) + '</div></div>' +
              '<div class="vault-box"><small>Kunci Rahasia (Sekali Tampil)</small><div class="vault-code">' + UI.esc(d.secret_key) + '</div></div>' +
            '</div>' +
            '<button type="button" class="btn btn-primary btn-block" id="btn-copy-cred">' + ikon('copy', 'ic-sm') + '<span>Salin Kode &amp; Kunci</span></button>' +
          '</div>' +

          '<div class="callout callout-warn" style="text-align:left;margin-bottom:20px">' +
            ikon('alert-triangle') +
            '<div><b>Simpan Kunci Rahasia Anda Sekarang!</b>Server hanya menyimpan hash satu arah dari Kunci Rahasia ini. Jika hilang, Anda tetap dapat meresetnya melalui fitur Lupa Kunci menggunakan email terdaftar Anda.</div>' +
          '</div>' +

          '<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;text-align:left;background:var(--bg);padding:14px;border-radius:12px;border:1px solid var(--outline);margin-bottom:22px;font-size:13px">' +
            '<div><span style="color:var(--subtle);display:block">Kategori</span><b>' + UI.esc(d.kategori) + '</b></div>' +
            '<div><span style="color:var(--subtle);display:block">Urgensi</span>' + UI.badgeUrgensi(d.urgensi) + '</div>' +
            '<div><span style="color:var(--subtle);display:block">Target SLA</span><b>' + UI.fmtTgl(d.sla_due_at) + '</b></div>' +
          '</div>' +

          '<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center">' +
            '<button type="button" class="btn btn-accent btn-lg" id="btn-resi-pdf">' + ikon('download', 'ic-sm') + '<span>Unduh Bukti Tanda Terima PDF</span></button>' +
            '<button type="button" class="btn btn-outline-primary btn-lg" id="btn-ke-lacak">' + ikon('search', 'ic-sm') + '<span>Lacak Laporan Sekarang</span></button>' +
            '<a href="#/" class="btn btn-ghost">Kembali ke Beranda</a>' +
          '</div>' +
        '</div>' +
      '</div>';

    ctx.el.querySelector('#btn-copy-cred').onclick = function () {
      UI.salin('Kode Pelacakan: ' + d.id_laporan + '\nKunci Rahasia: ' + d.secret_key, 'Kode & Kunci');
    };
    ctx.el.querySelector('#btn-resi-pdf').onclick = function () {
      var btn = this;
      btn.disabled = true;
      T('report.receiptPdf', { id_laporan: d.id_laporan, secret_key: d.secret_key }).then(function (pdf) {
        UI.unduhBase64Pdf(pdf);
        UI.toast('Tanda terima PDF siap.', 'ok');
      }).catch(function (err) {
        UI.toast(err.message || 'Gagal membuat PDF.', 'err');
      }).finally(function () { btn.disabled = false; });
    };
    ctx.el.querySelector('#btn-ke-lacak').onclick = function () {
      _trackCred = { id_laporan: d.id_laporan, secret_key: d.secret_key };
      Router.ke('#/lacak');
    };
  }

  function renderLacak(ctx) {
    var bukaModalReset = function () {
      UI.modal({
        judul: 'Pemulihan Kunci Rahasia',
        html:
          '<p style="color:var(--muted);margin-bottom:14px;font-size:13.8px">Masukkan Kode Pelacakan dan alamat email aktif yang Anda gunakan saat membuat aduan. Jika cocok, kunci rahasia baru akan dikirim ke email tersebut.</p>' +
          '<form id="form-reset-kunci">' +
            '<div class="field"><label for="rk-kode">Kode Pelacakan</label><input id="rk-kode" type="text" required placeholder="LA-2026-0042" value="' + UI.esc((_trackCred && _trackCred.id_laporan) || '') + '"></div>' +
            '<div class="field"><label for="rk-email">Email Terdaftar</label><input id="rk-email" type="email" required placeholder="nama@email.com"></div>' +
            '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">' +
              '<button type="button" class="btn btn-outline" id="rk-batal">Batal</button>' +
              '<button type="submit" class="btn btn-accent" id="rk-kirim">' + ikon('key', 'ic-xs') + '<span>Kirim Kunci Baru</span></button>' +
            '</div>' +
          '</form>',
        onMount: function (bg, close) {
          bg.querySelector('#rk-batal').onclick = close;
          bg.querySelector('#form-reset-kunci').onsubmit = function (e) {
            e.preventDefault();
            var kode = bg.querySelector('#rk-kode').value.trim();
            var email = bg.querySelector('#rk-email').value.trim();
            var btn = bg.querySelector('#rk-kirim');
            btn.disabled = true;
            T('report.recover', { id_laporan: kode, email: email }).then(function (r) {
              close();
              UI.toast(r.message, 'ok');
            }).catch(function (err) {
              btn.disabled = false;
              UI.toast(err.message || 'Gagal memproses permintaan.', 'err');
            });
          };
        }
      });
    };

    if (!_trackCred) {
      var demoHint = API.modeDemo()
        ? '<div class="callout callout-info" style="margin-top:16px;font-size:12.5px">' + ikon('info', 'ic-sm') +
          '<div><b>Contoh Demo Siap Coba:</b> Kode <code>LA-2026-0042</code> · Kunci <code>DEMO-2026-42</code> <button type="button" class="btn btn-sm btn-outline-primary" id="btn-isi-demo-track" style="margin-left:8px">Isi Otomatis</button></div></div>'
        : '';

      ctx.el.innerHTML =
        '<div class="container-sm page-pad">' +
          '<div class="card card-xl card-pad">' +
            '<div style="width:52px;height:52px;border-radius:14px;background:var(--primary-soft);color:var(--primary);display:grid;place-items:center;margin:0 auto 14px">' + ikon('search', 'ic-lg') + '</div>' +
            '<h1 style="font-size:24px;text-align:center">Lacak Progres Laporan</h1>' +
            '<p style="text-align:center;color:var(--muted);margin:6px 0 22px;font-size:13.8px">Masukkan Kode Pelacakan dan Kunci Rahasia untuk melihat status real-time dan ruang chat terenkripsi.</p>' +
            '<form id="form-track-login">' +
              '<div class="field">' +
                '<label for="tr-kode">Kode Pelacakan</label>' +
                '<input id="tr-kode" type="text" required placeholder="Contoh: LA-2026-0042" autocomplete="off" style="text-transform:uppercase;font-family:var(--f-mono)">' +
              '</div>' +
              '<div class="field">' +
                '<label for="tr-kunci">Kunci Rahasia</label>' +
                '<div style="position:relative">' +
                  '<input id="tr-kunci" type="password" required placeholder="XXXX-XXXX-XX" autocomplete="off" style="padding-right:42px;font-family:var(--f-mono)">' +
                  '<button type="button" id="tr-eye" class="btn-icon" style="position:absolute;right:4px;top:2px;border:0;background:transparent" aria-label="Tampilkan kunci">' + ikon('eye', 'ic-sm') + '</button>' +
                '</div>' +
              '</div>' +
              '<div id="tr-err" class="field-err" style="margin-bottom:12px"></div>' +
              '<button type="submit" class="btn btn-primary btn-lg btn-block" id="btn-tr-open">' + ikon('lock', 'ic-sm') + '<span>Buka Status Laporan</span></button>' +
            '</form>' +
            '<div style="text-align:center;margin-top:16px">' +
              '<button type="button" class="btn btn-ghost btn-sm" id="btn-lupa-kunci">Lupa Kunci Rahasia?</button>' +
            '</div>' +
            demoHint +
          '</div>' +
        '</div>';

      var eye = ctx.el.querySelector('#tr-eye');
      var inK = ctx.el.querySelector('#tr-kunci');
      eye.onclick = function () {
        var show = inK.type === 'password';
        inK.type = show ? 'text' : 'password';
        eye.innerHTML = ikon(show ? 'eye-off' : 'eye', 'ic-sm');
      };
      ctx.el.querySelector('#btn-lupa-kunci').onclick = bukaModalReset;
      var btnDemo = ctx.el.querySelector('#btn-isi-demo-track');
      if (btnDemo) btnDemo.onclick = function () {
        ctx.el.querySelector('#tr-kode').value = 'LA-2026-0042';
        ctx.el.querySelector('#tr-kunci').value = 'DEMO-2026-42';
      };

      ctx.el.querySelector('#form-track-login').onsubmit = function (e) {
        e.preventDefault();
        var kode = ctx.el.querySelector('#tr-kode').value.trim().toUpperCase();
        var kunci = ctx.el.querySelector('#tr-kunci').value.trim().toUpperCase();
        var errEl = ctx.el.querySelector('#tr-err');
        var btn = ctx.el.querySelector('#btn-tr-open');
        errEl.textContent = '';
        btn.disabled = true;
        Q('report.track', { id_laporan: kode, secret_key: kunci }, { paksa: true }).then(function () {
          _trackCred = { id_laporan: kode, secret_key: kunci };
          Router.tampilkan();
        }).catch(function (err) {
          btn.disabled = false;
          errEl.textContent = (err && err.message) || 'Kode Pelacakan atau Kunci Rahasia tidak cocok.';
        });
      };
      return;
    }

    // State B: Active Tracker Workspace
    return Q('report.track', _trackCred, { paksa: ctx.paksa, ttl: 15000 }).then(function (data) {
      if (ctx.basi()) return;
      var l = data.laporan;
      var pesan = data.pesan || [];
      var steps = ['Diterima', 'Verifikasi', 'Investigasi', 'Tindak Lanjut', 'Selesai'];
      var curIdx = l.status === 'Ditutup' ? 4 : Math.max(0, steps.indexOf(l.status));

      var stepperHtml = steps.map(function (st, idx) {
        var cls = idx < curIdx ? 'done' : idx === curIdx ? 'cur' : '';
        return '<div class="st-item ' + cls + '">' +
          '<div class="st-dot">' + (idx < curIdx ? ikon('check', 'ic-xs') : (idx + 1)) + '</div>' +
          '<span>' + st + '</span>' +
        '</div>';
      }).join('');

      var chatHtml = pesan.length
        ? pesan.map(function (m) {
            var isPelapor = m.pengirim_role === 'PELAPOR';
            return '<div class="msg ' + (isPelapor ? 'msg-pelapor' : 'msg-admin') + '">' +
              '<div class="msg-meta"><span>' + UI.esc(isPelapor ? 'Anda (Pelapor Anonim)' : 'Tim Independen') + '</span><span>' + UI.fmtTgl(m.created_at, true) + '</span></div>' +
              '<div>' + UI.esc(m.isi_pesan).replace(/\n/g, '<br>') + '</div>' +
            '</div>';
          }).join('')
        : '<div class="empty-mini">' + ikon('lock', 'ic-lg') + '<div style="margin-top:8px">Belum ada pesan klarifikasi. Anda dapat mengirim informasi tambahan kapan saja.</div></div>';

      ctx.el.innerHTML =
        '<div class="container page-pad">' +
          '<div class="page-head">' +
            '<div>' +
              '<div class="crumb"><a href="#/">Beranda</a> / <span>Lacak Laporan</span></div>' +
              '<h1 style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
                '<span class="mono" style="color:var(--primary)">' + UI.esc(l.id_laporan) + '</span>' +
                UI.badgeStatus(l.status) + UI.badgeUrgensi(l.urgensi) +
              '</h1>' +
            '</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
              '<button type="button" class="btn btn-outline btn-sm" id="btn-tr-refresh">' + ikon('refresh', 'ic-xs') + '<span>Segarkan</span></button>' +
              '<button type="button" class="btn btn-outline btn-sm" id="btn-tr-out">Keluar Sesi Lacak</button>' +
            '</div>' +
          '</div>' +

          '<div class="card card-pad">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">' +
              '<h2 style="font-size:17px">Progres Penanganan Laporan</h2>' +
              UI.badgeSla(l.sla_kode, l.sla_label) +
            '</div>' +
            '<div class="stepper">' + stepperHtml + '</div>' +
          '</div>' +

          '<div class="track-grid">' +
            '<div class="card card-pad">' +
              '<h3 style="font-size:16px;margin-bottom:14px">Ringkasan Laporan</h3>' +
              '<div style="font-weight:700;font-size:15px;margin-bottom:14px">' + UI.esc(l.judul) + '</div>' +
              '<div class="meta-grid">' +
                '<div class="meta-item"><small>Lingkup</small><b>' + UI.esc(l.lingkup_isu) + '</b></div>' +
                '<div class="meta-item"><small>Kategori</small><b>' + UI.esc(l.kategori) + '</b></div>' +
                '<div class="meta-item"><small>Tanggal Masuk</small><b>' + UI.fmtTgl(l.created_at, true) + '</b></div>' +
                '<div class="meta-item"><small>Pembaruan Terakhir</small><b>' + UI.fmtTgl(l.updated_at, true) + '</b></div>' +
                '<div class="meta-item"><small>Kontak Tersamar</small><b>' + UI.esc(l.email_masked) + '</b></div>' +
                '<div class="meta-item"><small>Target SLA</small><b>' + UI.fmtTgl(l.sla_due_at) + '</b></div>' +
              '</div>' +
              (l.bukti_ada
                ? '<div style="margin-top:12px;padding:12px;border-radius:10px;background:var(--primary-soft);border:1px solid var(--primary-border);display:flex;justify-content:space-between;align-items:center;gap:10px">' +
                    '<span style="font-size:13px;font-weight:600">' + ikon('file-text', 'ic-xs') + ' ' + UI.esc(l.bukti_nama_file) + '</span>' +
                    '<button type="button" class="btn btn-sm btn-outline-primary" id="btn-tr-pdf">' + ikon('download', 'ic-xs') + ' Unduh</button>' +
                  '</div>'
                : '') +
            '</div>' +

            '<div class="card card-pad">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">' +
                '<h3 style="font-size:16px;display:flex;align-items:center;gap:8px">' + ikon('lock', 'ic-sm') + '<span>Komunikasi Dua Arah Terenkripsi</span></h3>' +
                '<span class="badge b-green">Anonim</span>' +
              '</div>' +
              '<div class="chat-box" id="tr-chat-box">' + chatHtml + '</div>' +
              (l.status === 'Ditutup'
                ? '<div class="callout callout-info" style="margin-top:12px">Kasus telah ditutup. Ruang balasan tidak lagi aktif.</div>'
                : '<form class="chat-form" id="form-tr-reply">' +
                    '<textarea id="tr-pesan" required maxlength="2000" placeholder="Tulis balasan atau informasi tambahan untuk Tim Independen…"></textarea>' +
                    '<button type="submit" class="btn btn-accent" id="btn-tr-send">' + ikon('send', 'ic-sm') + '<span>Kirim</span></button>' +
                  '</form>') +
            '</div>' +
          '</div>' +
        '</div>';

      var cb = ctx.el.querySelector('#tr-chat-box');
      if (cb) ctx.nanti(function () { cb.scrollTop = cb.scrollHeight; });

      ctx.el.querySelector('#btn-tr-refresh').onclick = function () { Router.muatUlang(true); };
      ctx.el.querySelector('#btn-tr-out').onclick = function () { _trackCred = null; Router.tampilkan(); };

      var btnPdf = ctx.el.querySelector('#btn-tr-pdf');
      if (btnPdf) btnPdf.onclick = function () {
        btnPdf.disabled = true;
        T('report.evidencePelapor', _trackCred).then(function (pdf) {
          UI.unduhBase64Pdf(pdf);
        }).catch(function (err) { UI.toast(err.message, 'err'); }).finally(function () { btnPdf.disabled = false; });
      };

      var fReply = ctx.el.querySelector('#form-tr-reply');
      if (fReply) fReply.onsubmit = function (e) {
        e.preventDefault();
        var teks = ctx.el.querySelector('#tr-pesan').value.trim();
        if (teks.length < 2) return;
        var btn = ctx.el.querySelector('#btn-tr-send');
        btn.disabled = true;
        T('report.reply', Object.assign({ pesan: teks }, _trackCred), {
          sesudah: [['report.track', _trackCred]]
        }).then(function () {
          UI.toast('Balasan terenkripsi terkirim.', 'ok');
          Router.muatUlang(false);
        }).catch(function (err) {
          btn.disabled = false;
          UI.toast(err.message || 'Gagal mengirim pesan.', 'err');
        });
      };
    }).catch(function (err) {
      _trackCred = null;
      UI.toast((err && err.message) || 'Gagal membuka laporan.', 'err');
      Router.tampilkan();
    });
  }

  w.PagesPublic = {
    register: function () {
      Router.daftar('beranda', {
        judul: 'Beranda', shell: 'publik', kerangka: 'umum',
        muat: function () { return [['public.config', {}]]; },
        render: renderBeranda
      });
      Router.daftar('buat-aduan', {
        judul: 'Buat Aduan Rahasia', shell: 'publik', kerangka: 'umum',
        muat: function () { return [['public.config', {}]]; },
        render: renderBuatAduan
      });
      Router.daftar('konfirmasi', {
        judul: 'Konfirmasi & Tanda Terima', shell: 'publik', kerangka: 'umum',
        render: renderKonfirmasi
      });
      Router.daftar('lacak', {
        judul: 'Lacak Laporan', shell: 'publik', kerangka: 'umum',
        render: renderLacak
      });
    }
  };
})(window);

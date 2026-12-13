/**
 * Logika_Inti.gs — Logika bisnis murni LaporAman (shared: GAS Server, Mode Demo Browser, Uji Node).
 * Seluruh operasi memakai adaptor CC.env agar 100% identik di server & peramban (Turbo 2 §3.11).
 * Dilarang memanggil SpreadsheetApp / DriveApp / MailApp langsung di berkas ini.
 */

var CC = (typeof CC !== 'undefined' && CC) ? CC : {};
CC.A = CC.A || {};
CC.env = CC.env || {};

(function (CC) {
  'use strict';

  var STATUS_LIST = ['Diterima', 'Verifikasi', 'Investigasi', 'Tindak Lanjut', 'Selesai', 'Ditutup'];
  var URGENSI_LIST = ['Rendah', 'Sedang', 'Tinggi', 'Darurat'];
  var LINGKUP_LIST = ['Lingkungan Kerja', 'Luar Lingkungan Kerja'];

  var DEFAULT_KATEGORI_INTERNAL = [
    'Pelanggaran Etika & Kepatuhan',
    'Pelecehan & Perundungan',
    'Risiko Keselamatan Kerja (K3)',
    'Kecurangan / Penyimpangan Dana',
    'Diskriminasi',
    'Lainnya'
  ];

  var DEFAULT_KATEGORI_EKSTERNAL = [
    'Isu di Luar Lingkungan Kerja',
    'Konflik Kepentingan Eksternal',
    'Dugaan Suap / Gratifikasi Mitra',
    'Lainnya'
  ];

  var DEFAULT_DIVISI = ['HR & GA', 'Keuangan', 'Operasional', 'IT', 'Pemasaran', 'Produksi', 'Lainnya'];

  // ============================================
  // HELPER UTILITAS MURNI
  // ============================================
  function err_(code, message, fields) {
    var e = new Error(message || 'Terjadi kesalahan.');
    e.code = code || 'SERVER';
    if (fields) e.fields = fields;
    return e;
  }

  function cleanText_(s, maxLen) {
    var v = String(s == null ? '' : s).replace(/\r\n/g, '\n').trim();
    if (maxLen && v.length > maxLen) v = v.slice(0, maxLen);
    return v;
  }

  function validasiUrlGambar_(s, label) {
    var v = String(s == null ? '' : s).trim();
    if (!v) return '';
    if (v.length > 45000) {
      throw err_('VALIDATION', (label || 'Gambar') + ' terlalu besar (maksimal ±32 KB). Gunakan tombol Unggah agar dikompres otomatis.');
    }
    var okHttps = /^https:\/\/[^\s"'<>]+$/i.test(v);
    var okData = /^data:image\/(png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(v);
    if (!okHttps && !okData) {
      throw err_('VALIDATION', (label || 'Gambar') + ' harus berupa tautan https:// atau gambar yang diunggah (PNG/SVG/ICO/WebP/JPG).');
    }
    return v;
  }

  function bool_(v) {
    return v === true || v === 'TRUE' || v === 'true' || v === 1 || v === '1';
  }

  function settingsMap_() {
    var rows = CC.env.db.all('Pengaturan');
    var m = {};
    rows.forEach(function (r) {
      if (r.key) m[String(r.key)] = String(r.value == null ? '' : r.value);
    });
    return m;
  }

  function splitCsv_(s, fallback) {
    if (!s) return fallback.slice();
    var arr = String(s).split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    return arr.length ? arr : fallback.slice();
  }

  function slaHari_(urgensi, sMap) {
    var u = String(urgensi || 'Sedang');
    if (u === 'Darurat') return Math.max(1, Number(sMap.SLA_DARURAT_HARI || 1));
    if (u === 'Tinggi') return Math.max(1, Number(sMap.SLA_TINGGI_HARI || 2));
    if (u === 'Sedang') return Math.max(1, Number(sMap.SLA_SEDANG_HARI || 5));
    return Math.max(1, Number(sMap.SLA_RENDAH_HARI || 7));
  }

  function tambahHariIso_(isoStart, hari) {
    var d = new Date(isoStart);
    if (isNaN(d.getTime())) d = new Date();
    d.setTime(d.getTime() + hari * 24 * 3600000);
    return d.toISOString();
  }

  function hitungStatusSla_(r, nowMs) {
    var st = String(r.status || 'Diterima');
    if (st === 'Selesai' || st === 'Ditutup') {
      var closed = r.closed_at ? new Date(r.closed_at).getTime() : (r.updated_at ? new Date(r.updated_at).getTime() : nowMs);
      var due = r.sla_due_at ? new Date(r.sla_due_at).getTime() : closed;
      return {
        kode: closed <= due ? 'TEPAT_WAKTU' : 'TERLAMBAT',
        label: closed <= due ? 'Selesai Tepat Waktu' : 'Selesai Lewat SLA',
        sisaJam: 0
      };
    }
    var dueMs = r.sla_due_at ? new Date(r.sla_due_at).getTime() : (nowMs + 48 * 3600000);
    var diffJam = Math.round((dueMs - nowMs) / 3600000);
    if (diffJam < 0) {
      return { kode: 'OVERDUE', label: 'Lewat SLA (' + Math.abs(diffJam) + ' jam)', sisaJam: diffJam };
    }
    if (diffJam <= 24) {
      return { kode: 'MENDEKATI', label: 'Sisa ' + Math.max(1, diffJam) + ' jam', sisaJam: diffJam };
    }
    var sisaHari = Math.ceil(diffJam / 24);
    return { kode: 'AMAN', label: 'Sisa ' + sisaHari + ' hari', sisaJam: diffJam };
  }

  function genTicketId_() {
    var tahun = new Date(CC.env.now()).getFullYear();
    var prefix = 'LA-' + tahun + '-';
    var rows = CC.env.db.all('Laporan');
    var maks = 0;
    rows.forEach(function (r) {
      var id = String(r.id_laporan || '');
      if (id.indexOf(prefix) === 0) {
        var n = parseInt(id.slice(prefix.length), 10);
        if (!isNaN(n) && n > maks) maks = n;
      }
    });
    var next = String(maks + 1);
    while (next.length < 4) next = '0' + next;
    return prefix + next;
  }

  function genSeqId_(tab, col, prefix) {
    var tgl = CC.env.now().slice(0, 10).replace(/-/g, '');
    var pref = prefix + '-' + tgl + '-';
    var rows = CC.env.db.all(tab);
    var maks = 0;
    rows.forEach(function (r) {
      var id = String(r[col] || '');
      if (id.indexOf(pref) === 0) {
        var n = parseInt(id.slice(pref.length), 10);
        if (!isNaN(n) && n > maks) maks = n;
      }
    });
    var next = String(maks + 1);
    while (next.length < 4) next = '0' + next;
    return pref + next;
  }

  function catatAudit_(actor, aksi, idLaporan, detail) {
    CC.env.db.insert('Audit_Log', [{
      id_log: genSeqId_('Audit_Log', 'id_log', 'LOG'),
      timestamp: CC.env.now(),
      actor_email: actor ? actor.email : 'system',
      actor_role: actor ? actor.role : 'SYSTEM',
      aksi: aksi,
      id_laporan: idLaporan || '-',
      detail_alasan: cleanText_(detail, 600)
    }]);
  }

  function antreEmail_(tujuan, subjek, isi, jenis) {
    if (!tujuan) return;
    CC.env.db.insert('Antrian_Notif', [{
      id: CC.env.uuid(),
      kanal: 'EMAIL',
      jenis: jenis || 'UMUM',
      tujuan: String(tujuan).trim(),
      subjek: String(subjek || ''),
      pesan: String(isi || ''),
      status: 'Antri',
      dibuat: CC.env.now(),
      terkirim_at: '',
      galat: ''
    }]);
    if (CC.env.antreanBaru) CC.env.antreanBaru();
  }

  function laporanAman_(r, nowMs) {
    var sla = hitungStatusSla_(r, nowMs || Date.now());
    return {
      id_laporan: r.id_laporan,
      email_masked: r.email_masked || '***',
      wa_masked: r.wa_masked || '****',
      lingkup_isu: r.lingkup_isu || 'Lingkungan Kerja',
      kategori: r.kategori || '',
      urgensi: r.urgensi || 'Sedang',
      judul: r.judul || '',
      kronologi: r.kronologi || '',
      divisi: r.divisi || '',
      tanggal_kejadian: r.tanggal_kejadian || '',
      lokasi_kejadian: r.lokasi_kejadian || '',
      bukti_ada: !!r.bukti_file_id,
      bukti_nama_file: r.bukti_nama_file || '',
      status: r.status || 'Diterima',
      pic_admin: r.pic_admin || '',
      sla_due_at: r.sla_due_at || '',
      sla_kode: sla.kode,
      sla_label: sla.label,
      sla_sisa_jam: sla.sisaJam,
      unread_admin_count: Number(r.unread_admin_count || 0),
      unread_pelapor_count: Number(r.unread_pelapor_count || 0),
      created_at: r.created_at || '',
      updated_at: r.updated_at || '',
      closed_at: r.closed_at || '',
      is_archived: bool_(r.is_archived)
    };
  }

  function validasiLaporan_(p, wajibPersetujuan) {
    var fields = {};
    var email = cleanText_(p.email, 120).toLowerCase();
    var wa = cleanText_(p.wa, 25);
    var waDigits = wa.replace(/[^\d]/g, '');
    var lingkup = cleanText_(p.lingkup_isu || p.lingkup, 50);
    var kategori = cleanText_(p.kategori, 100);
    var urgensi = cleanText_(p.urgensi, 20);
    var judul = cleanText_(p.judul, 150);
    var kronologi = cleanText_(p.kronologi, 5000);
    var tgl = cleanText_(p.tanggal_kejadian || p.tglKejadian, 20);

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      fields.email = 'Masukkan alamat email aktif yang valid.';
    }
    if (!waDigits || waDigits.length < 10 || waDigits.length > 15 || (!/^08/.test(waDigits) && !/^628/.test(waDigits))) {
      fields.wa = 'Nomor WhatsApp harus 10–15 digit, diawali 08 atau 62/+62.';
    }
    if (LINGKUP_LIST.indexOf(lingkup) === -1) {
      fields.lingkup_isu = 'Pilih lingkup masalah yang valid.';
    }
    if (!kategori) {
      fields.kategori = 'Pilih kategori masalah.';
    }
    if (URGENSI_LIST.indexOf(urgensi) === -1) {
      fields.urgensi = 'Pilih tingkat urgensi.';
    }
    if (judul.length < 10) {
      fields.judul = 'Judul laporan minimal 10 karakter.';
    }
    if (kronologi.length < 30) {
      fields.kronologi = 'Kronologi masalah minimal 30 karakter (jelaskan 5W+1H).';
    }
    if (tgl) {
      var today = CC.env.now().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(tgl) || tgl > today) {
        fields.tanggal_kejadian = 'Tanggal kejadian tidak boleh melebihi hari ini.';
      }
    }
    if (wajibPersetujuan && !p.persetujuan) {
      fields.persetujuan = 'Centang persetujuan privasi sebelum mengirim.';
    }
    if (p.fileBase64) {
      var fn = String(p.fileName || '').toLowerCase();
      if (fn && fn.slice(-4) !== '.pdf') {
        fields.bukti = 'Bukti pendukung harus berformat PDF (.pdf).';
      }
      var perkiraanByte = Math.floor(String(p.fileBase64).length * 0.75);
      if (perkiraanByte > 10 * 1024 * 1024) {
        fields.bukti = 'Ukuran berkas PDF melebihi batas maksimal 10 MB.';
      }
    }
    if (Object.keys(fields).length) {
      throw err_('VALIDATION', 'Mohon periksa kembali isian formulir Anda.', fields);
    }
    return {
      email: email,
      wa: CC.env.normalisasiWa(wa),
      lingkup_isu: lingkup,
      kategori: kategori,
      urgensi: urgensi,
      judul: judul,
      kronologi: kronologi,
      divisi: cleanText_(p.divisi, 80),
      tanggal_kejadian: tgl,
      lokasi_kejadian: cleanText_(p.lokasi_kejadian || p.lokasi, 150)
    };
  }

  function verifikasiPelapor_(idLaporan, secretKey) {
    var kode = cleanText_(idLaporan, 30).toUpperCase();
    var kunci = cleanText_(secretKey, 30);
    if (!kode || !kunci) {
      throw err_('VALIDATION', 'Masukkan Kode Pelacakan dan Kunci Rahasia.');
    }
    var rlKey = 'track:' + kode;
    var rl = CC.env.cekRateLimit(rlKey, 5, 10);
    if (rl.terkunci) {
      throw err_('RATE_LIMITED', 'Terlalu banyak percobaan salah. Coba lagi dalam ' + rl.sisaMenit + ' menit.');
    }
    var lap = CC.env.db.get('Laporan', kode);
    if (!lap || bool_(lap.is_archived)) {
      CC.env.catatGagalRateLimit(rlKey, 5, 10);
      throw err_('AUTH_FAILED', 'Kode Pelacakan atau Kunci Rahasia tidak cocok.');
    }
    var hashInput = CC.env.hashKunciPelapor(kunci);
    if (!CC.env.samaAman(hashInput, lap.secret_key_hash)) {
      CC.env.catatGagalRateLimit(rlKey, 5, 10);
      throw err_('AUTH_FAILED', 'Kode Pelacakan atau Kunci Rahasia tidak cocok.');
    }
    CC.env.resetRateLimit(rlKey);
    return lap;
  }

  function filterLaporan_(rows, q, nowMs) {
    q = q || {};
    var cari = String(q.search || '').trim().toLowerCase();
    return rows.filter(function (r) {
      if (!q.includeArchived && bool_(r.is_archived)) return false;
      if (q.status && r.status !== q.status) {
        if (q.status === 'Investigasi_All') {
          if (r.status !== 'Investigasi' && r.status !== 'Tindak Lanjut') return false;
        } else if (q.status === 'Selesai_All') {
          if (r.status !== 'Selesai' && r.status !== 'Ditutup') return false;
        } else if (q.status === 'Aktif') {
          if (r.status === 'Selesai' || r.status === 'Ditutup') return false;
        } else {
          return false;
        }
      }
      if (q.urgensi && r.urgensi !== q.urgensi) return false;
      if (q.kategori && r.kategori !== q.kategori) return false;
      if (q.lingkup && r.lingkup_isu !== q.lingkup) return false;
      if (q.divisi && r.divisi !== q.divisi) return false;
      if (q.pic && r.pic_admin !== q.pic) return false;
      if (q.unreadOnly && Number(r.unread_admin_count || 0) <= 0) return false;
      if (q.sla) {
        var sla = hitungStatusSla_(r, nowMs);
        if (q.sla === 'OVERDUE' && sla.kode !== 'OVERDUE') return false;
        if (q.sla === 'MENDEKATI' && sla.kode !== 'MENDEKATI') return false;
        if (q.sla === 'AMAN' && sla.kode !== 'AMAN' && sla.kode !== 'TEPAT_WAKTU') return false;
      }
      if (q.dari && String(r.created_at || '').slice(0, 10) < q.dari) return false;
      if (q.sampai && String(r.created_at || '').slice(0, 10) > q.sampai) return false;
      if (cari) {
        var gabung = (
          String(r.id_laporan || '') + ' ' +
          String(r.judul || '') + ' ' +
          String(r.divisi || '') + ' ' +
          String(r.pic_admin || '') + ' ' +
          String(r.kategori || '') + ' ' +
          String(r.lokasi_kejadian || '')
        ).toLowerCase();
        if (gabung.indexOf(cari) === -1) return false;
      }
      return true;
    });
  }

  function urutkanLaporan_(rows, sortBy) {
    var urgRank = { Darurat: 4, Tinggi: 3, Sedang: 2, Rendah: 1 };
    var arr = rows.slice();
    arr.sort(function (a, b) {
      if (sortBy === 'terlama') return String(a.created_at || '').localeCompare(String(b.created_at || ''));
      if (sortBy === 'urgensi') {
        var du = (urgRank[b.urgensi] || 0) - (urgRank[a.urgensi] || 0);
        return du !== 0 ? du : String(b.created_at || '').localeCompare(String(a.created_at || ''));
      }
      if (sortBy === 'sla') {
        return String(a.sla_due_at || '9999').localeCompare(String(b.sla_due_at || '9999'));
      }
      return String(b.created_at || '').localeCompare(String(a.created_at || ''));
    });
    return arr;
  }

  function rentangPeriode_(periode, nowMs) {
    var now = new Date(nowMs);
    var msHari = 24 * 3600000;
    var durasi;
    if (periode === 'minggu') durasi = 7 * msHari;
    else if (periode === 'kuartal') durasi = 90 * msHari;
    else if (periode === 'tahun') durasi = 365 * msHari;
    else if (periode === 'semua') return { start: 0, prevStart: 0, prevEnd: 0, semua: true };
    else durasi = 30 * msHari; // default 'bulan'
    var start = now.getTime() - durasi;
    return { start: start, prevStart: start - durasi, prevEnd: start, semua: false };
  }

  function hitungDelta_(cur, prev) {
    if (!prev) return cur > 0 ? 100 : 0;
    return Math.round(((cur - prev) / prev) * 100);
  }

  // ============================================
  // VERIFIKASI TOKEN & DISPATCHER RBAC
  // ============================================
  CC.verifikasiToken = function (token, sesiOut) {
    if (!token) return null;
    return CC.env.verifikasiToken(token, sesiOut);
  };

  CC.handle = function (req) {
    var action = req && req.action;
    var a = CC.A[action];
    if (!a) {
      return { ok: false, error: { code: 'NOT_FOUND', message: 'Aksi "' + action + '" tidak dikenal.' } };
    }
    var ctx = { user: null, sesi: {} };
    if (!a.publik) {
      var u = CC.verifikasiToken(req.token, ctx.sesi);
      if (!u) {
        return { ok: false, error: { code: 'AUTH_REQUIRED', message: 'Sesi Anda telah berakhir. Silakan masuk kembali.' } };
      }
      if (a.roles && a.roles.indexOf(u.role) === -1) {
        return { ok: false, error: { code: 'FORBIDDEN', message: 'Anda tidak memiliki hak akses untuk tindakan ini.' } };
      }
      ctx.user = u;
    }
    try {
      var data = a.fn(ctx, req.payload || {});
      var res = { ok: true, data: data };
      if (ctx.sesi.tokenBaru) res.tokenBaru = ctx.sesi.tokenBaru;
      return res;
    } catch (e) {
      return {
        ok: false,
        error: {
          code: e.code || 'SERVER',
          message: e.message || 'Terjadi kesalahan pada server.',
          fields: e.fields || null
        }
      };
    }
  };

  // ============================================
  // 1. ENDPOINT PUBLIK (PELAPOR)
  // ============================================
  CC.A['public.config'] = {
    publik: true,
    tulis: false,
    fn: function () {
      var m = settingsMap_();
      return {
        org_name: m.APP_ORG_NAME || 'PT Ethos Kreatif Indonesia',
        sla: {
          Darurat: Number(m.SLA_DARURAT_HARI || 1),
          Tinggi: Number(m.SLA_TINGGI_HARI || 2),
          Sedang: Number(m.SLA_SEDANG_HARI || 5),
          Rendah: Number(m.SLA_RENDAH_HARI || 7)
        },
        kategori_internal: splitCsv_(m.DAFTAR_KATEGORI_INTERNAL, DEFAULT_KATEGORI_INTERNAL),
        kategori_eksternal: splitCsv_(m.DAFTAR_KATEGORI_EKSTERNAL, DEFAULT_KATEGORI_EKSTERNAL),
        divisi: splitCsv_(m.DAFTAR_DIVISI, DEFAULT_DIVISI),
        pengumuman: m.PENGUMUMAN_KANAL || '',
        brand_logo_url: m.BRAND_LOGO_URL || '',
        favicon_url: m.FAVICON_URL || ''
      };
    }
  };

  CC.A['report.submit'] = {
    publik: true,
    tulis: true,
    fn: function (ctx, p) {
      var valid = validasiLaporan_(p, true);

      // Unggah PDF di luar lock agar lock selalu super singkat (Turbo 2 §3.5)
      var uploadedPdf = null;
      if (p.fileBase64) {
        uploadedPdf = CC.env.simpanPdf(p.fileBase64, 'TEMP_' + CC.env.uuid().slice(0, 8) + '_BUKTI.pdf');
      }

      var hasil = CC.env.lock(function () {
        var now = CC.env.now();
        var sMap = settingsMap_();
        var idLaporan = genTicketId_();
        var secretKey = CC.env.buatKunciPelapor();
        var slaDue = tambahHariIso_(now, slaHari_(valid.urgensi, sMap));
        var namaFileAnon = uploadedPdf ? (idLaporan + '_BUKTI.pdf') : '';

        CC.env.db.insert('Laporan', [{
          id_laporan: idLaporan,
          secret_key_hash: CC.env.hashKunciPelapor(secretKey),
          email_enc: CC.env.enkripsi(valid.email),
          email_masked: CC.env.maskerEmail(valid.email),
          wa_enc: CC.env.enkripsi(valid.wa),
          wa_masked: CC.env.maskerWa(valid.wa),
          lingkup_isu: valid.lingkup_isu,
          kategori: valid.kategori,
          urgensi: valid.urgensi,
          judul: valid.judul,
          kronologi: valid.kronologi,
          divisi: valid.divisi,
          tanggal_kejadian: valid.tanggal_kejadian,
          lokasi_kejadian: valid.lokasi_kejadian,
          bukti_file_id: uploadedPdf ? uploadedPdf.id : '',
          bukti_nama_file: namaFileAnon,
          status: 'Diterima',
          pic_admin: '',
          sla_due_at: slaDue,
          unread_admin_count: 0,
          unread_pelapor_count: 0,
          created_at: now,
          updated_at: now,
          closed_at: '',
          is_archived: false
        }]);

        // Email konfirmasi netral ke pelapor (masuk antrean async — 0ms di jalur respons)
        antreEmail_(
          valid.email,
          '[LaporAman] Konfirmasi Penerimaan Tiket #' + idLaporan,
          'Aduan Anda telah diterima dengan Nomor Tiket: ' + idLaporan + '.\n' +
          'Demi kerahasiaan, detail aduan tidak dicantumkan pada email ini.\n' +
          'Gunakan Kode Pelacakan dan Kunci Rahasia Anda di portal Lacak Laporan untuk memantau tindak lanjut.',
          'KONFIRMASI_PELAPOR'
        );

        // Alert instan ke Tim Independen bila urgensi Tinggi atau Darurat
        if (valid.urgensi === 'Darurat' || valid.urgensi === 'Tinggi') {
          var alertEmails = splitCsv_(sMap.ALERT_EMAILS, []);
          alertEmails.forEach(function (em) {
            antreEmail_(
              em,
              '[LaporAman ALERT ' + valid.urgensi.toUpperCase() + '] Tiket Baru #' + idLaporan,
              'Terdapat aduan baru dengan tingkat urgensi ' + valid.urgensi + '.\n' +
              'Nomor Tiket: ' + idLaporan + '\nKategori: ' + valid.kategori + '\nTarget SLA: ' + slaDue.slice(0, 10) + '\n' +
              'Silakan masuk ke Panel Admin LaporAman untuk verifikasi segera.',
              'ALERT_TIM'
            );
          });
        }

        return {
          id_laporan: idLaporan,
          secret_key: secretKey,
          created_at: now,
          sla_due_at: slaDue,
          kategori: valid.kategori,
          urgensi: valid.urgensi,
          lingkup_isu: valid.lingkup_isu,
          judul: valid.judul,
          bukti_nama_file: namaFileAnon,
          file_id: uploadedPdf ? uploadedPdf.id : ''
        };
      });

      // Rename berkas Drive secara anonim di luar lock
      if (hasil.file_id && CC.env.renamePdf) {
        CC.env.renamePdf(hasil.file_id, hasil.bukti_nama_file);
      }
      delete hasil.file_id;
      return hasil;
    }
  };

  CC.A['report.receiptPdf'] = {
    publik: true,
    tulis: false,
    fn: function (ctx, p) {
      var lap = verifikasiPelapor_(p.id_laporan, p.secret_key);
      var sMap = settingsMap_();
      return CC.env.buatResiPdf({
        org_name: sMap.APP_ORG_NAME || 'PT Ethos Kreatif Indonesia',
        id_laporan: lap.id_laporan,
        secret_key: cleanText_(p.secret_key, 30).toUpperCase(),
        created_at: lap.created_at,
        sla_due_at: lap.sla_due_at,
        lingkup_isu: lap.lingkup_isu,
        kategori: lap.kategori,
        urgensi: lap.urgensi
      });
    }
  };

  CC.A['report.track'] = {
    publik: true,
    tulis: false,
    fn: function (ctx, p) {
      var lap = verifikasiPelapor_(p.id_laporan, p.secret_key);
      var nowMs = Date.now();
      var pesanRows = CC.env.db.all('Pesan_Klarifikasi').filter(function (m) {
        return m.id_laporan === lap.id_laporan;
      }).sort(function (a, b) {
        return String(a.created_at || '').localeCompare(String(b.created_at || ''));
      });

      var pesan = pesanRows.map(function (m) {
        return {
          id_pesan: m.id_pesan,
          pengirim_role: m.pengirim_role,
          nama_tampil: m.nama_tampil,
          isi_pesan: CC.env.dekripsi(m.isi_pesan_enc),
          created_at: m.created_at
        };
      });

      var safe = laporanAman_(lap, nowMs);
      // Hapus kronologi mentah opsional? Pelapor berhak melihat ringkasan & status laporannya sendiri
      return {
        laporan: safe,
        pesan: pesan
      };
    }
  };

  CC.A['report.reply'] = {
    publik: true,
    tulis: true,
    fn: function (ctx, p) {
      var teks = cleanText_(p.pesan, 2000);
      if (teks.length < 2) throw err_('VALIDATION', 'Pesan tidak boleh kosong.');
      return CC.env.lock(function () {
        var lap = verifikasiPelapor_(p.id_laporan, p.secret_key);
        if (lap.status === 'Ditutup') {
          throw err_('VALIDATION', 'Tiket ini sudah ditutup dan tidak menerima balasan baru.');
        }
        var now = CC.env.now();
        var idPesan = genSeqId_('Pesan_Klarifikasi', 'id_pesan', 'MSG');
        CC.env.db.insert('Pesan_Klarifikasi', [{
          id_pesan: idPesan,
          id_laporan: lap.id_laporan,
          pengirim_role: 'PELAPOR',
          nama_tampil: 'Pelapor Anonim',
          isi_pesan_enc: CC.env.enkripsi(teks),
          created_at: now,
          is_read_pelapor: true,
          is_read_admin: false
        }]);
        CC.env.db.update('Laporan', lap.id_laporan, {
          unread_admin_count: Number(lap.unread_admin_count || 0) + 1,
          unread_pelapor_count: 0,
          updated_at: now
        });

        var sMap = settingsMap_();
        splitCsv_(sMap.ALERT_EMAILS, []).forEach(function (em) {
          antreEmail_(
            em,
            '[LaporAman] Balasan Baru Pelapor pada Tiket #' + lap.id_laporan,
            'Pelapor mengirimkan pesan klarifikasi baru pada Tiket #' + lap.id_laporan + '. Silakan buka Panel Admin untuk membaca secara aman.',
            'BALASAN_PELAPOR'
          );
        });
        return { id_pesan: idPesan, created_at: now, isi_pesan: teks };
      });
    }
  };

  CC.A['report.recover'] = {
    publik: true,
    tulis: true,
    fn: function (ctx, p) {
      var kode = cleanText_(p.id_laporan, 30).toUpperCase();
      var email = cleanText_(p.email, 120).toLowerCase();
      if (!kode || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        throw err_('VALIDATION', 'Masukkan Kode Pelacakan dan alamat email aktif yang valid.');
      }
      var rlKey = 'rec:' + kode;
      var rl = CC.env.cekRateLimit(rlKey, 3, 15);
      if (rl.terkunci) {
        throw err_('RATE_LIMITED', 'Permintaan pemulihan dibatasi sementara. Coba lagi dalam ' + rl.sisaMenit + ' menit.');
      }
      CC.env.catatGagalRateLimit(rlKey, 3, 15);

      CC.env.lock(function () {
        var lap = CC.env.db.get('Laporan', kode);
        if (!lap || bool_(lap.is_archived)) return;
        var emailAsli = CC.env.dekripsi(lap.email_enc).toLowerCase().trim();
        if (emailAsli && CC.env.samaAman(emailAsli, email)) {
          var kunciBaru = CC.env.buatKunciPelapor();
          CC.env.db.update('Laporan', lap.id_laporan, {
            secret_key_hash: CC.env.hashKunciPelapor(kunciBaru),
            updated_at: CC.env.now()
          });
          antreEmail_(
            emailAsli,
            '[LaporAman] Pemulihan Kunci Rahasia Tiket #' + lap.id_laporan,
            'Permintaan pemulihan Kunci Rahasia diterima untuk Tiket #' + lap.id_laporan + '.\n\n' +
            'Kunci Rahasia Baru Anda: ' + kunciBaru + '\n\n' +
            'Kunci lama otomatis tidak berlaku lagi. Simpan kunci baru ini dengan aman.',
            'RESET_KUNCI'
          );
        }
      });

      // Selalu kembalikan pesan generik (anti-enumerasi sesuai PRD §8.1)
      return {
        message: 'Jika Kode Pelacakan dan Email cocok dengan catatan kami, Kunci Rahasia baru telah dikirim ke email terdaftar Anda.'
      };
    }
  };

  CC.A['report.evidencePelapor'] = {
    publik: true,
    tulis: false,
    fn: function (ctx, p) {
      var lap = verifikasiPelapor_(p.id_laporan, p.secret_key);
      if (!lap.bukti_file_id) throw err_('NOT_FOUND', 'Laporan ini tidak memiliki lampiran PDF.');
      return CC.env.ambilPdf(lap.bukti_file_id, lap.bukti_nama_file || (lap.id_laporan + '_BUKTI.pdf'));
    }
  };

  // ============================================
  // 2. AUTENTIKASI ADMIN & BOOT TUNGGAL
  // ============================================
  CC.A['auth.login'] = {
    publik: true,
    tulis: true,
    fn: function (ctx, p) {
      var email = cleanText_(p.email, 120).toLowerCase();
      var pass = String(p.password || '');
      if (!email || !pass) {
        throw err_('VALIDATION', 'Masukkan email/username dan kata sandi Anda.');
      }

      // Jalur Akses Darurat (gas-rahasia-script-properties)
      if (email === 'darurat' || email.indexOf('@') === -1) {
        var uDarurat = CC.env.verifikasiDarurat(email, pass);
        var tokenD = CC.env.buatSesi(uDarurat.id, uDarurat.email, uDarurat.role, uDarurat.nama, true);
        CC.env.lock(function () {
          catatAudit_(uDarurat, 'LOGIN', '-', 'Masuk via Akses Darurat Super Admin');
        });
        return { token: tokenD, me: uDarurat };
      }

      // Jalur Admin Reguler
      var rlKey = 'adm:' + email;
      var rl = CC.env.cekRateLimit(rlKey, 5, 10);
      if (rl.terkunci) {
        throw err_('RATE_LIMITED', 'Akun terkunci sementara (' + rl.sisaMenit + ' menit lagi) karena terlalu banyak percobaan salah.');
      }

      var admins = CC.env.db.all('Pengguna_Admin');
      var target = null;
      for (var i = 0; i < admins.length; i++) {
        if (String(admins[i].email || '').trim().toLowerCase() === email) {
          target = admins[i];
          break;
        }
      }
      if (!target || !bool_(target.status_aktif)) {
        CC.env.catatGagalRateLimit(rlKey, 5, 10);
        throw err_('AUTH_FAILED', 'Email atau kata sandi tidak valid, atau akun nonaktif.');
      }
      var hashTry = CC.env.hashPass(pass, target.password_salt);
      if (!CC.env.samaAman(hashTry, target.password_hash)) {
        CC.env.catatGagalRateLimit(rlKey, 5, 10);
        throw err_('AUTH_FAILED', 'Email atau kata sandi tidak valid.');
      }

      CC.env.resetRateLimit(rlKey);
      var me = {
        id: target.id_admin,
        email: target.email,
        role: target.role,
        nama: target.nama_lengkap,
        darurat: false
      };
      var token = CC.env.buatSesi(me.id, me.email, me.role, me.nama, false);
      CC.env.lock(function () {
        CC.env.db.update('Pengguna_Admin', target.id_admin, { last_login: CC.env.now() });
        catatAudit_(me, 'LOGIN', '-', 'Login berhasil ke Panel Admin');
      });
      return { token: token, me: me };
    }
  };

  CC.A['auth.logout'] = {
    roles: ['INVESTIGATOR', 'SUPER_ADMIN'],
    tulis: true,
    fn: function (ctx) {
      CC.env.revoke(ctx.user.email);
      return { ok: true };
    }
  };

  CC.A['auth.boot'] = {
    roles: ['INVESTIGATOR', 'SUPER_ADMIN'],
    tulis: false,
    fn: function (ctx) {
      var u = ctx.user;
      var sMap = settingsMap_();
      var laps = CC.env.db.all('Laporan').filter(function (r) { return !bool_(r.is_archived); });
      var nowMs = Date.now();
      var menungguVerif = 0, belumDibaca = 0, overdue = 0;
      laps.forEach(function (r) {
        if (r.status === 'Diterima') menungguVerif++;
        belumDibaca += Number(r.unread_admin_count || 0);
        if (hitungStatusSla_(r, nowMs).kode === 'OVERDUE') overdue++;
      });

      var menu = [
        { id: 'admin-dashboard', label: 'Dashboard', ikon: 'layout-dashboard' },
        { id: 'admin-laporan', label: 'Manajemen Laporan', ikon: 'file-text', badge: menungguVerif }
      ];
      if (u.role === 'SUPER_ADMIN') {
        menu.push({ id: 'admin-tatakelola', label: 'Tata Kelola', ikon: 'settings' });
      }

      var admins = CC.env.db.all('Pengguna_Admin').filter(function (a) { return bool_(a.status_aktif); }).map(function (a) {
        return { id_admin: a.id_admin, nama: a.nama_lengkap, role: a.role };
      });

      return {
        me: u,
        menu: menu,
        badge: {
          menunggu_verifikasi: menungguVerif,
          pesan_belum_dibaca: belumDibaca,
          overdue: overdue,
          total_aktif: laps.filter(function (r) { return r.status !== 'Selesai' && r.status !== 'Ditutup'; }).length
        },
        org_name: sMap.APP_ORG_NAME || 'PT Ethos Kreatif Indonesia',
        brand_logo_url: sMap.BRAND_LOGO_URL || '',
        favicon_url: sMap.FAVICON_URL || '',
        kategori_internal: splitCsv_(sMap.DAFTAR_KATEGORI_INTERNAL, DEFAULT_KATEGORI_INTERNAL),
        kategori_eksternal: splitCsv_(sMap.DAFTAR_KATEGORI_EKSTERNAL, DEFAULT_KATEGORI_EKSTERNAL),
        divisi: splitCsv_(sMap.DAFTAR_DIVISI, DEFAULT_DIVISI),
        pic_list: admins
      };
    }
  };

  CC.A['notif.inapp'] = {
    roles: ['INVESTIGATOR', 'SUPER_ADMIN'],
    tulis: false,
    fn: function () {
      var laps = CC.env.db.all('Laporan').filter(function (r) { return !bool_(r.is_archived); });
      var nowMs = Date.now();
      var menunggu = 0, unread = 0, overdue = 0;
      laps.forEach(function (r) {
        if (r.status === 'Diterima') menunggu++;
        unread += Number(r.unread_admin_count || 0);
        if (hitungStatusSla_(r, nowMs).kode === 'OVERDUE') overdue++;
      });
      return { menunggu_verifikasi: menunggu, pesan_belum_dibaca: unread, overdue: overdue };
    }
  };

  CC.A['notif.kuras'] = {
    publik: true,
    tulis: true,
    fn: function () {
      if (CC.env.prosesAntrean) return CC.env.prosesAntrean();
      return { diproses: 0 };
    }
  };

  // ============================================
  // 3. DASHBOARD EKSEKUTIF ANALITIK
  // ============================================
  CC.A['dash.data'] = {
    roles: ['INVESTIGATOR', 'SUPER_ADMIN'],
    tulis: false,
    fn: function (ctx, p) {
      var periode = p.periode || 'bulan';
      var nowMs = Date.now();
      var range = rentangPeriode_(periode, nowMs);
      var allLaps = CC.env.db.all('Laporan').filter(function (r) { return !bool_(r.is_archived); });

      var curLaps = allLaps.filter(function (r) {
        if (range.semua) return true;
        var t = new Date(r.created_at).getTime();
        return !isNaN(t) && t >= range.start;
      });
      var prevLaps = allLaps.filter(function (r) {
        if (range.semua) return false;
        var t = new Date(r.created_at).getTime();
        return !isNaN(t) && t >= range.prevStart && t < range.prevEnd;
      });

      var total = curLaps.length;
      var selesaiCount = 0, aktifCount = 0, slaOk = 0, overdueCount = 0;
      var menungguVerif = 0, pesanUnread = 0;

      var katMap = {};
      var urgMap = { Darurat: 0, Tinggi: 0, Sedang: 0, Rendah: 0 };
      var lingkupMap = { 'Lingkungan Kerja': 0, 'Luar Lingkungan Kerja': 0 };

      curLaps.forEach(function (r) {
        var closed = r.status === 'Selesai' || r.status === 'Ditutup';
        if (closed) selesaiCount++;
        else aktifCount++;
        var sla = hitungStatusSla_(r, nowMs);
        if (sla.kode === 'OVERDUE' || sla.kode === 'TERLAMBAT') overdueCount++;
        else slaOk++;

        var kat = r.kategori || 'Lainnya';
        katMap[kat] = (katMap[kat] || 0) + 1;
        if (urgMap[r.urgensi] !== undefined) urgMap[r.urgensi]++;
        if (lingkupMap[r.lingkup_isu] !== undefined) lingkupMap[r.lingkup_isu]++;
      });

      // Aksi cepat selalu menghitung kondisi live seluruh kasus aktif
      allLaps.forEach(function (r) {
        if (r.status === 'Diterima') menungguVerif++;
        pesanUnread += Number(r.unread_admin_count || 0);
      });

      var prevAktif = prevLaps.filter(function (r) { return r.status !== 'Selesai' && r.status !== 'Ditutup'; }).length;
      var prevSelesai = prevLaps.filter(function (r) { return r.status === 'Selesai' || r.status === 'Ditutup'; }).length;
      var prevSelesaiPct = prevLaps.length ? Math.round((prevSelesai / prevLaps.length) * 1000) / 10 : 0;
      var curSelesaiPct = total ? Math.round((selesaiCount / total) * 1000) / 10 : 0;
      var slaPct = total ? Math.round((slaOk / total) * 1000) / 10 : 100;

      // Tren 6 bulan terakhir (atau 6 minggu jika periode minggu)
      var namaBulan = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
      var tren = [];
      var refDate = new Date(nowMs);
      for (var i = 5; i >= 0; i--) {
        var d = new Date(refDate.getFullYear(), refDate.getMonth() - i, 1);
        var ym = d.getFullYear() + '-' + (d.getMonth() + 1 < 10 ? '0' : '') + (d.getMonth() + 1);
        var masuk = 0, selesai = 0;
        allLaps.forEach(function (r) {
          if (String(r.created_at || '').slice(0, 7) === ym) masuk++;
          if ((r.status === 'Selesai' || r.status === 'Ditutup') && String(r.closed_at || r.updated_at || '').slice(0, 7) === ym) selesai++;
        });
        tren.push({ label: namaBulan[d.getMonth()], ym: ym, masuk: masuk, selesai: selesai });
      }

      var kategoriArr = Object.keys(katMap).map(function (k) {
        return { nama: k, jumlah: katMap[k], persen: total ? Math.round((katMap[k] / total) * 100) : 0 };
      }).sort(function (a, b) { return b.jumlah - a.jumlah; });

      // Top 5 Kasus Prioritas / Mendekati SLA (aktif saja)
      var urgRank = { Darurat: 4, Tinggi: 3, Sedang: 2, Rendah: 1 };
      var prioritas = allLaps
        .filter(function (r) { return r.status !== 'Selesai' && r.status !== 'Ditutup'; })
        .map(function (r) { return laporanAman_(r, nowMs); })
        .sort(function (a, b) {
          var aOver = a.sla_kode === 'OVERDUE' ? 1 : 0;
          var bOver = b.sla_kode === 'OVERDUE' ? 1 : 0;
          if (bOver !== aOver) return bOver - aOver;
          var du = (urgRank[b.urgensi] || 0) - (urgRank[a.urgensi] || 0);
          if (du !== 0) return du;
          return a.sla_sisa_jam - b.sla_sisa_jam;
        })
        .slice(0, 5);

      return {
        periode: periode,
        kpi: {
          total: total,
          total_delta: hitungDelta_(total, prevLaps.length),
          aktif: aktifCount,
          aktif_delta: hitungDelta_(aktifCount, prevAktif),
          penyelesaian_pct: curSelesaiPct,
          penyelesaian_delta: Math.round((curSelesaiPct - prevSelesaiPct) * 10) / 10,
          sla_pct: slaPct,
          overdue: overdueCount
        },
        aksi_cepat: {
          menunggu_verifikasi: menungguVerif,
          pesan_belum_dibaca: pesanUnread
        },
        tren: tren,
        kategori: kategoriArr,
        urgensi: urgMap,
        lingkup: lingkupMap,
        prioritas: prioritas
      };
    }
  };

  // ============================================
  // 4. MANAJEMEN LAPORAN CRUD, DETAIL & BREAK-GLASS
  // ============================================
  CC.A['laporan.list'] = {
    roles: ['INVESTIGATOR', 'SUPER_ADMIN'],
    tulis: false,
    fn: function (ctx, p) {
      var nowMs = Date.now();
      var allActive = CC.env.db.all('Laporan').filter(function (r) { return !bool_(r.is_archived); });

      // 4 Kartu ringkasan status + delta 7 hari terakhir vs 7 hari sebelumnya
      var ms7 = 7 * 24 * 3600000;
      var ringkasan = {
        diterima: { jumlah: 0, delta: 0 },
        verifikasi: { jumlah: 0, delta: 0 },
        investigasi: { jumlah: 0, delta: 0 },
        selesai: { jumlah: 0, delta: 0 }
      };
      var curW = { d: 0, v: 0, i: 0, s: 0 }, prevW = { d: 0, v: 0, i: 0, s: 0 };
      allActive.forEach(function (r) {
        var t = new Date(r.created_at).getTime();
        var isCur = !isNaN(t) && t >= nowMs - ms7;
        var isPrev = !isNaN(t) && t >= nowMs - 2 * ms7 && t < nowMs - ms7;
        if (r.status === 'Diterima') { ringkasan.diterima.jumlah++; if (isCur) curW.d++; if (isPrev) prevW.d++; }
        else if (r.status === 'Verifikasi') { ringkasan.verifikasi.jumlah++; if (isCur) curW.v++; if (isPrev) prevW.v++; }
        else if (r.status === 'Investigasi' || r.status === 'Tindak Lanjut') { ringkasan.investigasi.jumlah++; if (isCur) curW.i++; if (isPrev) prevW.i++; }
        else if (r.status === 'Selesai' || r.status === 'Ditutup') { ringkasan.selesai.jumlah++; if (isCur) curW.s++; if (isPrev) prevW.s++; }
      });
      ringkasan.diterima.delta = hitungDelta_(curW.d, prevW.d);
      ringkasan.verifikasi.delta = hitungDelta_(curW.v, prevW.v);
      ringkasan.investigasi.delta = hitungDelta_(curW.i, prevW.i);
      ringkasan.selesai.delta = hitungDelta_(curW.s, prevW.s);

      var filtered = filterLaporan_(allActive, p, nowMs);
      var sorted = urutkanLaporan_(filtered, p.sort || 'terbaru');
      var perPage = Math.min(50, Math.max(5, Number(p.perPage || 10)));
      var totalFiltered = sorted.length;
      var totalPages = Math.max(1, Math.ceil(totalFiltered / perPage));
      var page = Math.min(totalPages, Math.max(1, Number(p.page || 1)));
      var items = sorted.slice((page - 1) * perPage, page * perPage).map(function (r) {
        return laporanAman_(r, nowMs);
      });

      return {
        ringkasan: ringkasan,
        items: items,
        total: totalFiltered,
        page: page,
        perPage: perPage,
        totalPages: totalPages
      };
    }
  };

  CC.A['laporan.detail'] = {
    roles: ['INVESTIGATOR', 'SUPER_ADMIN'],
    tulis: false,
    fn: function (ctx, p) {
      var id = cleanText_(p.id_laporan, 30).toUpperCase();
      var lap = CC.env.db.get('Laporan', id);
      if (!lap) throw err_('NOT_FOUND', 'Laporan "' + id + '" tidak ditemukan.');

      var pesan = CC.env.db.all('Pesan_Klarifikasi')
        .filter(function (m) { return m.id_laporan === id; })
        .sort(function (a, b) { return String(a.created_at || '').localeCompare(String(b.created_at || '')); })
        .map(function (m) {
          return {
            id_pesan: m.id_pesan,
            pengirim_role: m.pengirim_role,
            nama_tampil: m.nama_tampil,
            isi_pesan: CC.env.dekripsi(m.isi_pesan_enc),
            created_at: m.created_at
          };
        });

      var catatan = CC.env.db.all('Catatan_Internal')
        .filter(function (c) { return c.id_laporan === id; })
        .sort(function (a, b) { return String(a.created_at || '').localeCompare(String(b.created_at || '')); });

      // Jika ada pesan belum dibaca admin, tandai dibaca di memori (akan di-flush ringan bila perlu)
      if (Number(lap.unread_admin_count || 0) > 0) {
        CC.env.db.update('Laporan', id, { unread_admin_count: 0 });
      }

      return {
        laporan: laporanAman_(lap, Date.now()),
        pesan: pesan,
        catatan: catatan
      };
    }
  };

  CC.A['laporan.createManual'] = {
    roles: ['INVESTIGATOR', 'SUPER_ADMIN'],
    tulis: true,
    fn: function (ctx, p) {
      var valid = validasiLaporan_(p, false);
      return CC.env.lock(function () {
        var now = CC.env.now();
        var sMap = settingsMap_();
        var idLaporan = genTicketId_();
        var secretKey = CC.env.buatKunciPelapor();
        var slaDue = tambahHariIso_(now, slaHari_(valid.urgensi, sMap));

        CC.env.db.insert('Laporan', [{
          id_laporan: idLaporan,
          secret_key_hash: CC.env.hashKunciPelapor(secretKey),
          email_enc: CC.env.enkripsi(valid.email),
          email_masked: CC.env.maskerEmail(valid.email),
          wa_enc: CC.env.enkripsi(valid.wa),
          wa_masked: CC.env.maskerWa(valid.wa),
          lingkup_isu: valid.lingkup_isu,
          kategori: valid.kategori,
          urgensi: valid.urgensi,
          judul: valid.judul,
          kronologi: valid.kronologi,
          divisi: valid.divisi,
          tanggal_kejadian: valid.tanggal_kejadian,
          lokasi_kejadian: valid.lokasi_kejadian,
          bukti_file_id: '',
          bukti_nama_file: '',
          status: p.status && STATUS_LIST.indexOf(p.status) > -1 ? p.status : 'Diterima',
          pic_admin: cleanText_(p.pic_admin, 80) || ctx.user.nama,
          sla_due_at: slaDue,
          unread_admin_count: 0,
          unread_pelapor_count: 0,
          created_at: now,
          updated_at: now,
          closed_at: '',
          is_archived: false
        }]);

        catatAudit_(ctx.user, 'CREATE_MANUAL', idLaporan, 'Catat aduan manual oleh ' + ctx.user.nama);
        return { id_laporan: idLaporan, secret_key: secretKey, created_at: now };
      });
    }
  };

  CC.A['laporan.update'] = {
    roles: ['INVESTIGATOR', 'SUPER_ADMIN'],
    tulis: true,
    fn: function (ctx, p) {
      var id = cleanText_(p.id_laporan, 30).toUpperCase();
      return CC.env.lock(function () {
        var lap = CC.env.db.get('Laporan', id);
        if (!lap) throw err_('NOT_FOUND', 'Laporan tidak ditemukan.');
        var patch = {};
        var perubahan = [];
        var sMap = settingsMap_();
        var now = CC.env.now();

        if (p.status && STATUS_LIST.indexOf(p.status) > -1 && p.status !== lap.status) {
          patch.status = p.status;
          perubahan.push('Status: ' + lap.status + ' → ' + p.status);
          if (p.status === 'Selesai' || p.status === 'Ditutup') {
            patch.closed_at = now;
          } else if (lap.closed_at) {
            patch.closed_at = '';
          }
        }
        if (p.urgensi && URGENSI_LIST.indexOf(p.urgensi) > -1 && p.urgensi !== lap.urgensi) {
          patch.urgensi = p.urgensi;
          patch.sla_due_at = tambahHariIso_(lap.created_at || now, slaHari_(p.urgensi, sMap));
          perubahan.push('Urgensi: ' + lap.urgensi + ' → ' + p.urgensi);
        }
        if (p.pic_admin !== undefined && String(p.pic_admin) !== String(lap.pic_admin || '')) {
          patch.pic_admin = cleanText_(p.pic_admin, 80);
          perubahan.push('PIC: ' + (lap.pic_admin || '-') + ' → ' + (patch.pic_admin || '-'));
        }
        if (p.kategori && p.kategori !== lap.kategori) {
          patch.kategori = cleanText_(p.kategori, 100);
          perubahan.push('Kategori diubah');
        }
        if (p.lingkup_isu && LINGKUP_LIST.indexOf(p.lingkup_isu) > -1 && p.lingkup_isu !== lap.lingkup_isu) {
          patch.lingkup_isu = p.lingkup_isu;
          perubahan.push('Lingkup diubah');
        }
        if (p.divisi !== undefined && String(p.divisi) !== String(lap.divisi || '')) {
          patch.divisi = cleanText_(p.divisi, 80);
          perubahan.push('Divisi diubah');
        }
        if (p.judul && cleanText_(p.judul, 150) !== lap.judul) {
          patch.judul = cleanText_(p.judul, 150);
          perubahan.push('Judul diperbarui');
        }
        if (p.lokasi_kejadian !== undefined && cleanText_(p.lokasi_kejadian, 150) !== String(lap.lokasi_kejadian || '')) {
          patch.lokasi_kejadian = cleanText_(p.lokasi_kejadian, 150);
        }

        if (!Object.keys(patch).length) {
          return { laporan: laporanAman_(lap, Date.now()), berubah: false };
        }

        patch.updated_at = now;
        CC.env.db.update('Laporan', id, patch);

        var jenisAksi = patch.status ? 'UPDATE_STATUS' : 'EDIT_CASE';
        catatAudit_(ctx.user, jenisAksi, id, perubahan.join('; '));

        // Kirim email netral ke pelapor bila status berubah
        if (patch.status) {
          var emailPelapor = CC.env.dekripsi(lap.email_enc);
          if (emailPelapor) {
            antreEmail_(
              emailPelapor,
              '[LaporAman] Ada Pembaruan pada Tiket #' + id,
              'Status penanganan Tiket #' + id + ' telah diperbarui oleh Tim Independen.\n' +
              'Silakan buka halaman Lacak Laporan dengan Kode Pelacakan & Kunci Rahasia Anda untuk melihat rincian.',
              'UPDATE_STATUS'
            );
          }
        }

        var updated = CC.env.db.get('Laporan', id);
        return { laporan: laporanAman_(updated, Date.now()), berubah: true };
      });
    }
  };

  CC.A['laporan.replyAdmin'] = {
    roles: ['INVESTIGATOR', 'SUPER_ADMIN'],
    tulis: true,
    fn: function (ctx, p) {
      var id = cleanText_(p.id_laporan, 30).toUpperCase();
      var teks = cleanText_(p.pesan, 2000);
      if (teks.length < 2) throw err_('VALIDATION', 'Isi balasan tidak boleh kosong.');
      return CC.env.lock(function () {
        var lap = CC.env.db.get('Laporan', id);
        if (!lap) throw err_('NOT_FOUND', 'Laporan tidak ditemukan.');
        var now = CC.env.now();
        var idPesan = genSeqId_('Pesan_Klarifikasi', 'id_pesan', 'MSG');
        CC.env.db.insert('Pesan_Klarifikasi', [{
          id_pesan: idPesan,
          id_laporan: id,
          pengirim_role: 'ADMIN',
          nama_tampil: 'Tim Independen',
          isi_pesan_enc: CC.env.enkripsi(teks),
          created_at: now,
          is_read_pelapor: false,
          is_read_admin: true
        }]);
        CC.env.db.update('Laporan', id, {
          unread_pelapor_count: Number(lap.unread_pelapor_count || 0) + 1,
          unread_admin_count: 0,
          updated_at: now
        });

        var emailPelapor = CC.env.dekripsi(lap.email_enc);
        if (emailPelapor) {
          antreEmail_(
            emailPelapor,
            '[LaporAman] Ada Pesan Klarifikasi Baru pada Tiket #' + id,
            'Tim Independen telah mengirimkan pesan klarifikasi baru pada Tiket #' + id + '.\n' +
            'Demi privasi, isi pesan tidak ditampilkan di email ini. Silakan buka halaman Lacak Laporan untuk membaca dan membalas.',
            'BALASAN_ADMIN'
          );
        }
        return { id_pesan: idPesan, created_at: now, isi_pesan: teks, pengirim_role: 'ADMIN', nama_tampil: 'Tim Independen' };
      });
    }
  };

  CC.A['laporan.addNote'] = {
    roles: ['INVESTIGATOR', 'SUPER_ADMIN'],
    tulis: true,
    fn: function (ctx, p) {
      var id = cleanText_(p.id_laporan, 30).toUpperCase();
      var teks = cleanText_(p.catatan, 2500);
      if (teks.length < 3) throw err_('VALIDATION', 'Catatan internal minimal 3 karakter.');
      return CC.env.lock(function () {
        var lap = CC.env.db.get('Laporan', id);
        if (!lap) throw err_('NOT_FOUND', 'Laporan tidak ditemukan.');
        var now = CC.env.now();
        var note = {
          id_catatan: genSeqId_('Catatan_Internal', 'id_catatan', 'NOTE'),
          id_laporan: id,
          admin_email: ctx.user.email,
          admin_nama: ctx.user.nama,
          isi_catatan: teks,
          created_at: now
        };
        CC.env.db.insert('Catatan_Internal', [note]);
        return note;
      });
    }
  };

  CC.A['laporan.evidencePdf'] = {
    roles: ['INVESTIGATOR', 'SUPER_ADMIN'],
    tulis: true,
    fn: function (ctx, p) {
      var id = cleanText_(p.id_laporan, 30).toUpperCase();
      var lap = CC.env.db.get('Laporan', id);
      if (!lap) throw err_('NOT_FOUND', 'Laporan tidak ditemukan.');
      if (!lap.bukti_file_id) throw err_('NOT_FOUND', 'Laporan ini tidak memiliki bukti PDF.');
      CC.env.lock(function () {
        catatAudit_(ctx.user, 'VIEW_EVIDENCE', id, 'Mengakses lampiran bukti PDF ' + (lap.bukti_nama_file || ''));
      });
      return CC.env.ambilPdf(lap.bukti_file_id, lap.bukti_nama_file || (id + '_BUKTI.pdf'));
    }
  };

  CC.A['laporan.unmask'] = {
    roles: ['SUPER_ADMIN'],
    tulis: true,
    fn: function (ctx, p) {
      var id = cleanText_(p.id_laporan, 30).toUpperCase();
      var alasan = cleanText_(p.alasan, 500);
      if (alasan.length < 15) {
        throw err_('VALIDATION', 'Alasan resmi pembukaan kontak wajib diisi minimal 15 karakter.', {
          alasan: 'Alasan minimal 15 karakter.'
        });
      }
      return CC.env.lock(function () {
        var lap = CC.env.db.get('Laporan', id);
        if (!lap) throw err_('NOT_FOUND', 'Laporan tidak ditemukan.');
        catatAudit_(ctx.user, 'UNMASK_CONTACT', id, 'BREAK-GLASS: ' + alasan);
        return {
          id_laporan: id,
          email: CC.env.dekripsi(lap.email_enc),
          wa: CC.env.dekripsi(lap.wa_enc),
          dicatat_pada: CC.env.now()
        };
      });
    }
  };

  CC.A['laporan.archive'] = {
    roles: ['SUPER_ADMIN'],
    tulis: true,
    fn: function (ctx, p) {
      var id = cleanText_(p.id_laporan, 30).toUpperCase();
      var alasan = cleanText_(p.alasan, 400);
      if (alasan.length < 10) {
        throw err_('VALIDATION', 'Alasan pengarsipan wajib diisi minimal 10 karakter.');
      }
      return CC.env.lock(function () {
        var lap = CC.env.db.get('Laporan', id);
        if (!lap) throw err_('NOT_FOUND', 'Laporan tidak ditemukan.');
        CC.env.db.update('Laporan', id, { is_archived: true, updated_at: CC.env.now() });
        catatAudit_(ctx.user, 'ARCHIVE_CASE', id, 'Arsipkan laporan: ' + alasan);
        return { id_laporan: id, is_archived: true };
      });
    }
  };

  CC.A['laporan.exportCsv'] = {
    roles: ['INVESTIGATOR', 'SUPER_ADMIN'],
    tulis: true,
    fn: function (ctx, p) {
      var nowMs = Date.now();
      var allActive = CC.env.db.all('Laporan').filter(function (r) { return !bool_(r.is_archived); });
      var filtered = urutkanLaporan_(filterLaporan_(allActive, p, nowMs), p.sort || 'terbaru');

      var escCsv = function (v) {
        var s = String(v == null ? '' : v);
        if (/^[=+\-@]/.test(s)) s = "'" + s;
        if (/[",\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
        return s;
      };
      var header = ['Kode Tiket', 'Tanggal Masuk', 'Lingkup', 'Kategori', 'Urgensi', 'Judul', 'Divisi', 'Status', 'PIC', 'Email (Masked)', 'WA (Masked)', 'Target SLA', 'Status SLA'];
      var lines = [header.join(',')];
      filtered.forEach(function (r) {
        var safe = laporanAman_(r, nowMs);
        lines.push([
          safe.id_laporan, safe.created_at.slice(0, 16), safe.lingkup_isu, safe.kategori,
          safe.urgensi, safe.judul, safe.divisi, safe.status, safe.pic_admin,
          safe.email_masked, safe.wa_masked, safe.sla_due_at.slice(0, 10), safe.sla_label
        ].map(escCsv).join(','));
      });

      CC.env.lock(function () {
        catatAudit_(ctx.user, 'EXPORT_DATA', '-', 'Ekspor CSV ' + filtered.length + ' laporan (kontak tersamar)');
      });
      return {
        fileName: 'LaporAman_Rekap_' + CC.env.now().slice(0, 10) + '.csv',
        csv: '\uFEFF' + lines.join('\r\n'),
        jumlah: filtered.length
      };
    }
  };

  CC.A['laporan.exportPdf'] = {
    roles: ['INVESTIGATOR', 'SUPER_ADMIN'],
    tulis: true,
    fn: function (ctx, p) {
      var id = cleanText_(p.id_laporan, 30).toUpperCase();
      var lap = CC.env.db.get('Laporan', id);
      if (!lap) throw err_('NOT_FOUND', 'Laporan tidak ditemukan.');
      var sMap = settingsMap_();
      var catatan = CC.env.db.all('Catatan_Internal').filter(function (c) { return c.id_laporan === id; });
      CC.env.lock(function () {
        catatAudit_(ctx.user, 'EXPORT_DATA', id, 'Ekspor Berita Acara PDF kasus ' + id);
      });
      return CC.env.buatBeritaAcaraPdf({
        org_name: sMap.APP_ORG_NAME || 'PT Ethos Kreatif Indonesia',
        dicetak_oleh: ctx.user.nama + ' (' + ctx.user.role + ')',
        dicetak_pada: CC.env.now(),
        laporan: laporanAman_(lap, Date.now()),
        catatan: catatan
      });
    }
  };

  // ============================================
  // 5. SUPER ADMIN: PENGGUNA, PENGATURAN, AUDIT & MIGRASI
  // ============================================
  CC.A['admin.list'] = {
    roles: ['SUPER_ADMIN'],
    tulis: false,
    fn: function () {
      return CC.env.db.all('Pengguna_Admin').map(function (a) {
        return {
          id_admin: a.id_admin,
          email: a.email,
          nama_lengkap: a.nama_lengkap,
          role: a.role,
          status_aktif: bool_(a.status_aktif),
          last_login: a.last_login || ''
        };
      });
    }
  };

  CC.A['admin.save'] = {
    roles: ['SUPER_ADMIN'],
    tulis: true,
    fn: function (ctx, p) {
      var mode = p.mode || 'create';
      return CC.env.lock(function () {
        var admins = CC.env.db.all('Pengguna_Admin');
        if (mode === 'create') {
          var email = cleanText_(p.email, 120).toLowerCase();
          var nama = cleanText_(p.nama_lengkap, 100);
          var role = p.role === 'SUPER_ADMIN' ? 'SUPER_ADMIN' : 'INVESTIGATOR';
          var pass = String(p.password || '');
          if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw err_('VALIDATION', 'Email admin tidak valid.');
          if (nama.length < 3) throw err_('VALIDATION', 'Nama lengkap minimal 3 karakter.');
          if (pass.length < 8) throw err_('VALIDATION', 'Kata sandi minimal 8 karakter.');
          if (admins.some(function (a) { return String(a.email || '').toLowerCase() === email; })) {
            throw err_('VALIDATION', 'Email tersebut sudah terdaftar sebagai admin.');
          }
          var maks = 0;
          admins.forEach(function (a) {
            var n = parseInt(String(a.id_admin || '').replace(/\D/g, ''), 10);
            if (!isNaN(n) && n > maks) maks = n;
          });
          var idBaru = 'ADM-' + String(maks + 1001).slice(1);
          var salt = CC.env.uuid();
          CC.env.db.insert('Pengguna_Admin', [{
            id_admin: idBaru,
            email: email,
            nama_lengkap: nama,
            role: role,
            password_hash: CC.env.hashPass(pass, salt),
            password_salt: salt,
            status_aktif: true,
            last_login: ''
          }]);
          catatAudit_(ctx.user, 'MANAGE_ADMIN', '-', 'Tambah admin ' + email + ' (' + role + ')');
          return { id_admin: idBaru, email: email, nama_lengkap: nama, role: role, status_aktif: true };
        }

        var target = CC.env.db.get('Pengguna_Admin', p.id_admin);
        if (!target) throw err_('NOT_FOUND', 'Akun admin tidak ditemukan.');

        if (mode === 'toggleActive') {
          if (target.email.toLowerCase() === ctx.user.email.toLowerCase()) {
            throw err_('VALIDATION', 'Anda tidak dapat menonaktifkan akun sendiri.');
          }
          var nextAktif = !bool_(target.status_aktif);
          CC.env.db.update('Pengguna_Admin', target.id_admin, { status_aktif: nextAktif });
          if (!nextAktif) CC.env.revoke(target.email);
          catatAudit_(ctx.user, 'MANAGE_ADMIN', '-', (nextAktif ? 'Aktifkan' : 'Nonaktifkan') + ' admin ' + target.email);
          return { id_admin: target.id_admin, status_aktif: nextAktif };
        }

        if (mode === 'resetPassword') {
          var newPass = String(p.password || '');
          if (newPass.length < 8) throw err_('VALIDATION', 'Kata sandi baru minimal 8 karakter.');
          var newSalt = CC.env.uuid();
          CC.env.db.update('Pengguna_Admin', target.id_admin, {
            password_salt: newSalt,
            password_hash: CC.env.hashPass(newPass, newSalt)
          });
          CC.env.revoke(target.email);
          catatAudit_(ctx.user, 'MANAGE_ADMIN', '-', 'Reset kata sandi admin ' + target.email);
          return { id_admin: target.id_admin, reset: true };
        }

        // mode === 'update'
        var patch = {};
        if (p.nama_lengkap) patch.nama_lengkap = cleanText_(p.nama_lengkap, 100);
        if (p.role === 'SUPER_ADMIN' || p.role === 'INVESTIGATOR') patch.role = p.role;
        CC.env.db.update('Pengguna_Admin', target.id_admin, patch);
        catatAudit_(ctx.user, 'MANAGE_ADMIN', '-', 'Ubah profil admin ' + target.email);
        return { id_admin: target.id_admin, updated: true };
      });
    }
  };

  CC.A['settings.get'] = {
    roles: ['SUPER_ADMIN'],
    tulis: false,
    fn: function () {
      var m = settingsMap_();
      var rahasia = CC.env.statusRahasia ? CC.env.statusRahasia() : {};
      return {
        APP_ORG_NAME: m.APP_ORG_NAME || 'PT Ethos Kreatif Indonesia',
        SLA_DARURAT_HARI: Number(m.SLA_DARURAT_HARI || 1),
        SLA_TINGGI_HARI: Number(m.SLA_TINGGI_HARI || 2),
        SLA_SEDANG_HARI: Number(m.SLA_SEDANG_HARI || 5),
        SLA_RENDAH_HARI: Number(m.SLA_RENDAH_HARI || 7),
        ALERT_EMAILS: m.ALERT_EMAILS || '',
        DAFTAR_DIVISI: m.DAFTAR_DIVISI || DEFAULT_DIVISI.join(','),
        DAFTAR_KATEGORI_INTERNAL: m.DAFTAR_KATEGORI_INTERNAL || DEFAULT_KATEGORI_INTERNAL.join(','),
        DAFTAR_KATEGORI_EKSTERNAL: m.DAFTAR_KATEGORI_EKSTERNAL || DEFAULT_KATEGORI_EKSTERNAL.join(','),
        PENGUMUMAN_KANAL: m.PENGUMUMAN_KANAL || '',
        BRAND_LOGO_URL: m.BRAND_LOGO_URL || '',
        FAVICON_URL: m.FAVICON_URL || '',
        rahasia: rahasia
      };
    }
  };

  CC.A['settings.save'] = {
    roles: ['SUPER_ADMIN'],
    tulis: true,
    fn: function (ctx, p) {
      var allowed = [
        'APP_ORG_NAME', 'SLA_DARURAT_HARI', 'SLA_TINGGI_HARI', 'SLA_SEDANG_HARI', 'SLA_RENDAH_HARI',
        'ALERT_EMAILS', 'DAFTAR_DIVISI', 'DAFTAR_KATEGORI_INTERNAL', 'DAFTAR_KATEGORI_EKSTERNAL', 'PENGUMUMAN_KANAL',
        'BRAND_LOGO_URL', 'FAVICON_URL'
      ];
      return CC.env.lock(function () {
        allowed.forEach(function (k) {
          if (p[k] !== undefined) {
            var val;
            if (k === 'BRAND_LOGO_URL') val = validasiUrlGambar_(p[k], 'Brand Logo');
            else if (k === 'FAVICON_URL') val = validasiUrlGambar_(p[k], 'Favicon & App Icon');
            else {
              val = cleanText_(p[k], 1000);
              if (k.indexOf('SLA_') === 0) val = String(Math.max(1, Math.min(90, parseInt(val, 10) || 1)));
            }
            CC.env.db.upsert('Pengaturan', k, { key: k, value: val, keterangan: '' });
          }
        });
        if (p.rahasia && CC.env.simpanRahasia) {
          CC.env.simpanRahasia(p.rahasia);
        }
        catatAudit_(ctx.user, 'UPDATE_SETTINGS', '-', 'Memperbarui pengaturan sistem, logo/favicon, SLA, & divisi');
        return { saved: true };
      });
    }
  };

  CC.A['audit.list'] = {
    roles: ['SUPER_ADMIN'],
    tulis: false,
    fn: function (ctx, p) {
      p = p || {};
      var rows = CC.env.db.all('Audit_Log').filter(function (r) {
        if (p.aksi && r.aksi !== p.aksi) return false;
        if (p.actor && String(r.actor_email || '').toLowerCase().indexOf(String(p.actor).toLowerCase()) === -1) return false;
        if (p.id_laporan && String(r.id_laporan || '').toUpperCase().indexOf(String(p.id_laporan).toUpperCase()) === -1) return false;
        if (p.dari && String(r.timestamp || '').slice(0, 10) < p.dari) return false;
        if (p.sampai && String(r.timestamp || '').slice(0, 10) > p.sampai) return false;
        return true;
      }).sort(function (a, b) {
        return String(b.timestamp || '').localeCompare(String(a.timestamp || ''));
      });

      if (p.exportCsv) {
        var esc = function (v) {
          var s = String(v == null ? '' : v);
          if (/^[=+\-@]/.test(s)) s = "'" + s;
          if (/[",\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
          return s;
        };
        var out = ['ID Log,Waktu,Aktor,Peran,Aksi,ID Laporan,Detail / Alasan'];
        rows.forEach(function (r) {
          out.push([r.id_log, r.timestamp, r.actor_email, r.actor_role, r.aksi, r.id_laporan, r.detail_alasan].map(esc).join(','));
        });
        return {
          fileName: 'LaporAman_AuditLog_' + CC.env.now().slice(0, 10) + '.csv',
          csv: '\uFEFF' + out.join('\r\n'),
          total: rows.length
        };
      }

      var perPage = Math.min(100, Math.max(10, Number(p.perPage || 20)));
      var total = rows.length;
      var totalPages = Math.max(1, Math.ceil(total / perPage));
      var page = Math.min(totalPages, Math.max(1, Number(p.page || 1)));
      return {
        items: rows.slice((page - 1) * perPage, page * perPage),
        total: total,
        page: page,
        perPage: perPage,
        totalPages: totalPages
      };
    }
  };

  CC.A['system.clearCache'] = {
    roles: ['SUPER_ADMIN'],
    tulis: true,
    fn: function (ctx) {
      if (CC.env.bersihkanCache) CC.env.bersihkanCache();
      return { cleared: true };
    }
  };

  CC.A['migrasi.pindai'] = {
    roles: ['SUPER_ADMIN'],
    tulis: false,
    fn: function (ctx, p) {
      if (!CC.env.jalankanMigrasi) {
        throw err_('UNSUPPORTED', 'Fitur migrasi spreadsheet hanya berjalan saat terhubung ke server GAS aktif.');
      }
      return CC.env.jalankanMigrasi(p.sourceId, true);
    }
  };

  CC.A['migrasi.eksekusi'] = {
    roles: ['SUPER_ADMIN'],
    tulis: true,
    fn: function (ctx, p) {
      if (!CC.env.jalankanMigrasi) {
        throw err_('UNSUPPORTED', 'Fitur migrasi spreadsheet hanya berjalan saat terhubung ke server GAS aktif.');
      }
      var res = CC.env.jalankanMigrasi(p.sourceId, false);
      CC.env.lock(function () {
        catatAudit_(ctx.user, 'MIGRATE_DB', '-', 'Delta-sync migrasi DB selesai: ' + JSON.stringify(res.ringkasan || {}));
      });
      if (CC.env.bersihkanCache) CC.env.bersihkanCache();
      return res;
    }
  };

})(CC);

/**
 * demo.js — Adaptor browser untuk Mode Demo LaporAman (identik server via CC.A / logika-inti.js).
 * Dimuat HANYA ketika GAS_API_URL belum diisi atau USE_MOCK: true (Turbo 2 §3.11 & §4.7).
 * Menyediakan data contoh realistis untuk seluruh 9 layar agar pengguna dapat langsung mencoba.
 */
(function (w) {
  'use strict';

  var PK_TAB = {
    Laporan: 'id_laporan',
    Pesan_Klarifikasi: 'id_pesan',
    Catatan_Internal: 'id_catatan',
    Pengguna_Admin: 'id_admin',
    Audit_Log: 'id_log',
    Pengaturan: 'key',
    Antrian_Notif: 'id'
  };

  var STORAGE_KEY = 'laporaman_demo_db_v2';
  var _store = null;
  var _rl = {};
  var _rev = {};
  var _pdfs = {};

  function simpleHash(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
    }
    return ('00000000' + (h >>> 0).toString(16)).slice(-8) + ('00000000' + ((h * 31) >>> 0).toString(16)).slice(-8);
  }

  function enkripsiDemo(txt) {
    if (!txt) return '';
    var b64 = btoa(unescape(encodeURIComponent(String(txt))));
    return 'v1:demoiv01:' + b64 + ':' + simpleHash(b64);
  }

  function dekripsiDemo(pkg) {
    if (!pkg) return '';
    var p = String(pkg).split(':');
    if (p.length !== 4 || p[0] !== 'v1') return '';
    try { return decodeURIComponent(escape(atob(p[2]))); } catch (e) { return ''; }
  }

  function normWa(wa) {
    var d = String(wa || '').replace(/[^\d]/g, '');
    if (d.indexOf('0') === 0) d = '62' + d.slice(1);
    return d;
  }

  function maskEmail(em) {
    var e = String(em || '').trim().toLowerCase();
    var p = e.split('@');
    if (p.length !== 2) return '***';
    return p[0].slice(0, Math.min(2, p[0].length)) + '***@' + p[1];
  }

  function maskWa(wa) {
    var d = normWa(wa);
    var l = d.indexOf('62') === 0 ? '0' + d.slice(2) : d;
    return l.length < 8 ? '****' : l.slice(0, 4) + '****' + l.slice(-3);
  }

  function buatKunci() {
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var s = '';
    for (var i = 0; i < 10; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8, 10);
  }

  function hashKunci(k) {
    return simpleHash('KEY:' + String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, ''));
  }

  function hashPass(pass, salt) {
    return simpleHash('PASS:' + pass + ':' + salt);
  }

  function daysAgo(n) {
    return new Date(Date.now() - n * 24 * 3600000).toISOString();
  }

  function daysAhead(n) {
    return new Date(Date.now() + n * 24 * 3600000).toISOString();
  }

  function seedData() {
    var salt1 = 'salt-adm-001';
    var salt2 = 'salt-adm-002';
    return {
      Pengaturan: [
        { key: 'APP_ORG_NAME', value: 'PT Ethos Kreatif Indonesia', keterangan: 'Nama perusahaan' },
        { key: 'SLA_DARURAT_HARI', value: '1', keterangan: 'Target SLA Darurat' },
        { key: 'SLA_TINGGI_HARI', value: '2', keterangan: 'Target SLA Tinggi' },
        { key: 'SLA_SEDANG_HARI', value: '5', keterangan: 'Target SLA Sedang' },
        { key: 'SLA_RENDAH_HARI', value: '7', keterangan: 'Target SLA Rendah' },
        { key: 'ALERT_EMAILS', value: 'tim.independen@perusahaan.co.id', keterangan: 'Email alert darurat' },
        { key: 'DAFTAR_DIVISI', value: 'HR & GA,Keuangan,Operasional,IT,Pemasaran,Produksi,Lainnya', keterangan: 'Daftar divisi' },
        { key: 'DAFTAR_KATEGORI_INTERNAL', value: 'Pelanggaran Etika & Kepatuhan,Pelecehan & Perundungan,Risiko Keselamatan Kerja (K3),Kecurangan / Penyimpangan Dana,Diskriminasi,Lainnya', keterangan: 'Kategori internal' },
        { key: 'DAFTAR_KATEGORI_EKSTERNAL', value: 'Isu di Luar Lingkungan Kerja,Konflik Kepentingan Eksternal,Dugaan Suap / Gratifikasi Mitra,Lainnya', keterangan: 'Kategori eksternal' },
        { key: 'PENGUMUMAN_KANAL', value: 'Kanal pelaporan aktif 24/7 dan diawasi langsung oleh Tim Independen.', keterangan: 'Pengumuman' }
      ],
      Pengguna_Admin: [
        {
          id_admin: 'ADM-001',
          email: 'ketua@laporaman.demo',
          nama_lengkap: 'Siti Rahma',
          role: 'SUPER_ADMIN',
          password_hash: hashPass('Admin123!', salt1),
          password_salt: salt1,
          status_aktif: true,
          last_login: daysAgo(0)
        },
        {
          id_admin: 'ADM-002',
          email: 'investigator@laporaman.demo',
          nama_lengkap: 'Budi Santoso',
          role: 'INVESTIGATOR',
          password_hash: hashPass('Invest123!', salt2),
          password_salt: salt2,
          status_aktif: true,
          last_login: daysAgo(1)
        }
      ],
      Laporan: [
        {
          id_laporan: 'LA-2026-0042',
          secret_key_hash: hashKunci('DEMO-2026-42'),
          email_enc: enkripsiDemo('karyawan.gudang@perusahaan.co.id'),
          email_masked: 'ka***@perusahaan.co.id',
          wa_enc: enkripsiDemo('6281234567890'),
          wa_masked: '0812****890',
          lingkup_isu: 'Lingkungan Kerja',
          kategori: 'Risiko Keselamatan Kerja (K3)',
          urgensi: 'Darurat',
          judul: 'Ketidaktersediaan jalur evakuasi aman di Gudang Sektor B',
          kronologi: 'Pada 4 hari terakhir, akses pintu keluar darurat di Gudang Sektor B tertutup tumpukan palet logistik dan lampu tanda EXIT mati total. Kondisi ini sangat membahayakan keselamatan 35 pekerja shift malam apabila terjadi kebakaran atau gempa.',
          divisi: 'Operasional',
          tanggal_kejadian: daysAgo(2).slice(0, 10),
          lokasi_kejadian: 'Gudang Sektor B — Pintu Timur',
          bukti_file_id: 'demo-pdf-0042',
          bukti_nama_file: 'LA-2026-0042_BUKTI.pdf',
          status: 'Investigasi',
          pic_admin: 'Siti Rahma',
          sla_due_at: daysAhead(0.4),
          unread_admin_count: 1,
          unread_pelapor_count: 0,
          created_at: daysAgo(1),
          updated_at: daysAgo(0.2),
          closed_at: '',
          is_archived: false
        },
        {
          id_laporan: 'LA-2026-0041',
          secret_key_hash: hashKunci('DEMO-2026-41'),
          email_enc: enkripsiDemo('rina.keuangan@perusahaan.co.id'),
          email_masked: 'ri***@perusahaan.co.id',
          wa_enc: enkripsiDemo('6281398765432'),
          wa_masked: '0813****432',
          lingkup_isu: 'Lingkungan Kerja',
          kategori: 'Kecurangan / Penyimpangan Dana',
          urgensi: 'Tinggi',
          judul: 'Dugaan mark-up invoice pengadaan vendor ATK Q4',
          kronologi: 'Ditemukan selisih harga satuan hingga 42% antara penawaran resmi vendor A dengan nilai invoice yang diajukan untuk pencairan pada batch pembayaran November. Mohon audit independen sebelum dana dicairkan.',
          divisi: 'Keuangan',
          tanggal_kejadian: daysAgo(4).slice(0, 10),
          lokasi_kejadian: 'Kantor Pusat Lt. 4',
          bukti_file_id: '',
          bukti_nama_file: '',
          status: 'Diterima',
          pic_admin: '',
          sla_due_at: daysAgo(0.5),
          unread_admin_count: 1,
          unread_pelapor_count: 0,
          created_at: daysAgo(3),
          updated_at: daysAgo(3),
          closed_at: '',
          is_archived: false
        },
        {
          id_laporan: 'LA-2026-0040',
          secret_key_hash: hashKunci('DEMO-2026-40'),
          email_enc: enkripsiDemo('staf.sales@perusahaan.co.id'),
          email_masked: 'st***@perusahaan.co.id',
          wa_enc: enkripsiDemo('6285211223344'),
          wa_masked: '0852****344',
          lingkup_isu: 'Luar Lingkungan Kerja',
          kategori: 'Dugaan Suap / Gratifikasi Mitra',
          urgensi: 'Tinggi',
          judul: 'Tawaran komisi pribadi dari calon distributor wilayah barat',
          kronologi: 'Saat pertemuan di luar kantor, perwakilan calon distributor menawarkan voucher perjalanan pribadi agar dokumen evaluasi mereka diloloskan. Saya menolak dan segera melaporkan kejadian ini sesuai kode etik.',
          divisi: 'Pemasaran',
          tanggal_kejadian: daysAgo(6).slice(0, 10),
          lokasi_kejadian: 'Kafe Mitra — Jakarta Selatan',
          bukti_file_id: '',
          bukti_nama_file: '',
          status: 'Verifikasi',
          pic_admin: 'Budi Santoso',
          sla_due_at: daysAhead(1.2),
          unread_admin_count: 0,
          unread_pelapor_count: 1,
          created_at: daysAgo(5),
          updated_at: daysAgo(2),
          closed_at: '',
          is_archived: false
        },
        {
          id_laporan: 'LA-2026-0039',
          secret_key_hash: hashKunci('DEMO-2026-39'),
          email_enc: enkripsiDemo('andi.hr@perusahaan.co.id'),
          email_masked: 'an***@perusahaan.co.id',
          wa_enc: enkripsiDemo('6287744556677'),
          wa_masked: '0877****677',
          lingkup_isu: 'Lingkungan Kerja',
          kategori: 'Pelecehan & Perundungan',
          urgensi: 'Sedang',
          judul: 'Intimidasi verbal berulang saat rapat evaluasi mingguan',
          kronologi: 'Salah satu koordinator lini secara rutin melontarkan kata-kata merendahkan di depan rekan kerja lain terhadap staf baru yang mengajukan pertanyaan operasional.',
          divisi: 'Produksi',
          tanggal_kejadian: daysAgo(12).slice(0, 10),
          lokasi_kejadian: 'Ruang Rapat B2',
          bukti_file_id: '',
          bukti_nama_file: '',
          status: 'Tindak Lanjut',
          pic_admin: 'Siti Rahma',
          sla_due_at: daysAhead(3),
          unread_admin_count: 0,
          unread_pelapor_count: 0,
          created_at: daysAgo(10),
          updated_at: daysAgo(4),
          closed_at: '',
          is_archived: false
        },
        {
          id_laporan: 'LA-2026-0038',
          secret_key_hash: hashKunci('DEMO-2026-38'),
          email_enc: enkripsiDemo('dewi.it@perusahaan.co.id'),
          email_masked: 'de***@perusahaan.co.id',
          wa_enc: enkripsiDemo('6281900112233'),
          wa_masked: '0819****233',
          lingkup_isu: 'Lingkungan Kerja',
          kategori: 'Pelanggaran Etika & Kepatuhan',
          urgensi: 'Sedang',
          judul: 'Berbagi akun akses server produksi tanpa persetujuan keamanan',
          kronologi: 'Kredensial akses database internal dibagikan melalui grup pesan tidak resmi kepada pihak kontraktor sementara tanpa tiket otorisasi IT Security.',
          divisi: 'IT',
          tanggal_kejadian: daysAgo(20).slice(0, 10),
          lokasi_kejadian: 'Kantor Pusat Lt. 5',
          bukti_file_id: '',
          bukti_nama_file: '',
          status: 'Selesai',
          pic_admin: 'Budi Santoso',
          sla_due_at: daysAgo(14),
          unread_admin_count: 0,
          unread_pelapor_count: 0,
          created_at: daysAgo(19),
          updated_at: daysAgo(15),
          closed_at: daysAgo(15),
          is_archived: false
        },
        {
          id_laporan: 'LA-2026-0037',
          secret_key_hash: hashKunci('DEMO-2026-37'),
          email_enc: enkripsiDemo('fajar.ops@perusahaan.co.id'),
          email_masked: 'fa***@perusahaan.co.id',
          wa_enc: enkripsiDemo('6282133445566'),
          wa_masked: '0821****566',
          lingkup_isu: 'Luar Lingkungan Kerja',
          kategori: 'Isu di Luar Lingkungan Kerja',
          urgensi: 'Rendah',
          judul: 'Penyalahgunaan kendaraan operasional di luar jam dinas',
          kronologi: 'Kendaraan dinas bernomor polisi B 1234 XYZ terlihat digunakan untuk kepentingan pribadi di akhir pekan tanpa surat jalan resmi.',
          divisi: 'HR & GA',
          tanggal_kejadian: daysAgo(42).slice(0, 10),
          lokasi_kejadian: 'Area Parkir Luar',
          bukti_file_id: '',
          bukti_nama_file: '',
          status: 'Selesai',
          pic_admin: 'Siti Rahma',
          sla_due_at: daysAgo(34),
          unread_admin_count: 0,
          unread_pelapor_count: 0,
          created_at: daysAgo(41),
          updated_at: daysAgo(35),
          closed_at: daysAgo(35),
          is_archived: false
        }
      ],
      Pesan_Klarifikasi: [
        {
          id_pesan: 'MSG-20261212-0001',
          id_laporan: 'LA-2026-0042',
          pengirim_role: 'ADMIN',
          nama_tampil: 'Tim Independen',
          isi_pesan_enc: enkripsiDemo('Terima kasih atas laporan K3 Anda. Tim kami segera berkoordinasi untuk inspeksi mendadak tanpa menyebut identitas pelapor. Apakah tumpukan palet tersebut masih ada hingga pagi ini?'),
          created_at: daysAgo(0.6),
          is_read_pelapor: true,
          is_read_admin: true
        },
        {
          id_pesan: 'MSG-20261212-0002',
          id_laporan: 'LA-2026-0042',
          pengirim_role: 'PELAPOR',
          nama_tampil: 'Pelapor Anonim',
          isi_pesan_enc: enkripsiDemo('Ya, hingga shift pagi tadi pintu timur masih tertutup palet kardus dan lampu EXIT belum menyala.'),
          created_at: daysAgo(0.2),
          is_read_pelapor: true,
          is_read_admin: false
        }
      ],
      Catatan_Internal: [
        {
          id_catatan: 'NOTE-20261212-0001',
          id_laporan: 'LA-2026-0042',
          admin_email: 'ketua@laporaman.demo',
          admin_nama: 'Siti Rahma',
          isi_catatan: 'Sudah dijadwalkan inspeksi K3 bersama HSE independen sore ini pukul 16:00 WIB. Identitas pelapor tetap dirahasiakan.',
          created_at: daysAgo(0.4)
        }
      ],
      Audit_Log: [
        {
          id_log: 'LOG-20261212-0001',
          timestamp: daysAgo(0.5),
          actor_email: 'ketua@laporaman.demo',
          actor_role: 'SUPER_ADMIN',
          aksi: 'UPDATE_STATUS',
          id_laporan: 'LA-2026-0042',
          detail_alasan: 'Status: Verifikasi → Investigasi; PIC: - → Siti Rahma'
        },
        {
          id_log: 'LOG-20261212-0002',
          timestamp: daysAgo(0.3),
          actor_email: 'investigator@laporaman.demo',
          actor_role: 'INVESTIGATOR',
          aksi: 'VIEW_EVIDENCE',
          id_laporan: 'LA-2026-0042',
          detail_alasan: 'Mengakses lampiran bukti PDF LA-2026-0042_BUKTI.pdf'
        }
      ],
      Antrian_Notif: []
    };
  }

  function loadStore() {
    if (_store) return _store;
    try {
      var raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) { _store = JSON.parse(raw); return _store; }
    } catch (e) { }
    _store = seedData();
    saveStore();
    return _store;
  }

  function saveStore() {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(_store)); } catch (e) { }
  }

  var DemoDB = {
    all: function (t) { return (loadStore()[t] || []).slice(); },
    get: function (t, id) {
      var pk = PK_TAB[t] || 'id';
      var arr = loadStore()[t] || [];
      for (var i = 0; i < arr.length; i++) {
        if (String(arr[i][pk]) === String(id)) return arr[i];
      }
      return null;
    },
    insert: function (t, rows) {
      var s = loadStore();
      s[t] = s[t] || [];
      rows.forEach(function (r) { s[t].push(Object.assign({}, r)); });
      saveStore();
    },
    update: function (t, id, patch) {
      var row = this.get(t, id);
      if (!row) throw new Error('Baris ' + id + ' tidak ditemukan di ' + t);
      Object.assign(row, patch);
      saveStore();
    },
    upsert: function (t, id, rowObj) {
      if (this.get(t, id)) this.update(t, id, rowObj);
      else this.insert(t, [rowObj]);
    }
  };

  function setupDemoEnv() {
    w.CC.env = {
      db: DemoDB,
      lock: function (fn) { return fn(); },
      now: function () { return new Date().toISOString(); },
      uuid: function () { return 'demo-' + Math.random().toString(36).slice(2, 10) + '-' + Date.now().toString(36); },
      enkripsi: enkripsiDemo,
      dekripsi: dekripsiDemo,
      hashPass: hashPass,
      hashKunciPelapor: hashKunci,
      buatKunciPelapor: buatKunci,
      samaAman: function (a, b) { return String(a) === String(b); },
      maskerEmail: maskEmail,
      maskerWa: maskWa,
      normalisasiWa: normWa,
      buatSesi: function (id, email, role, nama, darurat) {
        var payload = btoa(JSON.stringify({ u: id, e: email, r: role, n: nama, d: darurat ? 1 : 0, i: Date.now(), x: Date.now() + 12 * 3600000 }));
        return payload + '.' + simpleHash(payload);
      },
      verifikasiToken: function (t) {
        try {
          var p = String(t || '').split('.');
          if (p.length !== 2 || simpleHash(p[0]) !== p[1]) return null;
          var o = JSON.parse(atob(p[0]));
          if (!o.x || o.x < Date.now()) return null;
          if (_rev[o.e] && o.i < _rev[o.e]) return null;
          return { id: o.u, email: o.e, role: o.r, nama: o.n, exp: o.x, darurat: !!o.d };
        } catch (e) { return null; }
      },
      revoke: function (em) { _rev[String(em || '').toLowerCase()] = Date.now(); },
      verifikasiDarurat: function (user, pass) {
        if (String(user).toLowerCase() === 'darurat' && pass === 'DaruratDemo2026!') {
          return { id: 'ADM-DARURAT', email: 'darurat', role: 'SUPER_ADMIN', nama: 'Super Admin (Akses Darurat)', darurat: true };
        }
        var e = new Error('Kredensial darurat demo: darurat / DaruratDemo2026!');
        e.code = 'AUTH_FAILED';
        throw e;
      },
      cekRateLimit: function (k) {
        var r = _rl[k];
        if (r && r.until && Date.now() < r.until) return { terkunci: true, sisaMenit: Math.ceil((r.until - Date.now()) / 60000) };
        return { terkunci: false };
      },
      catatGagalRateLimit: function (k, maks, mnt) {
        _rl[k] = _rl[k] || { n: 0, until: 0 };
        _rl[k].n++;
        if (_rl[k].n >= maks) _rl[k].until = Date.now() + mnt * 60000;
      },
      resetRateLimit: function (k) { delete _rl[k]; },
      simpanPdf: function (b64, nama) {
        var id = 'demo-pdf-' + Date.now();
        _pdfs[id] = { base64Pdf: String(b64).replace(/^data:application\/pdf;base64,/, ''), fileName: nama };
        return { id: id, name: nama };
      },
      renamePdf: function (id, nama) { if (_pdfs[id]) _pdfs[id].fileName = nama; },
      ambilPdf: function (id, fallback) {
        if (_pdfs[id]) return { fileName: fallback || _pdfs[id].fileName, mimeType: 'application/pdf', base64Pdf: _pdfs[id].base64Pdf };
        return {
          fileName: fallback || 'bukti-demo.pdf',
          htmlFallback: '<html><body style="font-family:Arial;padding:32px"><h2>Pratinjau Bukti PDF (Mode Demo)</h2><p>Berkas: <b>' + fallback + '</b></p><p>Saat terhubung ke Google Apps Script produksi, berkas PDF asli dari folder Google Drive privat akan diunduh langsung.</p></body></html>'
        };
      },
      buatResiPdf: function (d) {
        return {
          fileName: 'TandaTerima_' + d.id_laporan + '.pdf',
          htmlFallback: '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Tanda Terima ' + d.id_laporan + '</title><style>body{font-family:Arial,sans-serif;padding:32px;color:#0F172A;max-width:680px;margin:auto}.hdr{background:#0B3B8C;color:#fff;padding:20px 24px;border-radius:12px}.box{background:#EFF6FF;border:1.5px solid #BFDBFE;padding:18px;border-radius:12px;margin-top:18px}.code{font-family:monospace;font-size:24px;font-weight:700;color:#1D4ED8}table{width:100%;border-collapse:collapse;margin-top:16px}td{padding:9px;border-bottom:1px solid #E2E8F0}</style></head><body><div class="hdr"><h2 style="margin:0">LaporAman — Bukti Tanda Terima</h2><p style="margin:4px 0 0;opacity:.9">' + d.org_name + '</p></div><div class="box"><div>KODE PELACAKAN</div><div class="code">' + d.id_laporan + '</div><div style="margin-top:10px">KUNCI RAHASIA</div><div class="code">' + d.secret_key + '</div></div><table><tr><td><b>Tanggal Kirim</b></td><td>' + d.created_at.slice(0, 19).replace('T', ' ') + '</td></tr><tr><td><b>Lingkup</b></td><td>' + d.lingkup_isu + '</td></tr><tr><td><b>Kategori</b></td><td>' + d.kategori + '</td></tr><tr><td><b>Urgensi</b></td><td>' + d.urgensi + '</td></tr><tr><td><b>Target SLA</b></td><td>' + d.sla_due_at.slice(0, 10) + '</td></tr></table></body></html>'
        };
      },
      buatBeritaAcaraPdf: function (d) {
        var l = d.laporan;
        return {
          fileName: 'BeritaAcara_' + l.id_laporan + '.pdf',
          htmlFallback: '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Berita Acara ' + l.id_laporan + '</title><style>body{font-family:Arial,sans-serif;padding:32px;color:#0F172A;max-width:740px;margin:auto}h1{color:#0B3B8C;border-bottom:3px solid #0B3B8C;padding-bottom:8px}table{width:100%;border-collapse:collapse;margin:16px 0}td{padding:8px;border:1px solid #E2E8F0}.kron{background:#F8FAFC;padding:14px;border:1px solid #E2E8F0;border-radius:8px}</style></head><body><h1>Berita Acara Kasus — ' + l.id_laporan + '</h1><p>' + d.org_name + ' · Identitas pelapor disamarkan</p><table><tr><td><b>Status</b></td><td>' + l.status + '</td><td><b>Urgensi</b></td><td>' + l.urgensi + '</td></tr><tr><td><b>Kategori</b></td><td>' + l.kategori + '</td><td><b>PIC</b></td><td>' + (l.pic_admin || '-') + '</td></tr><tr><td><b>Kontak Masked</b></td><td colspan="3">' + l.email_masked + ' · ' + l.wa_masked + '</td></tr></table><h3>' + l.judul + '</h3><div class="kron">' + l.kronologi + '</div></body></html>'
        };
      },
      statusRahasia: function () {
        return { WEBHOOK_ALERT_URL: { label: 'Webhook Alert Opsional', ada: false, tersamar: '' } };
      },
      simpanRahasia: function () { },
      bersihkanCache: function () { },
      jalankanMigrasi: function (srcId, dryRun) {
        return {
          mode: dryRun ? 'DRY_RUN' : 'EKSEKUSI',
          sumberNama: 'Simulasi_DB_LaporAman_Lama (' + (srcId || 'demo') + ')',
          ringkasan: { inserted: 12, updated: 3, skipped: 45 },
          detail: [
            { sheet: 'Laporan', inserted: 4, updated: 2, skipped: 18, sourceCount: 24 },
            { sheet: 'Pesan_Klarifikasi', inserted: 5, updated: 1, skipped: 12, sourceCount: 18 },
            { sheet: 'Catatan_Internal', inserted: 2, updated: 0, skipped: 6, sourceCount: 8 },
            { sheet: 'Pengguna_Admin', inserted: 0, updated: 0, skipped: 2, sourceCount: 2 },
            { sheet: 'Audit_Log', inserted: 1, updated: 0, skipped: 7, sourceCount: 8 }
          ]
        };
      }
    };
  }

  w.DemoServer = {
    handle: function (req) {
      setupDemoEnv();
      var t0 = Date.now();
      return new Promise(function (resolve) {
        setTimeout(function () {
          var res;
          if (req.action === 'batch') {
            var calls = (req.payload && req.payload.calls) || [];
            res = {
              ok: true,
              data: calls.slice(0, 10).map(function (c) {
                return w.CC.handle({ action: c.action, token: req.token, payload: c.payload || {} });
              })
            };
          } else {
            var sesudah = req.payload && req.payload._sesudah;
            if (sesudah) delete req.payload._sesudah;
            res = w.CC.handle(req);
            if (res.ok && sesudah) {
              var tok = (res.data && res.data.token) || req.token;
              res.sesudah = sesudah.slice(0, 6).map(function (c) {
                return w.CC.handle({ action: c[0], token: tok, payload: c[1] || {} });
              });
            }
          }
          res.ms = Date.now() - t0;
          res.v = '2.0.0-demo';
          resolve(res);
        }, 65);
      });
    }
  };
})(window);

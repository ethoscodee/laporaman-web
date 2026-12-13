/**
 * charts.js — Grafik SVG murni tanpa pustaka chart eksternal (GAS Scale Turbo 2 §4.7).
 * Meliputi: Rounded Bar Chart (Tren Masuk vs Selesai), Donut Chart (Kategori), dan Stacked Bar (Lingkup & Urgensi).
 */
(function (w) {
  'use strict';

  var DONUT_COLORS = ['#1D4ED8', '#F97316', '#D97706', '#059669', '#4F46E5', '#64748B', '#0891B2'];

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /**
   * 1. Rounded Vertical Bar Chart — Tren Aduan Masuk (Biru) vs Selesai (Oranye)
   */
  function renderBarChart(tren) {
    if (!tren || !tren.length) {
      return '<div class="empty-mini">Belum ada data tren periode ini.</div>';
    }
    var maxVal = 4;
    tren.forEach(function (t) {
      if (t.masuk > maxVal) maxVal = t.masuk;
      if (t.selesai > maxVal) maxVal = t.selesai;
    });
    maxVal = Math.ceil(maxVal * 1.2);

    var W = 520, H = 220, padL = 34, padR = 16, padT = 18, padB = 34;
    var plotW = W - padL - padR;
    var plotH = H - padT - padB;
    var step = plotW / tren.length;
    var barW = Math.min(20, step * 0.28);

    var grid = '';
    for (var g = 0; g <= 4; g++) {
      var val = Math.round((maxVal / 4) * g);
      var y = padT + plotH - (plotH * g / 4);
      grid += '<line x1="' + padL + '" y1="' + y + '" x2="' + (W - padR) + '" y2="' + y + '" stroke="#E2E8F0" stroke-dasharray="' + (g === 0 ? '' : '3 3') + '"/>';
      grid += '<text x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="#64748B" class="tnum">' + val + '</text>';
    }

    var bars = '';
    tren.forEach(function (t, i) {
      var cx = padL + step * i + step / 2;
      var hM = Math.max(2, (t.masuk / maxVal) * plotH);
      var hS = Math.max(2, (t.selesai / maxVal) * plotH);
      var yM = padT + plotH - hM;
      var yS = padT + plotH - hS;

      bars += '<g class="bar-grp" data-tip="' + esc(t.label + ': ' + t.masuk + ' masuk · ' + t.selesai + ' selesai') + '">';
      bars += '<rect x="' + (cx - barW - 3) + '" y="' + yM + '" width="' + barW + '" height="' + hM + '" rx="6" fill="#1D4ED8"><title>' + esc(t.label + ' Masuk: ' + t.masuk) + '</title></rect>';
      bars += '<rect x="' + (cx + 3) + '" y="' + yS + '" width="' + barW + '" height="' + hS + '" rx="6" fill="#F97316"><title>' + esc(t.label + ' Selesai: ' + t.selesai) + '</title></rect>';
      bars += '<text x="' + cx + '" y="' + (H - 10) + '" text-anchor="middle" font-size="12" fill="#475569" font-weight="500">' + esc(t.label) + '</text>';
      bars += '</g>';
    });

    return '<div class="svg-chart-wrap">' +
      '<div class="chart-legend-top">' +
        '<span><i class="dot" style="background:#1D4ED8"></i> Aduan Masuk</span>' +
        '<span><i class="dot" style="background:#F97316"></i> Selesai / Ditutup</span>' +
      '</div>' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" class="svg-chart" role="img" aria-label="Grafik tren aduan masuk vs selesai">' +
        grid + bars +
      '</svg>' +
    '</div>';
  }

  /**
   * 2. Donut Chart — Distribusi Kategori Masalah + Legenda Rapi
   */
  function renderDonutChart(kategori) {
    if (!kategori || !kategori.length) {
      return '<div class="empty-mini">Belum ada kategori tercatat pada periode ini.</div>';
    }
    var total = kategori.reduce(function (a, b) { return a + b.jumlah; }, 0) || 1;
    var r = 64, cx = 86, cy = 86, circ = 2 * Math.PI * r;
    var offset = 0;
    var segs = '';
    var legend = '';

    kategori.slice(0, 6).forEach(function (item, idx) {
      var col = DONUT_COLORS[idx % DONUT_COLORS.length];
      var frac = item.jumlah / total;
      var len = frac * circ;
      segs += '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="22" ' +
        'stroke-dasharray="' + len.toFixed(2) + ' ' + circ.toFixed(2) + '" stroke-dashoffset="' + (-offset).toFixed(2) + '" ' +
        'transform="rotate(-90 ' + cx + ' ' + cy + ')"><title>' + esc(item.nama + ': ' + item.jumlah + ' (' + item.persen + '%)') + '</title></circle>';
      offset += len;

      legend += '<li class="donut-leg-item">' +
        '<span class="donut-leg-l"><i class="dot" style="background:' + col + '"></i><span class="donut-leg-name">' + esc(item.nama) + '</span></span>' +
        '<span class="donut-leg-val tnum"><b>' + item.jumlah + '</b> <small>(' + item.persen + '%)</small></span>' +
      '</li>';
    });

    return '<div class="donut-wrap">' +
      '<svg viewBox="0 0 172 172" class="donut-svg" role="img" aria-label="Distribusi kategori masalah">' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="none" stroke="#F1F5F9" stroke-width="22"/>' +
        segs +
        '<text x="' + cx + '" y="' + (cy - 3) + '" text-anchor="middle" font-size="24" font-weight="700" fill="#0F172A" class="tnum">' + total + '</text>' +
        '<text x="' + cx + '" y="' + (cy + 15) + '" text-anchor="middle" font-size="11" fill="#64748B">Total Aduan</text>' +
      '</svg>' +
      '<ul class="donut-legend">' + legend + '</ul>' +
    '</div>';
  }

  /**
   * 3. Stacked Horizontal Bar — Lingkup Isu & Tingkat Urgensi
   */
  function renderStackedScopeUrgency(lingkup, urgensi) {
    lingkup = lingkup || {};
    urgensi = urgensi || {};
    var intN = Number(lingkup['Lingkungan Kerja'] || 0);
    var eksN = Number(lingkup['Luar Lingkungan Kerja'] || 0);
    var totL = Math.max(1, intN + eksN);
    var intP = Math.round((intN / totL) * 100);
    var eksP = (intN + eksN) ? (100 - intP) : 0;

    var uItems = [
      { key: 'Darurat', col: '#DC2626', bg: '#FEE2E2', n: Number(urgensi.Darurat || 0) },
      { key: 'Tinggi', col: '#F97316', bg: '#FFEDD5', n: Number(urgensi.Tinggi || 0) },
      { key: 'Sedang', col: '#1D4ED8', bg: '#DBEAFE', n: Number(urgensi.Sedang || 0) },
      { key: 'Rendah', col: '#64748B', bg: '#F1F5F9', n: Number(urgensi.Rendah || 0) }
    ];
    var totU = Math.max(1, uItems.reduce(function (a, b) { return a + b.n; }, 0));

    var urgBars = uItems.map(function (u) {
      var pct = Math.round((u.n / totU) * 100);
      return '<div class="hbar-row">' +
        '<div class="hbar-top"><span><i class="dot" style="background:' + u.col + '"></i> ' + u.key + '</span><span class="tnum"><b>' + u.n + '</b> (' + pct + '%)</span></div>' +
        '<div class="hbar-track"><i style="width:' + pct + '%;background:' + u.col + '"></i></div>' +
      '</div>';
    }).join('');

    return '<div class="stack-box">' +
      '<div class="stack-sec">' +
        '<div class="stack-title">Perbandingan Lingkup Isu</div>' +
        '<div class="stacked-bar">' +
          '<i style="width:' + intP + '%;background:#1D4ED8" title="Lingkungan Kerja: ' + intN + '"></i>' +
          '<i style="width:' + eksP + '%;background:#F97316" title="Luar Lingkungan Kerja: ' + eksN + '"></i>' +
        '</div>' +
        '<div class="stack-meta">' +
          '<span><i class="dot" style="background:#1D4ED8"></i> Lingkungan Kerja: <b class="tnum">' + intN + '</b> (' + intP + '%)</span>' +
          '<span><i class="dot" style="background:#F97316"></i> Luar Kerja: <b class="tnum">' + eksN + '</b> (' + eksP + '%)</span>' +
        '</div>' +
      '</div>' +
      '<div class="stack-sec" style="margin-top:16px">' +
        '<div class="stack-title">Distribusi Tingkat Urgensi</div>' +
        urgBars +
      '</div>' +
    '</div>';
  }

  w.Charts = {
    bar: renderBarChart,
    donut: renderDonutChart,
    scopeUrgency: renderStackedScopeUrgency
  };
})(window);

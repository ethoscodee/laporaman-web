/**
 * config.js — Satu-satunya berkas konfigurasi frontend (Aturan R11: zero secrets).
 * Ganti GAS_API_URL dengan URL Web App (/exec) dari Google Apps Script Anda.
 * Selama GAS_API_URL masih berisi placeholder, Mode Demo otomatis aktif agar
 * Anda dapat mencoba seluruh 9 layar secara langsung tanpa menunggu deploy backend.
 */
window.CONFIG = {
  GAS_API_URL:
    "https://script.google.com/macros/s/AKfycbz6lCM1wGOt5qmtBBQbFk9qfCPgg-alDJogLIGsppajKWcCk-lNZ8b7gMcRaUFJeA/exec",
  APP_VERSION: "2.0.0",
  USE_MOCK: false,
};

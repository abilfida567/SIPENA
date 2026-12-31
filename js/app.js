(function () {
'use strict';
/* ============================================================================
 *  SIPENA TESIS — Antarmuka
 *  1. Semua halaman sudah ada di browser; pindah menu tidak memanggil server.
 *  2. Data dimuat sekali, disimpan lokal, lalu disegarkan diam-diam di latar.
 *  3. Setiap tindakan langsung terlihat; bila server menolak, tampilan
 *     dikembalikan dan alasannya diberitahukan.
 * ========================================================================== */

const KODE = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'];
const SINGKAT = { T1: 'TOEP', T2: 'Seminar', T3: 'Konferensi', T4: 'Pengabdian', T5: 'Jurnal Sinta', T6: 'Turnitin' };
const ST = { KOSONG: 'Belum diunggah', TUNGGU: 'Menunggu verifikasi', REVISI: 'Perlu revisi', SETUJU: 'Disetujui' };
const KELAS = { 'Belum diunggah': 'kosong', 'Menunggu verifikasi': 'tunggu', 'Perlu revisi': 'revisi', 'Disetujui': 'setuju' };
const MAKS = 10 * 1024 * 1024, POTONG = 3 * 1024 * 1024, PER_HAL = 8, DIAM_MS = 60 * 60000;
const PDFJS = window.SIPENA_CONFIG ? 'js/pdf/' : 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/';
/** Dua cara tayang, satu kode: di Apps Script lewat google.script.run, di GitHub Pages lewat fetch ke alamat pada js/config.js. */
const WEB = window.SIPENA_CONFIG || null, GAS_URL = WEB ? String(WEB.GAS_URL || '').trim() : '';
const ALAMAT_INI = WEB ? location.origin + location.pathname.replace(/index\.html$/, '') : '';
const AWAL = window.AWAL || {};

/* ---------- alat bantu ---------- */
const $ = (s, a) => (a || document).querySelector(s);
const $$ = (s, a) => Array.from((a || document).querySelectorAll(s));
const PETA_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = v => String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, c => PETA_ESC[c]);
const angka = (n, d) => Number(n).toLocaleString('id-ID', { maximumFractionDigits: d === undefined ? 1 : d });
const persen = (a, b) => b ? angka(a / b * 100) + '%' : '0%';
const ukuran = b => b >= 1048576 ? angka(b / 1048576) + ' MB' : Math.max(1, Math.round((b || 0) / 1024)) + ' KB';
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function tgl(ms, jam) { // selalu WIB (UTC+7), apa pun zona perangkat
  if (!ms) return '–';
  const d = new Date(ms + 7 * 3600000), p = n => String(n).padStart(2, '0');
  return d.getUTCDate() + ' ' + BULAN[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + (jam ? ', ' + p(d.getUTCHours()) + ':' + p(d.getUTCMinutes()) + (jam === 'wib' ? ' WIB' : '') : '');
}
const isoWib = ms => new Date(ms + 7 * 3600000).toISOString().slice(0, 10);
const inisial = n => { const a = String(n || '?').replace(/\b(Dr|Prof|Ir|H|Hj|Muh)\.?\s/g, '').split(/[\s,]+/).filter(Boolean); return ((a[0] || '?')[0] + (a[1] ? a[1][0] : '')).toUpperCase(); };
const tunda = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const jeda = ms => new Promise(r => setTimeout(r, ms));
const Simpan = { // localStorage bisa diblokir di iframe; aplikasi tetap jalan tanpanya
  m: {}, ambil(k) { try { return localStorage.getItem('sipena.' + k); } catch (e) { return this.m[k] || null; } },
  taruh(k, v) { this.m[k] = v; try { localStorage.setItem('sipena.' + k, v); } catch (e) { /* penuh / diblokir */ } },
  buang(k) { delete this.m[k]; try { localStorage.removeItem('sipena.' + k); } catch (e) { /* - */ } }
};
function sandiAcak() {
  const h = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz', a = '23456789', s = h + a, b = new Uint32Array(12);
  crypto.getRandomValues(b);
  return Array.from(b, (x, i) => i === 3 ? a[x % a.length] : s[x % s.length]).join('').replace(/^(.{4})(.{4})(.{4})$/, '$1-$2-$3');
}

const GAMBAR = {
  topi: '<path d="M22 10 12 5 2 10l10 5 10-5Z"/><path d="M6 12v5c3 2.5 9 2.5 12 0v-5M22 10v6"/>', dasbor: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  antre: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h3M7 15h3m3-3 2 2 3-4"/>', orang: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  kelola: '<circle cx="10" cy="7" r="4"/><path d="M3 21v-2a5 5 0 0 1 5-5h3"/><circle cx="18" cy="17" r="2.5"/><path d="M18 13v1.5M18 19.5V21M14.5 15l1.3.8M20.2 18.2l1.3.8M14.5 19l1.3-.8M20.2 15.8l1.3-.8"/>', riwayat: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>',
  atur: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>', keluar: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', tema: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>',
  cari: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', berkas: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>', mata: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  unggah: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>', unduh: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>', awan: '<path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2"/><path d="M12 12v9M8 16l4-4 4 4"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>', cek: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>', silang: '<circle cx="12" cy="12" r="9"/><path d="m15 9-6 6M9 9l6 6"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>', titik3: '<circle cx="12" cy="12" r="9"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>',
  pasir: '<path d="M6 2h12M6 22h12M7 2v4a5 5 0 0 0 10 0V2M7 22v-4a5 5 0 0 1 10 0v4"/>', tambah: '<path d="M12 5v14M5 12h14"/>', pensil: '<path d="M17 3a2.8 2.8 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>', sampah: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/>',
  piala: '<path d="M8 21h8M12 17v4M7 4h10v6a5 5 0 0 1-10 0V4Z"/><path d="M7 6H4v1a4 4 0 0 0 4 4M17 6h3v1a4 4 0 0 1-4 4"/>', tangan: '<path d="M12 21s-7-4.4-9.2-8.5C1 9 2.800 5 6.500 5c2.300 0 4 1.300 5.500 3.300C13.500 6.300 15.200 5 17.500 5 21.200 5 23 9 21.200 12.500 19 16.600 12 21 12 21Z"/>',
  kiri: '<path d="m15 18-6-6 6-6"/>', kanan: '<path d="m9 18 6-6-6-6"/>', pkiri: '<path d="M19 12H5M12 19l-7-7 7-7"/>', pkanan: '<path d="M5 12h14M12 5l7 7-7 7"/>', keluarTab: '<path d="M7 17 17 7M8 7h9v9"/>', salin: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  tabel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 9v12"/>', urut: '<path d="m7 15 5 5 5-5M7 9l5-5 5 5"/>', naik: '<path d="m7 14 5-5 5 5"/>', turun: '<path d="m7 10 5 5 5-5"/>', surat: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>', awas: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0ZM12 9v4M12 17h.01"/>',
  ganti2: '<path d="M17 3l4 4-4 4M21 7H7M7 21l-4-4 4-4M3 17h14"/>', ganti: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M12 18v-6M9 15l3-3 3 3"/>', kunci: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', impor: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M12 11v6M9 14h6"/>'
};
const ik = (n, u, c) => `<svg class="${c || ''}" width="${u || 20}" height="${u || 20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GAMBAR[n]}</svg>`;
const pil = st => `<span class="pil ${KELAS[st]}">${st}</span>`;

/* ---------- keadaan aplikasi ---------- */
const S = { token: null, saya: null, atur: Object.assign({}, AWAL), mhs: [], peta: new Map(), pgb: [], prestasi: [], ajuan: [], jenis: [], dosen: [], pgbTerbuka: true, staf: [], akun: {}, tautan: {}, versi: '', hal: '', par: {},
  log: null, logSebelum: 0, riwayat: {}, tertunda: {}, perluSinkron: false, sinkronJalan: false, aktif: Date.now(), aktifSejakSinkron: true };

/* ============================================================================
 *  SERVER
 * ========================================================================== */
/** Antar satu permintaan ke server. text/plain membuat peramban tidak mengirim permintaan OPTIONS, yang tidak dilayani Apps Script. */
function antar(teks, o) {
  if (WEB) return fetch(GAS_URL, Object.assign({ method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: teks, credentials: 'omit', redirect: 'follow', cache: 'no-store', referrerPolicy: 'no-referrer' }, o)).then(r => r.text());
  return new Promise((ya, tidak) => google.script.run.withSuccessHandler(ya).withFailureHandler(tidak).api(teks));
}
function kirim(aksi, data, latar) {
  return new Promise((ya, tidak) => {
    const token = S.token; let selesai = false;
    const batas = setTimeout(() => { if (!selesai) { selesai = true; tidak({ kode: 'JARINGAN', pesan: 'Koneksi terlalu lambat. Coba lagi.' }); } }, /^unggah|^berkas|^surat|^dokumen|^pgb|^prestasi|^jenis/.test(aksi) ? 180000 : 60000);
    const tutup = fn => x => { if (selesai) return; selesai = true; clearTimeout(batas); fn(x); };
    antar(JSON.stringify({ aksi, token, data: data || {}, latar: !!latar })).then(tutup(teks => {
      let r; try { r = JSON.parse(teks); } catch (e) { return tidak(WEB ? { kode: 'JARINGAN', pesan: 'Server sedang sibuk atau belum terhubung. Coba lagi sebentar lagi.' } : { kode: 'SERVER', pesan: 'Jawaban server tidak terbaca.' }); }
      if (r.token && S.token === token) aturToken(r.token);
      r.ok ? ya(r.data) : tidak({ kode: r.kode, pesan: r.pesan });
    }), tutup(() => tidak({ kode: 'JARINGAN', pesan: 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.' })));
  });
}
/** ulang = jumlah percobaan ulang otomatis bila jaringan putus / server sibuk (hanya untuk aksi yang aman diulang) */
async function panggil(aksi, data, o) {
  const { latar = false, ulang = 2 } = o || {}, pemilik = S.token;
  for (let i = 0; ; i++) {
    try { return await kirim(aksi, data, latar); }
    catch (e) {
      if (e.kode === 'SESI') { if (S.token && S.token === pemilik) keluarkan(e.pesan); throw e; }
      if (i >= ulang || !(e.kode === 'JARINGAN' || e.kode === 'SIBUK')) throw e;
      await jeda(900 * Math.pow(2, i));
    }
  }
}
function aturToken(t) { S.token = t; Simpan.taruh('token', t); }
function isiToken(t) { try { return JSON.parse(decodeURIComponent(escape(atob(t.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))))); } catch (e) { return null; } }

/* ---------- data ---------- */
function pakaiMuatan(m) {
  S.saya = m.saya; S.atur = Object.assign({}, AWAL, m.atur); S.versi = m.versi; S.mhs = m.mahasiswa; S.staf = m.staf || []; S.akun = m.akun || {}; S.tautan = m.tautan || {}; S.loginGoogle = m.loginGoogle || {};
  S.pgb = m.pengabdian || []; S.prestasi = m.prestasi || []; S.ajuan = m.ajuan || []; S.jenis = m.jenis || []; S.dosen = m.dosen || []; S.pgbTerbuka = m.pgbTerbuka !== false; petaPgb = null;
  S.peta = new Map(S.mhs.map(x => [x.nim, x]));
}
const simpanLokal = tunda(() => {
  if (!S.saya || !S.token) return;
  Simpan.taruh('data', JSON.stringify({ saya: S.saya, atur: S.atur, versi: S.versi, mahasiswa: S.mhs.map(m => Object.assign({}, m, { syarat: Object.fromEntries(Object.entries(m.syarat).filter(([, s]) => !s.proses && !(s.daftar || []).some(x => x.proses))) })), pengabdian: S.pgb.filter(x => !x.proses), prestasi: S.prestasi.filter(x => !x.proses), ajuan: S.ajuan.filter(x => !x.proses), jenis: S.jenis, dosen: S.dosen, pgbTerbuka: S.pgbTerbuka, staf: S.staf, akun: S.akun, tautan: S.tautan, loginGoogle: S.loginGoogle }));
}, 400);
function pasangMhs(m) {
  const i = S.mhs.findIndex(x => x.nim === m.nim);
  if (i < 0) S.mhs.push(m); else S.mhs[i] = m;
  S.peta.set(m.nim, m);
}
/** Terapkan jawaban server setelah menulis; bila ada perubahan orang lain di antaranya, sinkronkan penuh. */
function terapkan(r, nim) {
  if (!r) return; petaPgb = null;
  if (r.mhs) { if (S.tertunda[r.mhs.nim] > 1) S.perluSinkron = true; else pasangMhs(r.mhs); }
  ['pgb', 'prestasi', 'ajuan', 'jenis'].forEach(n => { const o = r[n]; if (!o || !o.id) return; if (S.tertunda[o.id] > 1) { S.perluSinkron = true; return; } const i = S[n].findIndex(x => x.id === o.id); if (i < 0) S[n].push(o); else S[n][i] = o; });
  if (r.versi && r.versiAwal === S.versi) S.versi = r.versi; else S.perluSinkron = true;
  simpanLokal();
}
const adaTertunda = () => Object.values(S.tertunda).some(n => n > 0);
async function sinkron(paksa) {
  if (!S.token || S.sinkronJalan) return;
  if (adaTertunda()) { S.perluSinkron = true; return; }
  S.sinkronJalan = true; S.perluSinkron = false;
  const latar = !S.aktifSejakSinkron, pemilik = S.saya && S.saya.id + S.saya.peran; S.aktifSejakSinkron = false;
  try {
    const m = await panggil('data.sinkron', { versi: paksa ? '' : S.versi }, { latar });
    if (!S.saya || S.saya.id + S.saya.peran !== pemilik) return;
    if (adaTertunda()) S.perluSinkron = true;
    else if (!m.sama) { pakaiMuatan(m); simpanLokal(); gambarUlang(); }
    tandai('');
  } catch (e) { if (e.kode !== 'SESI') tandai(e.kode === 'JARINGAN' ? 'Luring, menampilkan data terakhir' : ''); }
  finally { S.sinkronJalan = false; }
}
function tandai(t) { $('#tandaSinkron').innerHTML = t ? ik('awas', 14) + esc(t) : ''; }

/** Tindakan optimis: ubah tampilan dulu, server menyusul, batalkan bila ditolak. */
async function optimis({ nim, ubah, aksi, data, janji, berhasil, gagal, ulang }) {
  const batal = ubah(), k = nim || '_';
  S.tertunda[k] = (S.tertunda[k] || 0) + 1;
  gambarUlang();
  try {
    const r = await (janji ? janji() : panggil(aksi, data, { ulang }));
    terapkan(r, nim);
    if (berhasil) berhasil(r);
    return r;
  } catch (e) {
    if (e.kode !== 'SESI') {
      if (batal) batal();
      if (e.kode === 'KONFLIK') S.perluSinkron = true;
      gagal ? gagal(e) : roti(e.pesan || 'Tindakan gagal.', 'galat');
    }
  } finally {
    S.tertunda[k]--;
    if (S.saya) gambarUlang();
    if (S.perluSinkron && !adaTertunda()) sinkron();
  }
}

/* ============================================================================
 *  KOMPONEN: notifikasi, modal, tabel
 * ========================================================================== */
function roti(pesan, jenis, aksi) {
  const w = $('#roti'), el = document.createElement('div');
  el.className = 'roti ' + (jenis || '');
  el.innerHTML = ik(jenis === 'galat' ? 'silang' : jenis === 'info' ? 'info' : 'cek') + `<span>${esc(pesan)}</span>` + (aksi ? `<button>${esc(aksi.label)}</button>` : '') + `<button aria-label="Tutup">${ik('x', 16)}</button>`;
  const b = $$('button', el), tutup = () => { el.remove(); if (!w.children.length && w.hidePopover) try { w.hidePopover(); } catch (e) { /* - */ } };
  if (aksi) b[0].onclick = () => { tutup(); aksi.fn(); };
  b[b.length - 1].onclick = tutup;
  while (w.children.length > 2) w.firstChild.remove();
  w.append(el);
  if (!w.showPopover) w.classList.add('buka'); else { try { w.hidePopover(); } catch (e) { /* - */ } try { w.showPopover(); } catch (e) { /* - */ } } // tampil di atas modal
  setTimeout(tutup, jenis === 'galat' ? 9000 : aksi ? 8000 : 4500);
}
const dlg = $('#modal');
dlg.addEventListener('click', e => { if (e.target === dlg && !dlg.dataset.kunci) dlg.close(); });
dlg.addEventListener('cancel', e => { if (dlg.dataset.kunci) e.preventDefault(); });
dlg.addEventListener('close', () => { dlg.innerHTML = ''; delete dlg.dataset.kunci; });
function modal(judul, isi, o) {
  o = o || {};
  dlg.className = o.lebar ? 'lebar' : '';
  dlg.innerHTML = `<div class="modal-isi"><div class="modal-kepala"><h2 id="modalJudul">${esc(judul)}</h2><button type="button" class="tbl tbl-ikon" data-k="tutupModal" aria-label="Tutup">${ik('x')}</button></div>${isi}</div>`;
  if (!dlg.open) dlg.showModal();
  const f = $('form', dlg);
  if (f && o.kirim) f.addEventListener('submit', e => { e.preventDefault(); o.kirim(f, Object.fromEntries(new FormData(f))); });
  const a = $('[autofocus]', dlg); if (a) a.focus();
  return dlg;
}
const kakiModal = (teks, kelas, batal) => `<div class="modal-kaki"><button type="button" class="tbl tbl-polos" data-k="tutupModal">${batal || 'Batal'}</button><button class="tbl ${kelas || 'tbl-utama'}">${teks}</button></div>`;
function konfirmasi(judul, isi, tombol, kelas, fn) { modal(judul, `<form>${isi}${kakiModal(tombol, kelas)}</form>`, { kirim: () => { dlg.close(); fn(); } }); }
function sibuk(btn, teks) { const l = btn.innerHTML; btn.disabled = true; btn.innerHTML = `<span class="putar mini"></span>${esc(teks)}`; return () => { btn.disabled = false; btn.innerHTML = l; }; }
function salahForm(f, pesan) { let p = $('.pesan-salah', f); if (!p) { p = document.createElement('p'); p.className = 'pesan-salah'; p.setAttribute('role', 'alert'); const k = $('.modal-kaki, button[type=submit], button:not([type])', f); k.before(p); } p.textContent = pesan; }

function halaman(daftar, ke) { const n = Math.max(1, Math.ceil(daftar.length / PER_HAL)), k = Math.min(Math.max(1, ke), n); return { n, k, isi: daftar.slice((k - 1) * PER_HAL, k * PER_HAL), dari: daftar.length ? (k - 1) * PER_HAL + 1 : 0, sampai: Math.min(k * PER_HAL, daftar.length), total: daftar.length }; }
function kakiTabel(h, satuan, kunci, ekstra) {
  const no = []; for (let i = 1; i <= h.n; i++) if (i === 1 || i === h.n || Math.abs(i - h.k) <= 1 || (h.k <= 2 && i <= 3)) no.push(i); else if (no[no.length - 1] !== '…') no.push('…');
  return `<div class="kaki-tabel"><span>Menampilkan <b>${h.dari}–${h.sampai}</b> dari <b>${angka(h.total)}</b> ${satuan}${ekstra || ''}</span>` + (h.n > 1 ? `<nav class="hal-nomor" aria-label="Halaman tabel"><button data-k="keHal" data-t="${kunci}" data-n="${h.k - 1}" ${h.k === 1 ? 'disabled' : ''} aria-label="Sebelumnya">${ik('kiri', 16)}</button>` +
    no.map(i => i === '…' ? '<span class="redup">…</span>' : `<button data-k="keHal" data-t="${kunci}" data-n="${i}" class="${i === h.k ? 'kini' : ''}" ${i === h.k ? 'aria-current="page"' : ''}>${i}</button>`).join('') + `<button data-k="keHal" data-t="${kunci}" data-n="${h.k + 1}" ${h.k === h.n ? 'disabled' : ''} aria-label="Berikutnya">${ik('kanan', 16)}</button></nav>` : '') + '</div>';
}
const hampa = (judul, ket, ikon) => `<div class="hampa">${ik(ikon || 'cari', 32)}<b>${esc(judul)}</b>${esc(ket || '')}</div>`;
const opsi = (a, v) => a.map(([n, t]) => `<option value="${esc(n)}" ${String(n) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('');
function isiPilihan(sel, a) { const v = sel.value, h = opsi(a, v); if (sel._h !== h) { sel.innerHTML = h; sel._h = h; sel.value = a.some(x => String(x[0]) === v) ? v : a[0][0]; } }

/* ---------- surat ---------- */
const TUNGGU_JUDUL = 'Menunggu data tesis';
const tesisLengkap = m => !!(m.judulPenelitian && m.pembimbing && m.pembimbing2);
const SURAT = { ujian: { nama: () => 'Surat Kesiapan Sidang', cari: k => S.peta.get(k) }, pkm: { nama: () => 'Surat Persetujuan PkM', cari: k => cariPgb(k) }, ajuan: { nama: o => o.namaJenis, cari: k => S.ajuan.find(x => x.id === k) } };
const pembimbing = m => [m.pembimbing, m.pembimbing2].filter(Boolean).join('; ');

/* ---------- hitungan ---------- */
const syarat = (m, k) => k === DARI_PGB ? syaratT4(m) : m.syarat[k] || { status: ST.KOSONG };
/** T4 mengikuti menu Pengabdian: Selesai berarti terpenuhi. Berkas T4 dari versi lama yang disetujui atau masih diperiksa tetap berlaku. */
const DARI_PGB = 'T4'; let petaPgb = null;
function pgbPer(nim) { if (!petaPgb) { petaPgb = new Map(); S.pgb.forEach(p => { const a = petaPgb.get(p.nim); a ? a.push(p) : petaPgb.set(p.nim, [p]); }); } return petaPgb.get(nim) || []; }
function syaratT4(m) {
  const f = m.syarat[DARI_PGB], a = pgbPer(m.nim), tuntas = a.find(p => p.status === 'Selesai'); if (tuntas) return { status: ST.SETUJU, pgb: tuntas };
  if (f && (f.status === ST.SETUJU || f.status === ST.TUNGGU)) return f;
  const maju = p => p.status === 'Draft' ? -1 : TAHAP.indexOf(tahapPgb(p)) + (/ Disetujui$/.test(p.status) ? .5 : 0), p = a.slice().sort((x, y) => maju(y) - maju(x) || y.dibuat - x.dibuat)[0]; // yang paling dekat selesai
  return p ? { status: / Diajukan$/.test(p.status) ? ST.TUNGGU : / Ditolak$/.test(p.status) ? ST.REVISI : ST.KOSONG, pgb: p } : { status: ST.KOSONG };
}
/** T2 berisi beberapa sertifikat. itemS memilih satu berkas: yang diminta, yang menunggu, atau yang terakhir. */
const BERTAHAP = 'T2';
function itemS(m, k, id) { const s = syarat(m, k); if (!s.daftar) return s; return s.daftar.find(x => x.berkasId === id) || s.daftar.find(x => x.status === ST.TUNGGU) || s.daftar[s.daftar.length - 1] || { status: ST.KOSONG }; }
function statusT2(s) { const n = st => s.daftar.filter(x => x.status === st).length, min = Number(S.atur['T2.minimal']) || 0; return n(ST.SETUJU) && (s.lengkap || (min && n(ST.SETUJU) >= min)) ? ST.SETUJU : n(ST.TUNGGU) ? ST.TUNGGU : n(ST.REVISI) ? ST.REVISI : ST.KOSONG; }
const setujuT2 = m => (syarat(m, BERTAHAP).daftar || []).filter(x => x.status === ST.SETUJU).length;
const jumlahSetuju = m => KODE.reduce((n, k) => n + (syarat(m, k).status === ST.SETUJU), 0);
const adaTunggu = m => KODE.some(k => syarat(m, k).status === ST.TUNGGU);
const golongan = m => m.memenuhi ? 'penuh' : adaTunggu(m) ? 'tunggu' : 'belum';
const namaSyarat = k => S.atur[k + '.nama'] || k;
function antrean() {
  const a = [];
  S.mhs.forEach(m => KODE.forEach(k => { const x = m.syarat[k]; if (x && !(k === DARI_PGB && syarat(m, k).pgb)) (x.daftar || [x]).forEach(s => { if (s.status === ST.TUNGGU && !s.proses) a.push({ m, k, s }); }); }));
  return a.sort((x, y) => x.s.unggah - y.s.unggah); // yang paling lama menunggu diperiksa lebih dulu
}
const titik6 = m => `<span class="titik6" role="img" aria-label="${KODE.map(k => k + ' ' + syarat(m, k).status).join(', ')}">${KODE.map(k => `<i class="titik ${KELAS[syarat(m, k).status]}" title="${k} ${esc(namaSyarat(k))}: ${syarat(m, k).status}"></i>`).join('')}</span>`;
const pilAkhir = m => m.memenuhi ? '<span class="pil setuju">Memenuhi Syarat</span>' : '<span class="pil tunggu">Belum Lengkap</span>';
const lamaTunggu = ms => { const h = Math.floor((Date.now() - ms) / 86400000); return h > 0 ? h + ' hari menunggu' : 'hari ini'; };
/** Salin rekaman syarat, ubah, dan kembalikan fungsi pembatal khusus syarat itu saja. */
function gantiSyarat(nim, k, isi, id) {
  const m = S.peta.get(nim), lama = m.syarat[k]; let baru = Object.assign({}, lama, isi);
  if (k === BERTAHAP) { const a = lama ? lama.daftar : [], i = a.findIndex(x => id && x.berkasId === id), item = Object.assign({}, a[i], isi); delete item.lengkap; baru = { lengkap: isi.lengkap === undefined ? !!(lama && lama.lengkap) : isi.lengkap, daftar: i < 0 ? (isi.berkasId ? a.concat(item) : a) : a.map((x, n) => n === i ? item : x) }; baru.status = statusT2(baru); }
  m.syarat[k] = baru;
  const penuh = m.memenuhi; m.memenuhi = jumlahSetuju(m) === 6;
  return () => { const x = S.peta.get(nim); if (!x || (x === m && x.syarat[k] !== baru)) return; if (lama) x.syarat[k] = lama; else delete x.syarat[k]; x.memenuhi = x === m ? penuh && jumlahSetuju(x) === 6 : jumlahSetuju(x) === 6; };
}

/* ============================================================================
 *  NAVIGASI
 * ========================================================================== */
const H = {}; // daftar halaman, diisi di bawah
const MENU = [['dasbor', 'Dashboard', 'dasbor'], ['antrean', 'Antrean Verifikasi', 'antre'], ['daftar', 'Daftar Mahasiswa', 'orang'], ['pengabdian', 'Pengabdian', 'tangan'], ['ajuan', 'Ajuan Surat', 'surat'], ['prestasi', 'Prestasi Mahasiswa', 'piala'], ['pengguna', 'Kelola Pengguna', 'kelola', 'Admin'], ['log', 'Log Aktivitas', 'riwayat', 'Admin'], ['atur', 'Pengaturan', 'atur', 'Admin']];
const MENU_MHS = [['beranda', 'Beranda', 'dasbor'], ['pengabdian', 'Pengabdian', 'tangan'], ['ajuan', 'Ajuan Surat', 'surat'], ['prestasi', 'Prestasi', 'piala']];
const boleh = hal => H[hal] && H[hal].peran.includes(S.saya.peran);
const halAwal = () => ({ Mahasiswa: 'beranda', Dosen: 'pengabdian' })[S.saya.peran] || 'dasbor';

function buka(hal, par, tanpaRiwayat) {
  if (!boleh(hal)) hal = halAwal();
  const h = H[hal];
  let el = $('#h-' + hal);
  if (!el) { el = document.createElement('section'); el.id = 'h-' + hal; el.className = 'hal tumpuk'; el.innerHTML = h.kerangka ? h.kerangka() : ''; $('#halaman').append(el); if (h.siap) h.siap(el); }
  if (S.hal && H[S.hal].tutup) H[S.hal].tutup();
  S.asal = hal !== S.hal ? S.hal : S.asal;
  S.hal = hal; S.par = par || {};
  $$('.hal.aktif').forEach(x => x.classList.remove('aktif'));
  if (h.masuk) h.masuk(el, S.par);
  h.gambar(el, S.par);
  el.classList.add('aktif');
  gambarKerangka();
  document.body.classList.remove('menu-buka');
  window.scrollTo(0, 0);
  if (!tanpaRiwayat) { $('#halaman').focus({ preventScroll: true }); catatRiwayat(hal); }
  else if (WEB) catatRiwayat(hal, true);
}
/** Di GitHub Pages alamatnya ikut berubah (#/pengabdian), jadi tombol Kembali dan muat ulang tetap di halaman yang sama. */
function catatRiwayat(hal, timpa) {
  try { if (WEB) history[timpa ? 'replaceState' : 'pushState']({ hal, par: JSON.parse(JSON.stringify(S.par)), siapa: S.saya.id }, '', '#/' + hal); else google.script.history.push({ hal, par: S.par }); } catch (e) { /* tidak tersedia */ }
}
function gambarUlang() { if (!S.saya || !S.hal) return; const el = $('#h-' + S.hal); H[S.hal].gambar(el, S.par, true); gambarKerangka(); }
function gambarKerangka() {
  const mhs = S.saya.peran === 'Mahasiswa', h = H[S.hal];
  document.body.dataset.tata = mhs ? 'mahasiswa' : 'staf';
  if (mhs) { $('#namaMhs').innerHTML = `<span>${esc(S.saya.nama)}<span class="sm-sembunyi"> · ${esc(S.saya.id)}</span></span>`; $('#namaMhs').title = 'Data saya dan sandi'; const ak = h.menu && h.menu !== 'daftar' ? h.menu : S.hal === 'unggah' ? 'beranda' : S.hal; pasangHtml($('#navMhs'), MENU_MHS.map(([id, t, i]) => `<button class="${id === ak ? 'aktif' : ''}" data-k="buka" data-hal="${id}" ${id === ak ? 'aria-current="page"' : ''}>${ik(i)}<span>${t}</span></button>`).join('')); return; }
  const n = antrean().length + antreanPgb().length + antreanAjuan().length, aktif = h.menu || S.hal;
  const html = MENU.filter(x => boleh(x[0])).map(([id, t, i]) => `<button class="menu ${id === aktif ? 'aktif' : ''}" data-k="buka" data-hal="${id}" ${id === aktif ? 'aria-current="page"' : ''}>${ik(i)}${t}${id === 'antrean' && n ? `<span class="lencana" aria-label="${n} menunggu">${n}</span>` : ''}</button>`).join('');
  const nav = $('#menu'); if (nav._h !== html) { nav.innerHTML = html; nav._h = html; }
  $('#judulHal').innerHTML = typeof h.judul === 'function' ? h.judul(S.par) : esc(h.judul);
  $('#akunStaf').innerHTML = `<div><b>${esc(S.saya.nama)}</b><small class="redup kecil">${esc(S.saya.peran === 'Kaprodi' ? 'Kaprodi ' + (S.atur.programStudi || '') : S.saya.peran === 'Dosen' ? 'Dosen Pembimbing' : 'Administrator Prodi')}</small></div>` +
    (S.saya.peranLain.length ? `<button class="tbl tbl-kecil md-sembunyi" data-k="gantiPeran" data-peran="${S.saya.peranLain.length > 1 ? '' : S.saya.peranLain[0]}" title="Akun ini juga terdaftar sebagai ${S.saya.peranLain.join(' dan ')}">Ganti ${S.saya.peranLain.length > 1 ? 'Peran' : 'ke ' + S.saya.peranLain[0]}</button>` : '') + `<button class="avatar" data-k="akunSaya" aria-label="Akun saya" title="Akun saya">${esc(inisial(S.saya.nama))}</button>`;
  $('#gantiSamping').innerHTML = S.saya.peranLain.length ? `<button class="menu md-tampil" data-k="gantiPeran" data-peran="${S.saya.peranLain.length > 1 ? '' : S.saya.peranLain[0]}">${ik('ganti2')}Ganti ${S.saya.peranLain.length > 1 ? 'Peran' : 'ke ' + S.saya.peranLain[0]}</button>` : '';
}
const jejak = (a, b) => `<span class="md-sembunyi">${esc(a)} &nbsp;/&nbsp; </span><span class="kini">${esc(b)}</span>`;
function gambarMerek() {
  $$('[data-isi]').forEach(e => { e.textContent = S.atur[e.dataset.isi] || ''; });
  $$('[data-logo]').forEach(e => { e.innerHTML = /^https:\/\//.test(S.atur.logoUrl || '') ? `<img alt="" src="${esc(S.atur.logoUrl)}">` : ik('topi', 22); });
}

/* ============================================================================
 *  MASUK & KELUAR
 * ========================================================================== */
let M = { mode: Simpan.ambil('peran') ? 'Staf' : 'Mahasiswa', email: Simpan.ambil('email') || '' };
/** Tombol Google hanya muncul bila Admin sudah mengaktifkannya, atau bila Apps Script mengenali akun pengunjung. */
function tombolGoogle() {
  const a = [];
  if (AWAL.google) a.push(`<button type="button" class="tbl tbl-penuh" data-k="masukGoogle"><span class="potong">Lanjutkan sebagai ${esc(AWAL.google)}</span></button>`);
  if (AWAL.googleId && (!WEB || AWAL.urlApp === ALAMAT_INI)) {
    let st = Simpan.ambil('oauth'); if (!st || st.length < 20) { st = Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join(''); Simpan.taruh('oauth', st); }
    const q = new URLSearchParams({ client_id: AWAL.googleId, redirect_uri: AWAL.urlApp, response_type: 'code', scope: 'openid email', state: st, prompt: 'select_account' });
    a.push(`<a class="tbl tbl-penuh" id="tblGoogle" target="_top" href="${esc(ALAMAT_GOOGLE + q)}">${AWAL.google ? 'Pakai akun Google lain' : 'Masuk dengan Google'}</a>`);
  }
  return a.length ? `<div class="atau"><span>atau</span></div><div class="tumpuk-google">${a.join('')}</div>` : '';
}
const ALAMAT_GOOGLE = 'https:' + '//accounts.google.com/o/oauth2/v2/auth?';
const ruasSandi = () => `<div class="ruas"><div class="sebaris"><label for="isiSandi" style="font-weight:500">Sandi</label><button type="button" data-k="lupaSandi">Lupa sandi?</button></div><span class="sandi" style="margin-top:6px"><input id="isiSandi" name="sandi" type="password" autocomplete="current-password" placeholder="Masukkan sandi Anda"><button type="button" class="tbl tbl-ikon" data-k="lihatSandi" aria-label="Tampilkan sandi">${ik('mata')}</button></span></div>`;
const ruasNim = () => '<label class="ruas"><span>NIM</span><input name="nim" autocomplete="username" autocapitalize="characters" spellcheck="false" placeholder="Contoh: S200230001"></label>';
function gambarMasuk(pesan) {
  document.body.dataset.tata = 'masuk';
  const staf = M.mode === 'Staf', w = $('#kotakMasuk');
  if (WEB && (/GANTI/.test(GAS_URL) || !/^https:\/\/script\.google\.com\/[^\s?#]+\/exec$/.test(GAS_URL))) { w.innerHTML = '<h1>Alamat server belum diisi</h1><p class="redup" style="margin-top:8px">Buka berkas <b>js/config.js</b>, isi <b>GAS_URL</b> dengan tautan Web App yang berakhiran <b>/exec</b>, lalu kirim ulang ke GitHub.</p>'; return; }
  if (AWAL.belumSetup) { w.innerHTML = '<h1>Aplikasi belum disiapkan</h1><p class="redup" style="margin-top:8px">Buka editor Apps Script, jalankan fungsi <b>setupAppEnvironment</b> satu kali, lalu muat ulang halaman ini.</p>'; return; }
  if (M.tunggu) { w.innerHTML = '<div class="hampa"><span class="putar" style="display:block;margin:0 auto 16px"></span><b>Memeriksa akun Google…</b></div>'; return; }
  if (M.konfirmasi) { // login Google tidak dimulai dari peramban ini: pastikan pemiliknya sadar
    w.innerHTML = `<h1>Lanjutkan masuk?</h1><p class="redup" style="margin-top:8px">Anda akan masuk dengan akun Google:</p><p class="akun-google">${esc(M.konfirmasi.email)}</p><button class="tbl tbl-utama tbl-penuh" data-k="setujuGoogle">Lanjutkan</button><button class="tbl tbl-polos tbl-penuh" style="margin-top:8px" data-k="batalGoogle">Bukan saya</button>`; return;
  }
  w.innerHTML = M.hubungkan ? `<h1>Hubungkan Akun Google</h1><p class="redup" style="margin-top:8px"><b class="baca" style="color:var(--teks)">${esc(M.hubungkan.email)}</b> belum terdaftar. Masukkan NIM dan sandi satu kali saja. Setelah itu Anda cukup masuk dengan Google.</p>
    <form id="fMasuk" novalidate style="margin-top:24px">${ruasNim()}${ruasSandi()}<button class="tbl tbl-utama tbl-penuh" type="submit">Hubungkan dan Masuk</button><button type="button" class="tbl tbl-polos tbl-penuh" style="margin-top:8px" data-k="batalGoogle">Batal</button><p class="redup kecil">Staf: minta Admin mendaftarkan email ini di Kelola Pengguna.</p></form>` : `
    <h1>Masuk</h1><p class="redup" style="margin-top:4px">Silakan pilih peran Anda untuk mengakses portal SIPENA Tesis.</p>
    <div class="pilih2" role="tablist">${['Mahasiswa', 'Staf'].map(x => `<button role="tab" aria-selected="${x === M.mode}" data-k="modeMasuk" data-mode="${x}">${x}</button>`).join('')}</div>
    <form id="fMasuk" novalidate>${staf ? `<label class="ruas"><span>Email</span><input name="email" type="email" autocomplete="username" value="${esc(M.email)}" placeholder="Email yang didaftarkan Admin"></label>` : ruasNim()}${ruasSandi()}
      <button class="tbl tbl-utama tbl-penuh" type="submit">Masuk</button>${tombolGoogle()}</form>`;
  const f = $('#fMasuk');
  f.addEventListener('submit', kirimMasuk);
  if (pesan) salahForm(f, pesan);
  if (matchMedia('(min-width:768px)').matches) { const i = staf && M.email ? $('#isiSandi') : $('input', f); if (i) i.focus(); }
}
async function kirimMasuk(e) {
  e.preventDefault();
  const f = e.target, d = Object.fromEntries(new FormData(f)), staf = 'email' in d;
  if (staf) { d.email = d.email.trim().toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(d.email)) return salahForm(f, 'Alamat email belum benar.'); d.peran = Simpan.ambil('peran'); }
  else { if (!d.nim.trim()) return salahForm(f, 'Isi NIM Anda.'); if (M.hubungkan) d.hubungkan = M.hubungkan.tiket; }
  if (!d.sandi) return salahForm(f, 'Isi sandi Anda.');
  const pulih = sibuk($('button[type=submit]', f), 'Memeriksa…');
  try { const r = await panggil(staf ? 'masuk.staf' : 'masuk.mahasiswa', d); if (staf) { M.email = d.email; Simpan.taruh('email', d.email); } else Simpan.buang('peran'); masuk(r); }
  catch (x) { pulih(); salahForm(f, x.pesan || 'Gagal masuk. Coba lagi.'); }
}
/** Kode dari Google hanya berlaku sekali, jadi tidak diulang otomatis. */
async function selesaikanGoogle(data) {
  M.konfirmasi = null; M.tunggu = true; gambarMasuk();
  try {
    const r = await panggil('masuk.google', Object.assign({ peran: Simpan.ambil('peran') }, data), { ulang: data.kode ? 0 : 2 });
    M.tunggu = false;
    if (r.token) return masuk(r);
    if (r.konfirmasi) M.konfirmasi = r; else M.hubungkan = r;
    gambarMasuk();
  } catch (e) { M.tunggu = false; gambarMasuk(e.pesan); }
}
function masuk(r) {
  aturToken(r.token); pakaiMuatan(r.muatan); simpanLokal();
  if (S.saya.peran !== 'Mahasiswa') Simpan.taruh('peran', S.saya.peran);
  M.hubungkan = M.konfirmasi = null; if (M.mode && S.saya.peran !== 'Mahasiswa') M.mode = 'Staf'; S.aktif = Date.now(); S.hal = ''; S.riwayat = {};
  Object.assign(H.pengabdian, { tab: '', ke: 1, rSem: '', rProdi: '' }); H.pgbForm.sisa = null; H.ajuan.tab = 'ajuan'; H.antrean.tab = 'syarat'; // pilihan akun sebelumnya tidak terbawa
  $('#halaman').innerHTML = ''; $('#kotakMasuk').innerHTML = '';
  gambarMerek(); buka(halAwal());
  siapkanPdf();
}
function keluarkan(pesan) {
  Simpan.buang('token'); Simpan.buang('data');
  Object.assign(S, { token: null, saya: null, mhs: [], peta: new Map(), pgb: [], prestasi: [], ajuan: [], jenis: [], dosen: [], staf: [], akun: {}, versi: '', hal: '', par: {}, log: null, riwayat: {}, tertunda: {} });
  BERKAS.forEach(b => URL.revokeObjectURL(b.url)); BERKAS.clear();
  if (dlg.open) dlg.close();
  $('#halaman').innerHTML = ''; document.body.classList.remove('menu-buka');
  if (WEB) try { history.replaceState(null, '', location.pathname); } catch (e) { /* - */ }
  gambarMasuk(pesan);
}

/* ============================================================================
 *  PDF: ambil, simpan sementara di memori, tampilkan
 * ========================================================================== */
const BERKAS = new Map(), AMBIL = new Map(); // berkasId → {nama, data, url}
function b64KeByte(s) { const b = atob(s), n = b.length, a = new Uint8Array(n); for (let i = 0; i < n; i++) a[i] = b.charCodeAt(i); return a; }
function taruhBerkas(id, nama, blob) {
  const o = { nama, blob, url: URL.createObjectURL(blob) };
  BERKAS.set(id, o);
  while (BERKAS.size > 8) { const k = BERKAS.keys().next().value; URL.revokeObjectURL(BERKAS.get(k).url); BERKAS.delete(k); }
  return o;
}
function ambilBerkas(nim, k, latar, berkasId) {
  const id = itemS(S.peta.get(nim), k, berkasId).berkasId;
  if (!id) return Promise.reject({ pesan: 'Berkas belum diunggah.' });
  if (BERKAS.has(id)) { const o = BERKAS.get(id); BERKAS.delete(id); BERKAS.set(id, o); return Promise.resolve(o); }
  if (!AMBIL.has(id)) AMBIL.set(id, panggil('berkas.ambil', { nim, kode: k, berkasId: id }, { latar }).then(r => { if (r.berkasId !== id) S.perluSinkron = true; return taruhBerkas(r.berkasId, r.nama, new Blob([b64KeByte(r.isi)], { type: 'application/pdf' })); }).finally(() => AMBIL.delete(id)));
  return AMBIL.get(id);
}
const siapkanBerkas = (nim, k, id) => { const m = S.peta.get(nim); if (m && itemS(m, k, id).berkasId) ambilBerkas(nim, k, true, id).catch(() => {}); };
let janjiPdf = null;
function siapkanPdf() {
  if (!janjiPdf) janjiPdf = new Promise((ya, tidak) => {
    const s = document.createElement('script'); s.src = PDFJS + 'pdf.min.js';
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; ya(window.pdfjsLib); };
    s.onerror = () => { janjiPdf = null; tidak(new Error('pdfjs')); };
    document.head.append(s);
  });
  janjiPdf.catch(() => {});
  return janjiPdf;
}
/** Gambar PDF ke kanvas. Halaman digambar saat hampir terlihat, jadi dokumen tebal tetap ringan. */
async function tampilkanPdf(wadah, janji) {
  const tanda = wadah._t = {};
  wadah.innerHTML = '<div class="tengah"><span class="putar"></span><span>Membuka berkas…</span></div>';
  let o;
  try {
    o = await janji;
    if (/^image\//.test(o.blob.type)) { if (wadah._t === tanda) wadah.innerHTML = `<img class="lembar" alt="${esc(o.nama)}" src="${o.url || URL.createObjectURL(o.blob)}">`; return; }
    const lib = await siapkanPdf(), dok = await lib.getDocument({ data: new Uint8Array(await o.blob.arrayBuffer()), isEvalSupported: false }).promise;
    if (wadah._t !== tanda) return;
    const h1 = await dok.getPage(1), v1 = h1.getViewport({ scale: 1 });
    if (wadah._t !== tanda) return;
    wadah.innerHTML = '';
    const amati = new IntersectionObserver(a => a.forEach(async x => {
      if (!x.isIntersecting) return;
      amati.unobserve(x.target);
      const hal = await dok.getPage(Number(x.target.dataset.n)), lebar = x.target.clientWidth || 600, v0 = hal.getViewport({ scale: 1 }), v = hal.getViewport({ scale: lebar / v0.width * Math.min(2, window.devicePixelRatio || 1) }), c = document.createElement('canvas');
      c.width = v.width; c.height = v.height; x.target.style.aspectRatio = v0.width + '/' + v0.height;
      await hal.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
      x.target.replaceChildren(c);
    }), { root: wadah, rootMargin: '600px' });
    for (let i = 1; i <= dok.numPages; i++) { const d = document.createElement('div'); d.className = 'lembar'; d.dataset.n = i; d.style.aspectRatio = v1.width + '/' + v1.height; d.setAttribute('role', 'img'); d.setAttribute('aria-label', 'Halaman ' + i + ' dari ' + dok.numPages); wadah.append(d); amati.observe(d); }
  } catch (e) {
    if (wadah._t !== tanda) return;
    wadah.innerHTML = `<div class="tengah">${ik('awas', 32)}<span>${esc(e.pesan || 'Pratinjau tidak bisa ditampilkan. Unduh berkas untuk membukanya.')}</span>${o ? '<button class="tbl" data-k="unduhBerkas">Unduh berkas</button>' : '<button class="tbl" data-k="ulangBerkas">Coba lagi</button>'}</div>`;
  }
}
function unduh(nama, blob) { const a = document.createElement('a'); a.href = blob instanceof Blob ? URL.createObjectURL(blob) : blob; a.download = nama; document.body.append(a); a.click(); a.remove(); if (blob instanceof Blob) setTimeout(() => URL.revokeObjectURL(a.href), 60000); }

/* ============================================================================
 *  UNGGAH: dikirim begitu berkas dipilih, jadi tombol Simpan terasa seketika
 * ========================================================================== */
const bacaB64 = blob => new Promise((ya, tidak) => { const r = new FileReader(); r.onload = () => ya(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => tidak({ pesan: 'Berkas tidak bisa dibaca.' }); r.readAsDataURL(blob); });
async function periksaPdf(f, gambar) {
  if (!(gambar ? /\.(pdf|jpe?g|png)$/i : /\.pdf$/i).test(f.name)) return gambar ? 'Pilih berkas PDF, JPG, atau PNG.' : 'Hanya berkas PDF yang diterima. Ubah dulu berkas Anda menjadi PDF.';
  if (f.size > MAKS) return 'Ukuran berkas ' + ukuran(f.size) + ' melebihi batas 10 MB. Perkecil berkasnya lalu coba lagi.';
  const t = new TextDecoder('latin1').decode(await f.slice(0, 1024).arrayBuffer());
  if (/\.pdf$/i.test(f.name)) return t.includes('%PDF-') ? '' : 'Berkas ini berakhiran .pdf, tetapi isinya bukan PDF yang sah.';
  return t.startsWith('\u00ff\u00d8') || t.startsWith('\u2030PNG') || t.startsWith('\u0089PNG') ? '' : 'Berkas ini bukan gambar yang sah.';
}
function mulaiUnggah(nim, kode, file, gambar) {
  const u = { nim, kode, file, selesai: 0, dari: Math.max(1, Math.ceil(file.size / POTONG)), tuntas: false, galat: null };
  const kabar = () => { if (u.lapor) u.lapor(); };
  u.janji = (async () => {
    const dasar = { nim, kode, nama: file.name, gambar: !!gambar };
    if (u.dari === 1) { const r = await panggil('unggah.bagian', Object.assign({ ke: 0, dari: 1, isi: await bacaB64(file) }, dasar)); u.selesai = 1; return r.tiket; }
    const hasil = []; let berikut = 0;
    const pekerja = async () => { while (berikut < u.dari && !u.galat) { const i = berikut++; hasil[i] = (await panggil('unggah.bagian', Object.assign({ ke: i, dari: u.dari, isi: await bacaB64(file.slice(i * POTONG, (i + 1) * POTONG)) }, dasar), { ulang: 3 })).bagian; u.selesai++; kabar(); } };
    await Promise.all([pekerja(), pekerja(), pekerja()]);
    return (await panggil('unggah.rakit', Object.assign({ bagian: hasil }, dasar))).tiket;
  })();
  u.janji.then(() => { u.tuntas = true; kabar(); }, e => { u.galat = e; kabar(); });
  return u;
}
function simpanUnggahan(u) {
  const { nim, kode, file, ganti } = u, idSementara = 'lokal-' + Date.now();
  taruhBerkas(idSementara, file.name, file);
  optimis({
    nim, ubah: () => gantiSyarat(nim, kode, { status: ST.TUNGGU, namaFile: file.name, ukuran: file.size, catatan: '', unggah: Date.now(), verifikasi: 0, pemeriksa: '', berkasId: idSementara, proses: 'Menyimpan…' }, ganti),
    janji: async () => panggil('syarat.simpan', { tiket: await u.janji, ganti }),
    berhasil: r => { const x = r.mhs && r.mhs.syarat[kode], s = x && x.daftar ? x.daftar.filter(y => y.namaFile === file.name).pop() : x; if (s) taruhBerkas(s.berkasId, file.name, file); delete S.riwayat[nim]; roti((kode === BERTAHAP ? 'Sertifikat' : 'Berkas ' + kode) + ' tersimpan dan menunggu verifikasi.'); },
    gagal: e => roti('Berkas ' + kode + ' belum tersimpan. ' + (e.pesan || ''), 'galat', e.kode === 'KONFLIK' || e.kode === 'VALIDASI' ? null : { label: 'Coba lagi', fn: () => simpanUnggahan(Object.assign(mulaiUnggah(nim, kode, file), { ganti })) })
  });
}

/* ============================================================================
 *  HALAMAN MAHASISWA
 * ========================================================================== */
H.beranda = {
  peran: ['Mahasiswa'], judul: 'Beranda',
  gambar(el) {
    const m = S.mhs[0]; if (!m) { el.innerHTML = hampa('Data Anda belum tersedia', 'Hubungi Admin program studi.'); return; }
    const n = jumlahSetuju(m), a = S.atur;
    el.innerHTML = (m.memenuhi ? `<div class="pita sukses">${ik('cek', 24)}<div><b>Selamat, keenam syarat Anda sudah disetujui.</b><br>${m.statusEmail === 'Terkirim' ? 'Surat Kesiapan Sidang sudah dikirim ke ' + esc(m.email) + '.' : m.statusEmail === 'Gagal' ? 'Surat Kesiapan Sidang belum terkirim. Admin akan mengirim ulang ke ' + esc(m.email) + '.' : m.statusEmail === TUNGGU_JUDUL && !tesisLengkap(m) ? 'Lengkapi judul dan kedua pembimbing tesis supaya Surat Kesiapan Sidang bisa diterbitkan.' : 'Surat Kesiapan Sidang sedang disiapkan dan akan dikirim ke ' + esc(m.email) + '.'}</div>${m.statusEmail === TUNGGU_JUDUL && !tesisLengkap(m) ? '<button class="tbl tbl-kecil" data-k="dataSaya">Lengkapi Data Tesis</button>' : ''}</div>` : '') +
      (S.saya.sandiAwal ? `<div class="pita awas">${ik('kunci')}<div>Anda masih memakai sandi awal dari Admin. Ganti dengan sandi Anda sendiri.</div><button class="tbl tbl-kecil" data-k="ubahSandi">Ubah Sandi</button></div>` : '') +
      `<div class="kartu isi kemajuan"><div class="atas"><h2>Kemajuan Syarat Tesis</h2><b>${Math.round(n / 6 * 100)}% Selesai</b></div>
        <div class="maju" role="progressbar" aria-valuemin="0" aria-valuemax="6" aria-valuenow="${n}" aria-label="Syarat disetujui"><i style="transform:scaleX(${n / 6})"></i></div>
        <div class="bawah redup"><span>${n} dari 6 syarat disetujui</span><span class="kecil">Program Magister · Semester ${esc(a.semester)} ${esc(a.tahunAkademik)}</span></div></div>
      <div class="kisi">${KODE.map(k => this.kartu(m, k)).join('')}</div>
      <div class="kartu isi"><div class="kepala-hal"><div><h2>Data Tesis</h2><p>Tercantum pada surat resmi Anda. Pastikan ejaannya benar.</p></div><button class="tbl tbl-kecil" data-k="dataSaya">${ik('pensil', 16)}Ubah Data</button></div>
        <dl class="grid2" style="margin-top:20px"><div class="lebar"><dt>Judul Tesis</dt><dd>${esc(m.judulPenelitian) || '<span class="redup">Belum diisi</span>'}</dd></div><div><dt>Pembimbing Tesis 1</dt><dd>${esc(m.pembimbing) || '–'}</dd></div><div><dt>Pembimbing Tesis 2</dt><dd>${esc(m.pembimbing2) || '<span class="redup">Belum diisi</span>'}</dd></div></dl></div>
      ${kartuLain(m)}`;
  },
  kartu(m, k) {
    if (k === BERTAHAP) return this.bertahap(m, k);
    if (k === DARI_PGB) return this.pengabdian(m, k);
    const s = syarat(m, k), st = s.status, d = `data-nim="${esc(m.nim)}" data-kode="${k}"`;
    const lihat = `<button class="tbl tbl-tautan" data-k="lihatBerkas" ${d} aria-label="Lihat berkas ${k}">${ik('mata')}Lihat</button>`;
    return `<article class="kartu syarat ${st === ST.REVISI ? 'perlu' : ''}"><div class="atas"><span class="pil garis">${k}</span>${pil(st)}</div><h3>${esc(namaSyarat(k))}</h3>` +
      (st === ST.REVISI ? `<div class="catatan"><b>Catatan Kaprodi:</b> ${esc(s.catatan)}</div>` : s.namaFile ? `<div class="berkas">${ik('berkas')}<span title="${esc(s.namaFile)}">${esc(s.namaFile)}</span></div>` : `<div class="berkas nihil">${ik('berkas')}<span>Belum ada berkas yang diunggah</span></div>`) +
      `<div class="bawah">${s.proses ? `<span class="redup aksi"><span class="putar mini"></span>${esc(s.proses)}</span>` : st === ST.SETUJU ? lihat : st === ST.TUNGGU ? lihat + `<button class="tbl" data-k="keUnggah" ${d}>${ik('ganti')}Ganti Berkas</button>` : (s.namaFile ? lihat : '') + `<button class="tbl tbl-utama" data-k="keUnggah" ${d}>${ik('unggah')}Unggah</button>`}</div></article>`;
  },
  pengabdian(m, k) { // tidak ada unggahan: status mengikuti menu Pengabdian
    const s = syarat(m, k), p = s.pgb, beres = s.status === ST.SETUJU, i = p ? (p.status === 'Selesai' ? 3 : TAHAP.indexOf(tahapPgb(p)) + (/ Disetujui$/.test(p.status) ? 1 : 0)) : 0;
    return `<article class="kartu syarat ${s.status === ST.REVISI ? 'perlu' : ''}"><div class="atas"><span class="pil garis">${k}</span>${beres || !p ? (beres ? pil(ST.SETUJU) : s.namaFile ? pil(s.status) : '<span class="pil kosong">Belum diajukan</span>') : pilPgb(p.status)}</div><h3>${esc(namaSyarat(k))}</h3>
      ${s.namaFile ? `<div class="berkas">${ik('berkas')}<span title="${esc(s.namaFile)}">${esc(s.namaFile)}</span></div>` : p ? `<p class="redup baca" style="margin-top:6px">${esc(p.judul)}</p><ul class="tiga">${TAHAP.map((t, n) => `<li class="${n < i ? 'beres' : ''}">${n < i ? ik('cek', 16) : '<i></i>'}${t}</li>`).join('')}</ul>` : '<p class="redup" style="margin-top:8px">Tidak perlu mengunggah berkas. Ajukan pengabdian Anda, dan syarat ini terpenuhi otomatis setelah pengajuannya Selesai.</p>'}
      <div class="bawah">${beres && p ? '<span class="redup kecil" style="margin-right:auto">Terisi otomatis dari ' + esc(p.id) + '</span>' : ''}${s.namaFile ? `<button class="tbl tbl-tautan" data-k="lihatBerkas" data-nim="${esc(m.nim)}" data-kode="${k}">${ik('mata')}Lihat</button>` : p ? `<button class="tbl ${beres || s.status === ST.TUNGGU ? '' : 'tbl-utama'}" data-k="bukaPgb" data-id="${esc(p.id)}">${beres || s.status === ST.TUNGGU ? 'Lihat Pengabdian' : 'Lanjutkan Pengabdian'}</button>` : `<button class="tbl tbl-utama" data-k="formPgb" ${S.pgbTerbuka ? '' : 'disabled title="Periode pengajuan sedang ditutup"'}>${ik('tambah')}Ajukan Pengabdian</button>`}</div></article>`;
  },
  bertahap(m, k) {
    const s = syarat(m, k), a = s.daftar || [], n = setujuT2(m), min = Number(S.atur['T2.minimal']) || 0, d = `data-nim="${esc(m.nim)}" data-kode="${k}"`;
    return `<article class="kartu syarat ${s.status === ST.REVISI ? 'perlu' : ''}"><div class="atas"><span class="pil garis">${k}</span>${a.length && s.status !== ST.SETUJU ? `<span class="pil ${n ? 'setuju' : 'kosong'}">${n}${min ? ' dari ' + min : ''} disetujui</span>` : pil(s.status)}</div><h3>${esc(namaSyarat(k))}</h3>` +
      (a.length ? `<ul class="sertif">${a.map(x => `<li><button data-k="lihatBerkas" ${d} data-berkas="${esc(x.berkasId)}" ${x.proses ? 'disabled' : ''}><i class="titik ${KELAS[x.status]}"></i><span title="${esc(x.namaFile)}">${esc(x.namaFile)}</span></button>${x.proses ? '<span class="putar mini"></span>' : x.status === ST.SETUJU ? '<small>Disetujui</small>' : x.status === ST.REVISI ? `<button class="kembali kecil" data-k="keUnggah" ${d} data-ganti="${esc(x.berkasId)}">Ganti</button>` : '<small>Menunggu</small>'}${x.status === ST.REVISI ? `<small class="ct">Catatan Kaprodi: ${esc(x.catatan)}</small>` : ''}</li>`).join('')}</ul>` : `<p class="redup" style="margin-top:8px">Unggah bertahap: setiap mendapat satu sertifikat, langsung tambahkan di sini.</p>`) +
      `<div class="bawah"><button class="tbl ${s.status === ST.SETUJU ? '' : 'tbl-utama'}" data-k="keUnggah" ${d}>${ik('tambah')}Tambah Sertifikat</button></div></article>`;
  }
};
/** Ringkasan pengabdian, ajuan surat, dan prestasi milik satu mahasiswa. */
function kartuLain(m) {
  const mhs = S.saya.peran === 'Mahasiswa', p = pgbMhs(m.nim)[0], a = S.ajuan.filter(x => x.nim === m.nim).sort((x, y) => y.diajukan - x.diajukan), r = S.prestasi.filter(x => x.nim === m.nim);
  const b = (i, t, ket, st, atr) => `<${atr ? 'button ' + atr : 'div'} class="baris-lain">${ik(i, 22)}<span><b>${t}</b><small>${ket}</small></span>${st || ''}${atr ? ik('kanan', 18) : ''}</${atr ? 'button' : 'div'}>`;
  return `<div class="kartu lain">${b('tangan', 'Pengabdian', p ? esc(p.judul) : 'Belum ada pengajuan', p ? pilPgb(p.status) : '', p ? `data-k="bukaPgb" data-id="${esc(p.id)}" data-dari="${mhs ? '' : 'detail'}"` : mhs ? 'data-k="buka" data-hal="pengabdian"' : '')}${b('surat', 'Ajuan Surat', a.length ? esc(a[0].namaJenis) : 'Belum ada ajuan', a.length ? `<span class="pil ${KELAS_AJUAN[a[0].status]}">${a[0].status}</span>` : '', mhs ? 'data-k="buka" data-hal="ajuan"' : a.length ? `data-k="bukaAjuan" data-id="${esc(a[0].id)}"` : '')}${b('piala', 'Prestasi', r.length ? r.length + ' prestasi tercatat' : 'Belum ada prestasi', '', mhs ? 'data-k="buka" data-hal="prestasi"' : r.length ? `data-k="cariPrestasi" data-nim="${esc(m.nim)}"` : '')}</div>`;
}
H.unggah = {
  peran: ['Mahasiswa', 'Admin', 'Kaprodi'], menu: 'daftar', judul: p => jejak('Daftar Mahasiswa', 'Unggah Bukti ' + (p.kode || '')),
  masuk() { this.u = null; this.galat = ''; }, tutup() { this.u = null; },
  gambar(el, p, ulang) {
    if (ulang && el.firstChild) return this.kemajuan();
    const m = S.peta.get(p.nim), staf = S.saya.peran !== 'Mahasiswa';
    el.innerHTML = `<div class="kartu unggah"><button class="kembali" data-k="kembali">${ik('pkiri', 16)}Kembali ke ${staf ? 'Detail Mahasiswa' : 'Beranda'}</button>
      <h1 style="margin-top:12px">${p.kode === BERTAHAP ? (p.ganti ? 'Ganti Sertifikat' : 'Tambah Sertifikat') : 'Unggah Bukti'} — ${p.kode} ${esc(SINGKAT[p.kode])}</h1>${staf ? `<p class="redup">Atas nama ${esc(m.nama)} (${esc(m.nim)})</p>` : ''}
      <div class="info">${ik('info')}<span>${esc(S.atur[p.kode + '.bukti'])}</span></div>
      <label class="jatuh" id="jatuh"><input type="file" id="pilihBerkas" class="sr" accept="application/pdf,.pdf"><span class="awan">${ik('awan', 24)}</span><b>Seret berkas PDF ke sini atau klik untuk memilih</b><span class="redup kecil">Hanya PDF, maks. 10 MB</span></label>
      <div id="terpilih" aria-live="polite"></div>
      <div class="kaki-form"><button class="tbl tbl-polos" data-k="kembali">Batal</button><button class="tbl tbl-utama" id="tblSimpan" data-k="simpanUnggah" disabled>Simpan & Kirim untuk Verifikasi</button></div></div>`;
    const j = $('#jatuh'), pilih = f => f && this.pilih(f);
    $('#pilihBerkas').onchange = e => { pilih(e.target.files[0]); e.target.value = ''; };
    ['dragenter', 'dragover'].forEach(x => j.addEventListener(x, e => { e.preventDefault(); j.classList.add('atas'); }));
    ['dragleave', 'drop'].forEach(x => j.addEventListener(x, e => { e.preventDefault(); j.classList.remove('atas'); }));
    j.addEventListener('drop', e => pilih(e.dataTransfer.files[0]));
  },
  async pilih(f) {
    const p = S.par; this.u = null; this.galat = await periksaPdf(f);
    if (!this.galat && S.par === p) { this.u = mulaiUnggah(p.nim, p.kode, f); this.u.ganti = p.ganti; this.u.lapor = () => this.kemajuan(); }
    this.kemajuan();
  },
  kemajuan() {
    const w = $('#terpilih'), u = this.u; if (!w) return;
    $('#tblSimpan').disabled = !u || !!u.galat;
    if (!u) { w.innerHTML = this.galat ? `<p class="pesan-salah" role="alert">${esc(this.galat)}</p>` : ''; return; }
    const r = u.tuntas ? 1 : u.dari === 1 ? .6 : (u.selesai + .4) / (u.dari + 1);
    w.innerHTML = `<div class="pilihan"><div class="baris"><span class="merah">${ik('berkas')}</span><div><div class="baca" style="font-weight:500">${esc(u.file.name)}</div><span class="redup kecil">${ukuran(u.file.size)} · ${u.galat ? 'Gagal diunggah' : u.tuntas ? 'Siap disimpan' : u.dari > 1 ? 'Mengunggah ' + Math.min(99, Math.round(r * 100)) + '%' : 'Mengunggah…'}</span></div><button class="tbl tbl-ikon" data-k="batalPilih" aria-label="Batalkan berkas ini">${ik('x')}</button></div>
      ${u.galat ? `<p class="pesan-salah" role="alert" style="margin:0">${esc(u.galat.pesan || 'Unggahan gagal.')} <button class="kembali" data-k="ulangiUnggah">Coba lagi</button></p>` : `<div class="maju ${u.tuntas ? '' : 'jalan'}"><i style="transform:scaleX(${r})"></i></div>`}</div>`;
  }
};

/* ============================================================================
 *  HALAMAN STAF: Dashboard
 * ========================================================================== */
H.dasbor = {
  peran: ['Admin', 'Kaprodi'], judul: 'Dashboard',
  gambar(el) {
    const T = S.mhs.length, g = { penuh: 0, tunggu: 0, belum: 0 }, per = {}, q = antrean();
    KODE.forEach(k => { per[k] = 0; });
    S.mhs.forEach(m => { g[golongan(m)]++; KODE.forEach(k => { if (syarat(m, k).status === ST.SETUJU) per[k]++; }); });
    const kartu = (l, n, k, i, latar, warna, fn) => `<button class="kartu angka" data-k="keDaftar" data-status="${fn}"><span><span class="l">${l}</span><span class="n" style="color:${warna}">${angka(n)}</span><span class="k">${k}</span></span><span class="bulat" style="background:${latar};color:${warna}">${ik(i)}</span></button>`;
    const K = 2 * Math.PI * 84; let geser = 0;
    const busur = [['penuh', '#166534'], ['tunggu', 'var(--amber)'], ['belum', 'var(--abu-grafik)']].map(([x, w]) => { const p = T ? g[x] / T * K : 0, s = p ? `<circle cx="96" cy="96" r="84" fill="none" stroke="${w}" stroke-width="22" stroke-dasharray="${Math.max(0, p - (p < K ? 2 : 0))} ${K}" stroke-dashoffset="${-geser}"/>` : ''; geser += p; return s; }).join('');
    const maks = Math.max(1, T), urut = S.mhs.filter(m => !m.memenuhi).sort((a, b) => jumlahSetuju(b) - jumlahSetuju(a) || a.nama.localeCompare(b.nama)).slice(0, 5);
    el.innerHTML = (S.saya.sandiAwal ? `<div class="pita awas">${ik('kunci')}<div>Anda masih memakai sandi awal. Ganti dengan sandi Anda sendiri.</div><button class="tbl tbl-kecil" data-k="ubahSandi">Ubah Sandi</button></div>` : '') + `<div class="angka4">${kartu('Total Mahasiswa', T, 'Mahasiswa aktif tesis', 'orang', 'var(--biru-lembut)', 'var(--teks)', '')}${kartu('Memenuhi Syarat', g.penuh, persen(g.penuh, T) + ' dari total', 'cek', 'var(--setuju-l)', 'var(--setuju-t)', 'penuh')}${kartu('Belum Memenuhi Syarat', g.belum, persen(g.belum, T) + ' dari total', 'titik3', 'var(--kosong-l)', 'var(--kosong-t)', 'belum')}${kartu('Menunggu Verifikasi', g.tunggu, q.length ? angka(q.length) + ' berkas di antrean' : 'Tidak ada antrean', 'pasir', 'var(--tunggu-l)', 'var(--tunggu-t)', 'tunggu')}</div>
      <div class="grafik"><section class="kartu isi"><h2>Status Kelengkapan Mahasiswa</h2><p class="redup" style="font-size:13px">Distribusi dari ${angka(T)} mahasiswa tesis</p>
        <div class="donat" role="img" aria-label="Memenuhi syarat ${g.penuh}, menunggu ${g.tunggu}, belum lengkap ${g.belum}"><svg width="192" height="192" viewBox="0 0 192 192" style="transform:rotate(-90deg)"><circle cx="96" cy="96" r="84" fill="none" stroke="var(--kosong-l)" stroke-width="22"/>${busur}</svg><div><b>${angka(T)}</b><span class="redup kecil">Total</span></div></div>
        <div class="donat-ket"><span><b><i class="titik" style="background:#166534"></i>${g.penuh}</b>Memenuhi Syarat</span><span><b><i class="titik tunggu"></i>${g.tunggu}</b>Menunggu</span><span><b><i class="titik" style="background:var(--abu-grafik)"></i>${g.belum}</b>Belum Lengkap</span></div></section>
      <section class="kartu isi"><div class="aksi" style="align-items:flex-start"><div><h2>Penyelesaian Syarat T1–T6</h2><p class="redup" style="font-size:13px">Jumlah mahasiswa yang telah disetujui per syarat</p></div><span class="pil kanan" style="background:var(--biru-lembut);color:var(--tautan)">Maks. ${angka(T)}</span></div>
        <div class="batang">${KODE.map(k => `<button data-k="keDaftar" data-status="" data-kode="${k}" title="${k} ${esc(namaSyarat(k))}: ${per[k]} dari ${T} mahasiswa" aria-label="${esc(namaSyarat(k))}: ${per[k]} dari ${T} disetujui"><span class="t">${per[k]}<i style="height:${per[k] / maks * 84}%"></i></span><span class="lb">${k}</span></button>`).join('')}</div></section></div>
      ${this.sorotan(T, per, q, g)}
      <section class="kartu tabel-bungkus"><div class="kepala-kartu"><div><h2>Menunggu Verifikasi Terlama</h2><p>${q.length ? Math.min(5, q.length) + ' unggahan yang paling lama menunggu tinjauan' : 'Semua berkas sudah ditinjau'}</p></div><button class="tbl tbl-tautan" data-k="buka" data-hal="antrean">Lihat semua ${ik('pkanan', 16)}</button></div>
        ${q.length ? `<div class="gulir"><table class="jadi-kartu"><thead><tr><th>NIM</th><th>Nama Mahasiswa</th><th>Syarat</th><th>Tanggal Unggah</th><th style="text-align:right">Aksi</th></tr></thead><tbody>${q.slice(0, 5).map(x => `<tr data-k="periksa" data-nim="${esc(x.m.nim)}" data-kode="${x.k}" data-berkas="${esc(x.s.berkasId)}"><td class="nimk sembunyi">${esc(x.m.nim)}</td><td>${esc(x.m.nama)}</td><td class="ujung"><span class="pil tunggu" title="${esc(namaSyarat(x.k))}">${x.k}</span></td><td class="redup rapat">${tgl(x.s.unggah, 1)}</td><td class="ujung" style="text-align:right"><button class="tbl tbl-kecil" data-k="periksa" data-nim="${esc(x.m.nim)}" data-kode="${x.k}" data-berkas="${esc(x.s.berkasId)}" aria-label="Periksa ${x.k} ${esc(x.m.nama)}">${labelPeriksa()}</button></td></tr>`).join('')}</tbody></table></div>` : hampa('Tidak ada berkas yang menunggu', 'Unggahan baru dari mahasiswa akan muncul di sini.', 'cek')}</section>
      <section class="kartu tabel-bungkus"><div class="kepala-kartu"><div><h2>Kemajuan per Mahasiswa</h2><p>Mahasiswa yang paling dekat memenuhi syarat</p></div><button class="tbl tbl-tautan" data-k="buka" data-hal="daftar">Lihat semua ${ik('pkanan', 16)}</button></div>
        ${urut.length ? `<div class="gulir"><table class="jadi-kartu"><thead><tr><th>NIM</th><th>Nama Mahasiswa</th><th>Pembimbing</th><th>T1–T6</th><th>Kemajuan</th></tr></thead><tbody>${urut.map(m => `<tr data-k="detail" data-nim="${esc(m.nim)}"><td class="nimk sembunyi">${esc(m.nim)}</td><td><button class="kembali" style="color:inherit" data-k="detail" data-nim="${esc(m.nim)}">${esc(m.nama)}</button></td><td class="redup sembunyi">${esc(m.pembimbing)}</td><td class="ujung">${titik6(m)}</td><td class="penuh"><div class="maju-kecil"><div class="maju"><i style="transform:scaleX(${jumlahSetuju(m) / 6})"></i></div><span class="redup kecil rapat">${jumlahSetuju(m)} dari 6</span></div></td></tr>`).join('')}</tbody></table></div>` : hampa('Belum ada data', T ? 'Semua mahasiswa sudah memenuhi syarat.' : 'Tambahkan mahasiswa di menu Daftar Mahasiswa.', 'orang')}</section>`;
  },
  sorotan(T, per, q, g) {
    if (!T) return '';
    const a = [], sulit = KODE.slice().sort((x, y) => per[x] - per[y])[0], lama = q.filter(x => Date.now() - x.s.unggah > 7 * 86400000).length, hampir = S.mhs.filter(m => jumlahSetuju(m) === 5).length, gagal = S.mhs.filter(m => (m.memenuhi && m.statusEmail === 'Gagal') ).length + S.pgb.concat(S.ajuan).filter(x => x.statusEmail === 'Gagal').length, nol = S.mhs.filter(m => !Object.keys(m.syarat).length).length;
    if (per[sulit] < T) a.push(`<b>${sulit} ${esc(namaSyarat(sulit))}</b> paling banyak belum selesai: ${T - per[sulit]} dari ${T} mahasiswa.`);
    if (lama) a.push(`<b>${lama} berkas</b> sudah menunggu verifikasi lebih dari 7 hari.`);
    if (hampir) a.push(`<b>${hampir} mahasiswa</b> tinggal satu syarat lagi.`);
    if (nol) a.push(`<b>${nol} mahasiswa</b> belum mengunggah berkas apa pun.`);
    const pg = antreanPgb().length, aj = antreanAjuan().length; if (pg || aj) a.unshift('<b>' + [pg && pg + ' pengajuan pengabdian', aj && aj + ' ajuan surat'].filter(Boolean).join('</b> dan <b>') + '</b> menunggu keputusan Kaprodi.');
    if (gagal) a.push(`<b>${gagal} email surat</b> gagal terkirim dan perlu dikirim ulang oleh Admin.`);
    return a.length ? `<section class="kartu sorot" aria-label="Sorotan data">${ik('info')}<ul>${a.slice(0, 5).map(x => `<li>${x}</li>`).join('')}</ul></section>` : '';
  }
};
const labelPeriksa = () => S.saya.peran === 'Kaprodi' ? 'Periksa' : 'Lihat';

/* ---------- Antrean ---------- */
H.antrean = {
  peran: ['Admin', 'Kaprodi'], judul: 'Antrean Verifikasi', ke: 1,
  tab: 'syarat',
  kerangka: () => `<div class="tab" id="aTab" role="tablist"></div><div class="kartu saring" id="aSaring" style="grid-template-columns:minmax(0,3fr) minmax(0,2fr) minmax(0,1fr)"><div class="cari">${ik('cari', 18)}<input id="aCari" type="search" placeholder="Cari nama atau NIM…" aria-label="Cari nama atau NIM"></div><select id="aKode" aria-label="Saring syarat"></select><select id="aTahun" aria-label="Saring tahun"></select></div><div class="kartu tabel-bungkus" id="aLain" hidden></div><div class="kartu tabel-bungkus" id="aTabel"></div>`,
  siap(el) { $('#aCari').oninput = tunda(() => { this.ke = 1; this.gambar(el); }, 120); ['#aKode', '#aTahun'].forEach(x => { $(x).onchange = () => { this.ke = 1; this.gambar(el); }; }); },
  daftar() { const c = ($('#aCari') || {}).value || '', k = ($('#aKode') || {}).value, t = ($('#aTahun') || {}).value, q = c.trim().toLowerCase(); return antrean().filter(x => (!q || (x.m.nama + ' ' + x.m.nim).toLowerCase().includes(q)) && (!k || x.k === k) && (!t || x.m.tahun === t)); },
  gambar() {
    isiPilihan($('#aKode'), [['', 'Semua Syarat (T1–T6)']].concat(KODE.map(k => [k, k + ' · ' + namaSyarat(k)])));
    isiPilihan($('#aTahun'), [['', 'Semua Tahun']].concat(tahunAda()));
    const pg = antreanPgb(), aj = antreanAjuan(), t = this.tab;
    pasangHtml($('#aTab'), [['syarat', 'Berkas Syarat', antrean().length], ['pgb', 'Pengabdian', pg.length], ['ajuan', 'Ajuan Surat', aj.length]].map(([i, l, n]) => `<button role="tab" aria-selected="${t === i}" class="${t === i ? 'aktif' : ''}" data-k="tabAntrean" data-tab="${i}">${l}${n ? `<span class="pil ${t === i ? 'ungu' : 'kosong'}">${n}</span>` : ''}</button>`).join(''));
    $('#aSaring').hidden = $('#aTabel').hidden = t !== 'syarat'; $('#aLain').hidden = t === 'syarat';
    if (t === 'pgb') return pasangHtml($('#aLain'), pg.length ? `<div class="gulir"><table class="jadi-kartu"><thead><tr><th>ID</th><th>Judul & Mahasiswa</th><th>Tahap</th><th>Diajukan</th><th style="text-align:right">Aksi</th></tr></thead><tbody>${pg.map(p => `<tr data-k="bukaPgb" data-id="${esc(p.id)}" data-dari="antrean"><td class="nimk sembunyi">${esc(p.id)}</td><td class="penuh baca">${esc(p.judul)}<span class="sub">${esc(p.nama)} · ${esc(p.nim)}</span></td><td><span class="pil ungu">${tahapPgb(p)}</span></td><td class="redup rapat ujung">${tgl(p.diajukan)}<span class="sub">${lamaTunggu(p.diajukan)}</span></td><td class="penuh ujung" style="text-align:right"><button class="tbl tbl-kecil" data-k="bukaPgb" data-id="${esc(p.id)}" data-dari="antrean" aria-label="${labelPeriksa()} pengabdian ${esc(p.nama)}">${labelPeriksa()}</button></td></tr>`).join('')}</tbody></table></div>` : hampa('Tidak ada pengabdian yang menunggu', 'Proposal, laporan, dan publikasi yang diajukan akan muncul di sini.', 'cek'));
    if (t === 'ajuan') return pasangHtml($('#aLain'), aj.length ? `<div class="gulir"><table class="jadi-kartu"><thead><tr><th>Surat & Mahasiswa</th><th>Diajukan</th><th>Status</th><th style="text-align:right">Aksi</th></tr></thead><tbody>${aj.map(x => barisAjuan(x)).join('')}</tbody></table></div>` : hampa('Tidak ada ajuan surat yang menunggu', 'Permohonan surat dari mahasiswa akan muncul di sini.', 'cek'));
    const h = halaman(this.daftar(), this.ke); this.ke = h.k;
    $('#aTabel').innerHTML = !h.total ? hampa(antrean().length ? 'Tidak ada yang cocok' : 'Antrean kosong', antrean().length ? 'Ubah kata kunci atau saringan.' : 'Semua berkas sudah ditinjau.', antrean().length ? 'cari' : 'cek') :
      `<div class="gulir"><table class="jadi-kartu"><thead><tr><th>NIM</th><th>Nama</th><th>Syarat</th><th>Nama Berkas</th><th>Tanggal Unggah</th><th style="text-align:right">Aksi</th></tr></thead><tbody>${h.isi.map(x => `<tr data-k="periksa" data-nim="${esc(x.m.nim)}" data-kode="${x.k}" data-berkas="${esc(x.s.berkasId)}"><td class="nimk sembunyi">${esc(x.m.nim)}</td><td>${esc(x.m.nama)}</td><td class="ujung"><span class="pil ungu" title="${esc(namaSyarat(x.k))}">${x.k}</span></td><td class="penuh"><span class="berkas-nama" title="${esc(x.s.namaFile)}">${ik('berkas')}<span>${esc(x.s.namaFile)}</span></span></td><td class="redup rapat">${tgl(x.s.unggah)}<span class="sub">${lamaTunggu(x.s.unggah)}</span></td><td class="ujung" style="text-align:right"><button class="tbl tbl-kecil" data-k="periksa" data-nim="${esc(x.m.nim)}" data-kode="${x.k}" data-berkas="${esc(x.s.berkasId)}" aria-label="${labelPeriksa()} ${x.k} ${esc(x.m.nama)}">${labelPeriksa()}</button></td></tr>`).join('')}</tbody></table></div>` + kakiTabel(h, 'berkas', 'antrean');
  }
};
const tahunAda = () => Array.from(new Set(S.mhs.map(m => m.tahun))).sort().reverse().map(t => [t, t]);

/* ---------- Daftar mahasiswa ---------- */
H.daftar = {
  peran: ['Admin', 'Kaprodi'], judul: () => jejak(S.saya.peran === 'Admin' ? 'Admin Akademik' : 'Kaprodi', 'Daftar Mahasiswa'), ke: 1, urut: 'nama', arah: 1,
  kerangka: () => `<div class="kepala-hal"><div><h1>Daftar Mahasiswa</h1><p>${S.saya.peran === 'Admin' ? 'Kelola' : 'Lihat'} data mahasiswa pascasarjana dan pantau kelengkapan syarat tesis (T1–T6).</p></div><div class="aksi"><button class="tbl" data-k="ekspor" data-jenis="csv">${ik('unduh')}Ekspor CSV</button><button class="tbl" data-k="ekspor" data-jenis="xlsx">${ik('tabel')}Ekspor Excel</button>${S.saya.peran === 'Admin' ? `<button class="tbl" data-k="impor">${ik('impor')}Impor</button><button class="tbl tbl-utama" data-k="tambahMhs">${ik('tambah')}Tambah Mahasiswa</button>` : ''}</div></div>
    <div class="kartu saring" style="grid-template-columns:minmax(0,1.2fr) repeat(4,minmax(0,1fr))"><div class="cari">${ik('cari', 18)}<input id="dCari" type="search" placeholder="Cari NIM atau Nama" aria-label="Cari NIM atau nama"></div><select id="dStatus" aria-label="Saring status"><option value="">Semua Status</option><optgroup label="Status akhir"><option value="penuh">Memenuhi Syarat</option><option value="tunggu">Menunggu Verifikasi</option><option value="belum">Belum Lengkap</option></optgroup><optgroup label="Status berkas">${[ST.SETUJU, ST.TUNGGU, ST.REVISI, ST.KOSONG].map(s => `<option value="s:${s}">Berkas: ${s}</option>`).join('')}</optgroup></select><select id="dKode" aria-label="Saring syarat"></select><select id="dTahun" aria-label="Saring tahun"></select><select id="dPemb" aria-label="Saring pembimbing"></select></div><div class="kartu tabel-bungkus" id="dTabel"></div>`,
  siap(el) { $('#dCari').oninput = tunda(() => { this.ke = 1; this.gambar(el); }, 120); ['#dStatus', '#dKode', '#dTahun', '#dPemb'].forEach(x => { $(x).onchange = () => { this.ke = 1; this.gambar(el); }; }); },
  masuk(el, p) {
    if (!p.saring) return;
    $('#dCari').value = ''; $('#dStatus').value = p.saring.status || ''; this.pilihan(); $('#dKode').value = p.saring.kode || ''; $('#dTahun').value = ''; $('#dPemb').value = ''; this.ke = 1;
  },
  pilihan() {
    isiPilihan($('#dKode'), [['', 'Semua Syarat']].concat(KODE.map(k => [k, k + ' · ' + namaSyarat(k)])));
    isiPilihan($('#dTahun'), [['', 'Semua Tahun']].concat(tahunAda()));
    isiPilihan($('#dPemb'), [['', 'Semua Pembimbing']].concat(Array.from(new Set(S.mhs.map(m => m.pembimbing).filter(Boolean))).sort((a, b) => a.localeCompare(b)).map(x => [x, x])));
  },
  daftar() {
    const q = $('#dCari').value.trim().toLowerCase(), st = $('#dStatus').value, k = $('#dKode').value, t = $('#dTahun').value, p = $('#dPemb').value, sb = st.startsWith('s:') ? st.slice(2) : '';
    const nilai = { nim: m => m.nim, nama: m => m.nama, pembimbing: m => m.pembimbing, tahun: m => m.tahun, maju: m => jumlahSetuju(m) }[this.urut];
    return S.mhs.filter(m => (!q || (m.nama + ' ' + m.nim).toLowerCase().includes(q)) && (!t || m.tahun === t) && (!p || m.pembimbing === p) && (sb ? (k ? [k] : KODE).some(x => syarat(m, x).status === sb) : (!st || golongan(m) === st) && (!k || syarat(m, k).status !== ST.SETUJU)))
      .sort((a, b) => { const x = nilai(a), y = nilai(b); return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'id', { numeric: true })) * this.arah || a.nama.localeCompare(b.nama); });
  },
  gambar() {
    this.pilihan();
    const a = this.daftar(), h = halaman(a, this.ke), admin = S.saya.peran === 'Admin', k = $('#dKode').value; this.ke = h.k;
    const th = (id, t) => `<th class="${id === 'tahun' ? 'kol-tahun' : ''}" aria-sort="${this.urut === id ? (this.arah > 0 ? 'ascending' : 'descending') : 'none'}"><button class="urut ${this.urut === id ? 'on' : ''}" data-k="urutkan" data-id="${id}">${t}${ik(this.urut === id ? (this.arah > 0 ? 'naik' : 'turun') : 'urut', 12)}</button></th>`;
    $('#dTabel').innerHTML = `<div class="legenda"><span>${k && !$('#dStatus').value.startsWith('s:') ? 'Menampilkan mahasiswa yang ' + k + '-nya belum disetujui' : 'Keterangan Status T1–T6:'}</span><span><i class="titik setuju"></i>Disetujui</span><span><i class="titik tunggu"></i>Menunggu</span><span><i class="titik revisi"></i>Revisi</span><span><i class="titik kosong"></i>Kosong</span></div>` +
      (!h.total ? hampa(S.mhs.length ? 'Tidak ada mahasiswa yang cocok' : 'Belum ada mahasiswa', S.mhs.length ? 'Ubah kata kunci atau saringan.' : admin ? 'Gunakan Tambah Mahasiswa atau Impor untuk memulai.' : 'Admin belum menambahkan data.', 'orang') :
      `<div class="gulir"><table class="jadi-kartu"><thead><tr>${th('nim', 'NIM')}${th('nama', 'Nama')}${th('pembimbing', 'Pembimbing')}${th('tahun', 'Tahun')}${th('maju', 'T1–T6')}<th>Status Akhir</th><th style="text-align:right">Aksi</th></tr></thead><tbody>${h.isi.map(m => `<tr data-k="detail" data-nim="${esc(m.nim)}"><td class="nimk sembunyi">${esc(m.nim)}</td><td><button class="kembali" style="color:inherit;text-align:left" data-k="detail" data-nim="${esc(m.nim)}">${esc(m.nama)}</button></td><td class="redup sembunyi">${esc(m.pembimbing)}</td><td class="redup sembunyi kol-tahun">${esc(m.tahun)}</td><td class="penuh">${titik6(m)}</td><td>${pilAkhir(m)}</td><td class="rapat ujung" style="text-align:right"><span style="display:inline-flex">${`<button class="tbl tbl-ikon" data-k="detail" data-nim="${esc(m.nim)}" aria-label="Lihat ${esc(m.nama)}" title="Lihat">${ik('mata', 18)}</button><button class="tbl tbl-ikon" data-k="ubahMhs" data-nim="${esc(m.nim)}" aria-label="Ubah ${esc(m.nama)}" title="Ubah">${ik('pensil', 17)}</button>`}${admin ? `<button class="tbl tbl-ikon" data-k="hapusMhs" data-nim="${esc(m.nim)}" aria-label="Hapus ${esc(m.nama)}" title="Hapus">${ik('sampah', 17)}</button>` : ''}</span></td></tr>`).join('')}</tbody></table></div>` + kakiTabel(h, 'mahasiswa', 'daftar'));
  }
};

/* ---------- Detail & verifikasi ---------- */
H.detail = {
  peran: ['Admin', 'Kaprodi'], menu: 'daftar', judul: () => jejak('Daftar Mahasiswa', 'Detail & Verifikasi Berkas'),
  kerangka: () => '<div id="tAtas"></div><div class="tab" id="tTab" role="tablist"></div><div class="dua"><section class="kartu lihat"><div class="kepala" id="tKepala"></div><div class="kanvas" id="tKanvas" tabindex="0" aria-label="Pratinjau berkas"></div></section><section class="kartu isi panel" id="tPanel"></section></div>',
  masuk() { this.tampil = null; }, tutup() { const w = $('#tKanvas'); if (w) { w._t = null; w.innerHTML = ''; } this.tampil = null; },
  gambar(el, p) {
    const m = S.peta.get(p.nim);
    if (!m) { S.par = {}; return setTimeout(() => S.hal === 'detail' && buka('daftar', null, true)); }
    if (!p.kode) p.kode = KODE.find(k => syarat(m, k).status === ST.TUNGGU) || KODE.find(k => syarat(m, k).namaFile) || 'T1';
    const k = p.kode, s = itemS(m, k, p.berkas), sy = syarat(m, k), t2 = k === BERTAHAP, kap = S.saya.peran === 'Kaprodi', admin = S.saya.peran === 'Admin', d = `data-nim="${esc(m.nim)}" data-kode="${k}" data-berkas="${esc(s.berkasId)}"`; p.berkas = s.berkasId;
    $('#tAtas').innerHTML = `<button class="kembali" data-k="kembali">${ik('pkiri', 16)}Kembali ke ${p.dari === 'antrean' ? 'Antrean Verifikasi' : 'Daftar Mahasiswa'}</button>
      <div class="judul-mhs"><h1>${esc(m.nama)}</h1><span class="pil nim">${esc(m.nim)}</span><div class="aksi">${m.memenuhi ? pilAkhir(m) : `<span class="pil tunggu"><i class="titik" style="background:currentColor"></i>Belum Lengkap</span>`}<span class="pil kosong">${jumlahSetuju(m)} dari 6 Disetujui</span><button class="tbl tbl-kecil" data-k="ubahMhs" data-nim="${esc(m.nim)}">${ik('pensil', 15)}Ubah</button>${admin ? `<button class="tbl tbl-kecil tbl-tolak" data-k="hapusMhs" data-nim="${esc(m.nim)}">${ik('sampah', 15)}Hapus</button>` : ''}</div></div>
      ${m.memenuhi ? this.surat(m, admin) : ''}
      <div class="kartu isi" style="margin-top:20px"><dl style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">${[['Nama', m.nama], ['NIM', m.nim], ['Email', m.email], ['Pembimbing Tesis', pembimbing(m)], ['Tahun', m.tahun]].concat([['Judul Tesis', m.judulPenelitian], ['Judul Pengabdian', pgbMhs(m.nim).length ? '' : m.judulPengabdian], ['Tempat Pelaksanaan', pgbMhs(m.nim).length ? '' : m.tempat]].filter(x => x[1])).map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1]) || '–'}</dd></div>`).join('')}</dl></div>
      <div style="margin-top:20px">${kartuLain(m)}</div>`;
    const tab = KODE.map(x => `<button role="tab" aria-selected="${x === k}" class="${x === k ? 'aktif' : ''}" data-k="tab" data-kode="${x}" title="${esc(namaSyarat(x))}: ${syarat(m, x).status}"><i class="titik ${KELAS[syarat(m, x).status]}"></i>${x} — ${SINGKAT[x]}</button>`).join('');
    const w = $('#tTab'); if (w._h !== tab) { const g = w.scrollLeft; w.innerHTML = tab; w._h = tab; w.scrollLeft = g; const a = $('.aktif', w); if (a && (a.offsetLeft < g || a.offsetLeft + a.offsetWidth > g + w.clientWidth)) w.scrollLeft = a.offsetLeft - 40; }
    const dokT4 = s.pgb && s.pgb.dok.slice().sort((x, y) => y.waktu - x.waktu)[0], kunci = m.nim + k + (dokT4 ? dokT4.id : s.berkasId || '');
    if (this.tampil !== kunci) { this.tampil = kunci; k === DARI_PGB && !s.berkasId ? this.viewerT4(dokT4) : this.viewer(m, k, s); } // sinkron latar tidak memuat ulang PDF yang sedang dibaca
    if (k === DARI_PGB && !s.berkasId) { this.panelT4(m, k, s, kap); return this.riwayat(m.nim, k); }
    const seri = t2 && (sy.daftar || []).length ? `<div class="daftar-dok">${sy.daftar.map((x, i) => `<button class="${x.berkasId === s.berkasId ? 'aktif' : ''}" data-k="pilihSertif" data-berkas="${esc(x.berkasId)}"><i class="titik ${KELAS[x.status]}"></i><span><b>Sertifikat ${i + 1}</b><small>${esc(x.namaFile)} · ${x.status}</small></span></button>`).join('')}</div>` : '', nS = setujuT2(m), minT2 = Number(S.atur['T2.minimal']) || 0;
    const q = antrean().filter(x => !(x.m.nim === m.nim && x.k === k && x.s.berkasId === s.berkasId)), unggah = `<button class="tbl tbl-penuh" data-k="keUnggah" ${d}>${ik('unggah')}${s.namaFile ? 'Ganti Berkas' : 'Unggahkan Berkas'}</button>`.replace('data-k="keUnggah"', t2 && s.namaFile ? 'data-k="keUnggah" data-ganti="' + esc(s.berkasId) + '"' : 'data-k="keUnggah"');
    $('#tPanel').innerHTML = `<h2>${k} — ${esc(namaSyarat(k))}</h2>${t2 ? `<div class="aksi"><span class="pil ${KELAS[sy.status]}">Syarat ${k}: ${sy.status === ST.SETUJU ? 'Lengkap' : 'Belum lengkap'}</span><span class="redup kecil">${nS}${minT2 ? ' dari ' + minT2 : ''} sertifikat disetujui</span></div>${seri}` : ''}<div class="aksi"><span class="pil ${KELAS[s.status]}"><i class="titik" style="background:currentColor"></i>${s.status}</span>${s.unggah ? `<span class="redup kecil">Diunggah ${tgl(s.unggah, 'wib')}</span>` : ''}</div>
      <div class="cek">${ik('info')}<div><b>Checklist Verifikasi</b>Periksa: ${esc(S.atur[k + '.periksa'])}</div></div>
      ${s.status === ST.REVISI ? `<div class="catatan"><b>Catatan Kaprodi:</b> ${esc(s.catatan)}</div>` : ''}
      ${s.verifikasi && s.pemeriksa ? `<p class="redup kecil">${s.status} oleh ${esc(s.pemeriksa)}, ${tgl(s.verifikasi, 'wib')}</p>` : ''}
      ${s.proses ? `<p class="aksi redup"><span class="putar mini"></span>${esc(s.proses)}</p>` : kap && s.status === ST.TUNGGU ? `<button class="tbl tbl-setuju tbl-penuh" data-k="setujui" ${d}>${ik('cek')}${t2 ? 'Setujui Sertifikat Ini' : 'Setujui'}</button>${t2 && !sy.lengkap && !(minT2 && nS + 1 >= minT2) ? `<button class="tbl tbl-penuh" data-k="setujui" data-lengkap="1" ${d}>Setujui dan Nyatakan ${k} Lengkap</button>` : ''}<button class="tbl tbl-tolak tbl-penuh" data-k="tolak" ${d}>${ik('silang')}Tolak</button>` : ''}
      ${t2 && kap && nS && !s.proses && s.status !== ST.TUNGGU ? (sy.lengkap ? `<button class="tbl tbl-polos tbl-penuh" data-k="lengkapT2" ${d}>Buka lagi syarat ${k}</button>` : sy.status !== ST.SETUJU ? `<button class="tbl tbl-setuju tbl-penuh" data-k="lengkapT2" data-lengkap="1" ${d}>${ik('cek')}Nyatakan ${k} Lengkap</button>` : '') : ''}
      ${!s.proses && s.status !== ST.TUNGGU && q.length && kap ? `<button class="tbl tbl-utama tbl-penuh" data-k="periksa" data-nim="${esc(q[0].m.nim)}" data-kode="${q[0].k}" data-berkas="${esc(q[0].s.berkasId)}">Periksa berkas berikutnya (${q.length})${ik('pkanan', 16)}</button>` : ''}
      ${!s.proses && kap && (s.status === ST.SETUJU || s.status === ST.REVISI) ? `<button class="tbl tbl-polos tbl-penuh" data-k="koreksi" ${d}>Ubah keputusan</button>` : ''}
      ${!s.proses && s.status !== ST.SETUJU && !(kap && s.status === ST.TUNGGU) ? unggah : ''}
      ${t2 && admin && s.namaFile ? `<button class="tbl tbl-penuh" data-k="keUnggah" data-nim="${esc(m.nim)}" data-kode="${k}">${ik('tambah')}Tambah Sertifikat</button>` : ''}
      ${admin && s.status === ST.TUNGGU ? '<p class="redup kecil">Menyetujui atau menolak berkas hanya bisa dilakukan Kaprodi.</p>' : ''}
      <hr><h3 style="font-size:14px">Riwayat Aktivitas Berkas</h3><div id="tRiwayat"></div>`;
    this.riwayat(m.nim, k);
    if (kap && q.length) { clearTimeout(this.t); this.t = setTimeout(() => S.hal === 'detail' && siapkanBerkas(q[0].m.nim, q[0].k, q[0].s.berkasId), 1200); }
  },
  viewerT4(x) {
    if (!x) { $('#tKepala').innerHTML = `${ik('berkas')}<span class="redup">Belum ada berkas</span>`; const w = $('#tKanvas'); w._t = null; w.innerHTML = `<div class="tengah">${ik('tangan', 36)}<span>Berkas pengabdian mahasiswa tampil di sini setelah diajukan.</span></div>`; return; }
    $('#tKepala').innerHTML = `${ik('berkas', 20, 'pdf')}<span class="nm" title="${esc(x.nama)}">${esc(x.jenis)}: ${esc(x.nama)}</span><button class="tbl tbl-ikon kanan" data-k="unduhDok" data-id="${esc(x.id)}" aria-label="Unduh berkas" title="Unduh">${ik('unduh', 18)}</button>`; tampilkanPdf($('#tKanvas'), ambilDok(x.id));
  },
  panelT4(m, k, s, kap) {
    const p = s.pgb;
    $('#tPanel').innerHTML = `<h2>${k} — ${esc(namaSyarat(k))}</h2><div class="aksi">${p ? pilPgb(p.status) : '<span class="pil kosong">Belum diajukan</span>'}</div><div class="cek">${ik('info')}<div><b>Terisi Otomatis</b>Syarat ini terpenuhi begitu pengabdian mahasiswa berstatus Selesai. Tidak ada berkas yang diunggah di sini.</div></div>
      ${p ? `<dl style="gap:12px"><div><dt>Kegiatan</dt><dd>${esc(p.judul)}</dd></div><div><dt>Nomor</dt><dd>${esc(p.id)}</dd></div></dl><button class="tbl ${kap && s.status === ST.TUNGGU ? 'tbl-utama' : ''} tbl-penuh" data-k="bukaPgb" data-id="${esc(p.id)}" data-dari="detail">${kap && s.status === ST.TUNGGU ? 'Periksa ' + tahapPgb(p) : 'Buka Pengabdian'}${ik('pkanan', 16)}</button>` : ''}<hr><h3 style="font-size:14px">Riwayat Aktivitas Berkas</h3><div id="tRiwayat"></div>`;
  },
  viewer(m, k, s) {
    if (!s.berkasId) { $('#tKepala').innerHTML = `${ik('berkas')}<span class="redup">Belum ada berkas</span>`; const w = $('#tKanvas'); w._t = null; w.innerHTML = `<div class="tengah">${ik('berkas', 36)}<span>Mahasiswa belum mengunggah bukti ${k}.</span></div>`; return; }
    $('#tKepala').innerHTML = `${ik('berkas', 20, 'pdf')}<span class="nm" title="${esc(s.namaFile)}">${esc(s.namaFile)}</span><span class="redup kecil rapat md-sembunyi">(${ukuran(s.ukuran)})</span><span class="kanan aksi" style="flex-wrap:nowrap;gap:0"><a class="tbl tbl-tautan tbl-kecil" id="tTab2" target="_blank" rel="noopener"  aria-label="Buka di tab baru" hidden><span class="md-sembunyi">Buka di tab baru</span>${ik('keluarTab', 14)}</a><button class="tbl tbl-ikon" data-k="unduhBerkas" aria-label="Unduh berkas" title="Unduh">${ik('unduh', 18)}</button></span>`;
    const j = ambilBerkas(m.nim, k, false, s.berkasId); tampilkanPdf($('#tKanvas'), j);
    const id = this.tampil; j.then(o => { const a = $('#tTab2'); if (a && this.tampil === id) { a.href = o.url; a.hidden = false; } }, () => {});
  },
  surat(m, admin) {
    const e = m.statusEmail, judul = e === TUNGGU_JUDUL, proses = !judul && (!e || e === 'Diproses'), n = `data-nim="${esc(m.nim)}" data-id="${esc(m.nim)}"`;
    return `<div class="pita ${e === 'Gagal' || judul ? 'awas' : 'sukses'}" style="margin-top:20px">${proses ? '<span class="putar mini"></span>' : ik(e === 'Gagal' || judul ? 'awas' : 'surat')}<div><b>${judul ? 'Surat Kesiapan Sidang menunggu data tesis' : e === 'Terkirim' ? 'Surat Kesiapan Sidang terkirim ke ' + esc(m.email) : e === 'Gagal' ? 'Email Surat Kesiapan Sidang belum terkirim' : 'Surat Kesiapan Sidang sedang dibuat dan dikirim'}</b><br><span class="kecil">${judul ? 'Lengkapi judul dan kedua pembimbing tesis, lalu surat terbit otomatis.' : e === 'Terkirim' ? tgl(m.emailPada, 'wib') : e === 'Gagal' ? 'Alasannya ada di Log Aktivitas.' : 'Biasanya selesai dalam beberapa detik.'}${m.nomorSurat ? ' · Nomor ' + esc(m.nomorSurat) : ''}</span></div>${judul ? `<button class="tbl tbl-kecil" data-k="ubahMhs" ${n}>Lengkapi</button>` : ''}${e === 'Gagal' && admin ? `<button class="tbl tbl-kecil" data-k="kirimUlang" data-jenis="ujian" ${n}>Kirim Ulang</button>` : ''}${proses || judul ? '' : `<button class="tbl tbl-kecil" data-k="cetak" data-jenis="ujian" ${n}>${ik('unduh', 15)}Cetak Surat</button><button class="tbl tbl-kecil tbl-polos" style="color:inherit" data-k="cetakBaru" data-jenis="ujian" ${n}>Buat Ulang</button>`}</div>`;
  },
  riwayat(nim, k) {
    const w = $('#tRiwayat'), r = S.riwayat[nim]; if (!w) return;
    if (!r) {
      w.innerHTML = '<div class="tulang"></div><div class="tulang" style="width:70%"></div>';
      S.riwayat[nim] = 'muat'; panggil('mhs.riwayat', { nim }, { latar: true }).then(a => { S.riwayat[nim] = a; }, () => { S.riwayat[nim] = []; }).finally(() => { if (S.hal === 'detail' && S.par.nim === nim) this.riwayat(nim, S.par.kode); });
      return;
    }
    if (r === 'muat') { w.innerHTML = '<div class="tulang"></div><div class="tulang" style="width:70%"></div>'; return; }
    const a = r.filter(l => l.kode === k), W = { Setujui: 'setuju', Tolak: 'revisi', Unggah: 'tunggu' };
    w.innerHTML = a.length ? `<ul class="riwayat">${a.map(l => `<li><i class="titik ${W[l.aksi] || ''}"></i><b style="font-weight:500">${esc(l.pelaku)}</b> <span class="redup">${esc(l.ket.charAt(0).toLowerCase() + l.ket.slice(1))}</span><small>${tgl(l.waktu, 'wib')}</small></li>`).join('')}</ul>` : '<p class="redup kecil">Belum ada aktivitas pada syarat ini.</p>';
  }
};
function tambahRiwayat(nim, l) { if (Array.isArray(S.riwayat[nim])) S.riwayat[nim].unshift(Object.assign({ waktu: Date.now(), pelaku: S.saya.nama }, l)); }

function setujui(nim, kode, berkasId, lengkap) {
  const id = itemS(S.peta.get(nim), kode, berkasId).berkasId;
  optimis({
    nim, aksi: 'syarat.putuskan', data: { nim, kode, berkasId: id, keputusan: 'setuju', lengkap: !!lengkap },
    ubah: () => { tambahRiwayat(nim, { kode, aksi: 'Setujui', ket: 'Menyetujui berkas ' + kode + '.' }); return batalRiwayat(nim, gantiSyarat(nim, kode, { status: ST.SETUJU, catatan: '', verifikasi: Date.now(), pemeriksa: S.saya.nama, ...(lengkap ? { lengkap: true } : {}) }, id)); },
    berhasil: r => { if (r.perluSurat) terbitkan(nim, 'ujian'); }
  });
  roti((kode === BERTAHAP ? 'Sertifikat ' : '') + kode + ' milik ' + S.peta.get(nim).nama + ' disetujui.');
}
const batalRiwayat = (nim, fn) => () => { fn(); delete S.riwayat[nim]; };
async function terbitkan(kunci, jenis, aksi) { // berjalan di latar; bila tab ditutup, pemicu terjadwal di server melanjutkan
  try {
    const r = await panggil(aksi || 'surat.terbitkan', { kunci, jenis }, { latar: true });
    terapkan(r); if (jenis === 'ujian') delete S.riwayat[kunci]; gambarUlang();
    const J = SURAT[jenis], o = J.cari(kunci); if (!o) return;
    const st = o.statusEmail, m = S.peta.get(o.nim) || o;
    if (st === 'Terkirim') roti(J.nama(o) + ' ' + m.nama + ' terkirim ke ' + m.email + '.');
    else if (st === TUNGGU_JUDUL) roti('Judul atau pembimbing tesis ' + m.nama + ' belum lengkap. Surat terbit otomatis setelah dilengkapi.', 'info');
    else if (st === 'Gagal') roti('Surat ' + m.nama + ' belum terkirim. Rinciannya ada di Log Aktivitas.', 'galat');
    if (S.perluSinkron) sinkron();
  } catch (e) { if (e.kode !== 'SESI') { roti(e.pesan, 'galat'); sinkron(true); } }
}
function bukaTolak(nim, kode, berkasId) {
  const m = S.peta.get(nim), s = itemS(m, kode, berkasId), id = s.berkasId;
  modal('Tolak Berkas', `<form><p class="redup">Berikan catatan alasan penolakan untuk berkas <b style="color:var(--teks);font-weight:500">${kode} — ${esc(SINGKAT[kode])}</b> milik <b style="color:var(--teks);font-weight:500">${esc(m.nama)} (${esc(nim)})</b> agar mahasiswa dapat melakukan revisi.</p>
    <label class="ruas"><span>Catatan Penolakan / Revisi <em>*</em></span><textarea name="catatan" autofocus maxlength="1000" placeholder="Contoh: Bukti LoA belum mencantumkan peringkat Sinta 1–4. Mohon unggah tangkapan layar Sinta."></textarea></label>${kakiModal('Konfirmasi Tolak', 'tbl-bahaya')}</form>`, {
    kirim(f, d) {
      const c = d.catatan.trim(); if (!c) { $('textarea', f).classList.add('salah'); return salahForm(f, 'Catatan wajib diisi supaya mahasiswa tahu apa yang harus diperbaiki.'); }
      dlg.close();
      optimis({ nim, aksi: 'syarat.putuskan', data: { nim, kode, berkasId: id, keputusan: 'tolak', catatan: c },
        ubah: () => { tambahRiwayat(nim, { kode, aksi: 'Tolak', ket: 'Menolak berkas ' + kode + ': ' + c }); return batalRiwayat(nim, gantiSyarat(nim, kode, { status: ST.REVISI, catatan: c, verifikasi: Date.now(), pemeriksa: S.saya.nama }, id)); },
        gagal: e => { roti(e.pesan, 'galat', e.kode === 'KONFLIK' ? null : { label: 'Tulis lagi', fn: () => { bukaTolak(nim, kode, id); $('textarea', dlg).value = c; } }); } });
      roti(kode + ' dikembalikan ke mahasiswa untuk direvisi.', 'info');
    }
  });
}
function bukaKoreksi(nim, kode, berkasId) {
  const m = S.peta.get(nim), s = itemS(m, kode, berkasId);
  modal('Ubah Keputusan ' + kode, `<form>${m.statusEmail === 'Terkirim' ? `<div class="pita awas">${ik('awas')}<div>Surat Kesiapan Sidang sudah terkirim ke mahasiswa. Mengubah keputusan tidak menarik surat itu.</div></div>` : ''}<p class="redup">Status saat ini: <b style="color:var(--teks)">${s.status}</b>. Perubahan dicatat di log.</p>
    <label class="ruas"><span>Status baru</span><select name="status">${opsi([ST.TUNGGU, ST.REVISI, ST.SETUJU].filter(x => x !== s.status).map(x => [x, x]))}</select></label><label class="ruas"><span>Alasan perubahan <em>*</em></span><textarea name="catatan" maxlength="1000"></textarea><small>Bila statusnya Perlu revisi, alasan ini terbaca oleh mahasiswa.</small></label>${kakiModal('Simpan Perubahan')}</form>`, {
    kirim(f, d) {
      if (!d.catatan.trim()) return salahForm(f, 'Alasan wajib diisi.');
      dlg.close();
      optimis({ nim, aksi: 'syarat.ubahStatus', data: { nim, kode, berkasId: s.berkasId, status: d.status, catatan: d.catatan }, berhasil: r => { delete S.riwayat[nim]; roti('Status ' + kode + ' diperbarui.'); if (r.perluSurat) terbitkan(nim, 'ujian'); },
        ubah: () => gantiSyarat(nim, kode, { status: d.status, catatan: d.status === ST.REVISI ? d.catatan.trim() : '', verifikasi: d.status === ST.TUNGGU ? 0 : Date.now(), pemeriksa: d.status === ST.TUNGGU ? '' : S.saya.nama }, s.berkasId) });
    }
  });
}

/* ---------- Form tambah / ubah mahasiswa ---------- */
H.form = {
  peran: ['Admin', 'Kaprodi'], menu: 'daftar', judul: p => jejak('Daftar Mahasiswa', p.nim ? 'Ubah Data' : 'Tambah Mahasiswa'),
  masuk(el) { el.innerHTML = ''; },
  gambar(el, p) {
    if (el.firstChild) return; // jangan menghapus isian yang sedang diketik
    const m = p.nim ? S.peta.get(p.nim) : null, v = m || { tahun: new Date().getFullYear() };
    if (!m && S.saya.peran !== 'Admin') return setTimeout(() => buka('daftar', null, true));
    const r = (n, l, ph, o) => `<label class="ruas ${(o || {}).lebar ? 'lebar' : ''}"><span>${l}${(o || {}).opsional ? '' : ' <em>*</em>'}</span><input name="${n}" value="${esc(v[n])}" placeholder="${esc(ph || '')}" ${(o || {}).atr || ''}>${(o || {}).ket ? `<small>${o.ket}</small>` : ''}</label>`;
    el.innerHTML = `<div><button class="kembali" data-k="kembali">${ik('pkiri', 16)}Kembali</button><h1 style="font-size:28px;line-height:36px;font-weight:700;margin-top:8px">${m ? 'Ubah Data Mahasiswa' : 'Tambah Mahasiswa'}</h1></div>
      <form id="fMhs" novalidate><div class="kartu isi" style="padding:32px"><h2 class="bagian">Data Mahasiswa</h2><div class="grid2">${r('nim', 'NIM', 'Contoh: S200240012', { atr: m ? 'readonly style="background:var(--kosong-l)"' : 'autocapitalize="characters"' })}${r('nama', 'Nama', 'Masukkan nama lengkap mahasiswa')}${r('email', 'Email', 'Contoh: nama@gmail.com', { atr: 'type="email"', ket: 'Boleh Gmail biasa. Dipakai untuk masuk dengan Google dan menerima surat.' })}${r('pembimbing', 'Pembimbing Tesis 1', 'Nama lengkap dan gelar', { atr: 'list="lPemb"' })}${r('tahun', 'Tahun', '2026', { atr: 'inputmode="numeric" maxlength="4"' })}${r('pembimbing2', 'Pembimbing Tesis 2', 'Nama lengkap dan gelar', { atr: 'list="lPemb"', opsional: 1 })}</div>
      <datalist id="lPemb">${Array.from(new Set(S.mhs.flatMap(x => [x.pembimbing, x.pembimbing2]).filter(Boolean))).map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      ${m ? `<h2 class="bagian" style="margin-top:32px">Tesis & Pengabdian</h2><div class="grid2">${r('judulPenelitian', 'Judul Tesis', '', { opsional: 1, lebar: 1 })}${r('judulPengabdian', 'Judul Pengabdian', '', { opsional: 1, lebar: 1 })}${r('tempat', 'Tempat Pelaksanaan', '', { opsional: 1, lebar: 1 })}</div>` :
      `<h2 class="bagian" style="margin-top:32px">Akun Mahasiswa</h2><div class="grid2" style="align-items:center"><div class="ruas"><label for="sandiAwal" style="font-weight:500">Sandi Awal</label><span class="sandi" style="margin-top:6px"><input id="sandiAwal" name="sandi" type="password" autocomplete="new-password" placeholder="Minimal 8 karakter"><button type="button" class="tbl tbl-ikon" data-k="lihatSandi" aria-label="Tampilkan sandi">${ik('mata')}</button></span><small>Kosongkan untuk dibuatkan sandi acak.</small></div><label class="saklar"><input type="checkbox" name="aktif" checked><i></i>Akun aktif</label></div>`}</div>
      <div class="kaki-tetap"><button type="button" class="tbl tbl-polos" data-k="kembali">Batal</button><button class="tbl tbl-utama">Simpan</button></div></form>`;
    $('#fMhs').addEventListener('submit', e => { e.preventDefault(); this.simpan(e.target, m); });
  },
  simpan(f, m) {
    const d = Object.fromEntries(new FormData(f)); Object.keys(d).forEach(k => { d[k] = d[k].trim(); });
    $$('.pesan-salah', f).forEach(x => x.remove()); $$('.salah', f).forEach(x => x.classList.remove('salah'));
    const g = []; const cek = (n, ok, p) => { if (!ok) { const i = f.elements[n]; i.classList.add('salah'); const e = document.createElement('p'); e.className = 'pesan-salah'; e.textContent = p; (i.closest('.sandi') || i).after(e); g.push(i); } };
    d.nim = d.nim.toUpperCase();
    cek('nim', /^[A-Z0-9][A-Z0-9.\-]{3,19}$/.test(d.nim), 'Isi NIM 4–20 huruf atau angka tanpa spasi.'); if (!m && S.peta.has(d.nim)) cek('nim', false, 'NIM ini sudah terdaftar.');
    cek('nama', d.nama, 'Nama wajib diisi.'); cek('email', /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(d.email), 'Alamat email belum benar.'); cek('pembimbing', d.pembimbing, 'Nama pembimbing wajib diisi.'); cek('tahun', /^20\d\d$/.test(d.tahun), 'Isi tahun empat angka.');
    if (!m && d.sandi) cek('sandi', d.sandi.length >= 8, 'Sandi minimal 8 karakter.');
    if (g.length) return g[0].focus();
    if (m) {
      const lama = Object.assign({}, m), baru = Object.assign({}, d); delete baru.nim;
      optimis({ nim: m.nim, aksi: 'mhs.ubah', data: d, ubah: () => { Object.assign(S.peta.get(m.nim), baru); buka('detail', { nim: m.nim }); return () => { const x = S.peta.get(m.nim); if (x) Object.keys(baru).forEach(k => { x[k] = lama[k]; }); }; }, berhasil: x => { roti('Data ' + d.nama + ' tersimpan.'); if (x.perluSurat) terbitkan(m.nim, 'ujian'); } });
    } else {
      const sandi = d.sandi || sandiAcak(), aktif = f.elements.aktif.checked, data = Object.assign({}, d, { sandi, aktif });
      optimis({ nim: d.nim, aksi: 'mhs.tambah', data, ulang: 0,
        ubah: () => { pasangMhs({ nim: d.nim, nama: d.nama, email: d.email, pembimbing: d.pembimbing, pembimbing2: d.pembimbing2, tahun: d.tahun, judulPenelitian: '', judulPengabdian: '', tempat: '', memenuhi: false, statusEmail: '', syarat: {} }); S.akun[d.nim] = aktif; buka('daftar'); return () => { S.mhs = S.mhs.filter(x => x.nim !== d.nim); S.peta.delete(d.nim); delete S.akun[d.nim]; }; },
        berhasil: () => { modalSandi('Mahasiswa Ditambahkan', d.nama, d.nim, sandi); },
        gagal: e => { roti('Mahasiswa belum tersimpan. ' + e.pesan, 'galat', { label: 'Perbaiki', fn: () => { buka('form'); const g2 = $('#fMhs'); Object.keys(d).forEach(k => { if (g2.elements[k]) g2.elements[k].value = d[k]; }); } }); } });
    }
  }
};
function modalSandi(judul, nama, nim, sandi, menunggu) {
  modal(judul, `<p class="redup">Sandi untuk <b style="color:var(--teks)">${esc(nama)} (${esc(nim)})</b>. Salin sekarang dan berikan kepada orangnya. Sandi ini tidak bisa dilihat lagi setelah jendela ditutup.</p><div class="kopi"><code>${esc(sandi)}</code><button class="tbl tbl-kecil" data-k="salin" data-teks="${esc(sandi)}">${ik('salin', 16)}Salin</button></div><div class="modal-kaki"><button class="tbl tbl-utama" data-k="tutupModal">Selesai</button></div>`);
  dlg.dataset.kunci = '1';
}
function bukaImpor() {
  modal('Impor Mahasiswa', `<form><p class="redup">Salin tabel dari Excel atau Google Sheets, lalu tempel di bawah. Urutan kolom: <b>NIM, Nama, Email, Pembimbing 1, Tahun, Pembimbing 2</b>. Kolom Pembimbing 2 boleh dikosongkan. Sandi awal dibuat otomatis untuk setiap mahasiswa.</p>
    <label class="ruas"><span>Data mahasiswa</span><textarea name="teks" autofocus rows="8" style="font-family:ui-monospace,Consolas,monospace;font-size:13px;white-space:pre;overflow:auto" placeholder="S200260001	Aulia Rahmawati	aulia@gmail.com	Dr. Ahmad, M.Ag.	2026	Dr. Budi, M.Pd."></textarea></label><div id="imporCek" aria-live="polite"></div>${kakiModal('Impor')}</form>`, { lebar: true, kirim: f => jalankanImpor(f) });
  const t = $('textarea', dlg), btn = $('.modal-kaki .tbl-utama', dlg); btn.disabled = true;
  t.oninput = tunda(() => { if (!$('#imporCek')) return; const r = uraiImpor(t.value), ok = r.filter(x => !x.galat); $('#imporCek').innerHTML = r.length ? `<p><b>${ok.length}</b> baris siap diimpor${r.length - ok.length ? `, <b style="color:var(--revisi-t)">${r.length - ok.length}</b> bermasalah dan akan dilewati:` : '.'}</p>` + (r.length - ok.length ? `<ul class="pesan-salah" style="max-height:110px;overflow:auto">${r.filter(x => x.galat).slice(0, 30).map(x => `<li>Baris ${x.no}: ${esc(x.galat)}</li>`).join('')}</ul>` : '') : ''; btn.disabled = !ok.length; btn.textContent = ok.length ? 'Impor ' + ok.length + ' Mahasiswa' : 'Impor'; }, 150);
}
function uraiImpor(teks) {
  const ada = new Set(), th = String(new Date().getFullYear());
  return teks.split(/\r?\n/).map((b, i) => ({ b, no: i + 1 })).filter(x => x.b.trim() && !/^\s*"?nim\b/i.test(x.b)).map(({ b, no }) => {
    const c = (b.includes('\t') ? b.split('\t') : b.includes(';') ? b.split(';') : (b.match(/("([^"]|"")*"|[^,]*)(,|$)/g) || []).map(x => x.replace(/,$/, ''))).map(x => x.trim().replace(/^"([\s\S]*)"$/, '$1').replace(/""/g, '"').trim());
    const d = { no, nim: (c[0] || '').toUpperCase(), nama: c[1] || '', email: (c[2] || '').toLowerCase(), pembimbing: c[3] || '', tahun: c[4] || th, pembimbing2: c[5] || '' };
    d.galat = !/^[A-Z0-9][A-Z0-9.\-]{3,19}$/.test(d.nim) ? 'NIM "' + d.nim + '" tidak valid' : S.peta.has(d.nim) ? d.nim + ' sudah terdaftar' : ada.has(d.nim) ? d.nim + ' tertulis dua kali' : !d.nama ? 'nama kosong' : !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(d.email) ? 'email "' + d.email + '" tidak valid' : !d.pembimbing ? 'nama pembimbing kosong' : !/^20\d\d$/.test(d.tahun) ? 'tahun "' + d.tahun + '" tidak valid' : '';
    ada.add(d.nim); return d;
  });
}
async function jalankanImpor(f) {
  const a = uraiImpor(f.elements.teks.value).filter(x => !x.galat).map(x => Object.assign(x, { sandi: sandiAcak() })), berhasil = [], gagal = [];
  dlg.dataset.kunci = '1';
  $('.modal-isi', dlg).innerHTML = '<h2 id="modalJudul">Mengimpor…</h2><p class="redup" id="iTeks" style="margin:8px 0 16px"></p><div class="maju"><i id="iMaju" style="transform:scaleX(0)"></i></div>';
  for (let i = 0; i < a.length; i += 20) {
    const g = a.slice(i, i + 20); $('#iTeks').textContent = `${i} dari ${a.length} mahasiswa. Jangan tutup halaman ini.`;
    try { const r = await panggil('mhs.impor', { baris: g }, { ulang: 0 }); r.daftar.forEach(m => { pasangMhs(m); S.akun[m.nim] = true; }); terapkan(r); r.hasil.forEach(h => { const x = g.find(y => y.nim === h.nim); (h.ok ? berhasil : gagal).push(Object.assign({}, x, { pesan: h.pesan })); }); }
    catch (e) { g.forEach(x => gagal.push(Object.assign({}, x, { pesan: e.pesan }))); if (e.kode === 'SESI') return; S.perluSinkron = true; }
    $('#iMaju').style.transform = `scaleX(${Math.min(1, (i + 20) / a.length)})`;
  }
  gambarUlang(); if (S.perluSinkron) sinkron(true);
  S.sandiImpor = berhasil.map(x => [x.nim, x.nama, x.email, x.sandi]);
  $('.modal-isi', dlg).innerHTML = `<div class="tumpuk2"><h2 id="modalJudul">Impor Selesai</h2><p><b>${berhasil.length}</b> mahasiswa berhasil ditambahkan${gagal.length ? `, <b>${gagal.length}</b> gagal` : ''}.</p>${gagal.length ? `<ul class="pesan-salah" style="max-height:140px;overflow:auto">${gagal.map(x => `<li>${esc(x.nim)}: ${esc(x.pesan)}</li>`).join('')}</ul>` : ''}${berhasil.length ? `<div class="pita awas">${ik('kunci')}<div>Unduh daftar sandi awal sekarang. Setelah jendela ini ditutup, sandi tidak bisa dilihat lagi.</div></div>` : ''}<div class="modal-kaki"><button class="tbl ${berhasil.length ? 'tbl-polos' : 'tbl-utama'}" data-k="tutupModal">Tutup</button>${berhasil.length ? `<button class="tbl tbl-utama" data-k="unduhSandi">${ik('unduh')}Unduh Daftar Sandi</button>` : ''}</div></div>`;
}

/* ---------- Kelola pengguna ---------- */
H.pengguna = {
  peran: ['Admin'], judul: 'Kelola Pengguna', tab: 'staf', ke: 1,
  kerangka: () => `<div class="kepala-hal"><div><h1>Kelola Pengguna</h1><p>Atur akses akun Admin, Kaprodi, dosen pembimbing, dan mahasiswa.</p></div><button class="tbl tbl-utama" id="uTambah"></button></div><div class="tab" id="uTab" role="tablist"></div><div class="kartu tabel-bungkus"><div class="isi aksi" style="padding:16px 24px"><div class="cari" style="flex:1 1 260px;max-width:320px">${ik('cari', 18)}<input id="uCari" type="search"></div><span class="kanan redup" id="uJumlah"></span></div><div id="uTabel"></div></div>`,
  siap(el) { $('#uCari').oninput = tunda(() => { this.ke = 1; this.gambar(el); }, 120); },
  gambar() {
    const staf = this.tab === 'staf', q = $('#uCari').value.trim().toLowerCase();
    $('#uTab').innerHTML = [['staf', 'Staf & Dosen'], ['mhs', 'Mahasiswa']].map(([i, t]) => `<button role="tab" aria-selected="${this.tab === i}" class="${this.tab === i ? 'aktif' : ''}" data-k="tabPengguna" data-tab="${i}">${t}</button>`).join('');
    $('#uCari').placeholder = staf ? 'Cari email, nama, atau peran…' : 'Cari NIM atau nama mahasiswa…'; $('#uCari').setAttribute('aria-label', $('#uCari').placeholder);
    const b = $('#uTambah'); b.dataset.k = staf ? 'formStaf' : 'tambahMhs'; b.innerHTML = ik('tambah') + (staf ? 'Tambah Staf' : 'Tambah Mahasiswa');
    if (staf) {
      const a = S.staf.filter(u => !q || (u.id + ' ' + u.nama + ' ' + u.peran).toLowerCase().includes(q));
      $('#uJumlah').innerHTML = `Menampilkan <b style="color:var(--teks)">${a.length}</b> akun staf terdaftar`;
      $('#uTabel').innerHTML = a.length ? `<div class="gulir"><table class="jadi-kartu"><thead><tr><th>Email</th><th>Peran</th><th>Status</th><th style="text-align:right">Aksi</th></tr></thead><tbody>${a.map(u => { const d = `data-id="${esc(u.id)}" data-peran="${u.peran}"`, diri = u.id === S.saya.id && u.peran === S.saya.peran; return `<tr><td class="baca">${esc(u.id)}<span class="sub">${esc(u.nama)}${diri ? ' (Anda)' : ''}</span></td><td class="ujung"><span class="pil ${({ Admin: 'ungu', Kaprodi: 'jingga' })[u.peran] || 'kosong'}">${u.peran}</span></td><td><label class="saklar"><input type="checkbox" data-u="statusStaf" ${d} ${u.aktif ? 'checked' : ''} ${diri ? 'disabled' : ''} aria-label="Status akun ${esc(u.id)}"><i></i>${u.aktif ? 'Aktif' : '<span class="redup">Nonaktif</span>'}</label></td><td class="ujung rapat" style="text-align:right"><span style="display:inline-flex"><button class="tbl tbl-ikon" data-k="formStaf" ${d} aria-label="Ubah ${esc(u.id)}" title="Ubah">${ik('pensil', 18)}</button><button class="tbl tbl-ikon" data-k="${u.id === S.saya.id ? 'ubahSandi' : 'resetStaf'}" ${d} aria-label="${u.id === S.saya.id ? 'Ubah sandi Anda' : 'Reset sandi ' + esc(u.id)}" title="${u.id === S.saya.id ? 'Ubah sandi' : 'Reset sandi'}">${ik('kunci', 18)}</button><button class="tbl tbl-ikon" data-k="hapusStaf" ${d} ${diri ? 'disabled' : ''} aria-label="Hapus ${esc(u.id)}">${ik('sampah', 18)}</button></span></td></tr>`; }).join('')}</tbody></table></div>` : hampa('Tidak ada akun yang cocok', 'Ubah kata kunci pencarian.');
    } else {
      const h = halaman(S.mhs.filter(m => !q || (m.nim + ' ' + m.nama).toLowerCase().includes(q)).sort((x, y) => x.nim.localeCompare(y.nim)), this.ke); this.ke = h.k;
      $('#uJumlah').innerHTML = `<b style="color:var(--teks)">${angka(h.total)}</b> akun mahasiswa`;
      $('#uTabel').innerHTML = h.total ? `<div class="gulir"><table class="jadi-kartu"><thead><tr><th>NIM</th><th>Nama</th><th>Status Akun</th><th style="text-align:right">Aksi</th></tr></thead><tbody>${h.isi.map(m => { const on = S.akun[m.nim] !== false; return `<tr><td class="nimk">${esc(m.nim)}</td><td class="penuh">${esc(m.nama)}</td><td><span class="pil ${on ? 'setuju' : 'kosong'}">${on ? 'Aktif' : 'Nonaktif'}</span></td><td class="ujung rapat" style="text-align:right"><button class="tbl tbl-kecil" data-k="resetSandi" data-nim="${esc(m.nim)}">Reset Sandi</button> <button class="tbl tbl-kecil tbl-polos" style="min-width:108px" data-k="statusAkun" data-nim="${esc(m.nim)}">${on ? 'Nonaktifkan' : 'Aktifkan'}</button></td></tr>`; }).join('')}</tbody></table></div>` + kakiTabel(h, 'akun', 'pengguna') : hampa('Tidak ada akun yang cocok', 'Ubah kata kunci pencarian.');
    }
  }
};
function formStaf(u) {
  modal(u ? 'Ubah Akun Staf' : 'Tambah Staf', `<form novalidate><label class="ruas"><span>Nama <em>*</em></span><input name="nama" autofocus value="${esc(u && u.nama)}" placeholder="Nama lengkap dan gelar"></label><label class="ruas"><span>Email <em>*</em></span><input name="email" type="email" value="${esc(u && u.id)}" placeholder="nama@ums.ac.id atau nama@gmail.com"><small>Dipakai untuk masuk dengan sandi atau dengan Google.</small></label><label class="ruas"><span>Peran</span><select name="peran">${opsi([['Admin', 'Admin: mengelola data dan akun'], ['Kaprodi', 'Kaprodi: memverifikasi berkas'], ['Dosen', 'Dosen: hanya melihat pengabdian']], u ? u.peran : 'Admin')}</select></label>${u ? '' : `<label class="ruas"><span>Sandi awal</span><input name="sandi" autocomplete="off" placeholder="Minimal 8 karakter"><small>Kosongkan untuk dibuatkan sandi acak.</small></label>`}${kakiModal('Simpan')}</form>`, {
    kirim(f, d) {
      d.email = d.email.trim().toLowerCase(); d.nama = d.nama.trim();
      if (!d.nama) return salahForm(f, 'Nama wajib diisi.'); if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(d.email)) return salahForm(f, 'Alamat email belum benar.');
      if (S.staf.some(x => x !== u && x.id === d.email && x.peran === d.peran)) return salahForm(f, 'Email ini sudah terdaftar sebagai ' + d.peran + '.');
      if (!u && d.sandi && d.sandi.length < 8) return salahForm(f, 'Sandi minimal 8 karakter.');
      const punya = !u && S.staf.some(x => x.id === d.email); if (!u && !d.sandi) d.sandi = sandiAcak();
      dlg.close(); const lama = u && Object.assign({}, u);
      optimis({ aksi: 'staf.simpan', data: Object.assign(d, { lama: u && { id: u.id, peran: u.peran } }), ulang: 0, berhasil: () => { u || punya ? roti('Akun ' + d.email + ' tersimpan.' + (punya ? ' Sandinya sama dengan peran yang sudah ada.' : '')) : modalSandi('Staf Ditambahkan', d.nama, d.email, d.sandi); },
        ubah: () => { if (u) { Object.assign(u, { id: d.email, nama: d.nama, peran: d.peran }); return () => Object.assign(u, lama); } const b = { id: d.email, nama: d.nama, peran: d.peran, aktif: true }; S.staf.push(b); return () => { S.staf = S.staf.filter(x => x !== b); }; } });
    }
  });
}

/* ---------- Log aktivitas ---------- */
const WARNA_LOG = { Setujui: 'setuju', Tolak: 'revisi', Hapus: 'revisi', 'Email Gagal': 'revisi', 'Kirim Email': 'tunggu', Unggah: 'tunggu', Ajukan: 'tunggu', 'Cetak Surat': 'kosong' };
H.log = {
  peran: ['Admin'], judul: 'Log Aktivitas', ke: 1,
  kerangka: () => `<div class="kepala-hal"><div><h1>Log Aktivitas</h1><p>Riwayat lengkap seluruh tindakan verifikasi, perubahan data, dan pengiriman notifikasi sistem.</p></div><button class="tbl" data-k="eksporLog">${ik('unduh')}Ekspor Log (CSV)</button></div>
    <div class="kartu saring" style="grid-template-columns:minmax(0,2fr) minmax(0,1.2fr) minmax(0,1fr) minmax(0,1fr)"><label class="ruas cari-l"><span class="redup kecil">Pencarian</span><span class="cari" style="display:block;margin:0">${ik('cari', 18)}<input id="lCari" type="search" placeholder="Cari pelaku atau target…"></span></label><label class="ruas"><span class="redup kecil">Jenis Aksi</span><select id="lAksi">${opsi([['', 'Semua Aksi']].concat(['Setujui', 'Tolak', 'Unggah', 'Tambah', 'Ubah', 'Hapus', 'Reset Sandi', 'Ajukan', 'Cetak Surat', 'Kirim Email', 'Email Gagal'].map(x => [x, x])))}</select></label><label class="ruas"><span class="redup kecil">Dari tanggal</span><input id="lDari" type="date"></label><label class="ruas"><span class="redup kecil">Sampai tanggal</span><input id="lSampai" type="date"></label></div><div class="kartu tabel-bungkus" id="lTabel"></div>`,
  siap(el) { $('#lCari').oninput = tunda(() => { this.ke = 1; this.gambar(el); }, 120); ['#lAksi', '#lDari', '#lSampai'].forEach(x => { $(x).onchange = () => { this.ke = 1; this.gambar(el); }; }); },
  masuk() { this.ambil(); },
  async ambil(lagi) { // tampilkan yang sudah ada, segarkan di latar
    if (this.jalan) return; this.jalan = true;
    try { const r = await panggil('log.ambil', { sebelum: lagi ? S.logSebelum : 0 }); S.log = lagi ? (S.log || []).concat(r.log) : r.log; S.logSebelum = r.sebelum; this.galat = ''; }
    catch (e) { this.galat = e.pesan; } finally { this.jalan = false; if (S.hal === 'log') this.gambar(); }
  },
  daftar() { const q = $('#lCari').value.trim().toLowerCase(), a = $('#lAksi').value, d = $('#lDari').value, s = $('#lSampai').value; return (S.log || []).filter(l => (!q || (l.pelaku + ' ' + l.target + ' ' + l.nim).toLowerCase().includes(q)) && (!a || l.aksi === a) && (!d || isoWib(l.waktu) >= d) && (!s || isoWib(l.waktu) <= s)); },
  gambar() {
    const w = $('#lTabel');
    if (!S.log) { w.innerHTML = this.galat ? hampa('Log belum bisa dimuat', this.galat, 'awas') : '<div class="isi">' + '<div class="tulang"></div>'.repeat(7) + '</div>'; return; }
    const h = halaman(this.daftar(), this.ke); this.ke = h.k;
    const lagi = S.logSebelum ? ' <button class="tbl tbl-kecil tbl-tautan" data-k="logLagi">Muat yang lebih lama</button>' : '';
    w.innerHTML = (h.total ? `<div class="gulir"><table class="jadi-kartu"><thead><tr><th>Waktu</th><th>Pelaku</th><th>Aksi</th><th>Target</th><th>Keterangan</th></tr></thead><tbody>${h.isi.map(l => `<tr><td class="redup rapat penuh" style="order:5">${tgl(l.waktu, 'wib')}</td><td style="order:1">${esc(l.pelaku)}<span class="sub">${esc(l.peran)}</span></td><td class="ujung" style="order:2"><span class="pil ${WARNA_LOG[l.aksi] || 'ungu'}">${esc(l.aksi)}</span></td><td class="sembunyi">${esc(l.target) || '–'}${l.nim ? `<span class="sub">NIM: ${esc(l.nim)}</span>` : ''}</td><td class="penuh baca ket" style="order:4">${l.target ? `<span class="md-tampil sub">${esc(l.target)}${l.nim ? ' · ' + esc(l.nim) : ''}</span>` : ''}${esc(l.ket)}</td></tr>`).join('')}</tbody></table></div>` : hampa('Tidak ada aktivitas yang cocok', 'Ubah kata kunci, jenis aksi, atau rentang tanggal.')) + (h.total || lagi ? kakiTabel(h, 'aktivitas', 'log', lagi) : '');
  }
};

/* ---------- Pengaturan ---------- */
H.atur = {
  google() {
    const g = S.loginGoogle || {};
    const beda = WEB && g.url !== ALAMAT_INI;
    return `<form id="fAlamat" class="kartu isi" novalidate style="margin-bottom:24px"><h2 class="bagian">Alamat Aplikasi</h2>${beda ? `<div class="pita awas" style="margin-bottom:16px">${ik('awas')}<div>Tampilan ini dibuka dari <b class="baca">${esc(ALAMAT_INI)}</b>, tetapi email dan login Google masih memakai alamat lama.</div><button type="button" class="tbl tbl-kecil" data-k="pakaiAlamat">Pakai alamat ini</button></div>` : ''}
      <label class="ruas"><span>Tautan yang dibagikan ke mahasiswa</span><input name="url" value="${esc(g.url)}" placeholder="Tautan /exec atau alamat GitHub Pages"><small>Dipakai di email dan login Google. <button type="button" class="kembali" style="font-size:12px;padding:0" data-k="salinUrl">Salin alamat</button></small></label><div class="modal-kaki"><button class="tbl tbl-utama">Simpan Alamat</button></div></form>`+`<form id="fGoogle" class="kartu isi" novalidate><div class="aksi bagian"><h2>Login Google</h2><span class="pil ${g.aktif ? 'setuju' : 'kosong'}">${g.aktif ? 'Aktif' : 'Belum aktif'}</span></div>
      <p class="redup" style="margin-bottom:16px">Pilihan masuk tambahan untuk staf dan mahasiswa dengan akun Google apa pun, termasuk Gmail biasa. Buat kuncinya satu kali di Google Cloud Console sesuai panduan instalasi. Sandi tetap berlaku.</p>
      <div class="grid2"><p class="lebar redup kecil">Di Google Cloud, bagian Authorized redirect URIs harus sama persis dengan Alamat Aplikasi di atas.</p>
      <label class="ruas"><span>Client ID</span><input name="id" value="${esc(g.id)}" autocomplete="off" placeholder="Berakhiran .apps.googleusercontent.com"></label><label class="ruas"><span>Client Secret</span><input name="rahasia" type="password" autocomplete="new-password" placeholder="${g.adaRahasia ? 'Sudah tersimpan. Isi hanya untuk mengganti' : 'Tempel Client Secret'}"></label></div>
      <div class="modal-kaki">${g.aktif ? '<button type="button" class="tbl tbl-polos" data-k="matikanGoogle">Matikan</button>' : ''}<button class="tbl tbl-utama">Simpan Login Google</button></div></form>`;
  },
  peran: ['Admin'], judul: 'Pengaturan', masuk(el) { el.innerHTML = ''; },
  gambar(el) {
    if (el.firstChild) return;
    const a = S.atur, r = (k, l, o) => `<label class="ruas ${(o || {}).lebar ? 'lebar' : ''}"><span>${l}</span>${(o || {}).area ? `<textarea name="${k}" rows="${o.area}">${esc(a[k])}</textarea>` : `<input name="${k}" value="${esc(a[k])}" placeholder="${esc((o || {}).ph || '')}" ${(o || {}).jenis ? 'type="' + o.jenis + '" min="1"' : ''}>`}${(o || {}).ket ? `<small>${o.ket}</small>` : ''}</label>`;
    const b = (t, isi) => `<div class="kartu isi" style="margin-bottom:24px"><h2 class="bagian">${t}</h2><div class="grid2">${isi}</div></div>`;
    el.innerHTML = `<div class="kepala-hal"><div><h1>Pengaturan</h1><p>Identitas program studi, surat resmi, email, dan ketentuan syarat.</p></div><div class="aksi"><a class="tbl" target="_blank" rel="noopener" href="${esc(S.tautan.folder)}">Folder Drive${ik('keluarTab', 14)}</a><a class="tbl" target="_blank" rel="noopener" href="${esc(S.tautan.sheet)}">Spreadsheet${ik('keluarTab', 14)}</a></div></div>
      ${this.google()}<form id="fAtur" novalidate style="margin-top:24px">${b('Identitas', r('namaInstitusi', 'Nama Institusi') + r('unit', 'Unit') + r('programStudi', 'Program Studi') + r('tahunAkademik', 'Tahun Akademik') + `<label class="ruas"><span>Semester</span><select name="semester">${opsi([['Gasal', 'Gasal'], ['Genap', 'Genap']], a.semester)}</select></label>` + r('kontakAdmin', 'Kontak Admin', { ph: 'Email atau nomor WhatsApp', ket: 'Tampil saat mahasiswa menekan "Lupa sandi?".' }) + r('logoUrl', 'Tautan Logo', { lebar: 1, ph: 'https://…', ket: 'Kosongkan untuk memakai ikon bawaan.' }))}
      ${b('Surat Resmi', `<div class="lebar"><p>Jenis surat lain ditambah atau diubah di menu Ajuan Surat, tab Jenis Surat.</p><div class="aksi" style="margin-top:12px"><button type="button" class="tbl" data-k="contohSurat" data-jenis="sidang">${ik('mata', 18)}Contoh Kesiapan Sidang</button><button type="button" class="tbl" data-k="contohSurat" data-jenis="pkm">${ik('mata', 18)}Contoh Persetujuan PkM</button></div></div>` + r('namaKaprodi', 'Nama Kaprodi') + r('nidnKaprodi', 'NIDN Kaprodi') +
        `<details class="lebar"><summary>Ganti format Surat Kesiapan Sidang dengan Google Docs (opsional)</summary><div class="grid2" style="margin-top:16px"><label class="ruas"><span>Tautan Google Docs</span><input name="_templat" placeholder="Tempel tautan Google Docs"><small>${S.tautan.templat ? `<a target="_blank" rel="noopener" href="${esc(S.tautan.templat)}">Buka templat yang dipakai saat ini</a>. Isi tanda - untuk kembali ke format bawaan.` : 'Saat ini memakai format bawaan.'}</small></label>${r('formatNomor', 'Format Nomor Surat', { ph: '{{URUT}}/MPAI/{{BULAN}}/{{TAHUN}}', ket: 'Kosong berarti tanpa nomor, seperti format bawaan.' })}<p class="lebar redup kecil">Penanda: {{NAMA}} {{NIM}} {{PRODI}} {{JUDUL_TESIS}} {{PEMBIMBING}} {{PEMBIMBING2}} {{TANGGAL}} {{NOMOR_SURAT}} {{INSTITUSI}} {{NAMA_KAPRODI}} {{NIDN_KAPRODI}}</p></div></details>`)}
      ${b('Email', r('subjekEmail', 'Judul Email Surat Kesiapan Sidang', { lebar: 1 }) + r('isiEmail', 'Isi Email Surat Kesiapan Sidang', { lebar: 1, area: 9 }) + r('subjekPkm', 'Judul Email Surat PkM', { lebar: 1 }) + r('isiPkm', 'Isi Email Surat PkM', { lebar: 1, area: 8 }) + r('subjekAjuan', 'Judul Email Ajuan Surat', { lebar: 1 }) + r('isiAjuan', 'Isi Email Ajuan Surat', { lebar: 1, area: 8, ket: 'Penanda {{NAMA_SURAT}} diganti dengan nama suratnya.' }) + `<label class="ruas lebar"><span>Beri tahu mahasiswa lewat email saat berkas ditolak</span><select name="emailRevisi">${opsi([['Tidak', 'Tidak'], ['Ya', 'Ya']], a.emailRevisi)}</select><small>Memakai kuota email harian akun Google pemilik aplikasi.</small></label>`)}
      ${b('Pengabdian dan Pengingat', r('pgbBuka', 'Pengajuan Dibuka', { jenis: 'date', ket: 'Kosongkan bila selalu terbuka.' }) + r('pgbTutup', 'Pengajuan Ditutup', { jenis: 'date', ket: 'Kosongkan bila tanpa batas.' }) + r('hariIngat', 'Ingatkan Kaprodi setelah (hari)', { jenis: 'number', ket: 'Setiap pagi, untuk pengabdian dan ajuan surat yang belum diputuskan.' }) + `<label class="ruas"><span>Email ke Kaprodi saat ada pengajuan baru</span><select name="emailKaprodi">${opsi([['Ya', 'Ya'], ['Tidak', 'Tidak']], a.emailKaprodi)}</select></label>`)}
      ${b('Ketentuan Enam Syarat', KODE.map(k => `<h3 class="lebar">${k}</h3>` + r(k + '.nama', 'Nama Syarat') + (k === DARI_PGB ? '<p class="redup" style="align-self:center">Terpenuhi otomatis saat pengabdian mahasiswa berstatus Selesai.</p>' : r(k + '.periksa', 'Yang Diperiksa Kaprodi') + r(k + '.bukti', 'Petunjuk untuk Mahasiswa', { lebar: 1 })) + (k === BERTAHAP ? r('T2.minimal', 'Jumlah sertifikat yang wajib disetujui', { jenis: 'number', ket: 'Bila kosong, Kaprodi yang menyatakan T2 lengkap.' }) : '')).join(''))}
      <div class="kaki-tetap"><button class="tbl tbl-utama">Simpan Pengaturan</button></div></form>`;
    $('#fAlamat').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, pulih = sibuk($('.modal-kaki .tbl-utama', f), 'Menyimpan…'), aktif = (S.loginGoogle || {}).aktif, lama = (S.loginGoogle || {}).url;
      try { const x = await panggil('pengaturan.alamat', { url: f.elements.url.value.trim() }); await sinkron(true); buka('atur', null, true); roti('Alamat aplikasi tersimpan.' + (aktif && x.url !== lama ? ' Tambahkan juga alamat ini di Google Cloud agar login Google tetap jalan.' : '')); } catch (x) { pulih(); salahForm(f, x.pesan); }
    });
    $('#fGoogle').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f)), pulih = sibuk($('.tbl-utama', f), 'Menyimpan…');
      try { await panggil('pengaturan.google', d); await sinkron(true); buka('atur', null, true); roti('Login Google aktif. Keluar lalu coba tombolnya di halaman masuk.'); } catch (x) { pulih(); salahForm(f, x.pesan); }
    });
    $('#fAtur').addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f)), templat = d._templat.trim(); delete d._templat;
      const pulih = sibuk($('.kaki-tetap .tbl-utama', f), 'Menyimpan…');
      try { await panggil('pengaturan.simpan', { nilai: d, templat }); Object.assign(S.atur, d); gambarMerek(); roti('Pengaturan tersimpan.'); pulih(); f.elements._templat.value = ''; sinkron(true); }
      catch (x) { pulih(); roti(x.pesan, 'galat'); }
    });
  }
};

/* ============================================================================
 *  LAMPIRAN & PRATINJAU BERKAS UMUM (pengabdian, prestasi, surat)
 * ========================================================================== */
/** Kotak lampiran di dalam formulir. Berkas mulai diunggah begitu dipilih, seperti pada syarat tesis. */
function lampiran(w, o) {
  const L = { u: null, galat: '' };
  L.gambar = () => {
    const u = L.u, r = !u ? 0 : u.tuntas ? 1 : u.dari === 1 ? .6 : (u.selesai + .4) / (u.dari + 1), nama = u ? u.file.name : o.lama, galat = L.galat || (u && u.galat && (u.galat.pesan || 'Unggahan gagal.'));
    w.innerHTML = `<span class="lbl">${esc(o.label)}${o.wajib ? ' <em>*</em>' : ''}</span><label class="lampir ${galat ? 'salah' : ''}"><input type="file" class="sr" accept="${o.gambar ? '.pdf,.jpg,.jpeg,.png' : '.pdf'}" aria-label="${esc(o.label)}">${ik(nama ? 'berkas' : 'awan')}<span class="nm"><b>${esc(nama || 'Pilih berkas ' + (o.gambar ? 'PDF, JPG, atau PNG' : 'PDF'))}</b><small>${u ? ukuran(u.file.size) + (u.galat ? '' : u.tuntas ? ' · siap dikirim' : ' · mengunggah…') : nama ? 'Tersimpan. Pilih lagi hanya bila ingin mengganti.' : 'Maksimal 10 MB'}</small></span><span class="tbl tbl-kecil">${nama ? 'Ganti' : 'Pilih'}</span></label>${u && !u.galat ? `<div class="maju ${u.tuntas ? '' : 'jalan'}"><i style="transform:scaleX(${r})"></i></div>` : ''}${galat ? `<p class="pesan-salah" role="alert">${esc(galat)}</p>` : ''}`;
    $('input', w).onchange = e => L.pilih(e.target.files[0]);
    const j = $('.lampir', w);
    ['dragenter', 'dragover'].forEach(x => j.addEventListener(x, e => { e.preventDefault(); j.classList.add('atas'); })); ['dragleave', 'drop'].forEach(x => j.addEventListener(x, e => { e.preventDefault(); j.classList.remove('atas'); }));
    j.addEventListener('drop', e => L.pilih(e.dataTransfer.files[0]));
    if (o.ubah) o.ubah();
  };
  L.pilih = async f => {
    if (!f) return;
    const nim = typeof o.nim === 'function' ? o.nim() : o.nim; L.u = null; L.galat = nim ? await periksaPdf(f, o.gambar) : 'Pilih mahasiswa lebih dulu.';
    if (!L.galat) { L.u = mulaiUnggah(nim, 'UMUM', f, o.gambar); L.u.lapor = () => { if (w.isConnected) L.gambar(); }; }
    L.gambar();
  };
  L.pakai = u => { L.u = u && !u.galat ? u : null; if (L.u) L.u.lapor = () => { if (w.isConnected) L.gambar(); }; L.gambar(); };
  L.siap = () => !!(L.u ? !L.u.galat : o.lama);
  L.gambar();
  return L;
}
function ambilUmum(id, aksi, data, latar) {
  if (BERKAS.has(id)) { const o = BERKAS.get(id); BERKAS.delete(id); BERKAS.set(id, o); return Promise.resolve(o); }
  if (/^lokal-/.test(id)) return Promise.reject({ pesan: 'Berkas masih disimpan. Coba lagi sebentar lagi.' });
  if (!AMBIL.has(id)) AMBIL.set(id, panggil(aksi, data, { latar }).then(r => taruhBerkas(id, r.nama, new Blob([b64KeByte(r.isi)], { type: r.tipe }))).finally(() => AMBIL.delete(id)));
  return AMBIL.get(id);
}
const ambilDok = (id, latar) => ambilUmum(id, 'dokumen.ambil', { id }, latar);
function lihatUmum(judul, nama, ambil) {
  modal(judul, `<div class="berkas" style="margin:0 0 12px">${ik('berkas')}<span>${esc(nama)}</span></div><div class="kanvas" id="mKanvas" tabindex="0"></div><div class="modal-kaki"><button class="tbl tbl-polos" data-k="tutupModal">Tutup</button><button class="tbl tbl-utama" id="mUnduh">${ik('unduh')}Unduh</button></div>`, { lebar: true });
  tampilkanPdf($('#mKanvas'), ambil());
  $('#mUnduh').onclick = async () => { try { const o = await ambil(); unduh(o.nama, o.blob); } catch (e) { roti(e.pesan, 'galat'); } };
}
/** Staf mengisi atas nama mahasiswa: pilih dengan mengetik NIM atau nama. */
const ruasMhs = nim => S.saya.peran === 'Mahasiswa' ? '' : `<label class="ruas lebar"><span>Mahasiswa <em>*</em></span><input name="_mhs" list="lMhs" value="${nim ? esc(nim + ' · ' + (S.peta.get(nim) || {}).nama) : ''}" ${nim ? 'readonly' : ''} placeholder="Ketik NIM atau nama" autocomplete="off"></label><datalist id="lMhs">${S.mhs.map(m => `<option value="${esc(m.nim)} · ${esc(m.nama)}">`).join('')}</datalist>`;
const nimDari = f => S.saya.peran === 'Mahasiswa' ? S.saya.id : (x => S.peta.has(x) ? x : '')(String((f.elements._mhs || {}).value || '').split(' ')[0].toUpperCase());
const pasangHtml = (el, h) => { if (el._h === h && el.firstChild) return false; el.innerHTML = h; el._h = h; return true; };
const unikUrut = (a, turun) => { const u = Array.from(new Set(a.filter(Boolean))).sort((x, y) => x.localeCompare(y, 'id', { numeric: true })); return turun ? u.reverse() : u; };
const bersih = d => { Object.keys(d).forEach(k => { if (typeof d[k] === 'string') d[k] = d[k].trim(); }); return d; };

/* ============================================================================
 *  PENGABDIAN MAHASISWA
 * ========================================================================== */
const TAHAP = ['Proposal', 'Laporan', 'Publikasi'];
const STATUS_PGB = ['Draft'].concat(...TAHAP.map(t => t === 'Publikasi' ? [t + ' Diajukan', t + ' Ditolak'] : [t + ' Diajukan', t + ' Ditolak', t + ' Disetujui']), 'Selesai');
const kelasPgb = s => s === 'Draft' ? 'kosong' : s === 'Selesai' ? 'ungu' : / Diajukan$/.test(s) ? 'tunggu' : / Ditolak$/.test(s) ? 'revisi' : 'setuju';
const tahapPgb = p => p.status === 'Selesai' ? 'Publikasi' : p.status === 'Draft' ? 'Proposal' : p.status.split(' ')[0];
const pilPgb = s => `<span class="pil ${kelasPgb(s)}">${esc(s)}</span>`;
const cariPgb = id => S.pgb.find(p => p.id === id);
const dokAkhir = (p, jenis) => p.dok.filter(d => d.jenis === jenis).sort((a, b) => b.versi - a.versi)[0];
const antreanPgb = () => S.pgb.filter(p => / Diajukan$/.test(p.status) && !p.proses).sort((a, b) => a.diajukan - b.diajukan);
const pgbMhs = nim => S.pgb.filter(p => p.nim === nim).sort((a, b) => b.dibuat - a.dibuat);
const golPgb = p => p.status === 'Selesai' ? 'selesai' : / Diajukan$/.test(p.status) ? 'tunggu' : / Ditolak$/.test(p.status) ? 'tolak' : 'setuju';
const punyaPgb = p => p.nim === S.saya.id && S.saya.peran === 'Mahasiswa';
const bimbingan = p => p.emailDosen === S.saya.id || (p.dosen && p.dosen === S.saya.nama);
const tabelPgb = (a, dari) => `<div class="gulir"><table class="jadi-kartu"><thead><tr>${dari || ''}</tr></thead><tbody>${a.map(p => `<tr data-k="bukaPgb" data-id="${esc(p.id)}"><td class="nimk sembunyi">${p.proses ? '<span class="redup">Baru</span>' : esc(p.id)}</td><td class="penuh"><button class="kembali" style="color:inherit;text-align:left" data-k="bukaPgb" data-id="${esc(p.id)}">${esc(p.judul)}</button><span class="sub">${esc(p.nama)} · ${esc(p.nim)}</span></td><td class="redup sembunyi kol-tahun">${esc(p.prodi)}</td><td class="redup rapat sembunyi">${esc(p.semester)}</td><td>${p.proses ? `<span class="redup aksi"><span class="putar mini"></span>${esc(p.proses)}</span>` : pilPgb(p.status)}</td><td class="ujung"><span class="cip">${TAHAP.map(t => { const d = dokAkhir(p, t); return d ? `<button data-k="lihatDok" data-id="${esc(d.id)}" title="Buka ${t}: ${esc(d.nama)}">${t}</button>` : ''; }).join('')}</span></td></tr>`).join('')}</tbody></table></div>`;

H.pengabdian = {
  peran: ['Mahasiswa', 'Dosen', 'Admin', 'Kaprodi'], judul: 'Pengabdian', ke: 1, urut: 'dibuat', arah: -1, tab: '',
  kerangka: () => `<div class="kepala-hal"><div><h1>Pengabdian Mahasiswa</h1><p>${S.saya.peran === 'Mahasiswa' ? 'Ajukan Proposal, lalu Laporan, lalu Publikasi. Setiap tahap terbuka setelah tahap sebelumnya disetujui Kaprodi.' : 'Proposal, laporan, dan publikasi pengabdian mahasiswa.'}</p></div>${S.saya.peran === 'Mahasiswa' || S.saya.peran === 'Admin' ? `<button class="tbl tbl-utama" data-k="formPgb" id="gTambah">${ik('tambah')}Pengajuan Baru</button>` : ''}</div><div id="gTutup"></div><div class="tab" id="gTab" role="tablist"></div>
    <div id="gDaftar" class="tumpuk"><div class="kartu saring" style="grid-template-columns:minmax(0,2fr) repeat(3,minmax(0,1fr))"><div class="cari">${ik('cari', 18)}<input id="gCari" type="search" placeholder="Cari judul, nama, atau NIM" aria-label="Cari pengabdian"></div><select id="gStatus" aria-label="Saring status"></select><select id="gProdi" aria-label="Saring program studi"></select><select id="gSem" aria-label="Saring semester"></select></div><div class="kartu tabel-bungkus" id="gTabel"></div></div><div id="gRingkas" class="tumpuk" hidden></div>`,
  siap(el) { $('#gCari').oninput = tunda(() => { this.ke = 1; this.gambar(el); }, 120); ['#gStatus', '#gProdi', '#gSem'].forEach(x => { $(x).onchange = () => { this.ke = 1; this.gambar(el); }; }); },
  masuk(el, p) { if (p.tab) this.tab = p.tab; if (!this.tab) this.tab = S.saya.peran === 'Mahasiswa' ? 'saya' : S.saya.peran === 'Dosen' ? 'saya' : 'semua'; },
  sumber() { return this.tab === 'saya' ? S.pgb.filter(S.saya.peran === 'Dosen' ? bimbingan : punyaPgb) : S.pgb.filter(p => p.status !== 'Draft' || S.saya.peran !== 'Mahasiswa'); },
  daftar() {
    const q = $('#gCari').value.trim().toLowerCase(), st = $('#gStatus').value, pr = $('#gProdi').value, sm = $('#gSem').value, u = this.urut;
    return this.sumber().filter(p => (!q || (p.judul + ' ' + p.nama + ' ' + p.nim + ' ' + p.id).toLowerCase().includes(q)) && (!st || p.status === st) && (!pr || p.prodi === pr) && (!sm || p.semester === sm)).sort((a, b) => (typeof a[u] === 'number' ? a[u] - b[u] : String(a[u]).localeCompare(String(b[u]), 'id', { numeric: true })) * this.arah);
  },
  gambar() {
    const mhs = S.saya.peran === 'Mahasiswa', tab = (mhs ? [['saya', 'Pengajuan Saya'], ['semua', 'Semua Pengajuan']] : S.saya.peran === 'Dosen' ? [['saya', 'Bimbingan Saya'], ['semua', 'Semua Pengajuan']] : [['semua', 'Daftar Pengajuan']]).concat([['ringkas', 'Ringkasan']]);
    pasangHtml($('#gTab'), tab.map(([i, t]) => `<button role="tab" aria-selected="${this.tab === i}" class="${this.tab === i ? 'aktif' : ''}" data-k="tabPgb" data-tab="${i}">${t}</button>`).join(''));
    const tutup = !S.pgbTerbuka && (mhs || S.saya.peran === 'Admin'); if ($('#gTambah')) $('#gTambah').disabled = !S.pgbTerbuka && mhs;
    pasangHtml($('#gTutup'), tutup ? `<div class="pita awas">${ik('awas')}<div><b>Periode pengajuan sedang ditutup.</b><br><span class="kecil">Pengajuan yang sudah berjalan tetap bisa dilanjutkan.</span></div></div>` : '<i hidden></i>');
    const r = this.tab === 'ringkas'; $('#gDaftar').hidden = r; $('#gRingkas').hidden = !r;
    if (r) return this.ringkas();
    isiPilihan($('#gStatus'), [['', 'Semua Status']].concat(STATUS_PGB.map(s => [s, s]))); isiPilihan($('#gProdi'), [['', 'Semua Program Studi']].concat(unikUrut(S.pgb.map(p => p.prodi)).map(x => [x, x]))); isiPilihan($('#gSem'), [['', 'Semua Semester']].concat(unikUrut(S.pgb.map(p => p.semester), 1).map(x => [x, x])));
    const a = this.daftar(), h = halaman(a, this.ke), ada = this.sumber().length; this.ke = h.k; $('#gDaftar .saring').hidden = this.tab === 'saya' && ada < 6;
    const th = (id, t) => `<th class="${id === 'prodi' ? 'kol-tahun' : ''}" aria-sort="${this.urut === id ? (this.arah > 0 ? 'ascending' : 'descending') : 'none'}"><button class="urut ${this.urut === id ? 'on' : ''}" data-k="urutPgb" data-id="${id}">${t}${ik(this.urut === id ? (this.arah > 0 ? 'naik' : 'turun') : 'urut', 12)}</button></th>`;
    pasangHtml($('#gTabel'), h.total ? tabelPgb(h.isi, th('id', 'ID') + th('judul', 'Judul & Mahasiswa') + th('prodi', 'Program Studi') + th('semester', 'Semester') + th('status', 'Status') + '<th>Berkas</th>') + kakiTabel(h, 'pengajuan', 'pengabdian') : hampa(ada ? 'Tidak ada yang cocok' : this.tab === 'saya' ? (mhs ? 'Anda belum punya pengajuan' : 'Belum ada kegiatan bimbingan Anda') : 'Belum ada pengajuan', ada ? 'Ubah kata kunci atau saringan.' : mhs && this.tab === 'saya' ? 'Tekan Pengajuan Baru. Siapkan Proposal dan Surat Kerjasama Mitra dalam format PDF.' : 'Pengajuan mahasiswa akan muncul di sini.', ada ? 'cari' : 'berkas'));
  },
  ringkas() {
    const w = $('#gRingkas'), sah = S.pgb.filter(p => p.status !== 'Draft'), sm = this.rSem || '', pr = this.rProdi || '', a = sah.filter(p => (!sm || p.semester === sm) && (!pr || p.prodi === pr)), g = { tunggu: 0, setuju: 0, tolak: 0, selesai: 0 }, T = a.length; a.forEach(p => { g[golPgb(p)]++; });
    const kartu = (l, n, ket, i, lt, wr) => `<div class="kartu angka"><span><span class="l">${l}</span><span class="n" style="color:${wr}">${angka(n)}</span><span class="k">${ket}</span></span><span class="bulat" style="background:${lt};color:${wr}">${ik(i)}</span></div>`;
    const K = 2 * Math.PI * 84, warna = [['setuju', '#166534', 'Disetujui'], ['tunggu', 'var(--amber)', 'Menunggu'], ['tolak', '#B42323', 'Ditolak'], ['selesai', 'var(--batang)', 'Selesai']]; let geser = 0;
    const busur = warna.map(([x, c]) => { const p = T ? g[x] / T * K : 0, s = p ? `<circle cx="96" cy="96" r="84" fill="none" stroke="${c}" stroke-width="22" stroke-dasharray="${Math.max(0, p - (p < K ? 2 : 0))} ${K}" stroke-dashoffset="${-geser}"/>` : ''; geser += p; return s; }).join('');
    const per = unikUrut(a.map(p => p.prodi)).map(x => [x, a.filter(p => p.prodi === x).length]).sort((x, y) => y[1] - x[1]), maks = Math.max(1, ...per.map(x => x[1]));
    const semua = unikUrut(sah.map(p => p.semester)), tren = semua.map(s => [s, sah.filter(p => p.semester === s && (!pr || p.prodi === pr)).length]), mt = Math.max(1, ...tren.map(x => x[1])), tx = i => tren.length === 1 ? 300 : 60 + i * 480 / (tren.length - 1), ty = n => 150 - n / mt * 110;
    const rekap = semua.filter(s => !sm || s === sm).reverse().map(s => { const b = a.filter(p => p.semester === s); return [s, b.length, ...TAHAP.map(t => b.filter(p => p.status !== 'Selesai' && tahapPgb(p) === t).length), b.filter(p => p.status === 'Selesai').length]; });
    const bolehEkspor = S.saya.peran === 'Admin' || S.saya.peran === 'Kaprodi';
    if (!pasangHtml(w, `<div class="kartu saring" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto"><select data-u="rSem" aria-label="Saring semester">${opsi([['', 'Semua Semester']].concat(semua.slice().reverse().map(x => [x, x])), sm)}</select><select data-u="rProdi" aria-label="Saring program studi">${opsi([['', 'Semua Program Studi']].concat(unikUrut(sah.map(p => p.prodi)).map(x => [x, x])), pr)}</select>${bolehEkspor ? `<span class="aksi ekspor3"><button class="tbl" data-k="eksporPgb" data-jenis="csv">${ik('unduh')}CSV</button><button class="tbl" data-k="eksporPgb" data-jenis="xlsx">${ik('tabel')}Excel</button><button class="tbl" data-k="eksporPgb" data-jenis="pdf">${ik('berkas')}PDF</button></span>` : ''}</div>
      <div class="angka4 lima">${kartu('Total Pengajuan', T, 'di luar draft', 'berkas', 'var(--biru-lembut)', 'var(--teks)')}${kartu('Menunggu', g.tunggu, 'keputusan Kaprodi', 'pasir', 'var(--tunggu-l)', 'var(--tunggu-t)')}${kartu('Disetujui', g.setuju, 'sedang berjalan', 'cek', 'var(--setuju-l)', 'var(--setuju-t)')}${kartu('Ditolak', g.tolak, 'perlu diperbaiki', 'silang', 'var(--revisi-l)', 'var(--revisi-t)')}${kartu('Selesai', g.selesai, persen(g.selesai, T) + ' dari total', 'topi', 'var(--ungu)', 'var(--ungu-teks)')}</div>
      ${T ? `<div class="grafik"><section class="kartu isi"><h2>Status Pengajuan</h2><div class="donat" role="img" aria-label="${warna.map(x => x[2] + ' ' + g[x[0]]).join(', ')}"><svg width="192" height="192" viewBox="0 0 192 192" style="transform:rotate(-90deg)"><circle cx="96" cy="96" r="84" fill="none" stroke="var(--kosong-l)" stroke-width="22"/>${busur}</svg><div><b>${angka(T)}</b><span class="redup kecil">Total</span></div></div><div class="donat-ket" style="grid-template-columns:repeat(4,1fr)">${warna.map(x => `<span><b><i class="titik" style="background:${x[1]}"></i>${g[x[0]]}</b>${x[2]}</span>`).join('')}</div></section>
      <section class="kartu isi"><h2>Pengajuan per Program Studi</h2><div class="batang-h">${per.slice(0, 7).map(([n, j]) => `<div><span>${esc(n)}</span><b>${j}</b><i><i style="width:${j / maks * 100}%"></i></i></div>`).join('')}</div></section></div>
      <section class="kartu isi"><h2>Tren per Semester</h2><p class="redup" style="font-size:13px">Jumlah pengajuan yang masuk${pr ? ', ' + esc(pr) : ''}</p><div class="gulir"><svg class="tren" viewBox="0 0 600 190" role="img" aria-label="${tren.map(x => x[0] + ': ' + x[1]).join(', ')}"><path class="dasar" d="M20 150H580"/><polyline points="${tren.map((x, i) => tx(i) + ',' + ty(x[1])).join(' ')}"/>${tren.map((x, i) => `<circle cx="${tx(i)}" cy="${ty(x[1])}" r="5"/><text x="${tx(i)}" y="${ty(x[1]) - 12}" class="n">${x[1]}</text><text x="${tx(i)}" y="174">${esc(x[0])}</text>`).join('')}</svg></div></section>
      <section class="kartu tabel-bungkus"><div class="kepala-kartu"><h2>Rekap per Semester</h2></div><div class="gulir"><table class="rekap"><thead><tr><th>Semester</th><th>Total</th>${TAHAP.map(t => `<th>Tahap ${t}</th>`).join('')}<th>Selesai</th></tr></thead><tbody>${rekap.map(r => `<tr>${r.map((x, i) => i ? `<td>${x}</td>` : `<td class="nimk">${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>` : `<div class="kartu">${hampa('Belum ada data', 'Ringkasan terisi setelah ada pengajuan.', 'dasbor')}</div>`}`)) return;
    $$('select', w).forEach(s => { s.onchange = () => { this[s.dataset.u] = s.value; this.ringkas(); }; });
  }
};

/* ---------- Detail pengabdian ---------- */
H.pgbDetail = {
  peran: ['Mahasiswa', 'Dosen', 'Admin', 'Kaprodi'], menu: 'pengabdian', judul: () => jejak('Pengabdian', 'Detail Pengajuan'),
  kerangka: () => '<div id="vAtas" class="tumpuk"></div><div class="dua"><section class="kartu lihat"><div class="kepala" id="vKepala"></div><div class="kanvas" id="vKanvas" tabindex="0" aria-label="Pratinjau berkas"></div></section><section class="kartu isi panel" id="vPanel"></section></div>',
  masuk() { this.tampil = null; $('#vPanel')._h = null; }, tutup() { const w = $('#vKanvas'); if (w) { w._t = null; w.innerHTML = ''; } this.tampil = null; },
  gambar(el, par) {
    const p = cariPgb(par.id); if (!p) return setTimeout(() => S.hal === 'pgbDetail' && buka('pengabdian', null, true));
    const milik = punyaPgb(p), kap = S.saya.peran === 'Kaprodi', admin = S.saya.peran === 'Admin', d = `data-id="${esc(p.id)}"`, tahap = tahapPgb(p), tunggu = / Diajukan$/.test(p.status), tolak = / Ditolak$/.test(p.status), i = p.status === 'Selesai' ? 3 : TAHAP.indexOf(tahap), sah = p.status !== 'Draft' && !/^Proposal (Diajukan|Ditolak)$/.test(p.status);
    const langkah = TAHAP.concat('Selesai').map((t, n) => { const st = n < i || p.status === 'Selesai' || p.status === t + ' Disetujui' ? 'beres' : n === i ? (tolak ? 'tolak' : tunggu ? 'tunggu' : 'kini') : n === i + 1 && / Disetujui$/.test(p.status) ? 'kini' : ''; return `<li class="${st}"><i>${st === 'beres' ? ik('cek', 18) : n + 1}</i><b>${t}</b><small>${{ beres: t === 'Selesai' ? 'Seluruh tahap tuntas' : 'Disetujui', tolak: 'Perlu diperbaiki', tunggu: 'Menunggu Kaprodi', kini: t === 'Selesai' ? '' : t === 'Proposal' ? 'Belum dikirim' : 'Bisa diunggah' }[st] || 'Belum dibuka'}</small></li>`; }).join('');
    const isi = [['Mahasiswa', p.nama + ' (' + p.nim + ')'], ['Program Studi', p.prodi], ['Semester', p.semester], ['Skema', p.skema], ['Waktu Kegiatan', p.mulai ? tgl(p.mulai) + ' – ' + tgl(p.selesai) : ''], ['Lokasi', p.lokasi], ['Mitra', p.mitra], ['Pimpinan Mitra', p.pimpinan], ['Telepon Mitra', p.telp], ['Ketua Tim', p.ketua + (p.idKetua ? ' (' + p.idKetua + ')' : '')], ['Pembimbing Pengabdian', p.dosen]].filter(x => x[1]);
    pasangHtml($('#vAtas'), `<div><button class="kembali" data-k="kembali">${ik('pkiri', 16)}Kembali ke ${par.dari === 'antrean' ? 'Antrean Verifikasi' : par.dari === 'detail' ? 'Detail Mahasiswa' : 'Pengabdian'}</button><div class="judul-mhs"><h1 class="baca" style="flex:1 1 300px">${esc(p.judul)}</h1></div><div class="aksi" style="margin-top:10px"><span class="pil nim">${p.proses ? 'Baru' : esc(p.id)}</span>${pilPgb(p.status)}${tunggu ? `<span class="redup kecil">Diajukan ${tgl(p.diajukan, 'wib')}</span>` : ''}<span class="aksi kanan">${(milik && (p.status === 'Draft' || p.status === 'Proposal Ditolak')) || admin ? `<button class="tbl tbl-kecil" data-k="formPgb" ${d}>${ik('pensil', 15)}Ubah Data</button>` : ''}${admin ? `<button class="tbl tbl-kecil" data-k="statusPgb" ${d}>Ubah Status</button><button class="tbl tbl-kecil tbl-tolak" data-k="hapusPgb" ${d}>${ik('sampah', 15)}Hapus</button>` : ''}</span></div></div>
      <ol class="kartu langkah">${langkah}</ol>${sah && !p.lain ? this.surat(p, admin, milik, d) : ''}<div class="kartu isi"><dl style="grid-template-columns:repeat(auto-fit,minmax(135px,1fr))">${isi.map(x => `<div><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl></div>`);
    const urut = p.dok.slice().sort((a, b) => b.waktu - a.waktu || (a.jenis === 'Proposal' ? -1 : 1)), pilih = urut.find(x => x.id === par.dok) || dokAkhir(p, tahap) || urut[0];
    const unggah = (milik || admin) && !p.proses ? ({ 'Proposal Disetujui': 'Laporan', 'Laporan Ditolak': 'Laporan', 'Laporan Disetujui': 'Publikasi', 'Publikasi Ditolak': 'Publikasi' })[p.status] : '', kunci = [p.status, p.diajukan, milik, admin].join('|');
    const html = `<h2>${unggah ? 'Unggah ' + unggah : tunggu && kap ? 'Keputusan ' + tahap : 'Tahap ' + (p.status === 'Selesai' ? 'Selesai' : tahap)}</h2>
      ${tolak && p.catatan ? `<div class="catatan"><b>Alasan penolakan:</b> ${esc(p.catatan)}</div>` : ''}${p.proses ? `<p class="aksi redup"><span class="putar mini"></span>${esc(p.proses)}</p>` : ''}
      ${tunggu && !p.proses ? (kap ? `<div class="cek">${ik('info')}<div><b>Yang Diperiksa</b>${tahap === 'Proposal' ? 'Proposal, surat kerjasama mitra, serta data mitra dan ketua tim. Data itu tercetak di Surat Persetujuan yang terbit bertanda tangan setelah Anda menyetujui.' : 'Kesesuaian ' + tahap.toLowerCase() + ' dengan proposal yang disetujui.'}</div></div><button class="tbl tbl-setuju tbl-penuh" data-k="setujuPgb" ${d}>${ik('cek')}Setujui ${tahap}</button><button class="tbl tbl-tolak tbl-penuh" data-k="tolakPgb" ${d}>${ik('silang')}Tolak</button>` : `<p class="redup">${tahap} menunggu keputusan Kaprodi${milik ? '. Hasilnya dikirim ke email Anda' : ''}.</p>`) : ''}
      ${p.status === 'Draft' ? `<p class="redup">Pengajuan ini masih draft dan belum dikirim.</p>${milik || admin ? `<button class="tbl tbl-utama tbl-penuh" data-k="formPgb" ${d}>Lengkapi dan Kirim</button>` : ''}` : ''}${p.status === 'Proposal Ditolak' && (milik || admin) ? `<button class="tbl tbl-utama tbl-penuh" data-k="formPgb" ${d}>Perbaiki dan Ajukan Lagi</button>` : ''}
      ${unggah ? `<p class="redup">${unggah === 'Laporan' ? 'Unggah laporan kegiatan setelah pengabdian selesai.' : 'Unggah bukti publikasi hasil pengabdian.'}</p><div data-lampir="${unggah}"></div><button class="tbl tbl-utama tbl-penuh" data-k="kirimTahap" ${d} data-jenis="${unggah}" disabled>Ajukan ${unggah}</button>` : ''}
      ${kap && !tunggu && antreanPgb().length ? `<button class="tbl tbl-penuh" data-k="bukaPgb" data-dari="antrean" data-id="${esc(antreanPgb()[0].id)}">Periksa pengabdian berikutnya (${antreanPgb().length})${ik('pkanan', 16)}</button>` : ''}
      <hr><h3 style="font-size:14px">Berkas</h3><div class="daftar-dok" id="vDok"></div>${sah && (milik || admin) ? '<div data-lampir="Dokumentasi"></div>' : ''}
      <hr><h3 style="font-size:14px">Riwayat Persetujuan</h3>${p.riwayat.length ? `<ul class="riwayat">${p.riwayat.slice().sort((a, b) => b.waktu - a.waktu).map(r => `<li><i class="titik ${r.keputusan === 'Disetujui' ? 'setuju' : 'revisi'}"></i><b style="font-weight:500">${esc(r.tahap)} ${r.keputusan === 'Disetujui' ? 'disetujui' : 'ditolak'}</b> <span class="redup">oleh ${esc(r.oleh)}</span>${r.alasan ? `<span class="baca redup" style="display:block">${esc(r.alasan)}</span>` : ''}<small>${tgl(r.waktu, 'wib')}</small></li>`).join('')}</ul>` : '<p class="redup kecil">Belum ada keputusan.</p>'}`;
    const w = $('#vPanel'), ganti = w._kunci !== kunci || !this.L || !Object.values(this.L).some(l => l.u); // jangan menghapus berkas yang sedang diunggah
    if (ganti && pasangHtml(w, html)) { this.L = {}; w._kunci = kunci; $$('[data-lampir]', w).forEach(x => { const j = x.dataset.lampir, dk = j === 'Dokumentasi'; this.L[j] = lampiran(x, { label: dk ? 'Tambah dokumentasi (opsional)' : 'Berkas ' + j, nim: p.nim, ubah: () => { const l = this.L[j]; if (!l) return; if (dk) { if (l.u && !l.u.galat && !l.u.pakai) { l.u.pakai = 1; const u = l.u; l.u = null; kirimTahap(p.id, j, u); l.gambar(); } } else { const b = $('[data-k=kirimTahap]', w); if (b) b.disabled = !l.siap(); } } }); }); }
    pasangHtml($('#vDok'), urut.length ? urut.map(x => `<button class="${pilih && x.id === pilih.id ? 'aktif' : ''}" data-k="pilihDok" data-id="${esc(x.id)}">${ik('berkas', 18)}<span><b>${esc(x.jenis)}${x.versi > 1 ? ' v' + x.versi : ''}</b><small>${esc(x.nama)} · ${tgl(x.waktu)}</small></span></button>`).join('') : '<p class="redup kecil">Belum ada berkas.</p>');
    const id = pilih ? pilih.id : '-';
    if (this.tampil !== id) {
      this.tampil = id;
      if (!pilih) { $('#vKepala').innerHTML = `${ik('berkas')}<span class="redup">Belum ada berkas</span>`; const k = $('#vKanvas'); k._t = null; k.innerHTML = `<div class="tengah">${ik('berkas', 36)}<span>Berkas tampil di sini setelah diunggah.</span></div>`; }
      else { $('#vKepala').innerHTML = `${ik('berkas', 20, 'pdf')}<span class="nm" title="${esc(pilih.nama)}">${esc(pilih.jenis)}: ${esc(pilih.nama)}</span><span class="redup kecil rapat md-sembunyi">(${ukuran(pilih.ukuran)})</span><button class="tbl tbl-ikon kanan" data-k="unduhDok" data-id="${esc(pilih.id)}" aria-label="Unduh berkas" title="Unduh">${ik('unduh', 18)}</button>`; tampilkanPdf($('#vKanvas'), ambilDok(pilih.id)); }
    }
  },
  surat(p, admin, milik, d) {
    const e = p.statusEmail, jalan = !e || e === 'Diproses';
    return `<div class="pita ${e === 'Gagal' ? 'awas' : 'sukses'}">${jalan ? '<span class="putar mini"></span>' : ik(e === 'Gagal' ? 'awas' : 'surat')}<div><b>${jalan ? 'Surat Persetujuan sedang dibuat' : 'Surat Persetujuan Pimpinan Program Studi'}</b><br><span class="kecil">${jalan ? 'Biasanya selesai dalam beberapa detik.' : e === 'Terkirim' ? 'Terkirim ke email mahasiswa, ' + tgl(p.emailPada, 'wib') : 'Emailnya belum terkirim. Surat tetap bisa diunduh di sini.'}</span></div>${jalan ? '' : `<button class="tbl tbl-kecil" data-k="cetak" data-jenis="pkm" ${d}>${ik('unduh', 15)}Unduh Surat</button>`}${admin && !jalan ? (e === 'Gagal' ? `<button class="tbl tbl-kecil" data-k="kirimUlang" data-jenis="pkm" ${d}>Kirim Ulang</button>` : '') + `<button class="tbl tbl-kecil tbl-polos" style="color:inherit" data-k="cetakBaru" data-jenis="pkm" ${d}>Buat Ulang</button>` : ''}</div>`;
  }
};
/** Ganti satu baris pada daftar (pengabdian, prestasi, ajuan, jenis) dan kembalikan fungsi pembatalnya. */
function gantiDaftar(n, id, isi) {
  petaPgb = null;
  const i = S[n].findIndex(x => x.id === id), lama = S[n][i], baru = Object.assign({}, lama, isi, { id });
  if (i < 0) S[n].push(baru); else S[n][i] = baru;
  return () => { petaPgb = null; const j = S[n].findIndex(x => x.id === id); if (j < 0 || S[n][j] !== baru) return; if (lama) S[n][j] = lama; else S[n].splice(j, 1); };
}
function buangDaftar(n, id) { petaPgb = null; const i = S[n].findIndex(x => x.id === id), o = S[n][i]; if (i >= 0) S[n].splice(i, 1); return () => { petaPgb = null; if (o && !S[n].some(x => x.id === id)) S[n].splice(i, 0, o); }; }
function kirimTahap(id, jenis, u) {
  const p = cariPgb(id), dk = jenis === 'Dokumentasi', lokal = 'lokal-' + Date.now(); taruhBerkas(lokal, u.file.name, u.file);
  const dok = p.dok.concat({ id: lokal, jenis, nama: u.file.name, ukuran: u.file.size, versi: p.dok.filter(x => x.jenis === jenis).length + 1, oleh: S.saya.nama, waktu: Date.now() });
  if (!dk) S.par.dok = '';
  optimis({ nim: id, ubah: () => gantiDaftar('pgb', id, dk ? { dok } : { dok, status: jenis + ' Diajukan', diajukan: Date.now(), catatan: '', proses: 'Menyimpan…' }),
    janji: async () => panggil('pgb.unggah', { id, jenis, tiket: await u.janji }),
    berhasil: r => { const x = r.pgb && dokAkhir(r.pgb, jenis); if (x) taruhBerkas(x.id, u.file.name, u.file); roti(dk ? 'Dokumentasi tersimpan.' : jenis + ' terkirim dan menunggu keputusan Kaprodi.'); }, gagal: e => roti(jenis + ' belum terkirim. ' + (e.pesan || ''), 'galat') });
}
function putuskanPgb(id, setuju, alasan) {
  const p = cariPgb(id), tahap = tahapPgb(p), status = !setuju ? tahap + ' Ditolak' : tahap === 'Publikasi' ? 'Selesai' : tahap + ' Disetujui';
  optimis({ nim: id, aksi: 'pgb.putuskan', data: { id, tahap, diajukan: p.diajukan, keputusan: setuju ? 'setuju' : 'tolak', alasan },
    ubah: () => gantiDaftar('pgb', id, { status, catatan: alasan || '', riwayat: p.riwayat.concat({ tahap, keputusan: setuju ? 'Disetujui' : 'Ditolak', alasan: alasan || '', oleh: S.saya.nama, waktu: Date.now() }) }), berhasil: r => { if (r.perluSurat) terbitkan(id, 'pkm'); if (r.perluSuratUjian) terbitkan(p.nim, 'ujian'); if (r.mhs) delete S.riwayat[p.nim]; } });
  roti(setuju ? tahap + ' ' + p.nama + ' disetujui.' + (tahap === 'Proposal' ? ' Surat persetujuan sedang diterbitkan.' : tahap === 'Publikasi' ? ' Syarat T4 otomatis terpenuhi.' : '') : tahap + ' dikembalikan ke mahasiswa.', setuju ? '' : 'info');
}

/* ---------- Formulir pengabdian ---------- */
const RUAS_PGB = { judul: 'Judul Kegiatan', skema: 'Skema', prodi: 'Program Studi', mulai: 'Tanggal Mulai', selesai: 'Tanggal Selesai', lokasi: 'Lokasi Mitra', mitra: 'Nama Mitra', pimpinan: 'Pimpinan Mitra', telp: 'Telepon Mitra', ketua: 'Ketua Tim Pengusul', idKetua: 'NIP/NIDN/NIM Ketua', dosen: 'Pembimbing Pengabdian' };
const ARAB = /[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]/;
H.pgbForm = {
  peran: ['Mahasiswa', 'Admin'], menu: 'pengabdian', judul: p => jejak('Pengabdian', p.id ? 'Ubah Pengajuan' : 'Pengajuan Baru'), sisa: null,
  masuk(el) { el.innerHTML = ''; },
  gambar(el, par) {
    if (el.firstChild) return;
    const p = par.id ? cariPgb(par.id) : null, m = S.mhs.find(x => x.nim === (p ? p.nim : S.saya.id)); if (par.id && !p) return setTimeout(() => buka('pengabdian', null, true));
    const sisa = this.sisa, v = sisa ? sisa.d : p ? Object.assign({}, p, { mulai: p.mulai ? isoWib(p.mulai) : '', selesai: p.selesai ? isoWib(p.selesai) : '' }) : { ketua: m ? m.nama : '', idKetua: m ? m.nim : '', prodi: S.atur.programStudi }; this.sisa = null; this.kunci = sisa ? sisa.kunci : crypto.randomUUID ? crypto.randomUUID() : 'k' + Date.now() + Math.random();
    const r = (k, o) => { o = o || {}; return `<label class="ruas ${o.lebar ? 'lebar' : ''}"><span>${o.label || RUAS_PGB[k]}${o.opsional ? '' : ' <em>*</em>'}</span>${o.area ? `<textarea name="${k}" rows="2" maxlength="500" style="min-height:64px">${esc(v[k])}</textarea>` : `<input name="${k}" maxlength="200" value="${esc(v[k])}" placeholder="${esc(o.ph || '')}" ${o.atr || ''}>`}${o.ket ? `<small>${o.ket}</small>` : ''}</label>`; };
    const kirimLagi = !p || p.status === 'Draft' || p.status === 'Proposal Ditolak';
    el.innerHTML = `<div><button class="kembali" data-k="kembali">${ik('pkiri', 16)}Kembali</button><h1 style="font-size:26px;line-height:34px;font-weight:700;margin-top:8px">${p ? 'Ubah Pengajuan Pengabdian' : 'Pengajuan Pengabdian Baru'}</h1><p class="redup" style="margin-top:4px">Data ini tercetak di Surat Persetujuan Pimpinan Program Studi. Tulis dengan ejaan yang benar.</p></div>
      ${p && p.catatan ? `<div class="catatan"><b>Alasan penolakan:</b> ${esc(p.catatan)}</div>` : ''}
      <form id="fPgb" novalidate><datalist id="lSkema"><option value="P2DB"><option value="P2M"><option value="PkM-KI"></datalist><datalist id="lDosen">${unikUrut(S.dosen.map(x => x.nama).concat(S.mhs.flatMap(x => [x.pembimbing, x.pembimbing2]))).map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <div class="kartu isi"><h2 class="bagian">Kegiatan</h2><div class="grid2">${ruasMhs(p && p.nim)}${r('judul', { lebar: 1, area: 1 })}${r('skema', { ph: 'Contoh: P2DB, P2M, atau PkM-KI', atr: 'list="lSkema"' })}${r('prodi')}${r('mulai', { atr: 'type="date"' })}${r('selesai', { atr: 'type="date"' })}${r('dosen', { atr: 'list="lDosen"', ph: 'Nama lengkap dan gelar', ket: 'Pembimbing kegiatan pengabdian, bukan pembimbing tesis.' })}${r('emailDosen', { label: 'Email Pembimbing Pengabdian', opsional: 1, atr: 'type="email"', ket: 'Diisi agar kegiatan ini tampil di akun dosennya.' })}</div></div>
      <div class="kartu isi" style="margin-top:24px"><h2 class="bagian">Mitra dan Tim</h2><div class="grid2">${r('mitra')}${r('pimpinan', { ph: 'Nama lengkap dan gelar' })}${r('lokasi', { lebar: 1, ph: 'Alamat lengkap mitra' })}${r('telp', { ph: '08…', atr: 'type="tel"' })}<span class="md-sembunyi"></span>${r('ketua')}${r('idKetua', { ket: 'Isi NIM bila ketua timnya mahasiswa.' })}</div></div>
      ${kirimLagi ? '<div class="kartu isi" style="margin-top:24px"><h2 class="bagian">Berkas</h2><div class="grid2"><div data-lampir="Proposal"></div><div data-lampir="Surat Kerjasama Mitra"></div></div></div>' : ''}
      <div class="kaki-tetap"><button type="button" class="tbl tbl-polos" data-k="kembali">Batal</button>${kirimLagi ? '<button type="button" class="tbl" data-k="draftPgb">Simpan Draft</button><button class="tbl tbl-utama">Kirim ke Kaprodi</button>' : '<button class="tbl tbl-utama">Simpan</button>'}</div></form>`;
    const f = $('#fPgb'); this.L = {};
    $$('[data-lampir]', f).forEach(x => { const j = x.dataset.lampir, lama = p && dokAkhir(p, j); this.L[j] = lampiran(x, { label: j === 'Proposal' ? 'Proposal (PDF)' : 'Surat Kerjasama Mitra Pengabdian (PDF)', wajib: 1, nim: () => p ? p.nim : nimDari(f), lama: lama && lama.nama }); if (sisa && sisa.u[j]) this.L[j].pakai(sisa.u[j]); });
    f.elements.dosen.onchange = e => { const x = S.dosen.find(y => y.nama === e.target.value); if (x && !f.elements.emailDosen.value) f.elements.emailDosen.value = x.id; };
    if (f.elements._mhs) { if (sisa) f.elements._mhs.value = v._mhs || ''; f.elements._mhs.onchange = () => { const x = S.peta.get(nimDari(f)); if (!x) return; [['ketua', x.nama], ['idKetua', x.nim]].forEach(([k, n]) => { if (!f.elements[k].value) f.elements[k].value = n || ''; }); }; }
    f.addEventListener('submit', e => { e.preventDefault(); this.simpan(f, p, kirimLagi); });
  },
  simpan(f, p, kirim) {
    const d = bersih(Object.fromEntries(new FormData(f))), nim = p ? p.nim : nimDari(f), penuh = kirim || (p && p.status !== 'Draft' && p.status !== 'Proposal Ditolak'); $$('.pesan-salah', f).forEach(x => { if (!x.closest('[data-lampir]')) x.remove(); }); $$('.salah', f).forEach(x => x.classList.remove('salah'));
    const g = [], cek = (n, ok, t) => { const i = f.elements[n]; if (ok || !i || g.includes(i)) return; i.classList.add('salah'); const e = document.createElement('p'); e.className = 'pesan-salah'; e.textContent = t; i.after(e); g.push(i); };
    cek('_mhs', nim, 'Pilih mahasiswa dari daftar.'); cek('judul', d.judul, 'Judul kegiatan wajib diisi.');
    if (penuh) Object.keys(RUAS_PGB).forEach(k => cek(k, d[k], RUAS_PGB[k] + ' wajib diisi.'));
    Object.keys(RUAS_PGB).forEach(k => cek(k, !ARAB.test(d[k]), 'Tulis dengan huruf Latin agar tercetak di surat.'));
    if (d.telp) cek('telp', /^[+()\d][\d\s()+.-]{5,}$/.test(d.telp), 'Nomor telepon belum benar.'); if (d.mulai && d.selesai) cek('selesai', d.selesai >= d.mulai, 'Tanggal selesai tidak boleh sebelum tanggal mulai.'); if (d.emailDosen) cek('emailDosen', /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(d.emailDosen), 'Alamat email belum benar.');
    if (g.length) return g[0].focus();
    const kurang = kirim ? Object.keys(this.L).filter(j => !this.L[j].siap()) : [];
    if (kurang.length) { kurang.forEach(j => { this.L[j].galat = this.L[j].galat || 'Berkas ini wajib dilampirkan.'; this.L[j].gambar(); }); return $('.pesan-salah', f).scrollIntoView({ block: 'center' }); }
    const u = {}; Object.keys(this.L).forEach(j => { if (this.L[j].u && !this.L[j].u.galat) u[j] = this.L[j].u; });
    const kunci = this.kunci, id = p ? p.id : 'baru-' + kunci, now = Date.now(), m = S.peta.get(nim) || {}, data = Object.assign({}, d); delete data._mhs;
    const dok = (p ? p.dok : []).concat(Object.keys(u).map((j, i) => { const l = 'lokal-' + now + i; taruhBerkas(l, u[j].file.name, u[j].file); return { id: l, jenis: j, nama: u[j].file.name, ukuran: u[j].file.size, versi: (p ? p.dok.filter(x => x.jenis === j).length : 0) + 1, oleh: S.saya.nama, waktu: now }; }));
    optimis({ nim: id,
      ubah: () => { const b = gantiDaftar('pgb', id, Object.assign({}, data, { nim, nama: m.nama || (p && p.nama), mulai: d.mulai ? Date.parse(d.mulai + 'T00:00:00+07:00') : 0, selesai: d.selesai ? Date.parse(d.selesai + 'T00:00:00+07:00') : 0, dok, proses: kirim ? 'Mengirim…' : 'Menyimpan…' }, p ? {} : { semester: S.atur.tahunAkademik + ' ' + S.atur.semester, dibuat: now, riwayat: [], catatan: '' }, { status: kirim ? 'Proposal Diajukan' : p ? p.status : 'Draft' }, kirim ? { diajukan: now, catatan: '' } : {})); buka(p ? 'pgbDetail' : 'pengabdian', p ? { id } : { tab: S.saya.peran === 'Admin' ? 'semua' : 'saya' }); return b; },
      janji: async () => { const a = []; for (const j of Object.keys(u)) a.push({ jenis: j, tiket: await u[j].janji }); return panggil('pgb.simpan', { id: p && p.id, kunci, nim, data, dokumen: a, kirim }); },
      berhasil: r => { if (!p) buangDaftar('pgb', id); Object.keys(u).forEach(j => { const x = r.pgb && dokAkhir(r.pgb, j); if (x) taruhBerkas(x.id, u[j].file.name, u[j].file); }); roti(kirim ? 'Proposal terkirim dan menunggu persetujuan Kaprodi.' : p && p.status !== 'Draft' ? 'Data pengajuan tersimpan.' : 'Draft tersimpan.'); },
      gagal: e => roti('Pengajuan belum tersimpan. ' + (e.pesan || ''), 'galat', { label: 'Buka lagi', fn: () => { this.sisa = { d, u, kunci }; buka('pgbForm', p ? { id: p.id } : {}); } }) });
  }
};

/* ============================================================================
 *  PRESTASI MAHASISWA
 * ========================================================================== */
const TINGKAT = ['Program Studi', 'Fakultas', 'Universitas', 'Kabupaten/Kota', 'Provinsi', 'Nasional', 'Internasional'];
H.prestasi = {
  peran: ['Mahasiswa', 'Admin', 'Kaprodi'], judul: 'Prestasi Mahasiswa', ke: 1,
  kerangka: () => { const staf = S.saya.peran !== 'Mahasiswa'; return `<div class="kepala-hal"><div><h1>Prestasi Mahasiswa</h1><p>${staf ? 'Data dan bukti prestasi yang dicatat mahasiswa.' : 'Catat prestasi Anda dan lampirkan buktinya. Bisa ditambah kapan saja.'}</p></div><div class="aksi">${staf ? `<button class="tbl" data-k="eksporPrestasi" data-jenis="csv">${ik('unduh')}Ekspor CSV</button><button class="tbl" data-k="eksporPrestasi" data-jenis="xlsx">${ik('tabel')}Ekspor Excel</button>` : ''}${S.saya.peran === 'Kaprodi' ? '' : `<button class="tbl tbl-utama" data-k="formPrestasi">${ik('tambah')}Tambah Prestasi</button>`}</div></div>
    <div class="kartu saring" id="rSaring" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,1fr)"><div class="cari">${ik('cari', 18)}<input id="rCari" type="search" placeholder="Cari prestasi, nama, atau NIM" aria-label="Cari prestasi"></div><select id="rTingkat" aria-label="Saring tingkat"></select><select id="rTahun" aria-label="Saring tahun"></select></div><div class="kartu tabel-bungkus" id="rTabel"></div>`; },
  siap(el) { $('#rCari').oninput = tunda(() => { this.ke = 1; this.gambar(el); }, 120); ['#rTingkat', '#rTahun'].forEach(x => { $(x).onchange = () => { this.ke = 1; this.gambar(el); }; }); },
  daftar() { const q = $('#rCari').value.trim().toLowerCase(), t = $('#rTingkat').value, y = $('#rTahun').value; return S.prestasi.filter(o => (!q || (o.nama + ' ' + o.mahasiswa + ' ' + o.nim + ' ' + o.penyelenggara).toLowerCase().includes(q)) && (!t || o.tingkat === t) && (!y || isoWib(o.tanggal).slice(0, 4) === y)).sort((a, b) => b.tanggal - a.tanggal); },
  gambar() {
    isiPilihan($('#rTingkat'), [['', 'Semua Tingkat']].concat(TINGKAT.map(x => [x, x]))); isiPilihan($('#rTahun'), [['', 'Semua Tahun']].concat(unikUrut(S.prestasi.map(o => isoWib(o.tanggal).slice(0, 4)), 1).map(x => [x, x])));
    const mhs = S.saya.peran === 'Mahasiswa', ubah = S.saya.peran !== 'Kaprodi', h = halaman(this.daftar(), this.ke), ada = S.prestasi.length; this.ke = h.k; $('#rSaring').hidden = mhs && ada < 6;
    pasangHtml($('#rTabel'), h.total ? `<div class="gulir"><table class="jadi-kartu"><thead><tr><th>Prestasi</th>${mhs ? '' : '<th>Mahasiswa</th>'}<th>Tingkat</th><th>Penyelenggara</th><th>Tanggal</th><th style="text-align:right">Aksi</th></tr></thead><tbody>${h.isi.map(o => `<tr data-k="lihatPrestasi" data-id="${esc(o.id)}"><td class="penuh baca"><b style="font-weight:500">${esc(o.nama)}</b><span class="sub">${esc(o.capaian)}</span></td>${mhs ? '' : `<td class="penuh">${esc(o.mahasiswa)}<span class="sub">${esc(o.nim)}</span></td>`}<td><span class="pil ${o.tingkat === 'Internasional' || o.tingkat === 'Nasional' ? 'jingga' : 'ungu'}">${esc(o.tingkat)}</span></td><td class="redup sembunyi">${esc(o.penyelenggara)}</td><td class="redup rapat ujung">${tgl(o.tanggal)}</td><td class="ujung rapat penuh" style="text-align:right">${o.proses ? '<span class="redup aksi"><span class="putar mini"></span>Menyimpan…</span>' : `<span style="display:inline-flex"><button class="tbl tbl-kecil" data-k="lihatPrestasi" data-id="${esc(o.id)}" aria-label="Lihat bukti ${esc(o.nama)}">Lihat Bukti</button>${ubah ? `<button class="tbl tbl-ikon" data-k="formPrestasi" data-id="${esc(o.id)}" aria-label="Ubah ${esc(o.nama)}" title="Ubah">${ik('pensil', 17)}</button><button class="tbl tbl-ikon" data-k="hapusPrestasi" data-id="${esc(o.id)}" aria-label="Hapus ${esc(o.nama)}" title="Hapus">${ik('sampah', 17)}</button>` : ''}</span>`}</td></tr>`).join('')}</tbody></table></div>` + kakiTabel(h, 'prestasi', 'prestasi') : hampa(ada ? 'Tidak ada yang cocok' : 'Belum ada prestasi', ada ? 'Ubah kata kunci atau saringan.' : mhs ? 'Tambahkan juara lomba, penghargaan, publikasi, atau capaian lain beserta buktinya.' : 'Prestasi yang dicatat mahasiswa akan muncul di sini.', ada ? 'cari' : 'piala'));
  }
};
function formPrestasi(o, sisa) {
  const v = sisa ? sisa.d : o ? Object.assign({}, o, { tanggal: isoWib(o.tanggal) }) : {}, id = o ? o.id : sisa ? sisa.id : crypto.randomUUID ? crypto.randomUUID() : 'p' + Date.now() + Math.floor(Math.random() * 1e9); let L;
  modal(o ? 'Ubah Prestasi' : 'Tambah Prestasi', `<form novalidate><div class="grid2" style="gap:16px 20px">${ruasMhs(o && o.nim)}<label class="ruas lebar"><span>Nama Prestasi <em>*</em></span><input name="nama" maxlength="200" value="${esc(v.nama)}" placeholder="Contoh: Lomba Karya Tulis Ilmiah Pendidikan Islam"></label><label class="ruas"><span>Capaian <em>*</em></span><input name="capaian" maxlength="100" value="${esc(v.capaian)}" placeholder="Contoh: Juara 1, Best Paper"></label><label class="ruas"><span>Tingkat <em>*</em></span><select name="tingkat">${opsi([['', 'Pilih tingkat']].concat(TINGKAT.map(x => [x, x])), v.tingkat || '')}</select></label><label class="ruas"><span>Penyelenggara <em>*</em></span><input name="penyelenggara" maxlength="200" value="${esc(v.penyelenggara)}"></label><label class="ruas"><span>Tanggal <em>*</em></span><input name="tanggal" type="date" value="${esc(v.tanggal)}"></label><div class="lebar" data-lampir></div></div>${kakiModal('Simpan')}</form>`, { lebar: true,
    kirim(f, d) {
      bersih(d); const nim = o ? o.nim : nimDari(f), kosong = ['nama', 'capaian', 'tingkat', 'penyelenggara', 'tanggal'].filter(k => !d[k]); $$('.salah', f).forEach(x => x.classList.remove('salah')); kosong.forEach(k => f.elements[k].classList.add('salah'));
      if (!nim) return salahForm(f, 'Pilih mahasiswa dari daftar.'); if (kosong.length) { f.elements[kosong[0]].focus(); return salahForm(f, 'Lengkapi isian yang ditandai.'); } if (!L.siap()) return salahForm(f, 'Lampirkan bukti prestasi.');
      const u = L.u, isi = { nama: d.nama, capaian: d.capaian, tingkat: d.tingkat, penyelenggara: d.penyelenggara, tanggal: Date.parse(d.tanggal + 'T00:00:00+07:00') }; dlg.close();
      optimis({ nim: id, ubah: () => gantiDaftar('prestasi', id, Object.assign({ nim, mahasiswa: (S.peta.get(nim) || S.saya).nama, proses: 1 }, isi, u ? { namaFile: u.file.name, ukuran: u.file.size } : {})), janji: async () => panggil('prestasi.simpan', { id, nim, data: d, tiket: u ? await u.janji : '' }),
        berhasil: () => { if (u) BERKAS.delete('prestasi-' + id); roti('Prestasi tersimpan.'); }, gagal: e => roti('Prestasi belum tersimpan. ' + (e.pesan || ''), 'galat', { label: 'Buka lagi', fn: () => formPrestasi(o, { d, id, u }) }) });
    } });
  const f = $('form', dlg); L = lampiran($('[data-lampir]', dlg), { label: 'Bukti Prestasi (sertifikat, piagam, atau foto)', wajib: 1, gambar: 1, lama: o && o.namaFile, nim: () => o ? o.nim : nimDari(f) }); if (sisa && sisa.u) L.pakai(sisa.u);
}

/* ============================================================================
 *  AJUAN SURAT
 * ========================================================================== */
const KELAS_AJUAN = { Diajukan: 'tunggu', Ditolak: 'revisi', Disetujui: 'setuju' };
const antreanAjuan = () => S.ajuan.filter(a => a.status === 'Diajukan' && !a.proses).sort((a, b) => a.diajukan - b.diajukan);
const barisAjuan = (a, mhs) => `<tr data-k="${mhs ? '' : 'bukaAjuan'}" data-id="${esc(a.id)}"><td class="penuh"><b style="font-weight:500">${esc(a.namaJenis)}</b>${mhs ? '' : `<span class="sub">${esc(a.nama)} · ${esc(a.nim)}</span>`}${a.status === 'Ditolak' ? `<span class="sub baca" style="color:var(--revisi-t)">Catatan: ${esc(a.catatan)}</span>` : ''}</td><td class="redup rapat">${tgl(a.diajukan, 1)}</td><td class="ujung">${a.proses ? '<span class="redup aksi"><span class="putar mini"></span>Mengirim…</span>' : `<span class="pil ${KELAS_AJUAN[a.status]}">${a.status === 'Diajukan' ? 'Menunggu Kaprodi' : a.status}</span>`}</td><td class="ujung penuh rapat" style="text-align:right">${a.proses ? '' : a.status === 'Disetujui' ? (!a.statusEmail || a.statusEmail === 'Diproses' ? '<span class="redup aksi" style="display:inline-flex"><span class="putar mini"></span>Surat dibuat…</span>' : `${a.statusEmail === 'Gagal' && S.saya.peran === 'Admin' ? `<button class="tbl tbl-kecil" data-k="kirimUlang" data-jenis="ajuan" data-id="${esc(a.id)}">Kirim Ulang</button> ` : ''}<button class="tbl tbl-kecil" data-k="cetak" data-jenis="ajuan" data-id="${esc(a.id)}">${ik('unduh', 15)}Unduh Surat</button>`) : mhs ? (a.status === 'Ditolak' ? `<button class="tbl tbl-kecil" data-k="formAjuan" data-id="${esc(a.id)}" data-jenis="${esc(a.jenis)}">Perbaiki</button>` : '') : `<button class="tbl tbl-kecil" data-k="bukaAjuan" data-id="${esc(a.id)}">${a.status === 'Diajukan' ? labelPeriksa() : 'Lihat'}</button>`}</td></tr>`;
H.ajuan = {
  peran: ['Mahasiswa', 'Admin', 'Kaprodi'], judul: 'Ajuan Surat', ke: 1, tab: 'ajuan',
  kerangka: () => S.saya.peran === 'Mahasiswa' ? '<div><h1>Ajuan Surat</h1><p class="redup" style="margin-top:4px">Pilih surat yang Anda perlukan. Nama, NIM, dan program studi terisi otomatis. Rincian tesis Anda periksa atau lengkapi saat mengajukan.</p></div><div class="kisi" id="jKartu"></div><div class="kartu tabel-bungkus" id="jTabel"></div>' :
    `<div class="kepala-hal"><div><h1>Ajuan Surat</h1><p>Permohonan surat dari mahasiswa dan pengelolaan jenis surat.</p></div><div class="aksi" id="jAksi"></div></div><div class="tab" id="jTab" role="tablist"></div><div id="jDaftar" class="tumpuk"><div class="kartu saring" style="grid-template-columns:minmax(0,2fr) minmax(0,1fr) minmax(0,1fr)"><div class="cari">${ik('cari', 18)}<input id="jCari" type="search" placeholder="Cari nama atau NIM" aria-label="Cari ajuan"></div><select id="jJenis" aria-label="Saring jenis surat"></select><select id="jStatus" aria-label="Saring status">${opsi([['', 'Semua Status'], ['Diajukan', 'Menunggu Kaprodi'], ['Disetujui', 'Disetujui'], ['Ditolak', 'Ditolak']])}</select></div><div class="kartu tabel-bungkus" id="jTabel"></div></div><div id="jKartu" class="kisi" hidden></div>`,
  siap(el) { if ($('#jCari')) { $('#jCari').oninput = tunda(() => { this.ke = 1; this.gambar(el); }, 120); ['#jJenis', '#jStatus'].forEach(x => { $(x).onchange = () => { this.ke = 1; this.gambar(el); }; }); } },
  gambar() {
    if (S.saya.peran === 'Mahasiswa') return this.mahasiswa();
    pasangHtml($('#jTab'), [['ajuan', 'Permohonan'], ['jenis', 'Jenis Surat']].map(([i, t]) => `<button role="tab" aria-selected="${this.tab === i}" class="${this.tab === i ? 'aktif' : ''}" data-k="tabAjuan" data-tab="${i}">${t}</button>`).join(''));
    const j = this.tab === 'jenis'; $('#jDaftar').hidden = j; $('#jKartu').hidden = !j;
    pasangHtml($('#jAksi'), j ? `<button class="tbl tbl-utama" data-k="formJenis">${ik('tambah')}Tambah Jenis Surat</button>` : S.saya.peran === 'Admin' ? `<button class="tbl tbl-utama" data-k="ajuanStaf">${ik('tambah')}Ajukan untuk Mahasiswa</button>` : '<i hidden></i>');
    if (j) return pasangHtml($('#jKartu'), S.jenis.map(x => `<article class="kartu syarat"><div class="atas"><h3 style="margin:0">${esc(x.nama)}</h3><span class="pil ${x.aktif ? 'setuju' : 'kosong'}">${x.aktif ? 'Aktif' : 'Nonaktif'}</span></div><p class="redup">${x.lengkap ? 'Bisa diajukan setelah enam syarat disetujui. ' : 'Bisa diajukan kapan saja. '}${x.bawaan ? 'Format sesuai berkas Word prodi.' : x.ruas.length ? 'Isian tambahan: ' + esc(x.ruas.join(', ')) + '.' : 'Tanpa isian tambahan.'}</p><div class="bawah"><button class="tbl" data-k="contohSurat" data-jenis="${esc(x.id)}">${ik('mata', 18)}Contoh</button><button class="tbl" data-k="formJenis" data-id="${esc(x.id)}">${ik('pensil', 17)}Ubah</button></div></article>`).join(''));
    isiPilihan($('#jJenis'), [['', 'Semua Jenis Surat']].concat(S.jenis.map(x => [x.id, x.nama])));
    const q = $('#jCari').value.trim().toLowerCase(), t = $('#jJenis').value, s = $('#jStatus').value, a = S.ajuan.filter(x => (!q || (x.nama + ' ' + x.nim).toLowerCase().includes(q)) && (!t || x.jenis === t) && (!s || x.status === s)).sort((x, y) => (y.status === 'Diajukan') - (x.status === 'Diajukan') || y.diajukan - x.diajukan), h = halaman(a, this.ke); this.ke = h.k;
    pasangHtml($('#jTabel'), h.total ? `<div class="gulir"><table class="jadi-kartu"><thead><tr><th>Surat & Mahasiswa</th><th>Diajukan</th><th>Status</th><th style="text-align:right">Aksi</th></tr></thead><tbody>${h.isi.map(x => barisAjuan(x)).join('')}</tbody></table></div>` + kakiTabel(h, 'ajuan', 'ajuan') : hampa(S.ajuan.length ? 'Tidak ada yang cocok' : 'Belum ada ajuan surat', S.ajuan.length ? 'Ubah kata kunci atau saringan.' : 'Permohonan mahasiswa akan muncul di sini.', S.ajuan.length ? 'cari' : 'surat'));
  },
  mahasiswa() {
    const m = S.mhs[0]; if (!m) return;
    pasangHtml($('#jKartu'), S.jenis.map(x => {
      const n = jumlahSetuju(m), kunci = x.lengkap && !m.memenuhi, tunggu = S.ajuan.some(a => a.jenis === x.id && a.status === 'Diajukan'), otomatis = x.id === 'sidang' && m.memenuhi && (m.statusEmail === 'Terkirim' || m.statusEmail === 'Gagal');
      return `<article class="kartu syarat"><div class="atas"><h3 style="margin:0">${esc(x.nama)}</h3>${tunggu ? '<span class="pil tunggu">Menunggu Kaprodi</span>' : kunci ? '<span class="pil kosong">Belum terbuka</span>' : ''}</div><p class="redup">${kunci ? `Terbuka setelah enam syarat tesis disetujui. Saat ini ${n} dari 6.` : x.id === 'sidang' ? 'Surat untuk mendaftar ujian tesis. Anda mengisi judul tesis dan dua pembimbing tesis.' + (otomatis ? ' Suratnya sudah terbit dan bisa diunduh.' : '') : x.ruas.length ? 'Anda mengisi: ' + esc(x.ruas.concat(ruasTesis(x).length ? ['rincian tesis'] : []).join(', ').toLowerCase()) + '.' : 'Semua data terisi otomatis.'}</p><div class="bawah">${otomatis ? `<button class="tbl" data-k="cetak" data-jenis="ujian" data-id="${esc(m.nim)}">${ik('unduh', 17)}Unduh</button>` : ''}<button class="tbl ${otomatis ? '' : 'tbl-utama'}" data-k="formAjuan" data-jenis="${esc(x.id)}" ${kunci || tunggu ? 'disabled' : ''}>Ajukan</button></div></article>`;
    }).join('') || `<div class="kartu lebar-penuh">${hampa('Belum ada surat yang dibuka', 'Hubungi Admin program studi.', 'surat')}</div>`);
    const a = S.ajuan.slice().sort((x, y) => y.diajukan - x.diajukan);
    pasangHtml($('#jTabel'), `<div class="kepala-kartu"><h2>Riwayat Ajuan</h2></div>` + (a.length ? `<div class="gulir"><table class="jadi-kartu"><tbody>${a.map(x => barisAjuan(x, 1)).join('')}</tbody></table></div>` : hampa('Belum ada ajuan', 'Status dan surat yang sudah jadi akan muncul di sini.', 'surat')));
  }
};
/** Rincian tesis yang tercetak pada surat ini (sama dengan aturan di server). */
const RUAS_TESIS = [['judulPenelitian', 'Judul Tesis', /\{\{JUDUL_(TESIS|PENELITIAN)\}\}/], ['pembimbing', 'Pembimbing Tesis 1', /\{\{PEMBIMBING1?\}\}/], ['pembimbing2', 'Pembimbing Tesis 2', /\{\{PEMBIMBING2\}\}/]];
const ruasTesis = j => RUAS_TESIS.filter(x => j.bawaan || x[2].test(j.isi));
const isiTesis = (kunci, v) => `<datalist id="lPembT">${unikUrut(S.dosen.map(x => x.nama).concat(S.mhs.flatMap(x => [x.pembimbing, x.pembimbing2]))).map(x => `<option value="${esc(x)}">`).join('')}</datalist>` + RUAS_TESIS.filter(x => kunci.includes(x[0])).map(([k, l]) => `<label class="ruas lebar"><span>${l} <em>*</em></span>${k === 'judulPenelitian' ? `<textarea name="${k}" rows="2" maxlength="500" style="min-height:64px">${esc(v[k])}</textarea>` : `<input name="${k}" maxlength="150" list="lPembT" autocomplete="off" value="${esc(v[k])}" placeholder="Nama lengkap dan gelar">`}</label>`).join('');
/** Pemeriksaan yang sama untuk formulir ajuan dan Data Saya; mengembalikan pesan bila ada yang salah. */
function salahTesis(f, d, kunci, wajib) {
  for (const [k, l] of RUAS_TESIS.filter(x => kunci.includes(x[0]))) { const g = !d[k] && wajib.includes(k) ? l + ' wajib diisi.' : ARAB.test(d[k]) ? 'Tulis dengan huruf Latin agar tercetak di surat.' : ''; if (g) { f.elements[k].classList.add('salah'); f.elements[k].focus(); return g; } }
  if (d.pembimbing && d.pembimbing2 && d.pembimbing.toLowerCase() === d.pembimbing2.toLowerCase()) { f.elements.pembimbing2.classList.add('salah'); return 'Pembimbing Tesis 1 dan 2 tidak boleh orang yang sama.'; }
  return '';
}
const dataAjuan = (m, semua) => `<dl class="grid2 data-otomatis" style="gap:12px 24px">${[['Nama', m.nama], ['NIM', m.nim], ['Program Studi', S.atur.programStudi]].concat(semua ? [['Judul Tesis', m.judulPenelitian || 'Belum diisi'], ['Pembimbing Tesis 1', m.pembimbing], ['Pembimbing Tesis 2', m.pembimbing2 || 'Belum diisi']] : []).map(x => `<div class="${x[0] === 'Judul Tesis' || x[0] === 'Program Studi' ? 'lebar' : ''}"><dt>${x[0]}</dt><dd>${esc(x[1])}</dd></div>`).join('')}</dl>`;
function formAjuan(jenis, nim, lama, sisa) {
  const j = S.jenis.find(x => x.id === jenis), m = S.peta.get(nim); if (!j || !m) return;
  const v = sisa ? sisa.isian : (lama && lama.isian) || {}, rt = ruasTesis(j).map(x => x[0]), vt = sisa ? sisa.tesis : lama && lama.tesis && lama.tesis.pembimbing ? lama.tesis : m;
  modal(j.nama, `<form novalidate><p class="redup">Nama, NIM, dan program studi tercetak otomatis. ${rt.length ? 'Lengkapi rincian tesis di bawah sesuai yang harus tercetak di surat.' : ''}</p>${dataAjuan(m)}${lama && lama.catatan ? `<div class="catatan"><b>Catatan Kaprodi:</b> ${esc(lama.catatan)}</div>` : ''}${rt.length ? `<div class="grid2" style="gap:16px 20px">${isiTesis(rt, vt)}</div>` : ''}${j.ruas.map((l, i) => `<label class="ruas"><span>${esc(l)} <em>*</em></span><input name="r${i}" maxlength="300" value="${esc(v[l])}"></label>`).join('')}${kakiModal('Kirim Ajuan')}</form>`, {
    kirim(f, d) {
      bersih(d); const isian = {}, tesis = {}; $$('.salah', f).forEach(x => x.classList.remove('salah')); rt.forEach(k => { tesis[k] = d[k]; });
      const gt = salahTesis(f, tesis, rt, rt); if (gt) return salahForm(f, gt); j.ruas.forEach((l, i) => { isian[l] = String(d['r' + i] || '').trim(); });
      const kosong = j.ruas.findIndex(l => !isian[l] || ARAB.test(isian[l])); if (kosong >= 0) { const i = f.elements['r' + kosong]; i.classList.add('salah'); i.focus(); return salahForm(f, isian[j.ruas[kosong]] ? 'Tulis dengan huruf Latin agar tercetak di surat.' : j.ruas[kosong] + ' wajib diisi.'); }
      const id = lama ? lama.id : crypto.randomUUID ? crypto.randomUUID() : 'a' + Date.now() + Math.floor(Math.random() * 1e9); dlg.close();
      optimis({ nim: id, aksi: 'ajuan.kirim', data: { id, nim, jenis, isian, tesis }, ubah: () => gantiDaftar('ajuan', id, { nim, nama: m.nama, jenis, namaJenis: j.nama, isian, tesis, status: 'Diajukan', catatan: '', diajukan: Date.now(), proses: 1 }), berhasil: () => roti('Ajuan ' + j.nama + ' terkirim. Hasilnya dikirim ke email.'), gagal: e => roti(e.pesan || 'Ajuan belum terkirim.', 'galat', { label: 'Buka lagi', fn: () => formAjuan(jenis, nim, lama, { isian, tesis }) }) });
    } });
}
function bukaAjuan(id) {
  const a = S.ajuan.find(x => x.id === id); if (!a) return;
  const m = S.peta.get(a.nim), j = S.jenis.find(x => x.id === a.jenis) || {}, putus = S.saya.peran === 'Kaprodi' && a.status === 'Diajukan';
  modal(a.namaJenis, `<form><div class="aksi"><span class="pil ${KELAS_AJUAN[a.status]}">${a.status === 'Diajukan' ? 'Menunggu Kaprodi' : a.status}</span><span class="redup kecil">Diajukan ${tgl(a.diajukan, 'wib')}</span></div>${m ? dataAjuan(Object.assign({}, m, a.tesis), 1) : ''}${Object.keys(a.isian).length ? `<dl class="grid2" style="gap:12px 24px">${Object.keys(a.isian).map(k => `<div><dt>${esc(k)}</dt><dd>${esc(a.isian[k])}</dd></div>`).join('')}</dl>` : ''}
    ${a.catatan ? `<div class="catatan"><b>Catatan:</b> ${esc(a.catatan)}</div>` : ''}${a.putus && a.status !== 'Diajukan' ? `<p class="redup kecil">${a.status} oleh ${esc(a.pemutus)}, ${tgl(a.putus, 'wib')}${a.status === 'Disetujui' ? (a.ttd ? ', dengan tanda tangan dan stempel digital' : ', tanpa tanda tangan digital') : ''}</p>` : ''}
    <button type="button" class="tbl" data-k="pratinjauAjuan" data-id="${esc(a.id)}">${ik('mata', 18)}Pratinjau Surat</button>
    ${putus ? `<label class="saklar"><input type="checkbox" name="ttd" ${j.ttd ? 'checked' : ''}><i></i><span>Bubuhkan tanda tangan dan stempel digital saya</span></label><p class="redup kecil" style="margin-top:0">Bila tidak dicentang, kolom tanda tangan dibiarkan kosong untuk ditandatangani basah.</p><div class="modal-kaki"><button type="button" class="tbl tbl-polos" data-k="tutupModal">Batal</button><button type="button" class="tbl tbl-tolak" data-k="tolakAjuan" data-id="${esc(a.id)}">Tolak</button><button class="tbl tbl-setuju">${ik('cek', 18)}Setujui & Terbitkan</button></div>` : `${a.status === 'Diajukan' ? '<p class="redup kecil">Hanya Kaprodi yang bisa menyetujui atau menolak ajuan ini.</p>' : ''}<div class="modal-kaki"><button type="button" class="tbl tbl-polos" data-k="tutupModal">Tutup</button></div>`}</form>`, { kirim(f, d) { if (!putus) return; dlg.close(); putuskanAjuan(id, true, '', !!d.ttd, a.diajukan); } });
}
function putuskanAjuan(id, setuju, catatan, ttd, diajukan) {
  const a = S.ajuan.find(x => x.id === id);
  optimis({ nim: id, aksi: 'ajuan.putuskan', data: { id, keputusan: setuju ? 'setuju' : 'tolak', catatan, ttd, diajukan: diajukan || a.diajukan }, ubah: () => gantiDaftar('ajuan', id, { status: setuju ? 'Disetujui' : 'Ditolak', catatan: catatan || '', putus: Date.now(), pemutus: S.saya.nama, ttd, statusEmail: '' }), berhasil: r => { if (r.perluSurat) terbitkan(id, 'ajuan'); } });
  roti(setuju ? a.namaJenis + ' ' + a.nama + ' disetujui dan sedang diterbitkan.' : 'Ajuan dikembalikan ke mahasiswa.', setuju ? '' : 'info');
}
const PENANDA = ['NAMA', 'NIM', 'PRODI', 'INSTITUSI', 'JUDUL_TESIS', 'PEMBIMBING1', 'PEMBIMBING2', 'TAHUN', 'TANGGAL'];
const jadiPenanda = l => l.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
function formJenis(id) {
  const j = S.jenis.find(x => x.id === id), v = j || { aktif: true, ruas: [], isi: 'Ketua Program Studi {{PRODI}} Fakultas Agama Islam {{INSTITUSI}} menerangkan bahwa:\n\nNama : {{NAMA}}\nNIM : {{NIM}}\nProgram Studi : {{PRODI}}\nPembimbing 1 : {{PEMBIMBING1}}\nPembimbing 2 : {{PEMBIMBING2}}\n\nadalah mahasiswa aktif pada semester ini.\n\nDemikian surat ini dibuat untuk digunakan sebagaimana mestinya.' }, b = j && j.bawaan, sak = (n, t, on) => `<label class="saklar"><input type="checkbox" name="${n}" ${on ? 'checked' : ''}><i></i>${t}</label>`;
  modal(j ? 'Ubah Jenis Surat' : 'Tambah Jenis Surat', `<form novalidate><label class="ruas"><span>Nama Surat <em>*</em></span><input name="nama" maxlength="100" value="${esc(v.nama)}" placeholder="Contoh: Surat Keterangan Aktif Kuliah"></label>${b ? '<p class="redup">Format surat ini mengikuti berkas Word prodi, jadi isinya tidak diubah di sini.</p>' : `<label class="ruas"><span>Judul pada Surat <em>*</em></span><input name="judul" maxlength="150" value="${esc(v.judul)}" placeholder="Contoh: SURAT KETERANGAN AKTIF KULIAH"></label>
    <label class="ruas"><span>Isian Tambahan untuk Mahasiswa</span><textarea name="ruas" rows="3" style="min-height:76px" placeholder="Satu isian per baris, misalnya:&#10;Keperluan">${esc(v.ruas.join('\n'))}</textarea></label>
    <div class="ruas"><label for="isiSurat" style="font-weight:500">Isi Surat <em style="color:var(--bahaya);font-style:normal">*</em></label><div class="cip penanda" id="jPenanda"></div><textarea id="isiSurat" name="isi" rows="12" style="margin-top:8px">${esc(v.isi)}</textarea><small>Kop, tanggal, dan kolom tanda tangan Ketua Program Studi ditambahkan otomatis. Baris “Label : isi” dirapikan menjadi tabel. Klik penanda untuk menyisipkannya.</small></div>`}
    <div class="aksi" style="gap:4px 24px">${sak('aktif', 'Bisa diajukan mahasiswa', v.aktif)}${sak('lengkap', 'Hanya setelah enam syarat disetujui', v.lengkap)}${b ? '' : sak('ttdMahasiswa', 'Sertakan kolom tanda tangan mahasiswa', v.ttdMahasiswa)}</div>${j && !b ? `<button type="button" class="kembali" style="color:var(--revisi-t)" data-k="hapusJenis" data-id="${esc(j.id)}">Hapus jenis surat ini</button>` : ''}${kakiModal('Simpan')}</form>`, { lebar: true,
    async kirim(f, d) {
      bersih(d); if (!d.nama) return salahForm(f, 'Nama surat wajib diisi.'); if (!b && (!d.judul || !d.isi)) return salahForm(f, 'Judul dan isi surat wajib diisi.');
      const pulih = sibuk($('.modal-kaki .tbl-utama', f), 'Memeriksa…');
      try { const r = await panggil('jenis.simpan', Object.assign(d, { id: j && j.id, aktif: !!d.aktif, lengkap: !!d.lengkap, ttdMahasiswa: !!d.ttdMahasiswa })); terapkan(r); dlg.close(); gambarUlang(); roti('Jenis surat tersimpan.', '', { label: 'Lihat contoh', fn: () => K.contohSurat({ jenis: r.jenis.id }) }); if (S.perluSinkron) sinkron(); } catch (e) { pulih(); if (dlg.open) salahForm(f, e.pesan); }
    } });
  const f = $('form', dlg), w = $('#jPenanda'); if (!w) return;
  const isi = () => { w.innerHTML = PENANDA.concat(f.elements.ruas.value.split('\n').map(x => jadiPenanda(x.trim())).filter(Boolean)).map(x => `<button type="button" data-sisip="${esc(x)}">${esc(x)}</button>`).join(''); }; isi(); f.elements.ruas.oninput = isi;
  w.onclick = e => { const x = e.target.dataset.sisip, t = f.elements.isi; if (!x) return; t.setRangeText('{{' + x + '}}', t.selectionStart, t.selectionEnd, 'end'); t.focus(); };
}

/* ---------- Rekap PDF: tabel mendatar A4, dibuat di browser ---------- */
function pdfTabel(judul, sub, kepala, baris, lebar) {
  const uk = document.createElement('canvas').getContext('2d'), L = (t, b) => { uk.font = (b ? 'bold ' : '') + '8px Helvetica, Arial, sans-serif'; return uk.measureText(t).width; }, X = t => String(t === null || t === undefined ? '' : t).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[‘’ʿʾ]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\x7e]/g, '?'), E = t => t.replace(/([\\()])/g, '\\$1'), hal = [];
  const bagi = (t, w, b) => { const h = []; let l = ''; X(t).split(' ').forEach(k => { while (L(k, b) > w) { let n = k.length; while (n > 1 && L(k.slice(0, n), b) > w) n--; if (l) { h.push(l); l = ''; } h.push(k.slice(0, n)); k = k.slice(n); } if (L(l ? l + ' ' + k : k, b) > w) { h.push(l); l = k; } else l = l ? l + ' ' + k : k; }); h.push(l); return h; };
  let s, y; const tulis = (t, x, yy, b, u) => { s += `BT /F${b ? 2 : 1} ${u || 8} Tf ${x.toFixed(1)} ${yy.toFixed(1)} Td (${E(X(t))}) Tj ET\n`; };
  const barisT = (sel, b) => { const p = sel.map((t, i) => bagi(t, lebar[i] - 8, b)), t = Math.max(...p.map(x => x.length)) * 10 + 8; if (y - t < 36) baru(); if (b) s += `.92 .93 .97 rg 36 ${(y - t).toFixed(1)} ${lebar.reduce((a, c) => a + c, 0)} ${t} re f 0 g\n`; let x = 36; p.forEach((q, i) => { q.forEach((l, n) => tulis(l, x + 4, y - 12 - n * 10, b)); x += lebar[i]; }); y -= t; s += `.8 G .5 w 36 ${y.toFixed(1)} m ${x} ${y.toFixed(1)} l S 0 G\n`; };
  const baru = () => { if (s) hal.push(s); s = ''; y = 559; if (!hal.length) { tulis(judul, 36, y - 10, 1, 14); tulis(sub, 36, y - 26, 0, 9); y -= 40; } barisT(kepala, 1); };
  baru(); baris.forEach(b => barisT(b)); hal.push(s);
  const o = ['<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Kids[${hal.map((_, i) => 5 + i * 2 + ' 0 R').join(' ')}]/Count ${hal.length}>>`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>', '<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold>>'];
  hal.forEach((h, i) => { h += `BT /F1 8 Tf 760 20 Td (${i + 1} / ${hal.length}) Tj ET\n`; o.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 842 595]/Resources<</Font<</F1 3 0 R/F2 4 0 R>>>>/Contents ${6 + i * 2} 0 R>>`, `<</Length ${h.length}>>stream\n${h}endstream`); });
  let d = '%PDF-1.4\n'; const pos = o.map((x, i) => { const n = d.length; d += `${i + 1} 0 obj\n${x}\nendobj\n`; return n; }), m = d.length;
  d += `xref\n0 ${o.length + 1}\n0000000000 65535 f \n${pos.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer<</Size ${o.length + 1}/Root 1 0 R>>\nstartxref\n${m}\n%%EOF`;
  return new Blob([d], { type: 'application/pdf' });
}

/* ============================================================================
 *  EKSPOR (dibuat di browser, mengikuti saringan yang aktif)
 * ========================================================================== */
const KEPALA_REKAP = ['NIM', 'Nama', 'Email', 'Pembimbing Tesis 1', 'Pembimbing Tesis 2', 'Tahun', 'Judul Tesis', 'Judul Pengabdian', 'Tempat Pelaksanaan'].concat(KODE.map(k => k + ' ' + SINGKAT[k]), ['Disetujui', 'Memenuhi Syarat', 'Surat Kesiapan Sidang', 'Status Pengabdian', 'Sertifikat T2 Disetujui', 'Jumlah Prestasi']);
const barisRekap = m => { const pg = pgbMhs(m.nim).find(p => p.status !== 'Draft') || {}; return [m.nim, m.nama, m.email, m.pembimbing, m.pembimbing2 || '', m.tahun, m.judulPenelitian, pg.judul || m.judulPengabdian, pg.lokasi || m.tempat].concat(KODE.map(k => syarat(m, k).status), [jumlahSetuju(m), m.memenuhi ? 'Sudah' : 'Belum', m.statusEmail || '', pg.status || '', setujuT2(m), S.prestasi.filter(o => o.nim === m.nim).length]); };
function csv(baris) { return new Blob(['\ufeff' + baris.map(b => b.map(v => { let s = String(v === null || v === undefined ? '' : v); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }); }
function xlsx(baris, lebar) {
  const X = s => String(s === null || s === undefined ? '' : s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, c => PETA_ESC[c]), kol = i => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
  const P = 'http://schemas.openxmlformats.org/', K = '<' + '?xml version="1.0" encoding="UTF-8" standalone="yes"?' + '>', akhir = kol(baris[0].length - 1) + baris.length;
  const isi = baris.map((b, r) => `<row r="${r + 1}">` + b.map((v, c) => typeof v === 'number' ? `<c r="${kol(c)}${r + 1}"><v>${v}</v></c>` : `<c r="${kol(c)}${r + 1}" t="inlineStr"${r ? '' : ' s="1"'}><is><t xml:space="preserve">${X(v)}</t></is></c>`).join('') + '</row>').join('');
  const berkas = {
    '[Content_Types].xml': `${K}<Types xmlns="${P}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    '_rels/.rels': `${K}<Relationships xmlns="${P}package/2006/relationships"><Relationship Id="r1" Type="${P}officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${K}<workbook xmlns="${P}spreadsheetml/2006/main" xmlns:r="${P}officeDocument/2006/relationships"><sheets><sheet name="Rekap" sheetId="1" r:id="r1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${K}<Relationships xmlns="${P}package/2006/relationships"><Relationship Id="r1" Type="${P}officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="r2" Type="${P}officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${K}<styleSheet xmlns="${P}spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF2F3185"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf xfId="0"/><xf xfId="0" fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    'xl/worksheets/sheet1.xml': `${K}<worksheet xmlns="${P}spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${lebar.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${isi}</sheetData><autoFilter ref="A1:${akhir}"/></worksheet>`
  };
  const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = u => { let c = ~0; for (let i = 0; i < u.length; i++) c = T[(c ^ u[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const enc = new TextEncoder(), lokal = [], pusat = []; let geser = 0;
  Object.keys(berkas).forEach(n => {
    const nm = enc.encode(n), d = enc.encode(berkas[n]), h = [20, 0, 0, 0, 0x5A21, 0], v = new DataView(new ArrayBuffer(26)), c = crc(d);
    h.slice(0, 5).forEach((x, i) => v.setUint16(i * 2, x, true)); v.setUint32(10, c, true); v.setUint32(14, d.length, true); v.setUint32(18, d.length, true); v.setUint16(22, nm.length, true);
    lokal.push(new Uint8Array([80, 75, 3, 4]), v.buffer, nm, d);
    const e = new DataView(new ArrayBuffer(16)); e.setUint32(12, geser, true);
    pusat.push(new Uint8Array([80, 75, 1, 2, 20, 0]), v.buffer, e.buffer.slice(2), nm); geser += 30 + nm.length + d.length;
  });
  const besar = pusat.reduce((a, x) => a + x.byteLength, 0), z = new DataView(new ArrayBuffer(22)), n = Object.keys(berkas).length;
  z.setUint32(0, 0x06054b50, true); z.setUint16(8, n, true); z.setUint16(10, n, true); z.setUint32(12, besar, true); z.setUint32(16, geser, true);
  return new Blob(lokal.concat(pusat, [z.buffer]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

/* ============================================================================
 *  TINDAKAN (satu pendengar klik untuk seluruh aplikasi)
 * ========================================================================== */
const kembali = () => { const p = S.par; if (S.hal === 'pgbDetail') return p.dari === 'antrean' ? buka('antrean') : p.dari === 'detail' ? buka('detail', { nim: (cariPgb(p.id) || {}).nim }) : buka('pengabdian'); if (S.hal === 'pgbForm') return p.id ? buka('pgbDetail', { id: p.id }) : buka('pengabdian'); if (S.hal === 'unggah') return S.saya.peran === 'Mahasiswa' ? buka('beranda') : buka('detail', { nim: p.nim, kode: p.kode, dari: p.dari }); if (S.hal === 'form' && p.nim) return S.asal === 'detail' ? buka('detail', { nim: p.nim }) : buka('daftar'); buka(p.dari === 'antrean' ? 'antrean' : 'daftar'); };
const K = {
  buka: d => buka(d.hal), kembali, tutupModal: () => dlg.close(), bukaMenu: () => { document.body.classList.add('menu-buka'); $('#menu button').focus(); }, tutupMenu: () => document.body.classList.remove('menu-buka'),
  tema() { const t = document.documentElement.dataset.tema === 'gelap' ? '' : 'gelap'; document.documentElement.dataset.tema = t; Simpan.taruh('tema', t); },
  keluar() {
    if (adaTertunda()) return konfirmasi('Masih menyimpan', '<p>Ada perubahan yang belum selesai disimpan. Bila keluar sekarang, perubahan itu bisa hilang.</p>', 'Tetap Keluar', 'tbl-bahaya', akhiri); akhiri();
    function akhiri() { const t = S.token; antar(JSON.stringify({ aksi: 'keluar', token: t }), { keepalive: true }).catch(() => {}); keluarkan(); }
  },
  modeMasuk(d) { M.mode = d.mode; gambarMasuk(); }, batalGoogle() { M.konfirmasi = M.hubungkan = null; gambarMasuk(); }, setujuGoogle: () => selesaikanGoogle({ tiket: M.konfirmasi.tiket }), masukGoogle: () => selesaikanGoogle({}),
  lupaSandi() { modal('Lupa Sandi', `<p>Hubungi Admin program studi untuk mendapatkan sandi baru. Sebutkan nama lengkap dan ${M.mode === 'Staf' ? 'email' : 'NIM'} Anda.${$('.tumpuk-google') ? ' Anda juga bisa langsung masuk dengan Google.' : ''}</p>${S.atur.kontakAdmin ? `<div class="kopi"><code style="font-family:inherit;font-weight:600">${esc(S.atur.kontakAdmin)}</code><button class="tbl tbl-kecil" data-k="salin" data-teks="${esc(S.atur.kontakAdmin)}">${ik('salin', 16)}Salin</button></div>` : ''}<div class="modal-kaki"><button class="tbl tbl-utama" data-k="tutupModal">Mengerti</button></div>`); },
  pakaiAlamat() { $('#fAlamat [name=url]').value = ALAMAT_INI; $('#fAlamat').requestSubmit(); },
  salinUrl(d, el) { K.salin({ teks: $('#fAlamat [name=url]').value.trim() }, el); }, matikanGoogle() { konfirmasi('Matikan Login Google', '<p>Tombol Google hilang dari halaman masuk. Semua orang tetap bisa masuk dengan sandi.</p>', 'Matikan', 'tbl-bahaya', async () => { try { await panggil('pengaturan.google', { matikan: true }); await sinkron(true); buka('atur', null, true); roti('Login Google dimatikan.'); } catch (e) { roti(e.pesan, 'galat'); } }); },
  lihatSandi(d, el) { const i = $('input', el.parentNode), t = i.type === 'password'; i.type = t ? 'text' : 'password'; el.setAttribute('aria-label', t ? 'Sembunyikan sandi' : 'Tampilkan sandi'); },
  async gantiPeran(d, el) { if (!d.peran) return modal('Ganti Peran', `<div class="tumpuk2">${S.saya.peranLain.map(x => `<button class="tbl tbl-penuh" data-k="gantiPeran" data-peran="${x}">${x}</button>`).join('')}</div>`); if (adaTertunda()) return roti('Tunggu sebentar, perubahan masih disimpan.', 'info'); const pulih = sibuk(el, 'Beralih…'); try { const x = await panggil('peran.ganti', { peran: d.peran }); if (dlg.open) dlg.close(); masuk(x); } catch (e) { pulih(); roti(e.pesan, 'galat'); } },
  keHal(d) { const h = H[d.t]; h.ke = Number(d.n); h.gambar($('#h-' + S.hal)); }, urutkan(d) { const h = H.daftar; h.arah = h.urut === d.id ? -h.arah : 1; h.urut = d.id; h.gambar(); const b = $(`[data-k=urutkan][data-id=${d.id}]`); if (b) b.focus(); },
  keDaftar: d => buka('daftar', { saring: { status: d.status, kode: d.kode } }), detail: d => buka('detail', { nim: d.nim }),
  periksa: d => buka('detail', { nim: d.nim, kode: d.kode, berkas: d.berkas, dari: S.par.dari || 'antrean' }),
  tab(d) { S.par.kode = d.kode; S.par.berkas = ''; gambarUlang(); const b = $('#tTab .aktif'); if (b) b.focus({ preventScroll: true }); },
  setujui: d => setujui(d.nim, d.kode, d.berkas, d.lengkap), tolak: d => bukaTolak(d.nim, d.kode, d.berkas), koreksi: d => bukaKoreksi(d.nim, d.kode, d.berkas),
  pilihSertif(d) { S.par.berkas = d.berkas; gambarUlang(); },
  lengkapT2(d) { const l = !!d.lengkap, nim = d.nim; optimis({ nim, aksi: 'syarat.lengkap', data: { nim, lengkap: l }, ubah: () => gantiSyarat(nim, BERTAHAP, { lengkap: l }), berhasil: r => { delete S.riwayat[nim]; if (r.perluSurat) terbitkan(nim, 'ujian'); } }); roti(l ? 'Syarat T2 dinyatakan lengkap.' : 'Syarat T2 dibuka lagi untuk sertifikat tambahan.', l ? '' : 'info'); },
  keUnggah: d => buka('unggah', { nim: d.nim, kode: d.kode, ganti: d.ganti, dari: S.par.dari }), simpanUnggah() { const u = H.unggah.u; if (!u) return; kembali(); simpanUnggahan(u); }, batalPilih() { H.unggah.u = null; H.unggah.kemajuan(); },
  ulangiUnggah() { H.unggah.pilih(H.unggah.u.file); },
  lihatBerkas(d) { const s = itemS(S.peta.get(d.nim), d.kode, d.berkas); modal(d.kode + ' — ' + namaSyarat(d.kode), `<div class="berkas" style="margin:0 0 12px">${ik('berkas')}<span>${esc(s.namaFile)}</span></div><div class="kanvas" id="mKanvas" tabindex="0"></div><div class="modal-kaki"><button class="tbl tbl-polos" data-k="tutupModal">Tutup</button><button class="tbl tbl-utama" data-k="unduhBerkas" data-nim="${esc(d.nim)}" data-kode="${d.kode}" data-berkas="${esc(s.berkasId)}">${ik('unduh')}Unduh</button></div>`, { lebar: true }); tampilkanPdf($('#mKanvas'), ambilBerkas(d.nim, d.kode, false, s.berkasId)); },
  async unduhBerkas(d) { const nim = d.nim || S.par.nim, k = d.kode || S.par.kode; try { const o = await ambilBerkas(nim, k, false, d.berkas || S.par.berkas); unduh(o.nama, o.blob); } catch (e) { roti(e.pesan, 'galat'); } },
  ulangBerkas() { if (dlg.open) dlg.close(); else { H.detail.tampil = H.pgbDetail.tampil = null; gambarUlang(); } },
  kirimUlang(d) { const o = SURAT[d.jenis].cari(d.id); o.statusEmail = 'Diproses'; gambarUlang(); terbitkan(d.id, d.jenis, 'surat.kirimUlang'); },
  bukaPgb: d => { const p = cariPgb(d.id); if (p) buka('pgbDetail', { id: d.id, dari: d.dari || '' }); }, formPgb: d => buka('pgbForm', d.id ? { id: d.id } : {}), draftPgb() { H.pgbForm.simpan($('#fPgb'), S.par.id ? cariPgb(S.par.id) : null, false); },
  tabPgb(d) { H.pengabdian.tab = d.tab; H.pengabdian.ke = 1; gambarUlang(); const b = $('#gTab .aktif'); if (b) b.focus({ preventScroll: true }); }, urutPgb(d) { const h = H.pengabdian; h.arah = h.urut === d.id ? -h.arah : 1; h.urut = d.id; h.gambar(); },
  lihatDok(d) { let x; S.pgb.some(p => (x = p.dok.find(y => y.id === d.id))); if (x) lihatUmum(x.jenis, x.nama, () => ambilDok(x.id)); }, pilihDok(d) { S.par.dok = d.id; gambarUlang(); }, async unduhDok(d) { try { const o = await ambilDok(d.id); unduh(o.nama, o.blob); } catch (e) { roti(e.pesan, 'galat'); } },
  kirimTahap(d) { const l = H.pgbDetail.L[d.jenis], u = l && l.u; if (!u || u.galat) return; l.u = null; kirimTahap(d.id, d.jenis, u); },
  setujuPgb: d => putuskanPgb(d.id, true),
  tolakPgb(d) { const p = cariPgb(d.id), t = tahapPgb(p); modal('Tolak ' + t, `<form><p class="redup">Tulis alasan agar <b style="color:var(--teks)">${esc(p.nama)}</b> tahu apa yang harus diperbaiki.</p><label class="ruas"><span>Alasan Penolakan <em>*</em></span><textarea name="alasan" autofocus maxlength="1000"></textarea></label>${kakiModal('Konfirmasi Tolak', 'tbl-bahaya')}</form>`, { kirim(f, x) { const c = x.alasan.trim(); if (!c) return salahForm(f, 'Alasan wajib diisi.'); dlg.close(); putuskanPgb(d.id, false, c); } }); },
  statusPgb(d) {
    const p = cariPgb(d.id), n = TAHAP.indexOf(tahapPgb(p)), a = ['Draft'].concat(...TAHAP.slice(0, n + 1).map(t => [t + ' Diajukan', t + ' Ditolak'])).filter(x => x !== p.status);
    modal('Ubah Status Pengajuan', `<form><p class="redup">Status saat ini: <b style="color:var(--teks)">${esc(p.status)}</b>. Dipakai untuk membetulkan kekeliruan. Persetujuan tetap hanya oleh Kaprodi.</p><label class="ruas"><span>Status baru</span><select name="status">${opsi(a.map(x => [x, x]))}</select></label><label class="ruas"><span>Alasan <em>*</em></span><textarea name="alasan" maxlength="1000"></textarea></label>${kakiModal('Simpan Perubahan')}</form>`, { kirim(f, x) { const c = x.alasan.trim(); if (!c) return salahForm(f, 'Alasan wajib diisi.'); dlg.close(); optimis({ nim: p.id, aksi: 'pgb.status', data: { id: p.id, status: x.status, alasan: c }, ubah: () => gantiDaftar('pgb', p.id, { status: x.status, catatan: / Ditolak$/.test(x.status) ? c : '' }), berhasil: () => roti('Status pengajuan diperbarui.') }); } });
  },
  hapusPgb(d) { const p = cariPgb(d.id); konfirmasi('Hapus Pengajuan', `<p>Hapus pengajuan <b>${esc(p.id)}</b> milik ${esc(p.nama)} beserta seluruh berkas dan riwayatnya? Foldernya dipindahkan ke tempat sampah Google Drive.</p>`, 'Hapus', 'tbl-bahaya', () => { buka('pengabdian'); optimis({ nim: p.id, aksi: 'pgb.hapus', data: { id: p.id }, ubah: () => buangDaftar('pgb', p.id), berhasil: () => roti('Pengajuan ' + p.id + ' dihapus.') }); }); },
  eksporPgb(d) {
    const h = H.pengabdian, a = S.pgb.filter(p => p.status !== 'Draft' && (!h.rSem || p.semester === h.rSem) && (!h.rProdi || p.prodi === h.rProdi)).sort((x, y) => x.id.localeCompare(y.id)); if (!a.length) return roti('Tidak ada data untuk diekspor.', 'info');
    const n = 'Rekap Pengabdian ' + isoWib(Date.now());
    if (d.jenis === 'pdf') unduh(n + '.pdf', pdfTabel('Rekap Pengabdian Mahasiswa', (h.rProdi || 'Semua program studi') + ', ' + (h.rSem || 'semua semester') + '. ' + a.length + ' pengajuan. Dicetak ' + tgl(Date.now(), 'wib') + '.', ['ID', 'NIM', 'Nama', 'Judul', 'Mitra', 'Pembimbing', 'Semester', 'Status'], a.map(p => [p.id, p.nim, p.nama, p.judul, p.mitra, p.dosen, p.semester, p.status]), [68, 66, 100, 190, 104, 104, 62, 76]));
    else { const b = [['ID', 'NIM', 'Nama', 'Program Studi', 'Semester', 'Judul', 'Skema', 'Mitra', 'Lokasi', 'Mulai', 'Selesai', 'Ketua Tim', 'Pembimbing Pengabdian', 'Status', 'Alasan Penolakan']].concat(a.map(p => [p.id, p.nim, p.nama, p.prodi, p.semester, p.judul, p.skema, p.mitra, p.lokasi, tgl(p.mulai), tgl(p.selesai), p.ketua, p.dosen, p.status, p.catatan])); d.jenis === 'csv' ? unduh(n + '.csv', csv(b)) : unduh(n + '.xlsx', xlsx(b, [15, 14, 26, 30, 16, 44, 12, 26, 28, 14, 14, 26, 28, 20, 30])); }
    roti(a.length + ' pengajuan diekspor.');
  },
  formPrestasi: d => formPrestasi(d.id && S.prestasi.find(o => o.id === d.id)), lihatPrestasi(d) { const o = S.prestasi.find(x => x.id === d.id); if (o && !o.proses) lihatUmum(o.nama, o.namaFile, () => ambilUmum('prestasi-' + o.id, 'prestasi.ambil', { id: o.id })); },
  cariPrestasi(d) { buka('prestasi'); $('#rCari').value = d.nim; H.prestasi.gambar(); }, hapusPrestasi(d) { const o = S.prestasi.find(x => x.id === d.id); konfirmasi('Hapus Prestasi', `<p>Hapus <b>${esc(o.nama)}</b> beserta buktinya?</p>`, 'Hapus', 'tbl-bahaya', () => optimis({ nim: o.id, aksi: 'prestasi.hapus', data: { id: o.id }, ubah: () => buangDaftar('prestasi', o.id), berhasil: () => roti('Prestasi dihapus.') })); },
  eksporPrestasi(d) { const a = H.prestasi.daftar(); if (!a.length) return roti('Tidak ada data untuk diekspor.', 'info'); const b = [['NIM', 'Nama Mahasiswa', 'Prestasi', 'Capaian', 'Tingkat', 'Penyelenggara', 'Tanggal']].concat(a.map(o => [o.nim, o.mahasiswa, o.nama, o.capaian, o.tingkat, o.penyelenggara, tgl(o.tanggal)])), n = 'Prestasi Mahasiswa ' + isoWib(Date.now()); d.jenis === 'csv' ? unduh(n + '.csv', csv(b)) : unduh(n + '.xlsx', xlsx(b, [14, 28, 44, 18, 18, 30, 14])); roti(a.length + ' prestasi diekspor.'); },
  tabAntrean(d) { H.antrean.tab = d.tab; H.antrean.gambar(); $('#aTab .aktif').focus({ preventScroll: true }); }, tabAjuan(d) { H.ajuan.tab = d.tab; gambarUlang(); $('#jTab .aktif').focus({ preventScroll: true }); },
  formAjuan(d) { const a = d.id && S.ajuan.find(x => x.id === d.id); formAjuan(d.jenis, a ? a.nim : S.saya.id, a); }, bukaAjuan: d => bukaAjuan(d.id), formJenis: d => formJenis(d.id),
  ajuanStaf() { modal('Ajukan Surat untuk Mahasiswa', `<form novalidate>${ruasMhs()}<label class="ruas"><span>Jenis Surat</span><select name="jenis">${opsi(S.jenis.filter(x => x.aktif).map(x => [x.id, x.nama]))}</select></label>${kakiModal('Lanjut')}</form>`, { kirim(f, d) { const nim = nimDari(f), j = S.jenis.find(x => x.id === d.jenis); if (!nim) return salahForm(f, 'Pilih mahasiswa dari daftar.'); if (j.lengkap && !S.peta.get(nim).memenuhi) return salahForm(f, 'Surat ini baru bisa diajukan setelah enam syarat disetujui.'); formAjuan(d.jenis, nim); } }); },
  tolakAjuan(d) { modal('Tolak Ajuan Surat', `<form><label class="ruas"><span>Catatan untuk mahasiswa <em>*</em></span><textarea name="catatan" autofocus maxlength="1000"></textarea></label>${kakiModal('Konfirmasi Tolak', 'tbl-bahaya')}</form>`, { kirim(f, x) { const c = x.catatan.trim(); if (!c) return salahForm(f, 'Catatan wajib diisi.'); dlg.close(); putuskanAjuan(d.id, false, c, false); } }); },
  hapusJenis(d) { const j = S.jenis.find(x => x.id === d.id); konfirmasi('Hapus Jenis Surat', `<p>Hapus <b>${esc(j.nama)}</b>?</p>`, 'Hapus', 'tbl-bahaya', () => optimis({ nim: j.id, aksi: 'jenis.hapus', data: { id: j.id }, ubah: () => buangDaftar('jenis', j.id), berhasil: () => roti('Jenis surat dihapus.') })); },
  async pratinjauAjuan(d, el) { const w = document.createElement('div'); w.className = 'kanvas'; w.tabIndex = 0; el.replaceWith(w); tampilkanPdf(w, panggil('surat.contoh', { ajuan: d.id }).then(r => ({ nama: r.nama, blob: new Blob([b64KeByte(r.isi)], { type: 'application/pdf' }) }))); },
  async contohSurat(d, el) { const pulih = el && el.nodeType ? sibuk(el, 'Menyiapkan…') : () => {}; try { const r = await panggil('surat.contoh', { jenis: d.jenis }), j = S.jenis.find(x => x.id === d.jenis); modal((j ? j.nama : 'Surat Persetujuan PkM') + ' (contoh)', '<div class="kanvas" id="mKanvas" tabindex="0"></div><p class="redup kecil" style="margin-top:12px">Contoh tidak pernah memuat tanda tangan dan stempel.</p><div class="modal-kaki"><button class="tbl tbl-utama" data-k="tutupModal">Tutup</button></div>', { lebar: true }); tampilkanPdf($('#mKanvas'), Promise.resolve({ nama: r.nama, blob: new Blob([b64KeByte(r.isi)], { type: 'application/pdf' }) })); } catch (e) { roti(e.pesan, 'galat'); } finally { pulih(); } },
  cetak: (d, el) => cetak(d.id, d.jenis, false, el), cetakBaru: d => konfirmasi('Buat Ulang Surat', '<p>Surat dibuat ulang dengan data terbaru. Surat lama tetap tersimpan di Drive, dan email tidak dikirim lagi.</p>', 'Buat Ulang', '', () => { roti('Menyiapkan surat…', 'info'); cetak(d.id, d.jenis, true); }),
  tambahMhs: () => buka('form'), ubahMhs: d => buka('form', { nim: d.nim }), impor: bukaImpor,
  hapusMhs(d) {
    const m = S.peta.get(d.nim);
    konfirmasi('Hapus Mahasiswa', `<p>Hapus <b>${esc(m.nama)} (${esc(m.nim)})</b> beserta akun dan status keenam syaratnya? Data ini tidak bisa dikembalikan dari aplikasi. Berkas PDF dipindahkan ke folder Arsip Terhapus di Drive.</p>`, 'Hapus', 'tbl-bahaya', () => {
      if (S.hal === 'detail') buka('daftar');
      optimis({ nim: m.nim, aksi: 'mhs.hapus', data: { nim: m.nim }, ubah: () => { const i = S.mhs.indexOf(m); S.mhs = S.mhs.filter(x => x !== m); S.peta.delete(m.nim); return () => { S.mhs.splice(i, 0, m); S.peta.set(m.nim, m); }; }, berhasil: () => { roti(m.nama + ' dihapus.'); } });
    });
  },
  ekspor(d) { const a = H.daftar.daftar(); if (!a.length) return roti('Tidak ada data untuk diekspor.', 'info'); const b = [KEPALA_REKAP].concat(a.map(barisRekap)), n = 'Rekap Syarat Tesis ' + isoWib(Date.now()); d.jenis === 'csv' ? unduh(n + '.csv', csv(b)) : unduh(n + '.xlsx', xlsx(b, [14, 28, 30, 28, 28, 8, 36, 36, 22, 19, 19, 19, 19, 19, 19, 10, 16, 22, 22, 14, 12])); roti(a.length + ' mahasiswa diekspor.'); },
  eksporLog() { const a = H.log.daftar(); if (!a.length) return roti('Tidak ada log untuk diekspor.', 'info'); unduh('Log SIPENA Tesis ' + isoWib(Date.now()) + '.csv', csv([['Waktu', 'Pelaku', 'Peran', 'Aksi', 'Target', 'NIM', 'Syarat', 'Keterangan']].concat(a.map(l => [tgl(l.waktu, 'wib'), l.pelaku, l.peran, l.aksi, l.target, l.nim, l.kode, l.ket])))); },
  logLagi(d, el) { sibuk(el, 'Memuat…'); H.log.ambil(true); },
  tabPengguna(d) { H.pengguna.tab = d.tab; H.pengguna.ke = 1; $('#uCari').value = ''; H.pengguna.gambar(); $('#uTab .aktif').focus(); }, formStaf: d => formStaf(d.id ? S.staf.find(u => u.id === d.id && u.peran === d.peran) : null),
  hapusStaf(d) { const u = S.staf.find(x => x.id === d.id && x.peran === d.peran); konfirmasi('Hapus Akun Staf', `<p>Hapus akun <b>${esc(u.id)}</b> sebagai ${u.peran}? Orang ini langsung kehilangan akses.</p>`, 'Hapus', 'tbl-bahaya', () => optimis({ aksi: 'staf.hapus', data: { id: u.id, peran: u.peran }, ulang: 0, ubah: () => { const l = S.staf; S.staf = l.filter(x => x !== u); return () => { S.staf = l; }; }, berhasil: () => { roti('Akun ' + u.id + ' dihapus.'); } })); },
  statusAkun(d) { const on = S.akun[d.nim] !== false, m = S.peta.get(d.nim); optimis({ aksi: 'akun.status', data: { nim: d.nim, aktif: !on }, ubah: () => { S.akun[d.nim] = !on; return () => { S.akun[d.nim] = on; }; }, berhasil: () => { } }); roti('Akun ' + m.nama + (on ? ' dinonaktifkan.' : ' diaktifkan.')); },
  resetSandi(d) {
    const m = S.peta.get(d.nim);
    modal('Reset Sandi Mahasiswa', `<form><p class="redup">Buat sandi baru untuk <b style="color:var(--teks)">${esc(m.nama)} (${esc(m.nim)})</b>? Sandi lama langsung tidak berlaku dan mahasiswa keluar dari semua perangkat.</p>${kakiModal('Reset Sandi')}</form>`, {
      async kirim(f) { const sandi = sandiAcak(), pulih = sibuk($('.tbl-utama', f), 'Mereset…'); try { terapkan(await panggil('akun.reset', { nim: m.nim, sandi })); if (dlg.open) modalSandi('Reset Sandi Mahasiswa', m.nama, m.nim, sandi); else roti('Sandi direset, tetapi jendelanya sudah ditutup. Reset sekali lagi untuk melihat sandi baru.', 'info'); } catch (e) { pulih(); if (dlg.open) salahForm(f, e.pesan); } }
    });
  },
  resetStaf(d) {
    const u = S.staf.find(x => x.id === d.id && x.peran === d.peran);
    modal('Reset Sandi Staf', `<form><p class="redup">Buat sandi baru untuk <b style="color:var(--teks)">${esc(u.nama || u.id)} (${esc(u.id)})</b>? Sandi lama langsung tidak berlaku.</p>${kakiModal('Reset Sandi')}</form>`, {
      async kirim(f) { const sandi = sandiAcak(), pulih = sibuk($('.tbl-utama', f), 'Mereset…'); try { terapkan(await panggil('akun.reset', { staf: u.id, sandi })); modalSandi('Reset Sandi Staf', u.nama || u.id, u.id, sandi); } catch (e) { pulih(); if (dlg.open) salahForm(f, e.pesan); } }
    });
  },
  unduhSandi() { unduh('Sandi Awal Mahasiswa ' + isoWib(Date.now()) + '.csv', csv([['NIM', 'Nama', 'Email', 'Sandi Awal']].concat(S.sandiImpor || []))); },
  salin(d, el) {
    const ok = () => { const l = el.innerHTML; el.innerHTML = ik('cek', 16) + 'Tersalin'; setTimeout(() => { el.innerHTML = l; }, 1600); };
    const cara2 = () => { const t = document.createElement('textarea'); t.value = d.teks; t.style.cssText = 'position:fixed;opacity:0'; (dlg.open ? dlg : document.body).append(t); t.select(); let b = false; try { b = document.execCommand('copy'); } catch (e) { /* - */ } t.remove(); b ? ok() : roti('Salin secara manual: blok teksnya lalu tekan Ctrl+C.', 'info'); };
    navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(d.teks).then(ok, cara2) : cara2();
  },
  akunSaya() { modal('Akun Saya', `<dl style="gap:12px"><div><dt>Nama</dt><dd>${esc(S.saya.nama)}</dd></div><div><dt>Email</dt><dd>${esc(S.saya.id)}</dd></div><div><dt>Peran</dt><dd>${esc([S.saya.peran].concat(S.saya.peranLain).join(' dan '))}</dd></div></dl><div class="modal-kaki"><button class="tbl tbl-polos" data-k="tutupModal">Tutup</button><button class="tbl tbl-utama" data-k="ubahSandi">${ik('kunci', 16)}Ubah Sandi</button></div>`); },
  dataSaya() {
    const m = S.mhs[0], semua = RUAS_TESIS.map(x => x[0]);
    modal('Data Saya', `<form novalidate><dl class="grid2" style="gap:12px 24px"><div><dt>Nama</dt><dd>${esc(m.nama)}</dd></div><div><dt>NIM</dt><dd>${esc(m.nim)}</dd></div><div class="lebar"><dt>Email</dt><dd>${esc(m.email)}</dd></div>${S.saya.google ? `<div class="lebar"><dt>Akun Google untuk masuk</dt><dd>${esc(S.saya.google)}</dd></div>` : ''}</dl><p class="redup kecil">Bila nama, NIM, atau email keliru, hubungi Admin.</p><div class="grid2" style="gap:16px 20px">${isiTesis(semua, m).replace(/ <em>\*<\/em>/g, '')}</div><div class="modal-kaki"><button type="button" class="tbl tbl-tautan" style="margin-right:auto" data-k="ubahSandi">${ik('kunci', 16)}Ubah Sandi</button><button type="button" class="tbl tbl-polos" data-k="tutupModal">Batal</button><button class="tbl tbl-utama">Simpan</button></div></form>`, {
      kirim(f, d) { bersih(d); $$('.salah', f).forEach(x => x.classList.remove('salah')); const g = salahTesis(f, d, semua, ['pembimbing']); if (g) return salahForm(f, g); dlg.close(); const lama = {}; Object.keys(d).forEach(k => { lama[k] = m[k]; }); optimis({ nim: m.nim, aksi: 'profil.simpan', data: d, ubah: () => { Object.assign(S.mhs[0], d); return () => Object.assign(S.mhs[0], lama); }, berhasil: () => roti('Data Anda tersimpan.') }); }
    });
  },
  ubahSandi() {
    const r = (n, l, a) => `<div class="ruas"><label for="u-${n}" style="font-weight:500">${l}</label><span class="sandi" style="margin-top:6px"><input id="u-${n}" name="${n}" type="password" autocomplete="${a}"><button type="button" class="tbl tbl-ikon" data-k="lihatSandi" aria-label="Tampilkan sandi">${ik('mata')}</button></span></div>`;
    modal('Ubah Sandi', `<form>${S.saya.adaSandi === false ? '' : r('lama', 'Sandi lama', 'current-password')}${r('baru', 'Sandi baru (minimal 8 karakter)', 'new-password')}${r('ulang', 'Ulangi sandi baru', 'new-password')}${kakiModal('Simpan Sandi')}</form>`, {
      async kirim(f, d) { if (S.saya.adaSandi !== false && !d.lama) return salahForm(f, 'Isi sandi lama Anda.'); if (d.baru.length < 8) return salahForm(f, 'Sandi baru minimal 8 karakter.'); if (d.baru !== d.ulang) return salahForm(f, 'Ulangan sandi baru belum sama.'); const pulih = sibuk($('.modal-kaki .tbl-utama', f), 'Menyimpan…'); try { const x = await panggil('sandi.ubah', { lama: d.lama, baru: d.baru }, { ulang: 0 }); aturToken(x.token); S.saya.sandiAwal = false; S.saya.adaSandi = true; simpanLokal(); dlg.close(); gambarUlang(); roti('Sandi berhasil diubah.'); } catch (e) { pulih(); salahForm(f, e.pesan); } }
    });
  }
};
async function cetak(kunci, jenis, baru, el) {
  const pulih = el ? sibuk(el, 'Menyiapkan…') : () => {};
  try { const r = await panggil('surat.cetak', { kunci, jenis, perbarui: baru }, { ulang: baru ? 0 : 2 }); unduh(r.nama, new Blob([b64KeByte(r.isi)], { type: 'application/pdf' })); terapkan(r); gambarUlang(); if (baru) roti('Surat baru sudah diunduh.'); }
  catch (e) { roti(e.pesan, 'galat'); } finally { if (el && el.isConnected) pulih(); }
}

document.addEventListener('click', e => {
  const el = e.target.closest('[data-k]'); if (!el || el.disabled) return;
  if (e.target.closest('a, input, label.saklar') && el.tagName === 'TR') return;
  const f = K[el.dataset.k]; if (f) f(el.dataset, el, e);
});
document.addEventListener('change', e => {
  if (e.target.dataset.u !== 'statusStaf') return;
  const d = e.target.dataset, u = S.staf.find(x => x.id === d.id && x.peran === d.peran), on = e.target.checked;
  optimis({ aksi: 'staf.status', data: { id: u.id, peran: u.peran, aktif: on }, ubah: () => { u.aktif = on; return () => { u.aktif = !on; }; }, berhasil: () => { } });
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') document.body.classList.remove('menu-buka'); });
// Berkas mulai diambil saat kursor/jari menyentuh baris, jadi sering sudah siap ketika halaman terbuka
let tArah; document.addEventListener('pointerover', e => { const el = e.target.closest('[data-k=periksa],[data-k=lihatBerkas]'); clearTimeout(tArah); if (el && S.saya) tArah = setTimeout(() => S.saya && siapkanBerkas(el.dataset.nim, el.dataset.kode, el.dataset.berkas), 140); });
document.addEventListener('pointerdown', e => { const el = e.target.closest('[data-k=periksa],[data-k=lihatBerkas]'); if (el && S.saya) siapkanBerkas(el.dataset.nim, el.dataset.kode, el.dataset.berkas); }, { passive: true });

['pointerdown', 'keydown', 'scroll'].forEach(x => window.addEventListener(x, () => { S.aktif = Date.now(); S.aktifSejakSinkron = true; }, { passive: true, capture: true }));
setInterval(() => {
  if (!S.token) return;
  if (Date.now() - S.aktif > DIAM_MS) return keluarkan('Anda keluar otomatis karena tidak ada aktivitas selama 60 menit.');
  if (document.visibilityState === 'visible') sinkron();
}, 45000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.token) sinkron(); });
window.addEventListener('online', () => sinkron());
window.addEventListener('beforeunload', e => { if (adaTertunda()) { e.preventDefault(); e.returnValue = ''; } });
const mundur = st => { if (!S.saya) return; if (dlg.open) dlg.close(); st && st.hal ? buka(st.hal, st.par, true) : buka(halAwal(), null, true); };
if (WEB) window.addEventListener('popstate', e => mundur(e.state)); else try { google.script.history.setChangeHandler(e => mundur(e.state)); } catch (e) { /* tidak tersedia */ }

/* ---------- mulai ---------- */
document.documentElement.dataset.tema = Simpan.ambil('tema') || '';
$$('[data-ikon]').forEach(e => { e.innerHTML = ik(e.dataset.ikon); });
$('#roti').setAttribute('popover', 'manual');
/** Identitas prodi dan tombol Google diambil di latar; halaman masuk sudah bisa dipakai sebelum jawabannya datang. */
function segarkanAwal() {
  if (!WEB || !GAS_URL || /GANTI/.test(GAS_URL)) return;
  panggil('publik', {}, { latar: true }).then(d => {
    const kunci = () => [AWAL.googleId, AWAL.urlApp, !!AWAL.belumSetup].join('|'), lama = kunci(); Object.keys(AWAL).forEach(k => { if (k !== 'oauth') delete AWAL[k]; }); Object.assign(AWAL, d);
    if (!d.belumSetup) Simpan.taruh('awal', JSON.stringify(d));
    if (S.saya) return;
    S.atur = Object.assign({}, AWAL); gambarMerek();
    const f = $('#fMasuk'); if (kunci() === lama || M.tunggu || M.konfirmasi || M.hubungkan || $('#fMasuk button[type=submit]:disabled')) return;
    const isi = f ? Object.fromEntries(new FormData(f)) : {}, fokus = document.activeElement && document.activeElement.name; gambarMasuk(); // ketikan yang sudah ada dipertahankan
    const b = $('#fMasuk'); if (b) { Object.keys(isi).forEach(k => { if (b.elements[k]) b.elements[k].value = isi[k]; }); if (fokus && b.elements[fokus]) b.elements[fokus].focus(); }
  }, () => {});
}
if (WEB) {
  try { Object.assign(AWAL, WEB.AWAL, JSON.parse(Simpan.ambil('awal'))); } catch (e) { Object.assign(AWAL, WEB.AWAL); }
  const q = new URLSearchParams(location.search); // kembali dari halaman Google; kodenya langsung dibuang dari alamat
  if (q.get('code') || q.get('error')) { AWAL.oauth = { kode: q.get('code') || '', state: q.get('state') || '', galat: q.get('error') || '' }; history.replaceState(null, '', location.pathname); }
  S.atur = Object.assign({}, AWAL);
}
(function mulai() {
  const t = Simpan.ambil('token'), isi = t && isiToken(t);
  gambarMerek(); segarkanAwal();
  const st = WEB && history.state, pulang = () => { try { if (st && st.hal && st.siapa === S.saya.id && boleh(st.hal) && st.hal !== 'pgbForm') return buka(st.hal, st.par, true); } catch (e) { S.hal = ''; } buka(halAwal(), null, true); };
  if (isi && isi.x > Date.now()) {
    S.token = t;
    try { const d = JSON.parse(Simpan.ambil('data')); if (d && d.saya && d.saya.id === isi.u && d.saya.peran === isi.p) pakaiMuatan(d); } catch (e) { /* tidak ada data lokal */ }
    if (S.saya) { gambarMerek(); pulang(); $('#layarMuat').remove(); sinkron(); setTimeout(siapkanPdf, 1500); return; }
    panggil('data.sinkron', {}).then(m => { pakaiMuatan(m); simpanLokal(); gambarMerek(); pulang(); setTimeout(siapkanPdf, 1500); }, e => { if (e.kode !== 'SESI') keluarkan(e.pesan); }).finally(() => $('#layarMuat').remove());
    return;
  }
  Simpan.buang('token'); Simpan.buang('data');
  const o = AWAL.oauth; AWAL.oauth = null;
  $('#layarMuat').remove();
  if (!o) return gambarMasuk();
  if (o.galat || !o.kode) return gambarMasuk(o.galat === 'access_denied' ? 'Login Google dibatalkan.' : 'Login Google gagal. Coba lagi atau gunakan sandi.');
  const cocok = o.state && o.state === Simpan.ambil('oauth'); Simpan.buang('oauth');
  selesaikanGoogle({ kode: o.kode, konfirmasi: !cocok });
})();
})();

// ---------------------------------------------------------------------------
// API SENDIRI MyFORMASI — fetch langsung dari API resmi BKN.
//   Event   : https://api-rekrutmen.bkn.go.id/portal/api/event
//   Formasi : https://api-rekrutmen.bkn.go.id/portal/api/spf/<event_id> (PER EVENT)
//   Tahapan : https://api-rekrutmen.bkn.go.id/portal/api/tahapan
// Endpoint ini ditemukan dari kode frontend portal SSCASN resmi itu sendiri.
// CATATAN 1 Des 2026: endpoint lama GET /portal/api/spf (tanpa event) SUDAH
// MATI — BKN membalas 404 "Cannot GET /api/spf" untuk GET maupun POST.
// Portal resmi sekarang: ambil daftar event dulu, lalu fetch spf per event.
// CATATAN 2: payload Nasional mentah ~55 MB — wajib minta gzip (Accept-Encoding
// gzip, deflate, br; Node fetch men-decompress otomatis). Dengan gzip hanya
// ~4 MB dan selesai ~12 detik; tanpa gzip timeout 60 detik.
// BKN menolak client non-browser (HTTP 403 tanpa header), jadi server wajib
// mengirim User-Agent browser + Referer portal.
// Fallback: kalau BKN live gagal total, pakai snapshot januy (api januy itu
// sendiri snapshot BKN yang di-fetch tiap jam) — dilabeli jujur
// 'januy-snapshot', bukan 'bkn-live'.
// ---------------------------------------------------------------------------
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { BKN_EVENT_URL, BKN_REFERER, BKN_SPF_URL, BKN_TAHAPAN_URL, BROWSER_UA, JANUY_FORMASI_URL, JANUY_TAHAPAN_URL, SOURCE_URL, titleCase } from './types';
import type { Dataset, DatasetMeta, Formasi, SyncHistoryEntry, Tahapan } from './types';
import { SAMPLE_FORMASI, SAMPLE_TAHAPAN } from './sample';
import { getPersistence, loadBlobSnapshot, loadBlobState, saveBlobSnapshot, saveBlobState } from './store';
import type { SyncState } from './store';

const SNAPSHOT_PATH = path.join(process.cwd(), 'data', 'snapshot.json.gz');
const SNAPSHOT_PATH_PLAIN = path.join(process.cwd(), 'data', 'snapshot.json');
const PROVINSI = [
  'Aceh','Sumatera Utara','Sumatera Barat','Riau','Kepulauan Riau','Jambi','Sumatera Selatan',
  'Kepulauan Bangka Belitung','Bengkulu','Lampung','DKI Jakarta','Jawa Barat','Jawa Tengah',
  'DI Yogyakarta','Jawa Timur','Banten','Bali','Nusa Tenggara Barat','Nusa Tenggara Timur',
  'Kalimantan Barat','Kalimantan Tengah','Kalimantan Selatan','Kalimantan Timur','Kalimantan Utara',
  'Sulawesi Utara','Sulawesi Tengah','Sulawesi Selatan','Sulawesi Tenggara','Gorontalo',
  'Sulawesi Barat','Maluku','Maluku Utara','Papua','Papua Barat','Papua Selatan','Papua Tengah',
  'Papua Pegunungan','Papua Barat Daya',
];

function sleep(ms: number) { return new Promise((r) => setTimeout(r, ms)); }

/**
 * Jadwal cek sinkronisasi berikutnya — BUG FIX 2 Des 2026.
 * Sebelumnya nextCheckAt dihitung dari cek TERAKHIR (floor(lastAttempt) + 1 jam),
 * jadi begitu jam itu lewat dan tidak ada sync baru, UI menampilkan waktu yang
 * sudah lewat ("berikutnya 20.00 WIB" padahal sudah 2 Des 07:52 WIB).
 * Sekarang dihitung dari SEKARANG: jam bulat berikutnya setelah waktu saat ini,
 * jadi selalu di masa depan. WIB = UTC+7 jam bulat, jadi floor ke jam UTC sama
 * dengan floor ke jam WIB.
 * `overdue` = true bila cek terakhir sudah > 2 jam lalu: artinya cron otomatis
 * (cron-job.org → GET /api/sync) belum berjalan, bukan sekadar jadwal tertunda.
 */
export function nextHourlyCheck(lastAttemptAt: string | null, nowMs = Date.now()) {
  const nextCheckAt = new Date(Math.floor(nowMs / 3600000) * 3600000 + 3600000).toISOString();
  const lastMs = lastAttemptAt ? new Date(lastAttemptAt).getTime() : NaN;
  const hoursSinceLastCheck = Number.isFinite(lastMs) ? (nowMs - lastMs) / 3600000 : null;
  return {
    nextCheckAt,
    overdue: hoursSinceLastCheck != null && hoursSinceLastCheck > 2,
    hoursSinceLastCheck,
  };
}

function clean(s: unknown): string {
  return typeof s === 'string' ? s.trim() : '';
}
function toNum(v: unknown, def = 0): number {
  const n = typeof v === 'number' ? v : parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) ? n : def;
}
function splitJurusan(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => clean(x)).filter(Boolean);
  if (typeof v === 'string')
    return v.split(/[|/;]/).map((x) => clean(x)).filter(Boolean);
  return [];
}
/** Split jurusan BKN mentah seperti portal resmi (fungsi de() di JS portal)
 * dan januy: pisah pada '|' atau '/' HANYA di luar tanda kurung — jadi
 * "SLTA/SMA SEDERAJAT" jadi ["SLTA", "SMA SEDERAJAT"], tapi
 * "TEKNIK (ELEKTRO / MESIN)" tetap satu jurusan. */
function splitPendidikanBkn(s: string): string[] {
  const out: string[] = [];
  let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth = Math.max(0, depth - 1);
    if ((ch === '|' || ch === '/') && depth === 0) { out.push(cur); cur = ''; }
    else cur += ch;
  }
  out.push(cur);
  return out.map((x) => clean(x)).filter(Boolean);
}
function deriveProvinsi(lokasi: string): string {
  const l = lokasi.toLowerCase();
  if (l.includes('pusat') || l === '' ) return 'Pusat';
  for (const p of PROVINSI) if (l.includes(p.toLowerCase())) return p;
  return 'Pusat';
}
function range(v: unknown, defMin: number, defMax: number): [number, number] {
  if (Array.isArray(v) && v.length >= 2) return [toNum(v[0], defMin), toNum(v[1], defMax)];
  return [defMin, defMax];
}
function moneyRange(v: unknown): [number | null, number | null] {
  if (Array.isArray(v) && v.length >= 1) {
    const a = v[0] == null ? null : toNum(v[0]);
    const b = v.length >= 2 && v[1] != null ? toNum(v[1]) : a;
    return [a, b];
  }
  if (typeof v === 'number') return [v, v];
  return [null, null];
}

/** Normalisasi satu baris mentah BKN ke Formasi. Menangani beberapa bentuk payload. */
export function normalizeRow(row: any, dict: any = {}, lokasiInfo: any[] = []): Formasi | null {
  // Bentuk ringkas: dict + rows berindeks (e,r,i,p,jf,j,l,n,u,g,str,jur,req,jd)
  if (dict && Array.isArray(dict.instansi) && row && typeof row === 'object' && 'jf' in row) {
    const at = (arr: any[], i: number) => (Array.isArray(arr) && arr[i] != null ? String(arr[i]) : '');
    // PERHATIAN — pemetaan field dict januy (terverifikasi dari data):
    //   j  = indeks JABATAN (dict.jabatan, 296 entri), BUKAN jenis.
    //   jf = indeks JENIS FORMASI (dict.jenis, 4 entri: Umum, Penyandang
    //        Disabilitas, Lulusan Terbaik, Putra/Putri Papua).
    // Tertukar di versi awal: hampir semua jabatan jadi 4 nama Guru Agama.
    const jabatan = at(dict.jabatan, row.j);
    const instansi = at(dict.instansi, row.i);
    const lokasi = at(dict.lokasi, row.l);
    const [uMin, uMax] = range(row.u, 18, 35);
    const [gMin, gMax] = moneyRange(row.g);
    const jurusan = Array.isArray(row.jur)
      ? row.jur.map((i: number) => at(dict.jurusan, i)).filter(Boolean)
      : [];
    // jd = indeks jobdesc (deskripsi jabatan); -1 = tidak ada.
    const deskripsi = row.jd != null && row.jd >= 0
      ? (at(dict.jobdesc, row.jd) || at(dict.deskripsi, row.jd))
      : '';
    // lokasiInfo[l] = {prov: indeks provinsi, kab: ...}; prov memetakan ke daftar PROVINSI 39 nama.
    const provIdx = Array.isArray(lokasiInfo) && lokasiInfo[row.l] ? toNum(lokasiInfo[row.l].prov, -1) : -1;
    const provinsi = provIdx >= 0 && provIdx < PROVINSI.length ? PROVINSI[provIdx] : deriveProvinsi(lokasi);
    const seleksi = at(dict.events?.map((e: any) => (typeof e === 'string' ? e : e?.nama || '')), row.e);
    return {
      id: clean(row.id) || `f-${row.jf}-${row.i}-${row.l}`,
      jabatan, instansi, lokasi,
      provinsi,
      pengadaan: at(dict.pengadaan, row.p) || 'CPNS',
      jenis: at(dict.jenis, row.jf) || 'Umum',
      kebutuhan: toNum(row.n, 1),
      usiaMin: uMin, usiaMax: uMax, gajiMin: gMin, gajiMax: gMax,
      butuhStr: row.str === true,
      jurusan, pendidikan: jurusan,
      deskripsi,
      persyaratan: Array.isArray(row.req)
        ? row.req.map((r: any) => at(dict.persyaratan, Array.isArray(r) ? r[0] : r)).filter(Boolean)
        : [],
      dokumen: [],
      ketentuan: { 'Butuh STR': row.str === true ? 'Diperlukan' : 'Tidak perlu' },
      seleksi: seleksi || undefined,
    };
  }
  // Bentuk objek biasa dari BKN — payload mentah /portal/api/spf/<event_id>.
  // Field mentah (terverifikasi 1 Des 2026 dari respons BKN langsung):
  //   nama_jabatan, instansi, jenis_pengadaan, jenis_formasi ("UMUM"),
  //   lokasi_formasi, jumlah (= kebutuhan), usia_min/max,
  //   penghasilan_min/max (= gaji), is_butuh_str (1 = wajib STR),
  //   nama_pendidikan = jurusan dipisah " | " (mis. "D-IV AKUNTANSI |
  //   S-1 SISTEM INFORMASI"), group_pendidikan = jenjang,
  //   jobdesc = deskripsi, persyaratan = [{nama, ...}], nama_event = seleksi.
  if (row && typeof row === 'object') {
    const jabatan = clean(row.jabatan || row.nama_jabatan || row.jabatan_nama || row.nama || row.title);
    if (!jabatan) return null;
    const instansi = clean(row.instansi || row.nama_instansi || row.instansi_nama || row.unit_kerja);
    const lokasi = clean(row.lokasi || row.lokasi_formasi || row.lokasi_penempatan || row.penempatan || row.unit || '');
    const [uMin, uMax] = row.usia && Array.isArray(row.usia)
      ? range(row.usia, 18, 35)
      : [toNum(row.usia_min ?? row.usiaMin ?? 18, 18), toNum(row.usia_max ?? row.usiaMax ?? 35, 35)];
    const [gMin, gMax] = row.gaji && Array.isArray(row.gaji)
      ? moneyRange(row.gaji)
      : [row.gaji_min != null ? toNum(row.gaji_min) : row.penghasilan_min != null ? toNum(row.penghasilan_min) : row.gaji != null ? toNum(row.gaji) : null,
         row.gaji_max != null ? toNum(row.gaji_max) : row.penghasilan_max != null ? toNum(row.penghasilan_max) : row.gaji != null ? toNum(row.gaji) : null];
    // Jurusan BKN mentah: nama_pendidikan dipisah " | " dan "/" di luar
    // kurung (cara portal resmi + januy) — "SLTA/SMA SEDERAJAT" jadi dua.
    const jurusan = clean(row.nama_pendidikan)
      ? splitPendidikanBkn(clean(row.nama_pendidikan))
      : splitJurusan(row.jurusan || row.kualifikasi || row.pendidikan);
    const jenisRaw = clean(row.jenis || row.jenis_formasi || 'Umum').toLowerCase();
    const jenis = jenisRaw.includes('papua') ? 'Putra/Putri Papua'
      : jenisRaw.includes('disabilitas') ? 'Penyandang Disabilitas'
      : jenisRaw.includes('lulusan terbaik') ? 'Lulusan Terbaik'
      : titleCase(clean(row.jenis || row.jenis_formasi || 'Umum'));
    return {
      id: clean(row.id || row.uuid || row.kode) || `f-${jabatan}-${instansi}`.slice(0, 80),
      jabatan, instansi: instansi || '—', lokasi: lokasi || 'Pusat',
      provinsi: deriveProvinsi(lokasi),
      pengadaan: clean(row.pengadaan || row.jenis_pengadaan || 'CPNS'),
      jenis,
      kebutuhan: toNum(row.kebutuhan ?? row.jumlah ?? row.jumlah_kebutuhan ?? 1, 1),
      usiaMin: uMin, usiaMax: uMax, gajiMin: gMin, gajiMax: gMax,
      butuhStr: row.butuh_str === true || row.str === true || row.is_butuh_str === 1 || row.is_butuh_str === '1' || row.is_butuh_str === true || clean(row.str).toLowerCase() === 'ya',
      jurusan, pendidikan: jurusan,
      deskripsi: clean(row.deskripsi || row.deskripsi_pekerjaan || row.jobdesc || ''),
      persyaratan: Array.isArray(row.persyaratan)
        ? row.persyaratan.map((r: any) => clean(typeof r === 'string' ? r : r?.nama)).filter(Boolean)
        : splitJurusan(row.persyaratan),
      dokumen: Array.isArray(row.dokumen) ? row.dokumen.map(clean).filter(Boolean) : [],
      ketentuan: (row.ketentuan && typeof row.ketentuan === 'object') ? row.ketentuan : {},
      seleksi: clean(row.seleksi || row.nama_event || '') || undefined,
    };
  }
  return null;
}

export function normalizeDataset(spf: any, tahapanRaw: any, lokasiInfo: any[] = []): { formasi: Formasi[]; tahapan: Tahapan[] } {
  const formasi: Formasi[] = [];
  const seenIds = new Set<string>();
  const dict = spf?.dict || null;
  const rows: any[] = Array.isArray(spf)
    ? spf
    : Array.isArray(spf?.rows) ? spf.rows
    : Array.isArray(spf?.data) ? spf.data
    : Array.isArray(spf?.formasi) ? spf.formasi
    : [];
  for (let idx = 0; idx < rows.length; idx++) {
    const r = rows[idx];
    const f = normalizeRow(r, dict, lokasiInfo);
    if (!f) continue;
    // Jaminan ID unik: fallback lama `f-${jf}-${i}-${l}` bisa bertabrakan untuk
    // banyak baris dengan jenis/instansi/lokasi yang sama (mis. puluhan
    // "Pemeriksa Ahli Pertama" BPK) — kunci banding/favorit/key React harus
    // unik per formasi, bukan per kombinasi field. Di snapshot saat ini semua
    // baris sudah punya UUID, tapi jangan biarkan fallback menabrak.
    if (seenIds.has(f.id)) f.id = `${f.id}-${idx}`;
    seenIds.add(f.id);
    formasi.push(f);
  }
  const tahapan: Tahapan[] = [];
  // Bentuk januy: {rekrutmen: [{event, pengadaan, instansi, tahapan: [{nama, mulai, akhir}]}]}
  if (tahapanRaw && Array.isArray(tahapanRaw.rekrutmen)) {
    for (const rec of tahapanRaw.rekrutmen) {
      const seleksi = clean(rec?.event || rec?.pengadaan || 'CPNS 2026');
      (Array.isArray(rec?.tahapan) ? rec.tahapan : []).forEach((t: any, i: number) => {
        if (t && typeof t === 'object') {
          tahapan.push({
            no: i + 1,
            nama: clean(t.nama || t.nama_tahapan || `Tahap ${i + 1}`),
            mulai: clean(String(t.mulai || t.tanggal_mulai || '').slice(0, 10)),
            selesai: clean(String(t.akhir || t.selesai || t.tanggal_selesai || '').slice(0, 10)),
            seleksi,
          });
        }
      });
    }
    return { formasi, tahapan };
  }
  const tRows: any[] = Array.isArray(tahapanRaw)
    ? tahapanRaw
    : Array.isArray(tahapanRaw?.data) ? tahapanRaw.data
    : Array.isArray(tahapanRaw?.rows) ? tahapanRaw.rows
    : [];
  // Bentuk mentah BKN /portal/api/tahapan (terverifikasi 1 Des 2026):
  // data[] = {event_nama, event_tahun, rekrutmen_instansi_nama,
  //   rekrutmen_tahapan: [{nama (bisa null), urutan, tanggal_mulai, tanggal_akhir}]}
  // Satu seleksi tercatat per instansi — UI nanti membuang duplikat persis.
  if (tahapanRaw && Array.isArray(tahapanRaw.data) && tahapanRaw.data.length && tahapanRaw.data[0]?.rekrutmen_tahapan) {
    for (const rec of tahapanRaw.data) {
      const seleksi = clean(rec?.event_nama) + (rec?.event_tahun ? ` ${rec.event_tahun}` : '');
      (Array.isArray(rec?.rekrutmen_tahapan) ? rec.rekrutmen_tahapan : []).forEach((t: any) => {
        if (!t || typeof t !== 'object') return;
        tahapan.push({
          no: toNum(t.urutan, tahapan.length + 1),
          nama: clean(t.nama) || `Tahap ${toNum(t.urutan, 0)}`,
          mulai: clean(String(t.tanggal_mulai || '').slice(0, 10)),
          selesai: clean(String(t.tanggal_akhir || '').slice(0, 10)),
          seleksi: clean(seleksi) || 'CPNS 2026',
        });
      });
    }
    return { formasi, tahapan };
  }
  tRows.forEach((t: any, i: number) => {
    if (t && typeof t === 'object') {
      tahapan.push({
        no: toNum(t.no ?? t.urutan ?? i + 1, i + 1),
        nama: clean(t.nama || t.nama_tahapan || t.tahapan || `Tahap ${i + 1}`),
        mulai: clean(t.mulai || t.tanggal_mulai || t.start || ''),
        selesai: clean(t.selesai || t.tanggal_selesai || t.end || ''),
        seleksi: clean(t.seleksi || t.nama_seleksi || 'CPNS 2026'),
      });
    }
  });
  return { formasi, tahapan };
}

async function fetchJsonWithRetry(url: string, label: string): Promise<any> {
  let lastErr = '';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 60_000);
      const res = await fetch(url, {
        // gzip WAJIB: payload Nasional mentah ~55 MB, dengan gzip ~4 MB.
        headers: { 'User-Agent': BROWSER_UA, Referer: BKN_REFERER, Accept: 'application/json', 'Accept-Encoding': 'gzip, deflate, br' },
        signal: ctrl.signal,
        cache: 'no-store',
      });
      clearTimeout(timer);
      if (!res.ok) {
        lastErr = `HTTP ${res.status}`;
        // 502/503 BKN gangguan — coba lagi dengan backoff.
        if (attempt < 3) { await sleep(attempt === 1 ? 2000 : 5000); continue; }
        throw new Error(lastErr);
      }
      return await res.json();
    } catch (e: any) {
      lastErr = e?.name === 'AbortError' ? 'timeout 60 detik' : String(e?.message || e);
      if (attempt < 3) { await sleep(attempt === 1 ? 2000 : 5000); continue; }
      throw new Error(`${label}: ${lastErr}`);
    }
  }
  throw new Error(lastErr);
}

// --- Cache di memori server (Vercel serverless: bertahan antar request hangat,
// hilang saat cold start — lalu fetch ulang / pakai snapshot file bila ada). ---
declare global { var __myformasi: Dataset | undefined; }
function readSnapshotFile(): Dataset | null {
  try {
    // Utama: snapshot terkompresi (2,3 MB, ikut ter-commit ke GitHub).
    if (fs.existsSync(SNAPSHOT_PATH)) {
      const raw = zlib.gunzipSync(fs.readFileSync(SNAPSHOT_PATH));
      return JSON.parse(raw.toString('utf-8'));
    }
    // Warisan: snapshot JSON polos (tidak lagi dipakai di repo).
    if (fs.existsSync(SNAPSHOT_PATH_PLAIN)) return JSON.parse(fs.readFileSync(SNAPSHOT_PATH_PLAIN, 'utf-8'));
  } catch { /* abaikan */ }
  return null;
}
function writeSnapshotFile(ds: Dataset) {
  try {
    fs.mkdirSync(path.dirname(SNAPSHOT_PATH), { recursive: true });
    fs.writeFileSync(SNAPSHOT_PATH, zlib.gzipSync(JSON.stringify(ds), { level: 9 }));
  } catch { /* Vercel read-only di sebagian path — cache memori tetap jalan */ }
}

export function sampleDataset(lastError: string | null): Dataset {
  return {
    formasi: SAMPLE_FORMASI,
    tahapan: SAMPLE_TAHAPAN,
    meta: {
      fetchedAt: null, importedAt: null,
      totalFormasi: SAMPLE_FORMASI.length,
      totalKebutuhan: SAMPLE_FORMASI.reduce((a, f) => a + f.kebutuhan, 0),
      totalInstansi: new Set(SAMPLE_FORMASI.map((f) => f.instansi)).size,
      sourceUrl: SOURCE_URL, lastSyncStatus: lastError ? 'error' : 'never',
      lastError, lastAttemptAt: new Date().toISOString(), sampleMode: true,
    },
  };
}

/** Fetch langsung dari BKN — cara portal resmi (terverifikasi 1 Des 2026):
 *  1. GET /portal/api/event → daftar event (Guru Agama, Nasional, Sekolah Rakyat)
 *  2. GET /portal/api/spf/<event_id> per event, PARALEL (gzip wajib)
 *  3. GET /portal/api/tahapan (boleh gagal — linimasa lama tetap dipakai)
 * Hasil terverifikasi: 258 + 21.429 + 1.754 = 23.441 formasi, sama persis
 * dengan snapshot januy fetchedAt 2026-12-01T12:00:02Z. */
export async function fetchBknLive(): Promise<{ formasi: Formasi[]; tahapan: Tahapan[]; fetchedAt: string }> {
  const ev = await fetchJsonWithRetry(BKN_EVENT_URL, 'Event BKN');
  const events: { event_id: string; nama_event: string }[] = Array.isArray(ev?.data) ? ev.data : [];
  if (events.length === 0) throw new Error('BKN tidak mengembalikan daftar event');
  const perEvent = await Promise.all(events.map((e) =>
    fetchJsonWithRetry(`${BKN_SPF_URL}/${encodeURIComponent(e.event_id)}`, `Formasi BKN ${e.nama_event || e.event_id}`),
  ));
  const rows: any[] = [];
  for (const r of perEvent) {
    const data = Array.isArray(r?.data) ? r.data : [];
    rows.push(...data);
  }
  if (rows.length === 0) throw new Error('BKN membalas tanpa formasi (payload kosong)');
  const tahapanRaw = await fetchJsonWithRetry(BKN_TAHAPAN_URL, 'Tahapan BKN').catch(() => null);
  const { formasi, tahapan } = normalizeDataset(rows, tahapanRaw);
  if (formasi.length === 0) throw new Error('BKN membalas tanpa formasi (payload kosong)');
  return { formasi, tahapan, fetchedAt: new Date().toISOString() };
}

/** Fallback: snapshot januy — itu sendiri data BKN yang di-fetch tiap jam
 * oleh januy dari endpoint yang sama. Dilabeli 'januy-snapshot', jujur. */
async function fetchJanuyFallback(): Promise<{ formasi: Formasi[]; tahapan: Tahapan[]; fetchedAt: string }> {
  const [spf, tahapanRaw] = await Promise.all([
    fetchJsonWithRetry(JANUY_FORMASI_URL, 'Formasi januy'),
    fetchJsonWithRetry(JANUY_TAHAPAN_URL, 'Tahapan januy').catch(() => null),
  ]);
  const { formasi, tahapan } = normalizeDataset(spf, tahapanRaw, Array.isArray(spf?.lokasiInfo) ? spf.lokasiInfo : []);
  if (formasi.length === 0) throw new Error('Snapshot januy tidak berisi formasi (payload kosong)');
  return { formasi, tahapan, fetchedAt: clean(spf?.fetchedAt) || new Date().toISOString() };
}

/** Tanda tangan isi satu formasi — untuk mendeteksi "diubah" tanpa menyimpan
 * salinan dataset lama yang utuh. */
function formasiSig(f: Formasi): string {
  return [f.jabatan, f.instansi, f.lokasi, f.pengadaan, f.jenis, f.kebutuhan, f.usiaMin, f.usiaMax, f.gajiMin, f.gajiMax, f.butuhStr, (f.jurusan || []).join('|')].join('§');
}
function tahapanSig(t: Tahapan): string {
  return [t.seleksi, t.no, t.nama, t.mulai, t.selesai].join('§');
}

/** Bandingkan dataset baru dengan dataset lama → angka-angka riwayat januy. */
export function computeDiff(prev: Dataset | null, next: { formasi: Formasi[]; tahapan: Tahapan[] }): { baru: number; diubah: number; dihapus: number; kebutuhanDelta: number; instansiBaru: string[]; jadwalDiperbarui: boolean } {
  if (!prev || prev.meta.sampleMode || !prev.formasi?.length) {
    return { baru: next.formasi.length, diubah: 0, dihapus: 0, kebutuhanDelta: 0, instansiBaru: [], jadwalDiperbarui: false };
  }
  const oldSig = new Map(prev.formasi.map((f) => [f.id, formasiSig(f)]));
  const newSig = new Map(next.formasi.map((f) => [f.id, formasiSig(f)]));
  let baru = 0, diubah = 0;
  for (const [id, sig] of newSig) {
    if (!oldSig.has(id)) baru++;
    else if (oldSig.get(id) !== sig) diubah++;
  }
  let dihapus = 0;
  for (const id of oldSig.keys()) if (!newSig.has(id)) dihapus++;
  const kebutuhanDelta = next.formasi.reduce((a, f) => a + f.kebutuhan, 0) - prev.meta.totalKebutuhan;
  const oldInst = new Set(prev.formasi.map((f) => f.instansi));
  const instansiBaru = [...new Set(next.formasi.map((f) => f.instansi))].filter((x) => !oldInst.has(x)).sort();
  const oldTah = new Set((prev.tahapan || []).map(tahapanSig));
  const newTah = new Set(next.tahapan.map(tahapanSig));
  const jadwalDiperbarui = oldTah.size !== newTah.size || [...newTah].some((s) => !oldTah.has(s)) || [...oldTah].some((s) => !newTah.has(s));
  return { baru, diubah, dihapus, kebutuhanDelta, instansiBaru, jadwalDiperbarui };
}

function seedInitialEntry(ds: Dataset): SyncHistoryEntry {
  return {
    checkedAt: ds.meta.importedAt || ds.meta.fetchedAt || new Date().toISOString(),
    fetchedAt: ds.meta.fetchedAt,
    source: ds.meta.datasetOrigin === 'januy-snapshot' ? 'januy-snapshot' : 'bkn-live',
    status: 'initial',
    totalFormasi: ds.meta.totalFormasi,
    totalKebutuhan: ds.meta.totalKebutuhan,
    totalInstansi: ds.meta.totalInstansi,
    baru: ds.meta.totalFormasi, diubah: 0, dihapus: 0, kebutuhanDelta: 0,
    instansiBaru: [], jadwalDiperbarui: false,
    ringkasan: `Data pertama tersimpan: ${ds.meta.totalFormasi.toLocaleString('id-ID')} formasi dari ${ds.meta.totalInstansi} instansi.`,
  };
}

export async function syncFromBkn(): Promise<{ ok: boolean; error?: string; meta?: DatasetMeta; entry?: SyncHistoryEntry; source?: string; persisted?: boolean; persistError?: string; persistence?: 'blob' | 'ephemeral' }> {
  const now = new Date().toISOString();
  const persistence = getPersistence();
  // PENTING: bandingkan dengan dataset yang TERSIMPAN (file/Blob), bukan
  // dengan cache memori — lihat getPersistedDataset(). Kalau memakai
  // getDataset(), diff sync ke-2 akan 0 karena memori sudah berisi hasil
  // sync ke-1 (bug 8 Des 2026).
  const prev = await getPersistedDataset();
  // importedAt dataset yang sudah tersimpan di Blob (dibawa terus supaya
  // state kecil tidak menimpa info ini dengan null saat dataset tak berubah).
  const prevBlobState = await loadBlobState().catch(() => null);
  let snapshotImportedAt: string | null = prevBlobState?.snapshotImportedAt ?? null;
  const prevReal = prev && !prev.meta.sampleMode && prev.formasi?.length ? prev : null;
  // Riwayat yang sudah ada; kalau dataset lama belum punya riwayat, benihkan
  // satu entri "Data awal" dari meta-nya supaya daftar tidak kosong.
  let history: SyncHistoryEntry[] = [...(prev?.history || [])];
  if (prevReal && history.length === 0) history = [seedInitialEntry(prevReal)];

  let live: { formasi: Formasi[]; tahapan: Tahapan[]; fetchedAt: string } | null = null;
  let origin: 'bkn-live' | 'januy-snapshot' = 'bkn-live';
  let liveErr = '';
  try {
    live = await fetchBknLive();
  } catch (e: any) {
    liveErr = String(e?.message || e);
    try {
      live = await fetchJanuyFallback();
      origin = 'januy-snapshot';
    } catch (e2: any) {
      live = null;
      liveErr = `${liveErr} | fallback januy: ${String(e2?.message || e2)}`;
    }
  }

  if (!live) {
    const msg = `Sync gagal — BKN tidak bisa dijangkau (${liveErr}) dan fallback snapshot juga gagal. Data lama tetap tampil; coba sinkronkan lagi beberapa menit lagi.`;
    const entry: SyncHistoryEntry = {
      checkedAt: now, fetchedAt: prev?.meta.fetchedAt || null, source: 'none', status: 'error',
      totalFormasi: prev?.meta.totalFormasi || 0, totalKebutuhan: prev?.meta.totalKebutuhan || 0,
      totalInstansi: prev?.meta.totalInstansi || 0,
      baru: 0, diubah: 0, dihapus: 0, kebutuhanDelta: 0, instansiBaru: [], jadwalDiperbarui: false,
      ringkasan: 'Pengecekan gagal — data lama tetap tampil.', error: msg,
    };
    if (prevReal) {
      history = [...history, entry].slice(-100);
      prev.history = history;
      prev.meta = { ...prev.meta, lastSyncStatus: 'error', lastError: msg, lastAttemptAt: now };
      globalThis.__myformasi = prev;
      globalThis.__myformasi_blobAt = Date.now();
      writeSnapshotFile(prev);
      // Catat kegagalan ke Blob juga — supaya "Terakhir dicek" maju dan
      // riwayat mencatat kegagalannya, bukan diam membeku di cek lama.
      const saved = await saveBlobState({ meta: prev.meta, history, snapshotImportedAt });
      return { ok: false, error: msg, entry, persisted: saved.ok, persistError: saved.error, persistence };
    }
    return { ok: false, error: msg, entry, persisted: false, persistence };
  }

  const diff = computeDiff(prevReal, live);
  const totalFormasi = live.formasi.length;
  const totalKebutuhan = live.formasi.reduce((a, f) => a + f.kebutuhan, 0);
  const totalInstansi = new Set(live.formasi.map((f) => f.instansi)).size;
  const adaPerubahan = !prevReal || diff.baru > 0 || diff.diubah > 0 || diff.dihapus > 0 || diff.kebutuhanDelta !== 0 || diff.jadwalDiperbarui;
  const entry: SyncHistoryEntry = {
    checkedAt: now, fetchedAt: live.fetchedAt, source: origin,
    status: !prevReal ? 'initial' : adaPerubahan ? 'ok' : 'no-change',
    totalFormasi, totalKebutuhan, totalInstansi,
    baru: diff.baru, diubah: diff.diubah, dihapus: diff.dihapus,
    kebutuhanDelta: diff.kebutuhanDelta, instansiBaru: diff.instansiBaru,
    jadwalDiperbarui: diff.jadwalDiperbarui,
    ringkasan: !prevReal
      ? `Data pertama tersimpan: ${totalFormasi.toLocaleString('id-ID')} formasi dari ${totalInstansi} instansi.`
      : adaPerubahan
        ? `${diff.baru.toLocaleString('id-ID')} formasi baru · ${diff.diubah.toLocaleString('id-ID')} diubah · ${diff.dihapus.toLocaleString('id-ID')} dihapus · kebutuhan ${diff.kebutuhanDelta >= 0 ? '+' : ''}${diff.kebutuhanDelta.toLocaleString('id-ID')}`
        : 'Tidak ada perubahan data.',
  };
  history = [...history, entry].slice(-100);
  const meta: DatasetMeta = {
    fetchedAt: live.fetchedAt, importedAt: now,
    totalFormasi, totalKebutuhan, totalInstansi,
    sourceUrl: SOURCE_URL, lastSyncStatus: 'ok', lastError: null,
    lastAttemptAt: now, sampleMode: false,
    datasetOrigin: origin,
    snapshotNote: origin === 'januy-snapshot'
      ? `Dataset sementara dari snapshot terakhir yang berhasil (diambil ${live.fetchedAt}) — bukan hasil sync live terbaru, karena server BKN sedang gangguan.`
      : null,
  };
  const ds: Dataset = { formasi: live.formasi, tahapan: live.tahapan, meta, history };
  globalThis.__myformasi = ds;
  globalThis.__myformasi_blobAt = Date.now();
  writeSnapshotFile(ds);
  // TAHAN LAMA (2 Des 2026): tanpa ini, hasil sync hilang begitu invocation
  // Vercel selesai — cron 200 OK tapi /api/status tetap di cek lama.
  // State kecil (meta+riwayat) ditulis SETIAP sync supaya "Terakhir dicek"
  // maju tiap jam; snapshot besar hanya bila dataset berubah.
  // BUG 8 Des 2026: saveBlob* dulu menelan error put() (catch { return false }),
  // jadi sync mengaku ok:true + persisted:false tanpa alasan. Sekarang
  // alasan gagalnya dikembalikan sebagai persistError.
  let persisted = false;
  let persistError: string | undefined;
  if (adaPerubahan || !prevReal) {
    const snap = await saveBlobSnapshot(ds);
    if (snap.ok) { persisted = true; snapshotImportedAt = now; }
    else persistError = snap.error;
  }
  const st = await saveBlobState({ meta, history, snapshotImportedAt });
  if (st.ok) persisted = true;
  else if (!persistError) persistError = st.error;
  return { ok: true, meta, entry, source: origin, persisted, persistError, persistence };
}

/**
 * Impor snapshot yang sudah diambil sebelumnya (mis. snapshot terakhir yang
 * berhasil saat API BKN sedang 502) menjadi dataset aktif dan simpan ke
 * data/snapshot.json. Dipakai sekali saat menyiapkan proyek, bukan saat runtime.
 * origin 'januy-snapshot' = data BKN yang disnapshoot terakhir kali berhasil,
 * BUKAN hasil sync live terbaru — UI wajib menuliskannya dengan jujur.
 */
export function importSnapshot(
  spf: any,
  tahapanRaw: any,
  origin: 'bkn-live' | 'januy-snapshot',
): { ok: boolean; error?: string; meta?: DatasetMeta } {
  const now = new Date().toISOString();
  const fetchedAt = clean(spf?.fetchedAt) || clean(tahapanRaw?.fetchedAt) || now;
  const sourceUrl = clean(spf?.source) || SOURCE_URL;
  const { formasi, tahapan } = normalizeDataset(spf, tahapanRaw, Array.isArray(spf?.lokasiInfo) ? spf.lokasiInfo : []);
  if (formasi.length === 0) return { ok: false, error: 'Snapshot tidak berisi formasi (payload kosong)' };
  const note = origin === 'januy-snapshot'
    ? `Dataset sementara dari snapshot terakhir yang berhasil (diambil ${fetchedAt}) — bukan hasil sync live terbaru, karena server BKN sedang gangguan.`
    : null;
  const meta: DatasetMeta = {
    fetchedAt, importedAt: now,
    totalFormasi: formasi.length,
    totalKebutuhan: formasi.reduce((a, f) => a + f.kebutuhan, 0),
    totalInstansi: new Set(formasi.map((f) => f.instansi)).size,
    sourceUrl, lastSyncStatus: 'ok', lastError: null,
    lastAttemptAt: now, sampleMode: false, datasetOrigin: origin, snapshotNote: note,
  };
  const ds: Dataset = { formasi, tahapan, meta, history: [seedInitialEntry({ formasi, tahapan, meta } as Dataset)] };
  globalThis.__myformasi = ds;
  writeSnapshotFile(ds);
  return { ok: true, meta };
}

/**
 * Dataset yang BENAR-BENAR tersimpan (file snapshot / snapshot Blob) — TANPA
 * cache memori instance. Dipakai syncFromBkn sebagai pembanding diff.
 *
 * BUG 8 Des 2026: syncFromBkn dulu memakai getDataset() sebagai `prev`.
 * getDataset() mengembalikan globalThis.__myformasi bila instance masih
 * hangat — dan syncFromBkn sendiri mengisi cache itu dengan dataset BARU
 * di akhir tiap sync. Akibatnya sync pertama (Blob gagal tulis) memperbarui
 * memori ke 30.695 formasi, lalu sync berikutnya membandingkan data live
 * 30.695 dengan memori 30.695 → diff 0/0/0, status "no-change", banner
 * "Data sudah yang terbaru dari BKN" — padahal dataset yang tersimpan
 * masih 23.441. Diff harus selalu melawan data yang tersimpan, bukan
 * melawan hasil sync sebelumnya di memori.
 * Di sini hanya riwayat (history) yang di-overlay dari state Blob bila
 * lebih baru — meta TIDAK di-overlay, supaya baris formasi dan meta
 * (totalKebutuhan dsb.) tetap konsisten saat computeDiff.
 */
export async function getPersistedDataset(): Promise<Dataset> {
  let base: Dataset | null = readSnapshotFile();
  if (!base) return sampleDataset('Belum ada sync yang berhasil dari BKN.');
  if (getPersistence() === 'blob') {
    try {
      const state: SyncState | null = await loadBlobState();
      if (state) {
        if (state.snapshotImportedAt && (!base.meta.importedAt || state.snapshotImportedAt > base.meta.importedAt)) {
          const blobDs = await loadBlobSnapshot();
          if (blobDs) base = blobDs;
        }
        const stateNewer = !base.meta.lastAttemptAt
          || !state.meta.lastAttemptAt
          || state.meta.lastAttemptAt >= base.meta.lastAttemptAt;
        if (stateNewer && Array.isArray(state.history)) {
          base = { ...base, history: state.history };
        }
      }
    } catch { /* Blob gagal dibaca — pakai file bawaan, jangan matikan sync */ }
  }
  return base;
}

// Cache di memori + kapan terakhir revalidasi ke Blob (biar request yang
// berurutan tidak memanggil list() Blob berkali-kali).
declare global { var __myformasi_blobAt: number | undefined; }

/**
 * Dataset aktif — ASYNC karena bisa membaca dari Vercel Blob.
 * Urutan: (1) memori instance hangat (revalidasi state Blob tiap 60 dtk);
 * (2) snapshot Blob bila dataset-nya lebih baru dari file bawaan;
 * (3) snapshot file yang ikut ter-commit; (4) contoh bila belum ada data.
 * State kecil Blob (meta + riwayat) selalu di-overlay bila lebih baru,
 * supaya "Terakhir dicek" maju tiap jam meski dataset tidak berubah.
 */
export async function getDataset(): Promise<Dataset> {
  const nowMs = Date.now();
  const cached = globalThis.__myformasi;
  const lastCheck = globalThis.__myformasi_blobAt || 0;
  if (cached && cached.formasi?.length && nowMs - lastCheck < 60_000) return cached;

  let base: Dataset | null = cached && cached.formasi?.length ? cached : null;
  if (!base) {
    const file = readSnapshotFile();
    if (file && file.formasi?.length) base = file;
  }
  if (!base) return sampleDataset('Belum ada sync yang berhasil dari BKN.');

  if (getPersistence() === 'blob') {
    try {
      const state: SyncState | null = await loadBlobState();
      if (state) {
        const stateNewer = !base.meta.lastAttemptAt
          || !state.meta.lastAttemptAt
          || state.meta.lastAttemptAt >= base.meta.lastAttemptAt;
        // Dataset di Blob lebih baru dari yang kita pegang → pakai snapshot Blob.
        if (state.snapshotImportedAt && (!base.meta.importedAt || state.snapshotImportedAt > base.meta.importedAt)) {
          const blobDs = await loadBlobSnapshot();
          if (blobDs) base = blobDs;
        }
        if (stateNewer) {
          base = { ...base, meta: state.meta, history: state.history };
        }
      }
    } catch { /* Blob gagal dibaca — pakai file bawaan, jangan matikan situs */ }
  }
  globalThis.__myformasi = base;
  globalThis.__myformasi_blobAt = nowMs;
  return base;
}

/** Info penyimpanan untuk /api/status, /api/riwayat, /api/analitik. */
export function getStorageInfo(): { persistence: 'blob' | 'ephemeral'; storageConfigured: boolean } {
  return { persistence: getPersistence(), storageConfigured: getPersistence() === 'blob' };
}

export function isStale(meta: DatasetMeta): boolean {
  if (meta.sampleMode) return true;
  if (meta.lastSyncStatus === 'error') return true;
  if (!meta.importedAt) return true;
  return Date.now() - new Date(meta.importedAt).getTime() > 2 * 60 * 60 * 1000;
}

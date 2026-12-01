// ---------------------------------------------------------------------------
// API SENDIRI MyFORMASI — fetch langsung dari API resmi BKN.
//   Formasi : https://api-rekrutmen.bkn.go.id/portal/api/spf
//   Tahapan : https://api-rekrutmen.bkn.go.id/portal/api/tahapan
// Endpoint ini ditemukan dari kode frontend portal SSCASN resmi itu sendiri.
// BKN menolak client non-browser (HTTP 403 tanpa header), jadi server wajib
// mengirim User-Agent browser + Referer portal. Saat BKN gangguan, API
// membalas HTTP 502 ("invalid response from upstream server").
// ---------------------------------------------------------------------------
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { BKN_REFERER, BKN_SPF_URL, BKN_TAHAPAN_URL, BROWSER_UA, SOURCE_URL, titleCase } from './types';
import type { Dataset, DatasetMeta, Formasi, Tahapan } from './types';
import { SAMPLE_FORMASI, SAMPLE_TAHAPAN } from './sample';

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
  // Bentuk objek biasa dari BKN.
  if (row && typeof row === 'object') {
    const jabatan = clean(row.jabatan || row.nama_jabatan || row.jabatan_nama || row.nama || row.title);
    if (!jabatan) return null;
    const instansi = clean(row.instansi || row.nama_instansi || row.instansi_nama || row.unit_kerja);
    const lokasi = clean(row.lokasi || row.lokasi_penempatan || row.penempatan || row.unit || '');
    const [uMin, uMax] = row.usia && Array.isArray(row.usia)
      ? range(row.usia, 18, 35)
      : [toNum(row.usia_min ?? row.usiaMin ?? 18, 18), toNum(row.usia_max ?? row.usiaMax ?? 35, 35)];
    const [gMin, gMax] = row.gaji && Array.isArray(row.gaji)
      ? moneyRange(row.gaji)
      : [row.gaji_min != null ? toNum(row.gaji_min) : row.gaji != null ? toNum(row.gaji) : null,
         row.gaji_max != null ? toNum(row.gaji_max) : row.gaji != null ? toNum(row.gaji) : null];
    const jurusan = splitJurusan(row.jurusan || row.kualifikasi || row.pendidikan);
    return {
      id: clean(row.id || row.uuid || row.kode) || `f-${jabatan}-${instansi}`.slice(0, 80),
      jabatan, instansi: instansi || '—', lokasi: lokasi || 'Pusat',
      provinsi: deriveProvinsi(lokasi),
      pengadaan: clean(row.pengadaan || row.jenis_pengadaan || 'CPNS'),
      jenis: titleCase(clean(row.jenis || row.jenis_formasi || 'Umum')),
      kebutuhan: toNum(row.kebutuhan ?? row.jumlah ?? row.jumlah_kebutuhan ?? 1, 1),
      usiaMin: uMin, usiaMax: uMax, gajiMin: gMin, gajiMax: gMax,
      butuhStr: row.butuh_str === true || row.str === true || clean(row.str).toLowerCase() === 'ya',
      jurusan, pendidikan: splitJurusan(row.pendidikan || row.jenjang || row.jurusan),
      deskripsi: clean(row.deskripsi || row.deskripsi_pekerjaan || row.jobdesc || ''),
      persyaratan: Array.isArray(row.persyaratan) ? row.persyaratan.map(clean).filter(Boolean)
        : splitJurusan(row.persyaratan),
      dokumen: Array.isArray(row.dokumen) ? row.dokumen.map(clean).filter(Boolean) : [],
      ketentuan: (row.ketentuan && typeof row.ketentuan === 'object') ? row.ketentuan : {},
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
        headers: { 'User-Agent': BROWSER_UA, Referer: BKN_REFERER, Accept: 'application/json' },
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

export async function syncFromBkn(): Promise<{ ok: boolean; error?: string; meta?: DatasetMeta }> {
  const now = new Date().toISOString();
  try {
    const [spf, tahapanRaw] = await Promise.all([
      fetchJsonWithRetry(BKN_SPF_URL, 'Formasi BKN'),
      fetchJsonWithRetry(BKN_TAHAPAN_URL, 'Tahapan BKN').catch(() => null),
    ]);
    const { formasi, tahapan } = normalizeDataset(spf, tahapanRaw);
    if (formasi.length === 0) throw new Error('BKN membalas tanpa formasi (payload kosong)');
    const meta: DatasetMeta = {
      fetchedAt: clean(spf?.fetchedAt) || now, importedAt: now,
      totalFormasi: formasi.length,
      totalKebutuhan: formasi.reduce((a, f) => a + f.kebutuhan, 0),
      totalInstansi: new Set(formasi.map((f) => f.instansi)).size,
      sourceUrl: SOURCE_URL, lastSyncStatus: 'ok', lastError: null,
      lastAttemptAt: now, sampleMode: false, datasetOrigin: 'bkn-live', snapshotNote: null,
    };
    const ds: Dataset = { formasi, tahapan, meta };
    globalThis.__myformasi = ds;
    writeSnapshotFile(ds);
    return { ok: true, meta };
  } catch (e: any) {
    const msg = `Server BKN sedang gangguan (${String(e?.message || e)}) — sudah dicoba 3 kali dan tetap gagal. Data lama tetap tampil; coba sinkronkan lagi beberapa menit lagi.`;
    // Jangan timpa data lama: catat error ke meta yang ada.
    const prev = globalThis.__myformasi || readSnapshotFile();
    if (prev) {
      prev.meta = { ...prev.meta, lastSyncStatus: 'error', lastError: msg, lastAttemptAt: now };
      globalThis.__myformasi = prev;
    }
    return { ok: false, error: msg };
  }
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
  const ds: Dataset = { formasi, tahapan, meta };
  globalThis.__myformasi = ds;
  writeSnapshotFile(ds);
  return { ok: true, meta };
}

export function getCachedDataset(): Dataset {
  if (globalThis.__myformasi) return globalThis.__myformasi;
  const file = readSnapshotFile();
  if (file && file.formasi?.length) { globalThis.__myformasi = file; return file; }
  // Belum ada data sama sekali: kembalikan contoh yang jelas ditandai.
  return sampleDataset('Belum ada sync yang berhasil dari BKN.');
}

export function isStale(meta: DatasetMeta): boolean {
  if (meta.sampleMode) return true;
  if (meta.lastSyncStatus === 'error') return true;
  if (!meta.importedAt) return true;
  return Date.now() - new Date(meta.importedAt).getTime() > 2 * 60 * 60 * 1000;
}

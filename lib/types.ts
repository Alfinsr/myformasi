// Tipe data formasi yang dipakai di seluruh aplikasi.
// Field ini dinormalisasi dari payload mentah BKN di lib/bkn.ts,
// jadi bentuk mentah BKN boleh berubah tanpa merusak UI.
export interface Formasi {
  id: string;
  jabatan: string;
  instansi: string;
  lokasi: string;
  provinsi: string;
  pengadaan: string; // CPNS | PPPK Guru | PPPK Teknis
  jenis: string; // Umum | Putra/Putri Papua | Penyandang Disabilitas | Lulusan Terbaik
  kebutuhan: number;
  usiaMin: number;
  usiaMax: number;
  gajiMin: number | null;
  gajiMax: number | null;
  butuhStr: boolean;
  jurusan: string[];
  pendidikan: string[];
  deskripsi: string;
  persyaratan: string[];
  dokumen: string[];
  ketentuan: Record<string, string>;
  seleksi?: string;
  /** true hanya untuk data contoh di lib/sample.ts — BUKAN data asli BKN. */
  isSample?: boolean;
}

export interface Tahapan {
  no: number;
  nama: string;
  mulai: string;
  selesai: string;
  seleksi: string;
}

export interface DatasetMeta {
  fetchedAt: string | null; // waktu data diambil dari sumber (ISO)
  importedAt: string | null;
  totalFormasi: number;
  totalKebutuhan: number;
  totalInstansi: number;
  sourceUrl: string;
  lastSyncStatus: 'ok' | 'error' | 'never';
  lastError: string | null;
  lastAttemptAt: string | null;
  sampleMode: boolean;
  /** Asal dataset: 'bkn-live' = sync langsung dari API BKN; 'januy-snapshot' = snapshot terakhir yang berhasil (BKN sedang 502 saat diambil). */
  datasetOrigin?: 'bkn-live' | 'januy-snapshot';
  /** Penjelasan jujur untuk UI saat datasetOrigin = 'januy-snapshot'. */
  snapshotNote?: string | null;
}

export interface Dataset {
  formasi: Formasi[];
  tahapan: Tahapan[];
  meta: DatasetMeta;
}

export const SOURCE_URL = 'https://sscasn.bkn.go.id/daftar-formasi/';
export const BKN_SPF_URL =
  process.env.BKN_SPF_URL || 'https://api-rekrutmen.bkn.go.id/portal/api/spf';
export const BKN_TAHAPAN_URL =
  process.env.BKN_TAHAPAN_URL || 'https://api-rekrutmen.bkn.go.id/portal/api/tahapan';
export const BKN_REFERER =
  process.env.BKN_REFERER || 'https://sscasn.bkn.go.id/daftar-formasi/';
export const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

export function formatRp(n: number | null | undefined): string {
  if (n == null) return '–';
  if (n >= 1_000_000) return `Rp${(n / 1_000_000).toFixed(2).replace('.', ',')} jt`;
  return `Rp${n.toLocaleString('id-ID')}`;
}

export function titleCase(s: string): string {
  return s
    .toLowerCase()
    .split(' ')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');
}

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

export interface SyncHistoryEntry {
  /** Waktu cek dilakukan (ISO). */
  checkedAt: string;
  /** Waktu data diambil dari sumber (ISO) — sama dengan fetchedAt dataset. */
  fetchedAt: string | null;
  /** 'bkn-live' = fetch langsung dari API BKN; 'januy-snapshot' = fallback snapshot BKN (januy); 'none' = gagal total. */
  source: 'bkn-live' | 'januy-snapshot' | 'none';
  /** 'initial' = data pertama tersimpan; 'ok' = ada perubahan; 'no-change' = dicek, tidak ada perubahan; 'error' = cek gagal. */
  status: 'initial' | 'ok' | 'no-change' | 'error';
  totalFormasi: number;
  totalKebutuhan: number;
  totalInstansi: number;
  /** Jumlah formasi baru / berubah isi / dihapus dibanding cek sebelumnya. */
  baru: number;
  diubah: number;
  dihapus: number;
  /** Selisih total kebutuhan dibanding cek sebelumnya (bisa negatif). */
  kebutuhanDelta: number;
  /** Instansi yang baru muncul di cek ini. */
  instansiBaru: string[];
  /** Apakah ada tahapan linimasa yang berubah (tambah/hapus/ubah tanggal). */
  jadwalDiperbarui: boolean;
  /** Ringkasan satu baris, mis. "Data pertama tersimpan: 22.212 formasi dari 22 instansi." */
  ringkasan: string;
  /** Pesan error singkat saat status = 'error'. */
  error?: string | null;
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
  /** Riwayat cek sinkronisasi, urut kronologis (terlama dulu, maks 100 entri). */
  history?: SyncHistoryEntry[];
}

export const SOURCE_URL = 'https://sscasn.bkn.go.id/daftar-formasi/';
export const BKN_EVENT_URL =
  process.env.BKN_EVENT_URL || 'https://api-rekrutmen.bkn.go.id/portal/api/event';
export const BKN_SPF_URL =
  process.env.BKN_SPF_URL || 'https://api-rekrutmen.bkn.go.id/portal/api/spf';
export const JANUY_FORMASI_URL =
  process.env.JANUY_FORMASI_URL || 'https://sscasn.januy.co.id/api/formasi';
export const JANUY_TAHAPAN_URL =
  process.env.JANUY_TAHAPAN_URL || 'https://sscasn.januy.co.id/api/tahapan';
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

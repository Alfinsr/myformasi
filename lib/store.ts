// ---------------------------------------------------------------------------
// Penyimpanan tahan lama untuk hasil sync (lib/store.ts).
//
// MASALAH YANG DIPERBAIKI 2 Des 2026:
//   /api/sync di Vercel SELALU berhasil (cron-job.org: 200 OK tiap jam,
//   fetch BKN live ~18 detik, ok:true) — tapi /api/status sesudahnya tetap
//   menunjukkan cek terakhir 1 Des 19.14 WIB. Penyebabnya: hasil sync hanya
//   disimpan di (1) memori server (globalThis — hidup hanya di SATU instance
//   hangat, hilang saat cold start / request berikutnya jatuh ke instance
//   lain) dan (2) file data/snapshot.json.gz — filesystem Vercel serverless
//   bersifat sementara/read-only saat runtime, jadi tulisannya gagal diam-diam
//   (catch {} di writeSnapshotFile) atau hilang begitu invocation selesai.
//   Request berikutnya membaca lagi snapshot yang ikut ter-commit di repo.
//   Jadi cron-nya TIDAK rusak — yang rusak adalah penyimpanannya, dan
//   "200 OK" dari cron-job.org tidak pernah bisa mendeteksi itu.
//
// PERBAIKAN: simpan state sync di Vercel Blob (penyimpanan resmi Vercel,
//   tahan antar request/instance/redeploy):
//   - myformasi/sync-state.json  — KECIL (±5-10 KB: meta + riwayat 100 entri),
//     ditulis SETIAP sync (berhasil, tanpa perubahan, maupun gagal), supaya
//     "Terakhir dicek" selalu maju tiap jam.
//   - myformasi/snapshot.json.gz — BESAR (±2,8 MB: 23.441 formasi), ditulis
//     HANYA bila dataset benar-benar berubah, supaya hemat bandwidth.
//   Tanpa BLOB_READ_WRITE_TOKEN (belum dibuat Blob store-nya) kode jatuh
//   kembali ke perilaku lama (memori + file) dan MELAPORKAN
//   persistence:'ephemeral' supaya UI bisa bilang jujur ke user, bukan
//   malah menuduh cron-nya yang tidak jalan.
//
// CARA AKTIFKAN (satu kali, di dashboard Vercel):
//   Storage → Create → Blob → hubungkan ke proyek ini → redeploy.
//   Vercel otomatis menambahkan env BLOB_READ_WRITE_TOKEN. Tanpa ini,
//   sync tiap jam tetap jalan tapi hasilnya tidak tersimpan.
//
// CATATAN 8 Des 2026 — bug "already exists":
//   put() Vercel Blob MENOLAK menimpa file yang sudah ada kecuali
//   allowOverwrite:true. Sync manual pertama (09:32 WIB) berhasil karena
//   myformasi/sync-state.json BELUM ada di Blob; semua sync sesudahnya
//   (termasuk cron 10:00, "Successful 200 OK" di cron-job.org) gagal tulis
//   state dengan error "This blob already exists", jadi "Terakhir dicek"
//   membeku di 09:32. Karena itu KEDUA put() di bawah memakai
//   allowOverwrite:true — state ditulis tiap sync, snapshot ditulis tiap
//   dataset berubah, keduanya menimpa file yang sama.
// ---------------------------------------------------------------------------
import { put, list } from '@vercel/blob';
import zlib from 'zlib';
import type { Dataset, DatasetMeta, SyncHistoryEntry } from './types';

export const STATE_PATH = 'myformasi/sync-state.json';
export const SNAPSHOT_PATH = 'myformasi/snapshot.json.gz';

export interface SyncState {
  meta: DatasetMeta;
  history: SyncHistoryEntry[];
  /** importedAt dataset yang tersimpan di blob snapshot (null = belum ada). */
  snapshotImportedAt: string | null;
}

export function isBlobConfigured(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

export function getPersistence(): 'blob' | 'ephemeral' {
  return isBlobConfigured() ? 'blob' : 'ephemeral';
}

async function findBlobUrl(pathname: string): Promise<string | null> {
  try {
    const { blobs } = await list({ prefix: pathname });
    const hit = blobs.find((b) => b.pathname === pathname);
    return hit ? hit.url : null;
  } catch {
    return null;
  }
}

export async function loadBlobState(): Promise<SyncState | null> {
  if (!isBlobConfigured()) return null;
  try {
    const url = await findBlobUrl(STATE_PATH);
    if (!url) return null;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const json = (await res.json()) as SyncState;
    if (!json || !json.meta || !Array.isArray(json.history)) return null;
    return json;
  } catch {
    return null;
  }
}

export async function loadBlobSnapshot(): Promise<Dataset | null> {
  if (!isBlobConfigured()) return null;
  try {
    const url = await findBlobUrl(SNAPSHOT_PATH);
    if (!url) return null;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    const ds = JSON.parse(zlib.gunzipSync(buf).toString('utf-8')) as Dataset;
    if (!ds || !Array.isArray(ds.formasi) || !ds.meta) return null;
    return ds;
  } catch {
    return null;
  }
}

/** Simpan state kecil tiap sync. Mengembalikan { ok, error } — error JANGAN
 *  ditelan diam-diam: penyebab gagal simpan (mis. token Blob tidak valid)
 *  harus sampai ke respons /api/sync sebagai persistError, supaya tidak
 *  ada lagi sync yang mengaku "berhasil" padahal tidak tersimpan. */
export async function saveBlobState(state: SyncState): Promise<{ ok: boolean; error?: string }> {
  if (!isBlobConfigured()) return { ok: false, error: 'BLOB_READ_WRITE_TOKEN tidak ada di environment Vercel.' };
  try {
    await put(STATE_PATH, JSON.stringify(state), {
      access: 'public',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/json',
      cacheControlMaxAge: 0,
    });
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: String(e?.message || e) };
  }
}

/** Simpan snapshot besar — hanya bila dataset berubah. { ok, error }. */
export async function saveBlobSnapshot(ds: Dataset): Promise<{ ok: boolean; error?: string }> {
  if (!isBlobConfigured()) return { ok: false, error: 'BLOB_READ_WRITE_TOKEN tidak ada di environment Vercel.' };
  try {
    await put(SNAPSHOT_PATH, zlib.gzipSync(JSON.stringify(ds), { level: 9 }), {
      access: 'public',
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: 'application/gzip',
      cacheControlMaxAge: 0,
    });
    return { ok: true };
  } catch (e: any) {
    return { ok: false, error: String(e?.message || e) };
  }
}

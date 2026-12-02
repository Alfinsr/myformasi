import { NextResponse } from 'next/server';
import { getDataset, getStorageInfo, nextHourlyCheck } from '@/lib/bkn';

export const dynamic = 'force-dynamic';

/** GET /api/riwayat — riwayat cek sinkronisasi (terbaru dulu) + jadwal cek berikutnya. */
export async function GET() {
  const ds = await getDataset();
  const history = [...(ds.history || [])].reverse();
  const lastCheckedAt = ds.meta.lastAttemptAt;
  // Cek berikutnya dihitung dari SEKARANG (jam bulat berikutnya), bukan dari
  // cek terakhir — lihat nextHourlyCheck di lib/bkn.ts (bug fix 2 Des 2026).
  const { nextCheckAt, overdue, hoursSinceLastCheck } = nextHourlyCheck(lastCheckedAt);
  return NextResponse.json({
    history,
    lastCheckedAt,
    nextCheckAt,
    overdue,
    hoursSinceLastCheck,
    totalFormasi: ds.meta.totalFormasi,
    totalKebutuhan: ds.meta.totalKebutuhan,
    source: ds.meta.datasetOrigin || null,
    // Penyimpanan hasil sync: 'blob' = tersimpan tahan lama; 'ephemeral' =
    // hasil sync tiap jam HILANG begitu request selesai (filesystem Vercel
    // sementara) — itu yang bikin "Terakhir dicek" membeku walau cron 200 OK.
    ...getStorageInfo(),
  });
}

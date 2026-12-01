import { NextResponse } from 'next/server';
import { getCachedDataset } from '@/lib/bkn';

export const dynamic = 'force-dynamic';

/** GET /api/riwayat — riwayat cek sinkronisasi (terbaru dulu) + jadwal cek berikutnya. */
export async function GET() {
  const ds = getCachedDataset();
  const history = [...(ds.history || [])].reverse();
  const lastCheckedAt = ds.meta.lastAttemptAt;
  const nextCheckAt = lastCheckedAt
    ? new Date(Math.floor(new Date(lastCheckedAt).getTime() / 3600000) * 3600000 + 3600000).toISOString()
    : null;
  return NextResponse.json({
    history,
    lastCheckedAt,
    nextCheckAt,
    totalFormasi: ds.meta.totalFormasi,
    totalKebutuhan: ds.meta.totalKebutuhan,
    source: ds.meta.datasetOrigin || null,
  });
}

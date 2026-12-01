import { NextResponse } from 'next/server';
import { getCachedDataset, isStale } from '@/lib/bkn';

export const dynamic = 'force-dynamic';

/** GET /api/status — waktu sync terakhir, sumber, status stale. */
export async function GET() {
  const ds = getCachedDataset();
  const sourceLabel = ds.meta.datasetOrigin === 'januy-snapshot'
    ? 'Snapshot terakhir SSCASN BKN — bukan sync live terbaru'
    : 'SSCASN BKN (api-rekrutmen.bkn.go.id)';
  return NextResponse.json({ ...ds.meta, stale: isStale(ds.meta), sourceLabel });
}

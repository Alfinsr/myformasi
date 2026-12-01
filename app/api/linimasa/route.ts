import { NextResponse } from 'next/server';
import { getCachedDataset } from '@/lib/bkn';

export const dynamic = 'force-dynamic';

/** GET /api/linimasa — tahapan pengadaan. */
export async function GET() {
  const ds = getCachedDataset();
  const tahapan = ds.tahapan.length
    ? ds.tahapan
    : [
        { no: 1, nama: 'Pengumuman Seleksi', mulai: '2026-11-30', selesai: '2026-12-06', seleksi: 'CPNS 2026' },
        { no: 2, nama: 'Pendaftaran Seleksi', mulai: '2026-12-01', selesai: '2026-12-14', seleksi: 'CPNS 2026' },
        { no: 3, nama: 'Seleksi Administrasi', mulai: '2026-12-01', selesai: '2026-12-15', seleksi: 'CPNS 2026' },
        { no: 4, nama: 'Pengumuman Hasil Seleksi Administrasi', mulai: '2026-12-17', selesai: '2026-12-19', seleksi: 'CPNS 2026' },
        { no: 5, nama: 'Masa Sanggah', mulai: '2026-12-20', selesai: '2026-12-23', seleksi: 'CPNS 2026' },
      ];
  return NextResponse.json({ tahapan, meta: ds.meta });
}

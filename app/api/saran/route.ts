import { NextRequest, NextResponse } from 'next/server';
import { getCachedDataset } from '@/lib/bkn';

export const dynamic = 'force-dynamic';

/** GET /api/saran?q=tek — saran berkelompok saat mengetik. */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') || '').toLowerCase().trim();
  const ds = getCachedDataset();
  if (q.length < 2) return NextResponse.json({ groups: [] });
  const count = (pred: (f: any) => boolean) => ds.formasi.filter(pred).length;
  const top = <T,>(arr: [T, number][], n = 6) =>
    arr.sort((a, b) => b[1] - a[1]).slice(0, n).map(([label, c]) => ({ label: String(label), count: c }));

  const byJabatan = new Map<string, number>();
  const byInstansi = new Map<string, number>();
  const byJurusan = new Map<string, number>();
  const byProvinsi = new Map<string, number>();
  const byLokasi = new Map<string, number>();
  for (const f of ds.formasi) {
    if (f.jabatan.toLowerCase().includes(q)) byJabatan.set(f.jabatan, (byJabatan.get(f.jabatan) || 0) + f.kebutuhan);
    if (f.instansi.toLowerCase().includes(q)) byInstansi.set(f.instansi, (byInstansi.get(f.instansi) || 0) + 1);
    for (const j of f.jurusan) if (j.toLowerCase().includes(q)) byJurusan.set(j, (byJurusan.get(j) || 0) + 1);
    if (f.provinsi.toLowerCase().includes(q)) byProvinsi.set(f.provinsi, (byProvinsi.get(f.provinsi) || 0) + 1);
    if (f.lokasi.toLowerCase().includes(q)) byLokasi.set(f.lokasi, (byLokasi.get(f.lokasi) || 0) + 1);
  }
  void count;
  const groups = [
    { key: 'jabatan', label: 'Jabatan', items: top([...byJabatan]) },
    { key: 'instansi', label: 'Instansi', items: top([...byInstansi]) },
    { key: 'jurusan', label: 'Jurusan', items: top([...byJurusan]) },
    { key: 'provinsi', label: 'Provinsi', items: top([...byProvinsi]) },
    { key: 'lokasi', label: 'Lokasi', items: top([...byLokasi]) },
  ].filter((g) => g.items.length > 0);
  return NextResponse.json({ groups });
}

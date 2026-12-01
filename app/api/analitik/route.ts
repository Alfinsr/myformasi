import { NextResponse } from 'next/server';
import { getCachedDataset } from '@/lib/bkn';

export const dynamic = 'force-dynamic';

/** GET /api/analitik — agregat untuk Bedah Angka. */
export async function GET() {
  const ds = getCachedDataset();
  const by = (key: (f: any) => string) => {
    const m = new Map<string, { formasi: number; kebutuhan: number }>();
    for (const f of ds.formasi) {
      const k = key(f);
      const v = m.get(k) || { formasi: 0, kebutuhan: 0 };
      v.formasi++; v.kebutuhan += f.kebutuhan; m.set(k, v);
    }
    return [...m.entries()].map(([label, v]) => ({ label, ...v })).sort((a, b) => b.formasi - a.formasi);
  };
  const gaji = ds.formasi.map((f) => f.gajiMin).filter((x): x is number => x != null).sort((a, b) => a - b);
  const median = gaji.length ? gaji[Math.floor(gaji.length / 2)] : null;
  const jurusan = new Map<string, number>();
  for (const f of ds.formasi) for (const j of f.jurusan) jurusan.set(j, (jurusan.get(j) || 0) + 1);
  const totalLokasi = new Set(ds.formasi.map((f) => f.lokasi)).size;
  return NextResponse.json({
    meta: ds.meta,
    totalFormasi: ds.meta.totalFormasi,
    totalKebutuhan: ds.meta.totalKebutuhan,
    totalInstansi: ds.meta.totalInstansi,
    totalJurusan: jurusan.size,
    totalLokasi,
    medianGaji: median,
    adaGaji: gaji.length,
    butuhStr: ds.formasi.filter((f) => f.butuhStr).length,
    perInstansi: by((f) => f.instansi).slice(0, 19),
    perPengadaan: by((f) => f.pengadaan),
    perJenis: by((f) => f.jenis),
    perProvinsi: by((f) => f.provinsi).slice(0, 10),
    perJurusan: [...jurusan.entries()].map(([label, formasi]) => ({ label, formasi })).sort((a, b) => b.formasi - a.formasi).slice(0, 10),
  });
}

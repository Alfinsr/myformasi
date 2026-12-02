import { NextResponse } from 'next/server';
import { getDataset, getStorageInfo, nextHourlyCheck } from '@/lib/bkn';

export const dynamic = 'force-dynamic';

/** GET /api/analitik — agregat untuk Bedah Angka. */
export async function GET() {
  const ds = await getDataset();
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
  // Per jenjang pendidikan: satu formasi bisa menerima beberapa jenjang,
  // jadi hitung tiap jenjang yang tercantum (top 10).
  const jenjang = new Map<string, { formasi: number; kebutuhan: number }>();
  for (const f of ds.formasi) for (const p of f.pendidikan || []) {
    const v = jenjang.get(p) || { formasi: 0, kebutuhan: 0 };
    v.formasi++; v.kebutuhan += f.kebutuhan; jenjang.set(p, v);
  }
  const totalLokasi = new Set(ds.formasi.map((f) => f.lokasi)).size;
  const gajiBuckets = [
    { label: '< Rp3 jt', formasi: 0 }, { label: 'Rp3–5 jt', formasi: 0 },
    { label: 'Rp5–8 jt', formasi: 0 }, { label: 'Rp8–12 jt', formasi: 0 },
    { label: '> Rp12 jt', formasi: 0 },
  ];
  for (const f of ds.formasi) {
    const g = f.gajiMin;
    if (g == null) continue;
    else if (g < 3_000_000) gajiBuckets[0].formasi++;
    else if (g < 5_000_000) gajiBuckets[1].formasi++;
    else if (g < 8_000_000) gajiBuckets[2].formasi++;
    else if (g < 12_000_000) gajiBuckets[3].formasi++;
    else gajiBuckets[4].formasi++;
  }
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
    perGaji: gajiBuckets,
    perJurusan: [...jurusan.entries()].map(([label, formasi]) => ({ label, formasi })).sort((a, b) => b.formasi - a.formasi),
    perJenjang: [...jenjang.entries()].map(([label, v]) => ({ label, ...v })).sort((a, b) => b.formasi - a.formasi).slice(0, 10),
    perJabatan: by((f) => f.jabatan).slice(0, 10),
    riwayat: {
      fetchedAt: ds.meta.fetchedAt,
      importedAt: ds.meta.importedAt,
      lastSyncStatus: ds.meta.lastSyncStatus,
      lastAttemptAt: ds.meta.lastAttemptAt,
      lastError: ds.meta.lastError,
      sourceUrl: ds.meta.sourceUrl,
      datasetOrigin: ds.meta.datasetOrigin || null,
      // Riwayat cek sinkronisasi ala januy, terbaru dulu.
      history: [...(ds.history || [])].reverse(),
      lastCheckedAt: ds.meta.lastAttemptAt,
      // Cek berikutnya dihitung dari SEKARANG (jam bulat berikutnya), bukan dari
      // cek terakhir — lihat nextHourlyCheck di lib/bkn.ts (bug fix 2 Des 2026).
      ...nextHourlyCheck(ds.meta.lastAttemptAt),
      // Penyimpanan hasil sync (lihat lib/store.ts): 'blob' = tahan lama,
      // 'ephemeral' = hasil sync tiap jam hilang begitu request selesai.
      ...getStorageInfo(),
    },
  });
}

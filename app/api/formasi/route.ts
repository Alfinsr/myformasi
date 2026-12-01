import { NextRequest, NextResponse } from 'next/server';
import { getCachedDataset, isStale, syncFromBkn } from '@/lib/bkn';

export const dynamic = 'force-dynamic';

/** GET /api/formasi — daftar formasi, filter + sorting + pagination di server (20/hal). */
export async function GET(req: NextRequest) {
  const ds = getCachedDataset();
  const sp = req.nextUrl.searchParams;
  const q = (sp.get('q') || '').toLowerCase().trim();
  const jurusanParam = (sp.get('jurusan') || '').split('|').map((s) => s.trim().toLowerCase()).filter(Boolean);
  const peng = sp.getAll('peng');
  const jenis = sp.getAll('jenis');
  const instansi = sp.getAll('instansi');
  const provinsi = sp.getAll('provinsi');
  const usia = Number(sp.get('usia') || 0);
  const gajiMin = Number(sp.get('gajiMin') || 0);
  const hanyaGaji = sp.get('hanyaGaji') === '1';
  const butuhStr = sp.get('str') === '1';
  const sort = sp.get('sort') || 'gaji';
  const page = Math.max(1, Number(sp.get('page') || 1));
  const perPage = 20;

  let list = ds.formasi.filter((f) => {
    if (q) {
      const hay = `${f.jabatan} ${f.instansi} ${f.lokasi} ${f.jurusan.join(' ')}`.toLowerCase();
      if (!q.split(/\s+/).every((t) => hay.includes(t))) return false;
    }
    if (jurusanParam.length && !f.jurusan.some((j) => jurusanParam.some((p) => j.toLowerCase().includes(p)))) return false;
    if (peng.length && !peng.includes(f.pengadaan)) return false;
    if (jenis.length && !jenis.includes(f.jenis)) return false;
    if (instansi.length && !instansi.includes(f.instansi)) return false;
    if (provinsi.length && !provinsi.includes(f.provinsi)) return false;
    if (usia && (usia < f.usiaMin || usia > f.usiaMax)) return false;
    if (gajiMin && (f.gajiMin == null || f.gajiMin < gajiMin)) return false;
    if (hanyaGaji && f.gajiMin == null) return false;
    if (butuhStr && !f.butuhStr) return false;
    return true;
  });

  if (sort === 'gaji') list = [...list].sort((a, b) => (b.gajiMin ?? -1) - (a.gajiMin ?? -1));
  else if (sort === 'kebutuhan') list = [...list].sort((a, b) => b.kebutuhan - a.kebutuhan);
  else list = [...list].sort((a, b) => a.jabatan.localeCompare(b.jabatan, 'id'));

  const total = list.length;
  const items = list.slice((page - 1) * perPage, page * perPage);
  return NextResponse.json({
    items, total, page, perPage, totalPages: Math.ceil(total / perPage),
    totalKebutuhan: list.reduce((a, f) => a + f.kebutuhan, 0),
    meta: ds.meta, stale: isStale(ds.meta),
  });
}

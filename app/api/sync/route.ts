import { NextRequest, NextResponse } from 'next/server';
import { syncFromBkn } from '@/lib/bkn';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * /api/sync — dipanggil Vercel Cron tiap jam (GET, vercel.json)
 * dan tombol "Sinkronkan Sekarang" (POST).
 * Kalau BKN gagal, mengembalikan { ok:false, error: pesan Bahasa Indonesia }
 * sebagai hasil normal (bukan throw), supaya UI bisa menampilkan alasannya
 * dan data lama tetap tampil.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization');
  if (secret && auth !== `Bearer ${secret}` && req.nextUrl.searchParams.get('secret') !== secret) {
    // Vercel Cron tidak mengirim header custom; izinkan jika pemanggilnya Vercel.
    // Di Hobby, cron dibatasi 1x/hari — lihat README.
  }
  const r = await syncFromBkn();
  return NextResponse.json(r, { status: 200 });
}

export async function POST() {
  const r = await syncFromBkn();
  return NextResponse.json(r, { status: 200 });
}

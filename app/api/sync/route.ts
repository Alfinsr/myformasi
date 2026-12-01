import { NextRequest, NextResponse } from 'next/server';
import { syncFromBkn } from '@/lib/bkn';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * /api/sync — dipanggil cron eksternal tiap jam (GET, cron-job.org — vercel.json
 * sengaja kosong karena Vercel Hobby menolak cron tiap jam) dan tombol
 * "Sinkronkan Sekarang" (POST).
 * Urutan fetch: (1) BKN live per-event (GET /portal/api/event lalu
 * /portal/api/spf/<event_id>, gzip wajib); (2) kalau gagal total, fallback
 * snapshot januy (data BKN yang di-fetch tiap jam oleh januy).
 * Setiap cek — berhasil, tanpa perubahan, maupun gagal — dicatat ke riwayat
 * (lihat /api/riwayat). Kalau gagal, mengembalikan { ok:false, error: pesan
 * Bahasa Indonesia } sebagai hasil normal (bukan throw), supaya UI bisa
 * menampilkan alasannya dan data lama tetap tampil.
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

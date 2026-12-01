import { NextRequest, NextResponse } from 'next/server';
import { getCachedDataset } from '@/lib/bkn';

export const dynamic = 'force-dynamic';

/** GET /api/ics — unduh kalender (.ics) tahapan pengadaan. */
export async function GET(req: NextRequest) {
  const ds = getCachedDataset();
  const seleksi = req.nextUrl.searchParams.get('seleksi') || 'CPNS 2026';
  const list = ds.tahapan.filter((t) => !seleksi || t.seleksi === seleksi);
  const esc = (s: string) => s.replace(/[,;]/g, ' ');
  const fmt = (d: string) => d.replaceAll('-', '') + 'T000000Z';
  const events = list.map((t) => [
    'BEGIN:VEVENT', `UID:${t.no}-${seleksi}@myformasi`, `DTSTAMP:20261130T000000Z`,
    `DTSTART:${fmt(t.mulai || '2026-11-30')}`, `DTEND:${fmt(t.selesai || t.mulai || '2026-11-30')}`,
    `SUMMARY:${esc(t.nama)} — ${esc(seleksi)}`, 'END:VEVENT',
  ].join('\r\n')).join('\r\n');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MyFORMASI//CASN 2026//ID', events, 'END:VCALENDAR'].join('\r\n');
  return new NextResponse(ics, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="myformasi-kalender.ics"' } });
}

import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'MyFORMASI — Arsip Formasi CASN 2026',
  description: 'Jelajah formasi CASN 2026. Data dari SSCASN BKN, disajikan ulang oleh @alf.insr.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}

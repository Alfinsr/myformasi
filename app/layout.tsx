import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'MyFORMASI — Arsip Formasi CASN 2026',
  description: 'Jelajah formasi CASN 2026. Data dari SSCASN BKN, disajikan ulang oleh @alf.insr.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,600;0,9..144,800;1,9..144,700;1,9..144,900&family=Space+Mono:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}

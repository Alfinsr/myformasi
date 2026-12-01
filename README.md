# MyFORMASI

Arsip independen formasi CASN 2026 — cari, saring, dan bandingkan formasi dari seluruh instansi dalam satu tempat.

Tema dark retro, dibuat oleh Alfin — Instagram [@alf.insr](https://www.instagram.com/alf.insr).

## Fitur

- Pencarian dengan saran otomatis saat mengetik (Jabatan, Instansi, Jurusan, Provinsi, Lokasi)
- Jurusanku: simpan jurusanmu, filter langsung menyesuaikan
- Filter lengkap: Pengadaan, Jenis Formasi, Instansi, Provinsi, Usia, Gaji, STR
- Sorting Gaji Tertinggi / Kebutuhan Terbanyak / Nama A–Z, pagination 20 per halaman
- Detail formasi: deskripsi, jurusan diterima, persyaratan, dokumen, lokasi, jadwal
- Simpanan (favorit) dan Bandingkan hingga 4 formasi
- Bedah Angka (analitik) dan Kalender (linimasa + unduh .ics)

## Data

Data formasi disinkronkan dari sumber resmi SSCASN BKN dan diperbarui secara berkala. MyFORMASI bukan situs resmi BKN — pendaftaran tetap hanya lewat jalur resmi SSCASN.

## Deploy ke Vercel

1. Upload isi proyek ini ke repo GitHub baru.
2. Buka https://vercel.com, Add New → Project, import repo tersebut.
3. Framework Preset: Next.js. Klik Deploy.
4. Buka domain `.vercel.app` yang diberikan Vercel.

### Sinkronisasi berkala

Cron di dalam `vercel.json` sengaja dikosongkan, karena plan Vercel Hobby hanya mengizinkan cron 1x sehari dan menolak cron tiap jam. Untuk sync tiap jam, buat cron gratis di cron-job.org yang memanggil `https://domain-kamu.vercel.app/api/sync` (GET) setiap jam.

Tombol "Sinkronkan Sekarang" di header juga bisa dipakai kapan saja untuk memperbarui data secara manual.

## Menjalankan lokal

```bash
npm install
npm run dev     # http://localhost:3000
npm run build
npm start
```

## Teknologi

Next.js 14 + React 18 + TypeScript, siap deploy ke Vercel.

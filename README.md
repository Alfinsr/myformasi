# MyFORMASI

Arsip independen formasi CASN 2026 — cari, saring, dan bandingkan formasi dari seluruh instansi dalam satu tempat.

Tampilan bersih dan rapi, dibuat oleh Alfin — Instagram [@alf.insr](https://www.instagram.com/alf.insr).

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

Proyek ini sudah berisi dataset asli terbaru: **23.441 formasi / 141.009 kebutuhan / 23 instansi**, diambil langsung dari API BKN pada 1 Des 2026, 19:14 WIB dan disertakan sebagai `data/snapshot.json.gz`, supaya semua fitur langsung bisa dipakai tanpa menunggu sync pertama.

### Cara sync bekerja (auto fetch seperti januy)

Endpoint lama BKN `GET /portal/api/spf` sudah mati (404 "Cannot GET /api/spf"). Portal resmi sekarang bekerja per event, dan MyFORMASI mengikuti cara yang sama:

1. `GET /portal/api/event` → daftar event (CASN Guru Agama Sekolah Rakyat, CASN Nasional, CASN Sekolah Rakyat).
2. `GET /portal/api/spf/<event_id>` per event, paralel — **wajib gzip** (payload Nasional mentah ~55 MB, dengan gzip ~4 MB, selesai ~12 detik).
3. `GET /portal/api/tahapan` → linimasa.

Kalau BKN live gagal total, sync memakai fallback snapshot januy (data BKN yang di-fetch tiap jam oleh januy) — dan UI menuliskannya dengan jujur sebagai "Snapshot terakhir SSCASN BKN", bukan sync live.

### Riwayat pembaruan data

Setiap pengecekan sync — berhasil, tanpa perubahan, maupun gagal — dicatat ke riwayat yang tampil di tab Analitik ("Riwayat pembaruan data"), persis pola januy: waktu cek, badge "Ada perubahan" / "Data awal" / "Tidak ada perubahan" / "Gagal", jumlah formasi baru · diubah · dihapus, selisih kebutuhan (+/−), instansi baru, "Jadwal diperbarui", dan total formasi · kebutuhan per cek. Riwayat tersimpan di Vercel Blob sebagai `myformasi/sync-state.json` (maks. 100 entri) dan bisa dibaca lewat `GET /api/riwayat`.

Contoh entri nyata: 1 Des 2026, 19:14 WIB — 1.229 formasi baru · 23 diubah · 0 dihapus · kebutuhan +3.187, instansi baru Kementerian Pendidikan Dasar dan Menengah, jadwal diperbarui → 23.441 formasi · 141.009 kebutuhan.

## Deploy ke Vercel

1. Upload isi proyek ini ke repo GitHub baru.
2. Buka https://vercel.com, Add New → Project, import repo tersebut.
3. Framework Preset: Next.js. Klik Deploy.
4. Buka domain `.vercel.app` yang diberikan Vercel.

### Sinkronisasi berkala

`vercel.json` sengaja dikosongkan, karena plan Vercel Hobby hanya mengizinkan cron 1x sehari dan menolak cron tiap jam. Untuk sync tiap jam, buat cron gratis di cron-job.org yang memanggil `https://domain-kamu.vercel.app/api/sync` (GET) setiap jam. Cron tiap jam di Vercel butuh plan Pro.

### WAJIB: aktifkan penyimpanan Blob (kalau tidak, sync tiap jam tidak tersimpan!)

Serverless Vercel tidak menyimpan file antar request — hasil sync yang hanya ditulis ke memori/file akan hilang begitu request selesai, dan situs akan terus menampilkan cek terakhir yang ikut ter-commit di repo (cron-job.org tetap menampilkan "Successful (200 OK)" karena sync-nya memang berhasil dijalankan — yang hilang hanya hasilnya). Itu yang terjadi pada 2 Des 2026: cron jalan tiap jam 05.00–08.00 WIB dan selalu 200 OK, tapi "Terakhir dicek" tetap 1 Des 19.14 WIB.

Supaya hasil sync tersimpan tahan lama, buat **Vercel Blob** (gratis, satu kali):

1. Di dashboard Vercel, buka **Storage → Create → Blob**.
2. Hubungkan Blob store itu ke proyek ini (Vercel otomatis menambahkan env `BLOB_READ_WRITE_TOKEN`).
3. **Redeploy** proyek (Deployments → ⋯ → Redeploy).

Setelah itu setiap sync menyimpan state kecil (`myformasi/sync-state.json`: meta + riwayat, tiap sync) dan snapshot besar (`myformasi/snapshot.json.gz`, hanya bila dataset berubah) ke Blob. `/api/status` dan `/api/riwayat` mengembalikan `persistence: "blob"` dan `storageConfigured: true` bila sudah aktif; bila masih `"ephemeral"`, tab Analitik menampilkan peringatan bahwa hasil sync belum tersimpan — dan peringatan itu benar, bukan cron-nya yang rusak. Kalau peringatan "Cek otomatis belum berjalan" yang muncul (dan penyimpanan sudah `"blob"`), artinya cron-job.org belum dibuat atau belum memanggil /api/sync — data tidak akan terbarui sendiri sampai cron itu aktif.

> **Catatan 8 Des 2026 — dua bug sync yang diperbaiki:** (1) diff sync dulu membandingkan data live dengan cache memori instance (yang sudah berisi hasil sync sebelumnya), sehingga sync ke-2 selalu dilaporkan "Tidak ada perubahan" dengan 0 baru/0 diubah walau dataset tersimpan masih lama — sekarang diff selalu melawan dataset yang tersimpan (file/Blob). (2) `saveBlobState`/`saveBlobSnapshot` dulu menelan error `put()` Blob, sehingga sync mengaku `ok:true` + `persisted:false` tanpa alasan — sekarang alasan gagalnya dikembalikan sebagai `persistError` di respons `/api/sync`, dan tombol "Sinkronkan Sekarang" menampilkan pesan jujur bila data tidak tersimpan. Kalau `persisted:false` padahal `storageConfigured:true`, baca `persistError`-nya: itulah penyebab sebenarnya (mis. token Blob tidak valid).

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

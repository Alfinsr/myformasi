// ---------------------------------------------------------------------------
// DATA CONTOH — BUKAN DATA ASLI BKN.
// Dipakai HANYA saat API BKN tidak bisa dijangkau (mis. HTTP 502 saat gangguan),
// supaya tampilan, pencarian, filter, dan banding tetap bisa dites.
// Setiap baris bertanda isSample: true dan UI menampilkan banner "DATA CONTOH".
// Jangan pernah menyajikan data ini sebagai data asli.
// ---------------------------------------------------------------------------
import type { Formasi, Tahapan } from './types';

export const SAMPLE_FORMASI: Formasi[] = [
  {
    id: 'sample-1', jabatan: 'Pengelola Keuangan Negara', instansi: 'Kementerian Kehutanan',
    lokasi: 'Pusat', provinsi: 'Pusat', pengadaan: 'CPNS', jenis: 'Umum', kebutuhan: 400,
    usiaMin: 18, usiaMax: 35, gajiMin: 3710000, gajiMax: 3710000, butuhStr: false,
    jurusan: ['S-1 Akuntansi', 'S-1 Manajemen'], pendidikan: ['S-1 Akuntansi', 'S-1 Manajemen'],
    deskripsi: 'Contoh: melaksanakan pengelolaan keuangan negara di lingkungan Kementerian Kehutanan.',
    persyaratan: ['Wajib mengikuti seleksi sesuai ketentuan yang berlaku.'],
    dokumen: ['Scan berwarna Surat Lamaran', 'Ijazah + Transkrip Nilai', 'Pas Foto', 'KTP', 'SKCK'],
    ketentuan: { 'Butuh STR': 'Tidak perlu', 'TOEFL/IELTS': 'Tidak disebutkan' }, isSample: true,
  },
  {
    id: 'sample-2', jabatan: 'Pemeriksa Ahli Pertama', instansi: 'Badan Pemeriksa Keuangan',
    lokasi: 'Badan Pemeriksa Keuangan (Pusat)', provinsi: 'Pusat', pengadaan: 'CPNS', jenis: 'Umum', kebutuhan: 952,
    usiaMin: 18, usiaMax: 35, gajiMin: 5660000, gajiMax: 5660000, butuhStr: false,
    jurusan: ['S-1 Akuntansi'], pendidikan: ['S-1 Akuntansi'],
    deskripsi: 'Contoh: melaksanakan fungsi pemeriksaan atas pengelolaan dan tanggung jawab keuangan negara.',
    persyaratan: ['Lulusan terbaik dari perguruan tinggi terakreditasi A atau Unggul.', 'Memiliki Sertifikat Keahlian di bidang akuntansi atau keuangan.'],
    dokumen: ['Scan berwarna Surat Lamaran', 'Ijazah + Transkrip Nilai', 'Pas Foto', 'KTP', 'SKCK', 'Surat Keterangan Sehat'],
    ketentuan: { 'Butuh STR': 'Tidak perlu', 'TOEFL/IELTS': 'Diperlukan' }, isSample: true,
  },
  {
    id: 'sample-3', jabatan: 'Penyuluh Keluarga Berencana Ahli Pertama', instansi: 'Kementerian Kependudukan Dan Pembangunan Keluarga/BKKBN',
    lokasi: 'Kab. Rokan Hilir, Riau', provinsi: 'Riau', pengadaan: 'CPNS', jenis: 'Umum', kebutuhan: 1049,
    usiaMin: 18, usiaMax: 35, gajiMin: 3710000, gajiMax: 3710000, butuhStr: false,
    jurusan: ['S-1 Semua Jurusan'], pendidikan: ['S-1 Semua Jurusan'],
    deskripsi: 'Contoh: melakukan kegiatan penyuluhan, pelayanan, dan penggerakan program kependudukan dan keluarga berencana.',
    persyaratan: ['Wajib mengikuti seleksi sesuai ketentuan yang berlaku.'],
    dokumen: ['TOEFL/IELTS', 'Transkrip Nilai', 'Scan berwarna Surat Lamaran', 'Pas Foto'],
    ketentuan: { 'Butuh STR': 'Tidak perlu', 'TOEFL/IELTS': 'Diperlukan' }, isSample: true,
  },
  {
    id: 'sample-4', jabatan: 'Guru Ahli Pertama – Guru Kelas SD', instansi: 'Kementerian Sosial',
    lokasi: 'Kota Singkawang, Kalimantan Barat', provinsi: 'Kalimantan Barat', pengadaan: 'PPPK Guru', jenis: 'Umum', kebutuhan: 12,
    usiaMin: 20, usiaMax: 40, gajiMin: null, gajiMax: null, butuhStr: false,
    jurusan: ['S-1 PGSD', 'S-1 Pendidikan Guru Sekolah Dasar'], pendidikan: ['S-1 PGSD', 'S-1 Pendidikan Guru Sekolah Dasar'],
    deskripsi: 'Contoh: melakukan kegiatan perencanaan pembelajaran, pelaksanaan pembelajaran, dan penilaian hasil pembelajaran.',
    persyaratan: ['Wajib mengikuti seleksi sesuai ketentuan yang berlaku.'],
    dokumen: ['KTP', 'Ijazah + Transkrip Nilai', 'Pas Foto', 'SKCK', 'Surat Pernyataan 5 Poin'],
    ketentuan: { 'Butuh STR': 'Tidak perlu', 'TOEFL/IELTS': 'Tidak disebutkan' }, isSample: true,
  },
  {
    id: 'sample-5', jabatan: 'Polisi Kehutanan Pemula', instansi: 'Kementerian Kehutanan',
    lokasi: 'Kab. Jember, Jawa Timur', provinsi: 'Jawa Timur', pengadaan: 'CPNS', jenis: 'Umum', kebutuhan: 333,
    usiaMin: 18, usiaMax: 35, gajiMin: 2900000, gajiMax: 3500000, butuhStr: false,
    jurusan: ['S-1 Kehutanan', 'SMK Kehutanan'], pendidikan: ['S-1 Kehutanan', 'SMK Kehutanan'],
    deskripsi: 'Contoh: melaksanakan perlindungan dan pengamanan hutan serta hasil hutan.',
    persyaratan: ['Wajib mengikuti seleksi sesuai ketentuan yang berlaku.'],
    dokumen: ['Scan berwarna Surat Lamaran', 'Ijazah + Transkrip Nilai', 'Pas Foto', 'KTP'],
    ketentuan: { 'Butuh STR': 'Tidak perlu', 'Tinggi/BMI': 'Tidak disebutkan' }, isSample: true,
  },
  {
    id: 'sample-6', jabatan: 'Penelaah Teknis Kebijakan', instansi: 'Badan Gizi Nasional',
    lokasi: 'Pusat', provinsi: 'Pusat', pengadaan: 'CPNS', jenis: 'Umum', kebutuhan: 3,
    usiaMin: 18, usiaMax: 35, gajiMin: 6360320, gajiMax: 7700650, butuhStr: false,
    jurusan: ['S-1 Ekonomi'], pendidikan: ['S-1 Ekonomi'],
    deskripsi: 'Contoh: menelaah kebijakan teknis di lingkungan Badan Gizi Nasional.',
    persyaratan: ['IPK minimal 3,00.', 'TOEFL 450 / IELTS 5.0.'],
    dokumen: ['Scan berwarna Surat Lamaran', 'Ijazah + Transkrip Nilai', 'Pas Foto', 'KTP'],
    ketentuan: { 'Butuh STR': 'Tidak diperlukan', 'TOEFL/IELTS': 'Diperlukan' }, isSample: true,
  },
];

export const SAMPLE_TAHAPAN: Tahapan[] = [
  { no: 1, nama: 'Pengumuman Seleksi', mulai: '2026-11-30', selesai: '2026-12-06', seleksi: 'CPNS 2026' },
  { no: 2, nama: 'Pendaftaran Seleksi', mulai: '2026-12-01', selesai: '2026-12-14', seleksi: 'CPNS 2026' },
  { no: 3, nama: 'Seleksi Administrasi', mulai: '2026-12-01', selesai: '2026-12-15', seleksi: 'CPNS 2026' },
  { no: 4, nama: 'Pengumuman Hasil Seleksi Administrasi', mulai: '2026-12-17', selesai: '2026-12-19', seleksi: 'CPNS 2026' },
  { no: 5, nama: 'Masa Sanggah', mulai: '2026-12-20', selesai: '2026-12-23', seleksi: 'CPNS 2026' },
];

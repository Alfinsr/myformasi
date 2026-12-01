// Logo resmi tiap instansi (22 instansi di dataset).
// Sumber: aset logo portal resmi SSCASN BKN (sscasn.bkn.go.id/assets/logo/...),
// yang juga dipakai januy lewat field `instansiLogo` di payload API-nya.
// File diunduh sekali dan disimpan di public/logos/ supaya tidak bergantung
// pada server lain saat deploy (dan tetap tampil walau BKN sedang gangguan).
// Nama kunci HARUS sama persis dengan nama instansi di dataset.
export const LOGO_BY_INSTANSI: Record<string, string> = {
  'Badan Gizi Nasional': '/logos/logo_badan_gizi_nasional_bgn.webp',
  'Badan Intelijen Negara': '/logos/logo_badan_intelijen_negara_bin.webp',
  'Badan Pemeriksa Keuangan': '/logos/logo_badan_pemeriksa_keuangan_bpk.webp',
  'Badan Pengawasan Keuangan dan Pembangunan': '/logos/logo_badan_pengawasan_keuangan_dan_pembangunan_bpkp.webp',
  'Badan Pusat Statistik': '/logos/logo_badan_pusat_statistik_bps.webp',
  'Badan Siber dan Sandi Negara': '/logos/logo_badan_siber_dan_sandi_negara_bssn.webp',
  'Kejaksaan Republik Indonesia': '/logos/logo_kejaksaan_agung_kejagung.webp',
  'Kementerian Agama': '/logos/logo_kementerian_agama_kemenag.webp',
  'Kementerian Hak Asasi Manusia': '/logos/logo_kementerian_hak_asasi_manusia_kemenham.webp',
  'Kementerian Hukum': '/logos/logo_kementerian_hukum_kemenkum.webp',
  'Kementerian Imigrasi dan Pemasyarakatan': '/logos/logo_kementerian_imigrasi_dan_pemasyarakatan_kemenimipas.webp',
  'Kementerian Kehutanan': '/logos/logo_kementerian_kehutanan_kemenhut.webp',
  'Kementerian Kelautan dan Perikanan': '/logos/logo_kementerian_kelautan_dan_perikanan_kkp.webp',
  // BKN sendiri memakai lambang Pancasila untuk instansi ini (tidak ada logo
  // khusus di portalnya), jadi kami ikut memakai file yang sama.
  'Kementerian Kependudukan Dan Pembangunan Keluarga/Badan Kependudukan Dan Keluarga Berencana Nasional': '/logos/pancasila.webp',
  'Kementerian Kesehatan': '/logos/logo_kementerian_kesehatan_kemenkes.webp',
  'Kementerian Keuangan': '/logos/logo_kementerian_keuangan_kemenkeu.webp',
  'Kementerian Koperasi': '/logos/logo_kementerian_koperasi_kemenkop.webp',
  'Kementerian Luar Negeri': '/logos/logo_kementerian_luar_negeri_kemlu.webp',
  'Kementerian Pertanian': '/logos/logo_kementerian_pertanian_kementan.webp',
  'Kementerian Sosial': '/logos/logo_kemensos.webp',
  'Kepolisian Negara': '/logos/logo_kepolisian_negara_republik_indonesia_polri.webp',
  'Mahkamah Agung RI': '/logos/logo_mahkamah_agung_ma.webp',
};

/** URL logo asli instansi, atau null bila tidak ada (pakai fallback huruf awal). */
export function logoFor(instansi: string): string | null {
  return LOGO_BY_INSTANSI[instansi.trim()] ?? null;
}

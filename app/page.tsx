'use client';
import { useEffect, useRef, useState } from 'react';
import { logoFor } from '../lib/logos';

// Logo instansi asli; kalau file tidak ada / gagal dimuat, kembali ke
// lingkaran huruf awal yang rapi — jangan sampai gambar rusak tampil.
function InstLogo({ instansi, size }: { instansi: string; size?: 'sm' }) {
  const src = logoFor(instansi);
  const [broken, setBroken] = useState(false);
  if (!src || broken) {
    return <span className={`inst-logo${size === 'sm' ? ' sm' : ''}`} aria-hidden="true">{instansi.trim().charAt(0)}</span>;
  }
  return (
    <span className={`inst-logo${size === 'sm' ? ' sm' : ''}`} aria-hidden="true">
      <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} />
    </span>
  );
}

type Formasi = {
  id: string; jabatan: string; instansi: string; lokasi: string; provinsi: string;
  pengadaan: string; jenis: string; kebutuhan: number; usiaMin: number; usiaMax: number;
  gajiMin: number | null; gajiMax: number | null; butuhStr: boolean;
  jurusan: string[]; pendidikan: string[]; deskripsi: string; persyaratan: string[];
  dokumen: string[]; ketentuan: Record<string, string>; isSample?: boolean;
};
type Meta = { fetchedAt: string | null; importedAt: string | null; totalFormasi: number; totalKebutuhan: number; totalInstansi: number; sourceUrl: string; lastSyncStatus: string; lastError: string | null; lastAttemptAt: string | null; sampleMode: boolean; stale?: boolean; datasetOrigin?: string; snapshotNote?: string | null; };
type SuggestItem = { label: string; count: number };
type SuggestGroup = { key: string; label: string; items: SuggestItem[] };

const fmtRp = (n: number | null) => n == null ? '–' : n >= 1_000_000 ? `Rp${(n / 1_000_000).toFixed(2).replace('.', ',')} jt` : `Rp${n.toLocaleString('id-ID')}`;
// Rentang gaji seperti di versi yang disuka: Rp5,24–6,55 jt
const fmtGajiRange = (mn: number | null, mx: number | null) => {
  if (mn == null) return '–';
  if (mx != null && mx !== mn && mn >= 1_000_000 && mx >= 1_000_000) {
    return `Rp${(mn / 1_000_000).toFixed(2).replace('.', ',')}–${(mx / 1_000_000).toFixed(2).replace('.', ',')} jt`;
  }
  return fmtRp(mn);
};
// Gaji lengkap ala januy di drawer detail: Rp18.000.000 – 19.000.000
const fmtGajiFull = (mn: number | null, mx: number | null) => {
  if (mn == null) return '–';
  if (mx != null && mx !== mn) return `Rp${mn.toLocaleString('id-ID')} – Rp${mx.toLocaleString('id-ID')}`;
  return `Rp${mn.toLocaleString('id-ID')}`;
};
const fmtDate = (s: string | null) => { if (!s) return '–'; try { return new Date(s).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch { return s; } };
// Waktu relatif Indonesia: "39 menit lalu", "2 jam lalu", "3 hari lalu"
const fmtRel = (s: string | null) => {
  if (!s) return '';
  const diff = Date.now() - new Date(s).getTime();
  if (isNaN(diff) || diff < 0) return 'baru saja';
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'baru saja';
  if (m < 60) return `${m} menit lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  return `${Math.floor(h / 24)} hari lalu`;
};
// Angka bertanda untuk selisih kebutuhan: +5.840 / -1.234
const fmtDelta = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toLocaleString('id-ID')}`;
// Tanggal Indonesia pendek: "15 Agu 2026"
const BULAN_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const fmtTgl = (iso: string) => { const d = new Date(iso + 'T00:00:00'); if (isNaN(d.getTime())) return iso; return `${d.getDate()} ${BULAN_ID[d.getMonth()]} ${d.getFullYear()}`; };
// Rentang tanggal: "15–24 Agu 2026" / "18 Agu – 30 Sep 2026" / "30 Nov 2026 – 9 Jan 2027"
const fmtRentang = (a: string, b: string) => {
  const da = new Date(a + 'T00:00:00'); const db = new Date(b + 'T00:00:00');
  if (isNaN(da.getTime()) || isNaN(db.getTime())) return `${a} – ${b}`;
  if (a === b) return fmtTgl(a);
  if (da.getMonth() === db.getMonth() && da.getFullYear() === db.getFullYear()) return `${da.getDate()}–${db.getDate()} ${BULAN_ID[da.getMonth()]} ${da.getFullYear()}`;
  if (da.getFullYear() === db.getFullYear()) return `${da.getDate()} ${BULAN_ID[da.getMonth()]} – ${db.getDate()} ${BULAN_ID[db.getMonth()]} ${db.getFullYear()}`;
  return `${fmtTgl(a)} – ${fmtTgl(b)}`;
};
const durasiHari = (a: string, b: string) => { const n = Math.round((new Date(b + 'T00:00:00').getTime() - new Date(a + 'T00:00:00').getTime()) / 86400000) + 1; return n <= 1 ? '1 hari' : `${n} hari`; };
// Nama pendek seleksi untuk tab: "Seleksi CASN Nasional 2026" -> "CASN Nasional"
const namaPendekSeleksi = (n: string) => n.replace(/^Seleksi\s+/, '').replace(/\s+2026\s*$/, '');

// Ikon garis (SVG) — tanpa emoji.
const IcSearch = () => (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><line x1="16.5" y1="16.5" x2="21" y2="21" /></svg>);
const IcCap = () => (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M2 9l10-5 10 5-10 5L2 9z" /><path d="M6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5" /><line x1="22" y1="9" x2="22" y2="15" /></svg>);
const IcChev = () => (<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 9l5-5 5 5" /><path d="M7 15l5 5 5-5" /></svg>);
const IcChart = () => (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="5" y1="20" x2="5" y2="12" /><line x1="12" y1="20" x2="12" y2="5" /><line x1="19" y1="20" x2="19" y2="9" /></svg>);
const IcCal = () => (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="5" width="18" height="16" rx="2" /><line x1="3" y1="10" x2="21" y2="10" /><line x1="8" y1="3" x2="8" y2="7" /><line x1="16" y1="3" x2="16" y2="7" /></svg>);
const IcCols = () => (<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="4" width="5" height="16" rx="1" /><rect x="10" y="4" width="5" height="16" rx="1" /><rect x="17" y="4" width="4" height="16" rx="1" /></svg>);
const IcStar = () => (<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" style={{ verticalAlign: '-2px' }}><polygon points="12 2 15 9 22 9 17 14 19 21 12 17 5 21 7 14 2 9 9 9" /></svg>);

export default function Home() {
  const [tab, setTab] = useState<'cari' | 'angka' | 'kalender' | 'adu'>('cari');
  const [meta, setMeta] = useState<Meta | null>(null);
  const [items, setItems] = useState<Formasi[]>([]);
  const [total, setTotal] = useState(0);
  const [totalKeb, setTotalKeb] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState('');
  const [saran, setSaran] = useState<SuggestGroup[]>([]);
  const [saranOpen, setSaranOpen] = useState(false);
  const [saranIdx, setSaranIdx] = useState(0);
  const [jurusan, setJurusan] = useState<string[]>([]);
  const [jurInput, setJurInput] = useState('');
  const [jurSaran, setJurSaran] = useState<SuggestItem[]>([]);
  const [jurOpen, setJurOpen] = useState(false);
  const [peng, setPeng] = useState<string[]>([]);
  const [jenis, setJenis] = useState<string[]>([]);
  const [instansi, setInstansi] = useState<string[]>([]);
  const [provinsi, setProvinsi] = useState<string[]>([]);
  const [usia, setUsia] = useState('');
  const [gajiMin, setGajiMin] = useState(0);
  const [hanyaGaji, setHanyaGaji] = useState(false);
  const [strOnly, setStrOnly] = useState(false);
  const [sort, setSort] = useState('gaji');
  const [detail, setDetail] = useState<Formasi | null>(null);
  const [fav, setFav] = useState<string[]>([]);
  const [cmp, setCmp] = useState<Formasi[]>([]);
  const [sorotDiff, setSorotDiff] = useState(false);
  const [salinanAdu, setSalinanAdu] = useState('');
  const [showFavOnly, setShowFavOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [analitik, setAnalitik] = useState<any>(null);
  const [analitikMode, setAnalitikMode] = useState<'formasi' | 'kebutuhan'>('formasi');
  const [selLinimasa, setSelLinimasa] = useState('');
  const [tahapan, setTahapan] = useState<any[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [syncMsg, setSyncMsg] = useState('');
  const [instansiList, setInstansiList] = useState<string[]>([]);
  const [provinsiList, setProvinsiList] = useState<string[]>([]);
  const [agg, setAgg] = useState<{ peng: any[]; jenis: any[]; inst: any[]; prov: any[] }>({ peng: [], jenis: [], inst: [], prov: [] });
  const [instSearch, setInstSearch] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const jurRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try { setFav(JSON.parse(localStorage.getItem('myformasi-fav') || '[]')); } catch {}
    fetch('/api/status').then((r) => r.json()).then(setMeta).catch(() => {});
    fetch('/api/analitik').then((r) => r.json()).then((d) => { setAnalitik(d); setInstansiList((d.perInstansi || []).map((x: any) => x.label)); setProvinsiList((d.perProvinsi || []).map((x: any) => x.label)); setAgg({ peng: d.perPengadaan || [], jenis: d.perJenis || [], inst: d.perInstansi || [], prov: d.perProvinsi || [] }); }).catch(() => {});
    fetch('/api/linimasa').then((r) => r.json()).then((d) => setTahapan(d.tahapan || [])).catch(() => {});
  }, []);
  useEffect(() => { try { localStorage.setItem('myformasi-fav', JSON.stringify(fav)); } catch {} }, [fav]);

  async function load(p = 1) {
    setLoading(true);
    const sp = new URLSearchParams({ page: String(p), sort });
    if (q.trim()) sp.set('q', q.trim());
    if (jurusan.length) sp.set('jurusan', jurusan.join('|'));
    peng.forEach((v) => sp.append('peng', v));
    jenis.forEach((v) => sp.append('jenis', v));
    instansi.forEach((v) => sp.append('instansi', v));
    provinsi.forEach((v) => sp.append('provinsi', v));
    if (usia) sp.set('usia', usia);
    if (gajiMin) sp.set('gajiMin', String(gajiMin));
    if (hanyaGaji) sp.set('hanyaGaji', '1');
    if (strOnly) sp.set('str', '1');
    try {
      const r = await fetch(`/api/formasi?${sp.toString()}`);
      const d = await r.json();
      let list = d.items || [];
      if (showFavOnly) list = list.filter((f: Formasi) => fav.includes(f.id));
      setItems(list); setTotal(d.total || 0); setTotalKeb(d.totalKebutuhan || 0);
      setTotalPages(d.totalPages || 1); setPage(p);
      if (d.meta) setMeta(d.meta);
    } catch { /* biarkan data lama */ }
    setLoading(false);
  }
  useEffect(() => { load(1); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [q, jurusan, peng, jenis, instansi, provinsi, usia, gajiMin, hanyaGaji, strOnly, sort, showFavOnly]);

  // Saran pencarian saat mengetik (debounce 200ms)
  useEffect(() => {
    if (q.trim().length < 2) { setSaran([]); setSaranOpen(false); return; }
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/saran?q=${encodeURIComponent(q.trim())}`);
        const d = await r.json();
        setSaran(d.groups || []); setSaranOpen(true); setSaranIdx(0);
      } catch {}
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    if (jurInput.trim().length < 2) { setJurSaran([]); setJurOpen(false); return; }
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/saran?q=${encodeURIComponent(jurInput.trim())}`);
        const d = await r.json();
        const g = (d.groups || []).find((x: SuggestGroup) => x.key === 'jurusan');
        setJurSaran(g ? g.items : []); setJurOpen(true);
      } catch {}
    }, 200);
    return () => clearTimeout(t);
  }, [jurInput]);

  const flatSaran = saran.flatMap((g) => g.items.map((it) => ({ group: g, item: it })));
  function applySaran(groupKey: string, label: string) {
    if (groupKey === 'jabatan') { setQ(label); }
    else if (groupKey === 'instansi') { if (!instansi.includes(label)) setInstansi([...instansi, label]); setQ(''); }
    else if (groupKey === 'jurusan') { if (!jurusan.includes(label)) setJurusan([...jurusan, label]); setQ(''); }
    else if (groupKey === 'provinsi') { if (!provinsi.includes(label)) setProvinsi([...provinsi, label]); setQ(''); }
    else { setQ(label); }
    setSaranOpen(false); setJurOpen(false);
  }
  function toggle(list: string[], v: string, set: (x: string[]) => void) {
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  }
  function resetAll() {
    setQ(''); setJurusan([]); setPeng([]); setJenis([]); setInstansi([]); setProvinsi([]);
    setUsia(''); setGajiMin(0); setHanyaGaji(false); setStrOnly(false); setShowFavOnly(false);
  }
  const activeCount = peng.length + jenis.length + instansi.length + provinsi.length + jurusan.length + (usia ? 1 : 0) + (hanyaGaji ? 1 : 0) + (strOnly ? 1 : 0);
  const countOf = (arr: any[], label: string) => { const x = arr.find((a) => a.label === label); return x ? x.formasi : null; };

  async function doSync() {
    setSyncing(true); setSyncMsg('');
    try {
      const r = await fetch('/api/sync', { method: 'POST' });
      const d = await r.json();
      if (d.ok && d.persisted) {
        const e = d.entry;
        setSyncMsg(e?.status === 'no-change'
          ? 'Tidak ada perubahan data — data sudah yang terbaru dari BKN.'
          : `Sinkronisasi berhasil. Data sudah yang terbaru dari BKN (${(e?.totalFormasi || 0).toLocaleString('id-ID')} formasi${e?.baru ? `, ${e.baru.toLocaleString('id-ID')} baru` : ''}).`);
        load(1); fetch('/api/status').then((x) => x.json()).then(setMeta).catch(() => {}); fetch('/api/analitik').then((x) => x.json()).then(setAnalitik).catch(() => {});
      } else if (d.ok && !d.persisted) {
        // BUG 8 Des 2026: pesan lama menampilkan "berhasil" padahal hasil
        // sync tidak tersimpan (persisted:false) — angka di situs tidak
        // berubah. Jangan pernah mengaku berhasil bila tidak tersimpan.
        setSyncMsg(`Sinkronisasi mengambil data BKN terbaru (${(d.entry?.totalFormasi || 0).toLocaleString('id-ID')} formasi), tapi TIDAK tersimpan — angka di situs belum berubah. Penyebab: ${d.persistError || 'penyimpanan gagal'}.`);
        fetch('/api/status').then((x) => x.json()).then(setMeta).catch(() => {}); fetch('/api/analitik').then((x) => x.json()).then(setAnalitik).catch(() => {});
      }
      else { setSyncMsg(d.error || 'Sinkronisasi gagal. Data lama tetap tampil; coba lagi beberapa menit lagi.'); fetch('/api/analitik').then((x) => x.json()).then(setAnalitik).catch(() => {}); }
    } catch { setSyncMsg('Tidak bisa menghubungi server sync. Data lama tetap tampil; coba lagi beberapa menit lagi.'); }
    setSyncing(false);
  }
  function toggleCmp(f: Formasi) {
    // Functional update: satu ketukan = satu aksi, walau event datang dua kali
    // berurutan sebelum re-render.
    setCmp((prev) => {
      if (prev.some((x) => x.id === f.id)) return prev.filter((x) => x.id !== f.id);
      if (prev.length >= 4) return prev;
      return [...prev, f];
    });
  }
  // Label banding: bedakan formasi berjudul sama dengan lokasinya.
  /* Label tray dipendekkan jadi "No.1 Jabatan": lokasi lengkap (instansi |
     direktorat | balai | seksi) sangat panjang dan membuat tray membesar di
     HP; detail lengkap ada di tab Adu. */
  const cmpLabel = (f: Formasi, i: number) => `No.${i + 1} ${f.jabatan}`;
  // Badge jenjang pendidikan, mis. SLTA — hanya bila singkat.
  const eduBadge = (f: Formasi) => (f.pendidikan && f.pendidikan[0] && f.pendidikan[0].length <= 10 ? f.pendidikan[0] : null);
  const instansiFiltered = instansiList.filter((v) => !instSearch.trim() || v.toLowerCase().includes(instSearch.trim().toLowerCase()));

  return (
    <div>
      <header className="topbar">
        <div className="brand"><span className="m-badge">M</span><span>My<em>FORMASI</em></span></div>
        <span className="by-pill">by @alf.insr</span>
        <span className="source-chip">ⓘ Sumber: SSCASN BKN</span>
        <nav className="topnav" aria-label="Navigasi utama">
          <button type="button" className={tab === 'cari' ? 'active' : ''} onClick={() => setTab('cari')}><IcSearch />Jelajah</button>
          <button type="button" className={tab === 'angka' ? 'active' : ''} onClick={() => setTab('angka')}><IcChart />Analitik</button>
          <button type="button" className={tab === 'kalender' ? 'active' : ''} onClick={() => setTab('kalender')}><IcCal />Linimasa</button>
        </nav>
        <div className="top-actions">
          <button type="button" className="sync-ic" title="Sinkronkan Sekarang" aria-label="Sinkronkan Sekarang" onClick={doSync} disabled={syncing}>↻</button>
          <span className="data-per">Data per {meta ? fmtDate(meta.fetchedAt || meta.importedAt) : '–'} WIB</span>
          <button type="button" className={`fav-btn ${showFavOnly ? 'active' : ''}`} onClick={() => { setShowFavOnly(!showFavOnly); setTab('cari'); }}>
            <IcStar /> Favorit ({fav.length})
          </button>
          <a className="btn primary daftar-btn" href="https://sscasn.bkn.go.id/daftar-formasi/" target="_blank" rel="noreferrer">Daftar di SSCASN resmi ↗</a>
        </div>
      </header>

      <div className="wrap">
        <section className="mf-hero">
          <p className="mf-eyebrow">Arsip Formasi CASN 2026</p>
          <h1 className="mf-title">Temukan formasi <span>terbaikmu.</span></h1>
          <p className="mf-sub">Jelajahi {(meta?.totalFormasi || total || 23441).toLocaleString('id-ID')} formasi dari {meta?.totalInstansi || 23} instansi — saring pakai jurusanmu, usiamu, dan target gajimu, lalu adu sampai empat formasi berdampingan.</p>
          <div className="mf-hero-stats">
            <span><b>{(meta?.totalFormasi || total || 23441).toLocaleString('id-ID')}</b> formasi</span>
            <span><b>{(meta?.totalKebutuhan || totalKeb || 141009).toLocaleString('id-ID')}</b> kebutuhan</span>
            <span><b>{meta?.totalInstansi || 23}</b> instansi</span>
          </div>
        </section>
        {syncMsg && <div className="banner">{syncMsg}</div>}
        {meta && !meta.sampleMode && meta.datasetOrigin === 'januy-snapshot' && (
          <div className="banner"><b>Dataset sementara dari snapshot terakhir yang berhasil</b> — bukan hasil sync live terbaru, karena server BKN sedang gangguan. Data diambil {meta.fetchedAt ? fmtDate(meta.fetchedAt) : '—'} dari SSCASN BKN. Tekan <b>Sinkronkan Sekarang</b> untuk mencoba sync langsung dari BKN.</div>
        )}
        {meta?.sampleMode && (
          <div className="banner sample"><b>DATA CONTOH — BUKAN DATA ASLI.</b> Server BKN sedang tidak bisa dijangkau (HTTP 502), jadi data asli belum bisa di-sync. Yang tampil di bawah ini hanya 6 formasi contoh untuk melihat tampilan. Tekan <b>Sinkronkan Sekarang</b> untuk mencoba lagi — begitu BKN pulih, data asli akan menggantikan contoh ini. {meta.lastError || ''}</div>
        )}
        {meta && !meta.sampleMode && meta.stale && (
          <div className="banner err"><b>Data mungkin tidak terbaru.</b> Sinkronisasi terakhir gagal: {meta.lastError || 'coba lagi beberapa menit lagi.'} Data lama tetap ditampilkan.</div>
        )}

        {tab === 'cari' && (
          <>
            {/* SATU kartu pencarian: pencarian kiri + Jurusanku kanan dalam satu kartu. */}
            <div className="search-card-one">
              <div className="search-box">
                <div className="search-row">
                  <div className="search-input-wrap">
                    <span className="search-ic"><IcSearch /></span>
                    <input ref={searchRef} value={q} placeholder="Cari jabatan, instansi, jurusan, atau lokasi…" aria-label="Cari formasi"
                    onChange={(e) => setQ(e.target.value)}
                    onFocus={() => { if (saran.length) setSaranOpen(true); }}
                    onBlur={() => setTimeout(() => setSaranOpen(false), 150)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowDown') { e.preventDefault(); setSaranIdx(Math.min(saranIdx + 1, flatSaran.length - 1)); }
                      if (e.key === 'ArrowUp') { e.preventDefault(); setSaranIdx(Math.max(saranIdx - 1, 0)); }
                      if (e.key === 'Enter' && flatSaran[saranIdx]) { e.preventDefault(); applySaran(flatSaran[saranIdx].group.key, flatSaran[saranIdx].item.label); }
                      if (e.key === 'Escape') setSaranOpen(false);
                    }} />
                    <button type="button" className="slash-key" aria-label="Fokus ke pencarian" onPointerDown={(e) => { e.preventDefault(); searchRef.current?.focus(); }} onClick={() => searchRef.current?.focus()}>/</button>
                  </div>
                  {saranOpen && flatSaran.length > 0 && (
                    <div className="suggest" role="listbox">
                      {saran.map((g) => (
                        <div key={g.key}>
                          <h4>{g.label.toUpperCase()}</h4>
                          {g.items.map((it) => {
                            const idx = flatSaran.findIndex((x) => x.group.key === g.key && x.item.label === it.label);
                            return (
                              <button key={it.label} type="button" className={idx === saranIdx ? 'active' : ''}
                                // Pointerdown saja (tanpa onClick): pola lama double-fire.
                                onPointerDown={(e) => { if (e.button !== 0) return; e.preventDefault(); applySaran(g.key, it.label); }}>
                                <span>{g.key === 'jabatan' ? 'Cari ' : ''}{it.label}</span><span className="pill">{it.count}</span>
                              </button>
                            );
                          })}
                        </div>
                      ))}
                      <button type="button" onPointerDown={(e) => { if (e.button !== 0) return; e.preventDefault(); setSaranOpen(false); }}>
                        <span>{`Cari "${q}"`}</span><span className="pill">teks</span>
                      </button>
                    </div>
                  )}
                </div>
                <div className="search-hint">Contoh: “penelaah teknis”, “Kementerian Kehutanan”, “Temanggung”</div>
              </div>

              <div className="jur-box-card jur-in-one">
                <div className="jur-head"><IcCap /> Jurusanku</div>
                <div className="jur-box">
                  <div className="jur-chips">
                    {jurusan.map((j) => (
                      <span key={j} className="chip">{j}<button type="button" aria-label={`Hapus ${j}`} onClick={() => setJurusan(jurusan.filter((x) => x !== j))}>×</button></span>
                    ))}
                    <input ref={jurRef} value={jurInput} placeholder="Ketik jurusanmu, mis. S-1 Teknik Informatika" aria-label="Tambah jurusan"
                      onChange={(e) => setJurInput(e.target.value)}
                      onFocus={() => { if (jurSaran.length) setJurOpen(true); }}
                      onBlur={() => setTimeout(() => setJurOpen(false), 150)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && jurSaran[0]) { e.preventDefault(); const v = jurSaran[0].label; if (!jurusan.includes(v)) setJurusan([...jurusan, v]); setJurInput(''); setJurOpen(false); } }} />
                  </div>
                  <span className="jur-chev"><IcChev /></span>
                </div>
                {jurOpen && jurSaran.length > 0 && (
                  <div className="suggest" style={{ position: 'absolute', left: 0, right: 0 }}>
                    <h4>JURUSAN</h4>
                    {jurSaran.map((it) => (
                      <button key={it.label} type="button"
                        onPointerDown={(e) => { if (e.button !== 0) return; e.preventDefault(); if (!jurusan.includes(it.label)) setJurusan([...jurusan, it.label]); setJurInput(''); setJurOpen(false); }}>
                        <span>{it.label}</span><span className="pill">{it.count}</span>
                      </button>
                    ))}
                  </div>
                )}
                <div className="jur-saran">
                  <span>Saran:</span>
                  {(analitik?.perJurusan || []).slice(0, 3).map((x: any) => (
                    <button key={x.label} type="button" className="chip suggest-chip"
                      onPointerDown={(e) => { if (e.button !== 0) return; e.preventDefault(); if (!jurusan.includes(x.label)) setJurusan([...jurusan, x.label]); }}>
                      + {x.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Januy tidak punya baris chip statistik / sinkron terpisah:
                "Data per" sudah ada di header, sync ada di tombol ↻ header. */}

            <div className="mobile-filter-row">
              <button type="button" className="btn" onClick={() => setShowFilters(!showFilters)}>Filter{activeCount ? ` (${activeCount})` : ''}</button>
              <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Urutkan">
                <option value="gaji">Gaji tertinggi</option>
                <option value="kebutuhan">Kebutuhan terbanyak</option>
                <option value="nama">Nama A–Z</option>
              </select>
            </div>

            <div className="main">
              <aside className={`filters ${showFilters ? 'open' : ''}`}>
                <h3>Filter {activeCount > 0 && <button type="button" className="btn small" onClick={resetAll}>Reset</button>}</h3>
                <details className="fgroup" open><summary>Pengadaan</summary>
                  {['CPNS', 'PPPK Guru', 'PPPK Teknis'].map((v) => (
                    <label key={v} className="frow"><span><input type="checkbox" checked={peng.includes(v)} onChange={() => toggle(peng, v, setPeng)} /> {v}</span>{countOf(agg.peng, v) != null && <span className="pill">{countOf(agg.peng, v)?.toLocaleString('id-ID')}</span>}</label>
                  ))}
                </details>
                <details className="fgroup" open><summary>Jenis formasi</summary>
                  {['Umum', 'Putra/Putri Papua', 'Penyandang Disabilitas', 'Lulusan Terbaik'].map((v) => (
                    <label key={v} className="frow"><span><input type="checkbox" checked={jenis.includes(v)} onChange={() => toggle(jenis, v, setJenis)} /> {v}</span>{countOf(agg.jenis, v) != null && <span className="pill">{countOf(agg.jenis, v)?.toLocaleString('id-ID')}</span>}</label>
                  ))}
                </details>
                <details className="fgroup" open><summary>Instansi</summary>
                  <input className="filter-search" value={instSearch} onChange={(e) => setInstSearch(e.target.value)} placeholder="Cari instansi…" aria-label="Cari instansi" />
                  {instansiFiltered.map((v) => (
                    <label key={v} className="frow"><span><input type="checkbox" checked={instansi.includes(v)} onChange={() => toggle(instansi, v, setInstansi)} /> {v}</span>{countOf(agg.inst, v) != null && <span className="pill">{countOf(agg.inst, v)?.toLocaleString('id-ID')}</span>}</label>
                  ))}
                </details>
                <details className="fgroup"><summary>Provinsi</summary>
                  {provinsiList.map((v) => (
                    <label key={v} className="frow"><span><input type="checkbox" checked={provinsi.includes(v)} onChange={() => toggle(provinsi, v, setProvinsi)} /> {v}</span>{countOf(agg.prov, v) != null && <span className="pill">{countOf(agg.prov, v)?.toLocaleString('id-ID')}</span>}</label>
                  ))}
                </details>
                <div className="fgroup">
                  <label>Usiamu (tahun)<br /><input type="number" value={usia} onChange={(e) => setUsia(e.target.value)} placeholder="mis. 25" className="field-input" /></label>
                  <label className="check-line"><input type="checkbox" checked={hanyaGaji} onChange={(e) => setHanyaGaji(e.target.checked)} /> Hanya yang ada estimasi gaji</label>
                  <label className="check-line"><input type="checkbox" checked={strOnly} onChange={(e) => setStrOnly(e.target.checked)} /> Butuh STR</label>
                </div>
              </aside>

              <section>
                {/* Januy tidak punya panel Bandingkan / PINTASAN di sini:
                    banding lewat checkbox di kartu + bar mengambang di bawah. */}

                <div className="total-row">
                  <h2 className="total-head">{meta?.sampleMode ? 'Data asli belum tersedia' : <><b>{total.toLocaleString('id-ID')}</b> formasi <span className="note">· {totalKeb.toLocaleString('id-ID')} kebutuhan</span></>}</h2>
                  <label className="sort-wrap">Urutkan
                    <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Urutkan">
                      <option value="gaji">Gaji tertinggi</option>
                      <option value="kebutuhan">Kebutuhan terbanyak</option>
                      <option value="nama">Nama A–Z</option>
                    </select>
                  </label>
                </div>

                {loading && <p>Memuat…</p>}
                {!loading && items.length === 0 && (
                  <div className="card"><b>Tidak ada formasi yang cocok.</b><p className="note">Coba hapus satu filter atau jurusan.</p><button className="btn" onClick={resetAll}>Reset semua filter</button></div>
                )}
                {meta?.sampleMode && !loading && (
                  <div className="sample-notice">
                    <h2>Data asli belum tersedia</h2>
                    <p>Server BKN sedang gangguan (HTTP 502), jadi data asli 22.212 formasi belum bisa di-sync. Daftar di bawah ini <b>bukan</b> data asli — hanya 6 formasi contoh untuk melihat tampilan kartu, filter, dan tombol banding.</p>
                    <p>Tekan <b>Sinkronkan Sekarang</b> di atas untuk mencoba lagi. Begitu BKN pulih, data asli akan menggantikan contoh ini secara otomatis.</p>
                    <button className="btn primary" onClick={doSync} disabled={syncing}>{syncing ? 'Menyinkronkan…' : 'Sinkronkan Sekarang'}</button>
                    <details style={{ marginTop: 14 }}>
                      <summary style={{ cursor: 'pointer', fontWeight: 700 }}>Lihat contoh tampilan kartu (6 formasi contoh)</summary>
                      <ul style={{ marginTop: 8 }}>
                        {items.map((f) => (
                          <li key={f.id}>{f.jabatan} — {f.instansi} <span className="badge">CONTOH</span></li>
                        ))}
                      </ul>
                    </details>
                  </div>
                )}
                {!meta?.sampleMode && items.map((f) => {
                  const isCmp = cmp.some((x) => x.id === f.id);
                  const isFav = fav.includes(f.id);
                  const edu = eduBadge(f);
                  return (
                    <article key={f.id} className={`card row-card ${isCmp ? 'sel' : ''}`} onClick={() => setDetail(f)}>
                      <label className="cmp-check" onClick={(e) => e.stopPropagation()} title={isCmp ? 'Hapus dari banding' : 'Bandingkan'}>
                        <input type="checkbox" checked={isCmp} onChange={() => toggleCmp(f)} aria-label={`Bandingkan ${f.jabatan}`} />
                        <span>Bandingkan</span>
                      </label>
                      <div className="row-main">
                        <div className="row-head">
                          <InstLogo instansi={f.instansi} />
                          <div className="card-title">
                            <h3>{f.jabatan}</h3>
                            <div className="meta-line">{f.instansi} · {f.lokasi}</div>
                          </div>
                          <button type="button" className="fav-star" aria-label={isFav ? 'Hapus dari simpanan' : 'Simpan ke favorit'} onClick={(e) => { e.stopPropagation(); setFav(isFav ? fav.filter((x) => x !== f.id) : [...fav, f.id]); }}>{isFav ? '★' : '☆'}</button>
                        </div>
                        <div className="row-badges"><span className="badge badge-cpns">{f.pengadaan}</span><span className="badge">{f.jenis}</span>{edu && <span className="badge badge-edu">{edu}</span>}{f.isSample && <span className="badge">CONTOH</span>}</div>
                      </div>
                      <div className="row-stats">
                        <div><span>Kebutuhan</span><b>{f.kebutuhan.toLocaleString('id-ID')}</b></div>
                        <div><span>Usia</span><b>{f.usiaMin}–{f.usiaMax} th</b></div>
                        <div><span>Estimasi gaji</span><b>{f.gajiMin == null ? '–' : `${fmtGajiRange(f.gajiMin, f.gajiMax)} /bulan`}</b></div>
                      </div>
                    </article>
                  );
                })}
                {!meta?.sampleMode && (
                  <div className="pagination">
                    <button className="btn small" disabled={page <= 1} onClick={() => load(page - 1)}>‹ Sebelumnya</button>
                    {(() => {
                      const pages: number[] = [];
                      const start = Math.max(1, Math.min(page - 2, totalPages - 4));
                      for (let p = start; p <= Math.min(totalPages, start + 4); p++) pages.push(p);
                      return pages.map((p) => (
                        <button key={p} type="button" className={`page-num ${p === page ? 'active' : ''}`} onClick={() => load(p)} aria-current={p === page ? 'page' : undefined}>{p}</button>
                      ));
                    })()}
                    <button className="btn small" disabled={page >= totalPages} onClick={() => load(page + 1)}>Berikutnya ›</button>
                    <span className="note">Halaman {page} dari {totalPages.toLocaleString('id-ID')}</span>
                  </div>
                )}
              </section>
            </div>
          </>
        )}

        {tab === 'angka' && (
          <section>
            <div className="angka-head">
              <div>
                <h2>Analitik formasi</h2>
                <p className="note">Ringkasan dataset dari SSCASN BKN — dihitung langsung dari {analitik ? analitik.totalFormasi.toLocaleString('id-ID') : '…'} formasi.</p>
              </div>
              <div className="seg-toggle" role="group" aria-label="Hitung berdasarkan">
                <span className="seg-label">Hitung berdasarkan</span>
                <button type="button" className={analitikMode === 'formasi' ? 'active' : ''} onClick={() => setAnalitikMode('formasi')}>Formasi</button>
                <button type="button" className={analitikMode === 'kebutuhan' ? 'active' : ''} onClick={() => setAnalitikMode('kebutuhan')}>Kebutuhan</button>
              </div>
            </div>
            {!analitik ? <p>Memuat…</p> : (
              <>
                <div className="angka-grid">
                  <div className="angka-card"><span className="angka-label">Total formasi</span><b className="angka-num">{analitik.totalFormasi.toLocaleString('id-ID')}</b><span className="angka-sub">{analitik.totalInstansi} instansi</span></div>
                  <div className="angka-card"><span className="angka-label">Total kebutuhan</span><b className="angka-num">{analitik.totalKebutuhan.toLocaleString('id-ID')}</b><span className="angka-sub">kursi yang dibuka</span></div>
                  <div className="angka-card"><span className="angka-label">Median gaji (batas bawah)</span><b className="angka-num">{fmtRp(analitik.medianGaji)}</b><span className="angka-sub">dari {analitik.adaGaji.toLocaleString('id-ID')} formasi bergaji</span></div>
                  <div className="angka-card"><span className="angka-label">Ada estimasi gaji</span><b className="angka-num">{analitik.adaGaji.toLocaleString('id-ID')}</b><span className="angka-sub">formasi dengan estimasi gaji</span></div>
                  <div className="angka-card"><span className="angka-label">Butuh STR</span><b className="angka-num">{analitik.butuhStr.toLocaleString('id-ID')}</b><span className="angka-sub">formasi mensyaratkan STR</span></div>
                </div>

                <div className="angka-cols">
                  <div className="angka-panel">
                    <h3>Instansi dengan {analitikMode === 'formasi' ? 'formasi' : 'kebutuhan'} terbanyak</h3>
                    <p className="note">10 teratas · angka dalam {analitikMode === 'formasi' ? 'formasi' : 'kebutuhan'} · klik bar untuk memfilter di Jelajah.</p>
                    {(analitik.perInstansi || []).slice(0, 10).map((x: any, i: number) => {
                      const val = analitikMode === 'formasi' ? x.formasi : x.kebutuhan;
                      const max = Math.max(1, ...((analitik.perInstansi || []).slice(0, 10).map((y: any) => analitikMode === 'formasi' ? y.formasi : y.kebutuhan)));
                      const share = ((val / (analitikMode === 'formasi' ? analitik.totalFormasi : analitik.totalKebutuhan)) * 100);
                      return (
                        <button key={x.label} type="button" className="rank-row" title={`${x.label} — ${val.toLocaleString('id-ID')} ${analitikMode}`}
                          onClick={() => { if (!instansi.includes(x.label)) setInstansi([...instansi, x.label]); setTab('cari'); }}>
                          <span className="rank-num">{i + 1}</span>
                          <InstLogo instansi={x.label} size="sm" />
                          <span className="rank-body"><span className="rank-top"><span className="rank-label">{x.label}</span><span className="rank-val">{val.toLocaleString('id-ID')} <span className="rank-share">· {share.toFixed(1)}%</span></span></span><span className="bar"><span style={{ width: `${Math.max(2, (val / max) * 100)}%` }} /></span></span>
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <div className="angka-panel">
                      <h3>Pengadaan</h3>
                      <div className="seg-bar" aria-label="Sebaran pengadaan">
                        {(analitik.perPengadaan || []).map((x: any) => {
                          const val = analitikMode === 'formasi' ? x.formasi : x.kebutuhan;
                          const tot = analitikMode === 'formasi' ? analitik.totalFormasi : analitik.totalKebutuhan;
                          return <span key={x.label} className={`seg-${x.label.replace(/[^A-Za-z]/g, '')}`} style={{ width: `${(val / tot) * 100}%` }} title={`${x.label}: ${val.toLocaleString('id-ID')}`} />;
                        })}
                      </div>
                      {(analitik.perPengadaan || []).map((x: any, i: number) => {
                        const val = analitikMode === 'formasi' ? x.formasi : x.kebutuhan;
                        const tot = analitikMode === 'formasi' ? analitik.totalFormasi : analitik.totalKebutuhan;
                        return <div key={x.label} className="legend-row"><span className={`legend-dot seg-${x.label.replace(/[^A-Za-z]/g, '')}`} /><span>{x.label}</span><b>{val.toLocaleString('id-ID')} · {((val / tot) * 100).toFixed(1)}%</b></div>;
                      })}
                    </div>

                    <div className="angka-panel">
                      <h3>Jenis formasi</h3>
                      {(analitik.perJenis || []).map((x: any) => {
                        const val = analitikMode === 'formasi' ? x.formasi : x.kebutuhan;
                        const tot = analitikMode === 'formasi' ? analitik.totalFormasi : analitik.totalKebutuhan;
                        const max = Math.max(1, ...((analitik.perJenis || []).map((y: any) => analitikMode === 'formasi' ? y.formasi : y.kebutuhan)));
                        return (
                          <div key={x.label} className="rank-row static"><span className="rank-body"><span className="rank-top"><span className="rank-label">{x.label}</span><span className="rank-val">{val.toLocaleString('id-ID')} <span className="rank-share">· {((val / tot) * 100).toFixed(1)}%</span></span></span><span className="bar"><span style={{ width: `${Math.max(2, (val / max) * 100)}%` }} /></span></span></div>
                        );
                      })}
                    </div>

                    <div className="angka-panel">
                      <h3>Sebaran gaji (batas bawah)</h3>
                      <p className="note">Berdasarkan gaji minimum tiap formasi. {analitik.totalFormasi - analitik.adaGaji > 0 && `${(analitik.totalFormasi - analitik.adaGaji).toLocaleString('id-ID')} formasi tanpa estimasi gaji tidak masuk grafik.`}</p>
                      {(analitik.perGaji || []).map((x: any) => {
                        const max = Math.max(1, ...((analitik.perGaji || []).map((y: any) => y.formasi)));
                        return (
                          <div key={x.label} className="rank-row static"><span className="rank-body"><span className="rank-top"><span className="rank-label">{x.label}</span><span className="rank-val">{x.formasi.toLocaleString('id-ID')}</span></span><span className="bar bar-gaji"><span style={{ width: `${Math.max(2, (x.formasi / max) * 100)}%` }} /></span></span></div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="angka-cols">
                  <div className="angka-panel">
                    <h3>Provinsi teratas</h3>
                    {(analitik.perProvinsi || []).map((x: any, i: number) => {
                      const val = analitikMode === 'formasi' ? x.formasi : x.kebutuhan;
                      const max = Math.max(1, ...((analitik.perProvinsi || []).map((y: any) => analitikMode === 'formasi' ? y.formasi : y.kebutuhan)));
                      return (
                        <div key={x.label} className="rank-row static"><span className="rank-num">{i + 1}</span><span className="rank-body"><span className="rank-top"><span className="rank-label">{x.label}</span><span className="rank-val">{val.toLocaleString('id-ID')}</span></span><span className="bar"><span style={{ width: `${Math.max(2, (val / max) * 100)}%` }} /></span></span></div>
                      );
                    })}
                  </div>
                  <div className="angka-panel">
                    <h3>Jurusan paling banyak diterima</h3>
                    {(analitik.perJurusan || []).slice(0, 10).map((x: any, i: number) => {
                      const max = Math.max(1, ...((analitik.perJurusan || []).slice(0, 10).map((y: any) => y.formasi)));
                      return (
                        <button key={x.label} type="button" className="rank-row" title={`Filter jurusan ${x.label}`}
                          onClick={() => { if (!jurusan.includes(x.label)) setJurusan([...jurusan, x.label]); setTab('cari'); }}>
                          <span className="rank-num">{i + 1}</span>
                          <span className="rank-body"><span className="rank-top"><span className="rank-label">{x.label}</span><span className="rank-val">{x.formasi.toLocaleString('id-ID')}</span></span><span className="bar"><span style={{ width: `${Math.max(2, (x.formasi / max) * 100)}%` }} /></span></span>
                        </button>
                      );
                    })}
                    <p className="note">Ketuk salah satu jurusan untuk langsung memfilter di Jelajah.</p>
                  </div>
                </div>

                <div className="angka-cols">
                  <div className="angka-panel">
                    <h3>Per jenjang pendidikan</h3>
                    <p className="note">Jenjang yang diterima tiap formasi — satu formasi bisa menerima beberapa jenjang.</p>
                    {(analitik.perJenjang || []).map((x: any) => {
                      const val = analitikMode === 'formasi' ? x.formasi : x.kebutuhan;
                      const tot = analitikMode === 'formasi' ? analitik.totalFormasi : analitik.totalKebutuhan;
                      const max = Math.max(1, ...((analitik.perJenjang || []).map((y: any) => analitikMode === 'formasi' ? y.formasi : y.kebutuhan)));
                      return (
                        <div key={x.label} className="rank-row static"><span className="rank-body"><span className="rank-top"><span className="rank-label">{x.label}</span><span className="rank-val">{val.toLocaleString('id-ID')} <span className="rank-share">· {((val / tot) * 100).toFixed(1)}%</span></span></span><span className="bar"><span style={{ width: `${Math.max(2, (val / max) * 100)}%` }} /></span></span></div>
                      );
                    })}
                  </div>
                  <div className="angka-panel">
                    <h3>Jabatan terbanyak</h3>
                    <p className="note">10 jabatan dengan {analitikMode === 'formasi' ? 'formasi' : 'kebutuhan'} terbanyak.</p>
                    {(analitik.perJabatan || []).slice(0, 10).map((x: any, i: number) => {
                      const val = analitikMode === 'formasi' ? x.formasi : x.kebutuhan;
                      const max = Math.max(1, ...((analitik.perJabatan || []).slice(0, 10).map((y: any) => analitikMode === 'formasi' ? y.formasi : y.kebutuhan)));
                      return (
                        <div key={x.label} className="rank-row static"><span className="rank-num">{i + 1}</span><span className="rank-body"><span className="rank-top"><span className="rank-label">{x.label}</span><span className="rank-val">{val.toLocaleString('id-ID')}</span></span><span className="bar"><span style={{ width: `${Math.max(2, (val / max) * 100)}%` }} /></span></span></div>
                      );
                    })}
                  </div>
                </div>

                <div className="angka-cols">
                  <div className="angka-panel">
                    <h3>Peluang Jurusanku</h3>
                    {jurusan.length === 0 ? (
                      <><p className="note">Isi jurusanmu di Jurusanku (tab Jelajah) untuk melihat berapa formasi yang menerima jurusanmu.</p><button type="button" className="btn small" onClick={() => setTab('cari')}>Isi Jurusanku →</button></>
                    ) : (
                      jurusan.map((j) => {
                        const hit = (analitik.perJurusan || []).find((x: any) => x.label === j);
                        const n = hit ? hit.formasi : 0;
                        const share = analitik.totalFormasi ? ((n / analitik.totalFormasi) * 100) : 0;
                        return (
                          <div key={j} className="rank-row static"><span className="rank-body"><span className="rank-top"><span className="rank-label">{j}</span><span className="rank-val">{n.toLocaleString('id-ID')} formasi <span className="rank-share">· {share.toFixed(1)}% dari semua formasi</span></span></span><span className="bar"><span style={{ width: `${Math.max(2, share)}%` }} /></span></span></div>
                        );
                      })
                    )}
                    {jurusan.length > 0 && <p className="note">Angka di atas dihitung dari semua formasi di dataset, bukan dari filter yang sedang aktif. <button type="button" className="btn-link" onClick={() => setTab('cari')}>Lihat formasinya di Jelajah →</button></p>}
                  </div>
                  <div className="angka-panel riwayat-panel">
                    <div className="riwayat-head">
                      <div>
                        <h3>Riwayat pembaruan data</h3>
                        <p className="note">Dicek otomatis tiap jam dengan SSCASN BKN — hanya sinkron yang mengubah data yang ditampilkan di sini.</p>
                      </div>
                      {analitik.riwayat?.lastCheckedAt && (
                        <span className="riwayat-pill">Terakhir dicek {fmtRel(analitik.riwayat.lastCheckedAt)}{analitik.riwayat?.nextCheckAt ? ` · berikutnya ${new Date(analitik.riwayat.nextCheckAt).toLocaleString('id-ID', { hour: '2-digit', minute: '2-digit' })} WIB` : ''}</span>
                      )}
                    </div>
                    {((analitik.riwayat?.history || []).filter((e: any) => e.status === 'ok' || e.status === 'initial').length === 0) ? (
                      <p className="note">Belum ada perubahan data. Pengecekan otomatis tiap jam tetap berjalan — entri baru muncul di sini saat ada formasi baru, diubah, atau dihapus.</p>
                    ) : (
                      <div className="riwayat-list">
                        {(analitik.riwayat.history || []).filter((e: any) => e.status === 'ok' || e.status === 'initial').map((e: any, i: number) => (
                          <div key={`${e.checkedAt}-${i}`} className="riwayat-row">
                            <div className="riwayat-waktu">
                              <b>{fmtDate(e.checkedAt)} WIB</b>
                              <span>{fmtRel(e.checkedAt)}</span>
                            </div>
                            <div className="riwayat-body">
                              <span className={`riwayat-badge ${e.status === 'ok' ? 'ubah' : e.status === 'initial' ? 'awal' : e.status === 'error' ? 'gagal' : ''}`}>
                                {e.status === 'ok' ? 'Ada perubahan' : e.status === 'initial' ? 'Data awal' : e.status === 'error' ? 'Gagal' : 'Tidak ada perubahan'}
                              </span>
                              {e.status === 'initial' ? (
                                <p>{e.ringkasan}</p>
                              ) : e.status === 'error' ? (
                                <p>{e.ringkasan}</p>
                              ) : e.status === 'no-change' ? (
                                <p>Tidak ada perubahan data.</p>
                              ) : (
                                <>
                                  <p><b>{e.baru.toLocaleString('id-ID')} formasi baru</b> · {e.diubah.toLocaleString('id-ID')} diubah · {e.dihapus.toLocaleString('id-ID')} dihapus · kebutuhan {fmtDelta(e.kebutuhanDelta)}</p>
                                  <div className="riwayat-chips">
                                    {(e.instansiBaru || []).map((x: string) => (<span key={x} className="riwayat-chip">{x} baru</span>))}
                                    {e.jadwalDiperbarui && <span className="riwayat-chip">Jadwal diperbarui</span>}
                                    {e.source === 'januy-snapshot' && <span className="riwayat-chip">Lewat snapshot BKN</span>}
                                  </div>
                                </>
                              )}
                              {e.error && e.status === 'error' && <p className="note">{e.error}</p>}
                            </div>
                            <div className="riwayat-total">
                              <b>{e.totalFormasi.toLocaleString('id-ID')} formasi</b>
                              <span>· {e.totalKebutuhan.toLocaleString('id-ID')} kebutuhan</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="legend-row"><span>Data diambil</span><b>{analitik.riwayat?.fetchedAt ? fmtDate(analitik.riwayat.fetchedAt) : '–'} WIB</b></div>
                    <div className="legend-row"><span>Status sync terakhir</span><b>{analitik.riwayat?.lastSyncStatus === 'ok' ? 'Berhasil' : analitik.riwayat?.lastSyncStatus === 'error' ? 'Gagal — data lama tetap tampil' : 'Belum pernah sync'}</b></div>
                    <div className="legend-row"><span>Sumber</span><b>{analitik.riwayat?.datasetOrigin === 'januy-snapshot' ? 'Snapshot terakhir SSCASN BKN' : 'SSCASN BKN (langsung)'}</b></div>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

{tab === 'kalender' && (
          <section>
            <h2>Linimasa pengadaan</h2>
            <p className="note">Jadwal tahapan per seleksi dan instansi. Tanggal bisa berubah, jadi selalu cek pengumuman resmi.</p>
            <a className="btn" href="/api/ics">Tambah ke Kalender (.ics)</a>
            {(() => {
              const today = new Date(); today.setHours(0, 0, 0, 0);
              // Kelompokkan per seleksi, buang duplikat persis (satu tahap yang sama
              // tercatat berkali-kali per instansi di data BKN), lalu urutkan
              // berdasarkan tanggal mulai dan beri nomor urut baru 1..N.
              const groups = new Map<string, any[]>();
              for (const t of tahapan) {
                const arr = groups.get(t.seleksi) || [];
                if (!arr.some((x) => x.no === t.no && x.nama === t.nama && x.mulai === t.mulai && x.selesai === t.selesai)) arr.push(t);
                groups.set(t.seleksi, arr);
              }
              const list = [...groups.entries()].map(([seleksi, rows]) => ({
                seleksi,
                stages: [...rows].sort((a, b) => (a.mulai < b.mulai ? -1 : a.mulai > b.mulai ? 1 : a.no - b.no)).map((t, i) => ({ ...t, urut: i + 1 })),
              }));
              if (!list.length) return <p>Belum ada data linimasa.</p>;
              const aktif = list.find((g) => g.seleksi === selLinimasa) || list[0];
              const statusOf = (t: any) => {
                const m = new Date(t.mulai + 'T00:00:00'); const s2 = new Date(t.selesai + 'T00:00:00');
                if (s2 < today) return 'selesai';
                if (m <= today && today <= s2) return 'berjalan';
                return 'akan datang';
              };
              const done = aktif.stages.filter((t) => statusOf(t) === 'selesai').length;
              const berjalan = aktif.stages.find((t) => statusOf(t) === 'berjalan');
              const statusLabel: Record<string, string> = { selesai: 'Selesai', berjalan: 'Berjalan', 'akan datang': 'Akan datang' };
              return (
                <>
                  <div className="tl-tabs" role="tablist" aria-label="Pilih seleksi">
                    {list.map((g) => (
                      <button key={g.seleksi} type="button" role="tab" aria-selected={aktif.seleksi === g.seleksi}
                        className={`tl-chip ${aktif.seleksi === g.seleksi ? 'active' : ''}`}
                        onClick={() => setSelLinimasa(g.seleksi)}>
                        {namaPendekSeleksi(g.seleksi)} <span className="tl-chip-n">{g.stages.length} tahap</span>
                      </button>
                    ))}
                  </div>
                  <div className="tl-card">
                    <div className="tl-card-head">
                      <div>
                        <h3>{aktif.seleksi}</h3>
                        <p className="note">{fmtRentang(aktif.stages[0].mulai, aktif.stages[aktif.stages.length - 1].selesai)} · {aktif.stages.length} tahap</p>
                      </div>
                      <span className="tl-progress-text">{done}/{aktif.stages.length} selesai</span>
                    </div>
                    <div className="tl-progress"><span style={{ width: `${(done / aktif.stages.length) * 100}%` }} /></div>
                    {berjalan && <p className="tl-now">Saat ini: <b>{berjalan.nama}</b> · {fmtRentang(berjalan.mulai, berjalan.selesai)}</p>}
                    <ol className="timeline">
                      {aktif.stages.map((t) => {
                        const st = statusOf(t);
                        return (
                          <li key={`${t.urut}-${t.nama}-${t.mulai}`} className={`tl-item ${st}`}>
                            <span className="tl-dot" aria-hidden="true">{st === 'selesai' ? '✓' : t.urut}</span>
                            <div className="tl-body">
                              <div className="tl-title"><b>{t.nama}</b><span className={`tl-badge ${st}`}>{statusLabel[st]}</span></div>
                              <div className="note">{fmtRentang(t.mulai, t.selesai)} · {durasiHari(t.mulai, t.selesai)}</div>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                    <p className="note">Sumber: jadwal resmi BKN per {meta ? fmtDate(meta.fetchedAt || meta.importedAt) : '–'} WIB. Bila satu tahap punya dua jadwal berbeda (antar instansi), keduanya ditampilkan berurutan dengan tanggalnya masing-masing.</p>
                  </div>
                </>
              );
            })()}
          </section>
        )}

{tab === 'adu' && (
          <section className="adu">
            <div className="adu-head">
              <div>
                <button type="button" className="btn small" onClick={() => setTab('cari')}>← Kembali ke hasil</button>
                <h2 style={{ marginTop: 10 }}>Bandingkan formasi</h2>
                <p className="note">{cmp.length} dari maksimal 4 formasi. Pilih hingga 4 formasi dari daftar untuk melihatnya berdampingan.</p>
              </div>
              <div className="adu-head-actions">
                <label className="adu-toggle"><input type="checkbox" checked={sorotDiff} onChange={(e) => setSorotDiff(e.target.checked)} /> Sorot perbedaan</label>
                {cmp.length > 0 && <button className="btn small" onClick={() => setCmp([])}>Kosongkan</button>}
              </div>
            </div>
            {cmp.length === 0 ? <p>Belum ada yang dipilih. Kembali ke Jelajah dan centang kotak <b>Bandingkan</b> di kartu formasi (maksimal 4).</p> : (() => {
              const maxKeb = Math.max(...cmp.map((x) => x.kebutuhan));
              const maxGaji = Math.max(...cmp.map((x) => x.gajiMin ?? 0));
              const maxJur = Math.max(...cmp.map((x) => x.jurusan.length));
              const skor = (f: Formasi) => {
                const g = maxGaji > 0 && f.gajiMin ? f.gajiMin / maxGaji : 0;
                const k = maxKeb > 0 ? f.kebutuhan / maxKeb : 0;
                const j = jurusan.length > 0 ? f.jurusan.filter((x) => jurusan.some((m) => x.toLowerCase().includes(m.toLowerCase()) || m.toLowerCase().includes(x.toLowerCase()))).length / jurusan.length : 0;
                return Math.round((g * 50 + k * 30 + j * 20) * 10) / 10;
              };
              const skorList = cmp.map((f) => ({ f, s: skor(f) })).sort((a, b) => b.s - a.s);
              const juara = skorList[0];
              const sama = (vals: unknown[]) => vals.every((v) => JSON.stringify(v) === JSON.stringify(vals[0]));
              const rowCls = (vals: unknown[]) => sorotDiff ? (sama(vals) ? 'row-sama' : 'row-beda') : '';
              const salinRingkasan = () => {
                const txt = [`Adu formasi MyFORMASI (${cmp.length} formasi):`, ...cmp.map((f, i) => `${i + 1}. ${f.jabatan} — ${f.instansi} · ${f.lokasi} | ${f.pengadaan} · ${f.jenis} | Kebutuhan ${f.kebutuhan} | Usia ${f.usiaMin}–${f.usiaMax} th | Gaji ${fmtGajiRange(f.gajiMin, f.gajiMax)} | Skor ${skor(f)}`), `Rekomendasi: ${juara.f.jabatan} (${juara.f.instansi}) — skor ${juara.s}.`].join('\n');
                try { navigator.clipboard.writeText(txt); setSalinanAdu('Ringkasan adu disalin.'); } catch { setSalinanAdu('Gagal menyalin — salin manual dari tabel.'); }
                setTimeout(() => setSalinanAdu(''), 3000);
              };
              return (
              <>
                <div className="adu-verdict adu-verdict-slim">
                  <span className="adu-crown">★</span>
                  <div className="adu-verdict-body">
                    <b>Paling direkomendasikan: {juara.f.jabatan}</b>
                    <span className="note"> — {juara.f.instansi} · {juara.f.lokasi} · skor {juara.s} (gaji, kebutuhan, kecocokan Jurusanku).</span>
                    <span className="adu-chips">
                      {maxGaji > 0 && <span className="chip win">Gaji Tertinggi: {cmp.find((f) => f.gajiMin === maxGaji)?.jabatan}</span>}
                      <span className="chip win">Kebutuhan Terbanyak: {cmp.find((f) => f.kebutuhan === maxKeb)?.jabatan} ({maxKeb.toLocaleString('id-ID')})</span>
                    </span>
                  </div>
                  <button className="btn small" onClick={salinRingkasan}>Salin ringkasan adu</button>
                  {salinanAdu && <span className="note">{salinanAdu}</span>}
                </div>
                <div style={{ overflowX: 'auto', marginTop: 12 }}>
                  <table className="cmp cmp2">
                    <thead><tr><th>Atribut</th>{cmp.map((f) => (
                      <th key={f.id}>
                        <InstLogo instansi={f.instansi} />
                        <span className="cmp2-title">{f.jabatan}</span>
                        <span className="note">{f.instansi} · {f.lokasi}</span>
                        <span className="cmp2-badges"><span className="badge badge-cpns">{f.pengadaan}</span><span className="badge">{f.jenis}</span></span>
                      </th>))}</tr></thead>
                    <tbody>
                      <tr className={rowCls(cmp.map((f) => f.pengadaan))}><td>Pengadaan</td>{cmp.map((f) => <td key={f.id}>{f.pengadaan}</td>)}</tr>
                      <tr className={rowCls(cmp.map((f) => f.jenis))}><td>Jenis</td>{cmp.map((f) => <td key={f.id}>{f.jenis}</td>)}</tr>
                      <tr className={rowCls(cmp.map((f) => f.pendidikan.join('|')))}><td>Pendidikan</td>{cmp.map((f) => <td key={f.id}>{f.pendidikan.join(', ') || '–'}</td>)}</tr>
                      <tr className={rowCls(cmp.map((f) => f.kebutuhan))}><td>Kebutuhan</td>{cmp.map((f) => (
                        <td key={f.id}><b>{f.kebutuhan.toLocaleString('id-ID')}</b>{f.kebutuhan === maxKeb && <span className="win-pill">Terbanyak</span>}<span className="bar-mini"><span style={{ width: `${maxKeb ? (f.kebutuhan / maxKeb) * 100 : 0}%` }} /></span></td>))}</tr>
                      <tr className={rowCls(cmp.map((f) => `${f.usiaMin}-${f.usiaMax}`))}><td>Usia</td>{cmp.map((f) => <td key={f.id}>{f.usiaMin}–{f.usiaMax} th</td>)}</tr>
                      <tr className={rowCls(cmp.map((f) => f.gajiMin))}><td>Gaji</td>{cmp.map((f) => (
                        <td key={f.id}><b>{fmtGajiRange(f.gajiMin, f.gajiMax)}</b>{f.gajiMin === maxGaji && f.gajiMin ? <span className="win-pill">Tertinggi</span> : null}<span className="bar-mini"><span style={{ width: `${maxGaji ? ((f.gajiMin ?? 0) / maxGaji) * 100 : 0}%` }} /></span></td>))}</tr>
                      <tr className={rowCls(cmp.map((f) => f.jurusan.join('|')))}><td>Jurusan <span className="note">({maxJur} maks)</span></td>{cmp.map((f) => (
                        <td key={f.id}><b>{f.jurusan.length} jurusan</b>{f.jurusan.length === maxJur && <span className="win-pill">Terbanyak</span>}<span className="cmp2-jurusan">{f.jurusan.slice(0, 4).join(', ')}{f.jurusan.length > 4 ? `, +${f.jurusan.length - 4} lagi` : ''}</span></td>))}</tr>
                      <tr className={rowCls(cmp.map((f) => jurusan.length ? f.jurusan.filter((x) => jurusan.some((m) => x.toLowerCase().includes(m.toLowerCase()) || m.toLowerCase().includes(x.toLowerCase()))).length : '–'))}><td>Cocok dengan Jurusanku</td>{cmp.map((f) => {
                        if (jurusan.length === 0) return <td key={f.id}><span className="note">Isi Jurusanku dulu di Jelajah.</span></td>;
                        const cocok = f.jurusan.filter((x) => jurusan.some((m) => x.toLowerCase().includes(m.toLowerCase()) || m.toLowerCase().includes(x.toLowerCase())));
                        return <td key={f.id}>{cocok.length > 0 ? <span className="cocok">✓ Cocok ({cocok.length}/{jurusan.length})</span> : <span className="tidak-cocok">✗ Tidak cocok</span>}<span className="cmp2-jurusan">{cocok.slice(0, 3).join(', ')}</span></td>;
                      })}</tr>
                      <tr className={rowCls(cmp.map((f) => f.butuhStr))}><td>Butuh STR</td>{cmp.map((f) => <td key={f.id}>{f.butuhStr ? 'Ya' : 'Tidak'}</td>)}</tr>
                      <tr><td>Aksi</td>{cmp.map((f) => <td key={f.id}><button className="btn small" onClick={() => setDetail(f)}>Lihat detail</button> <button className="btn small" onClick={() => setCmp(cmp.filter((x) => x.id !== f.id))}>Hapus</button></td>)}</tr>
                      {cmp.length < 4 && (
                        <tr><td>Tambah</td><td colSpan={cmp.length}><button type="button" className="btn small" onClick={() => setTab('cari')}>＋ Tambah formasi ({cmp.length}/4)</button></td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
              );
            })()}
          </section>
        )}
      </div>

      {/* Bar banding mengambang: selalu terlihat begitu ada yang terpilih,
          jadi user tidak perlu scroll ke atas mencari tombol Adu di header.
          Muncul di semua tab kecuali tab Adu itu sendiri. */}
      {cmp.length > 0 && tab !== 'adu' && (
        <div className="cmp-tray" role="region" aria-label="Daftar banding">
          <div className="cmp-tray-info">
            <b>Daftar banding: {cmp.length} dari 4</b>
            <span className="cmp-tray-names">{cmp.map(cmpLabel).join(' · ')}</span>
          </div>
          <div className="cmp-tray-actions">
            <button type="button" className="btn small" onClick={() => setCmp([])}>Kosongkan</button>
            <button type="button" className="btn accent cmp-tray-adu"
              onClick={() => { setTab('adu'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
              Adu Sekarang ({cmp.length})
            </button>
          </div>
        </div>
      )}
      {cmp.length > 0 && tab !== 'adu' && <div className="cmp-tray-spacer" aria-hidden="true" />}

      <nav className="bottomnav">
        <button className={tab === 'cari' ? 'active' : ''} onClick={() => setTab('cari')}><IcSearch />Jelajah</button>
        <button className={tab === 'angka' ? 'active' : ''} onClick={() => setTab('angka')}><IcChart />Analitik</button>
        <button className={tab === 'kalender' ? 'active' : ''} onClick={() => setTab('kalender')}><IcCal />Linimasa</button>
      </nav>

      {detail && (
        <div className="drawer" onClick={() => setDetail(null)}>
          <div className="drawer-in d-clean" onClick={(e) => e.stopPropagation()}>
            <div className="d-top">
              <button type="button" className="d-iconbtn" title="Salin tautan" aria-label="Salin tautan" onClick={() => { try { navigator.clipboard.writeText(window.location.href); } catch {} }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" /><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" /></svg>
              </button>
              <button type="button" className="d-iconbtn" aria-label="Tutup" onClick={() => setDetail(null)}>×</button>
            </div>
            <p className="d-badges"><span className="badge badge-cpns">{detail.pengadaan}</span><span className="badge">{detail.jenis}</span>{detail.isSample && <span className="badge">CONTOH</span>}</p>
            <h2>{detail.jabatan}</h2>
            <p className="d-inst"><InstLogo instansi={detail.instansi} />{detail.instansi}</p>
            <p><span className="d-loc">{detail.lokasi}</span></p>
            <div className="d-stats">
              <div><span>Kebutuhan</span><b>{detail.kebutuhan}</b></div>
              <div><span>Rentang usia</span><b>{detail.usiaMin}–{detail.usiaMax} tahun</b></div>
              <div><span>Butuh STR</span><b>{detail.butuhStr ? 'Ya' : 'Tidak'}</b></div>
              <div className="wide"><span>Estimasi gaji</span><b>{fmtGajiFull(detail.gajiMin, detail.gajiMax)}</b><small>per bulan</small></div>
              <div><span>Jenis formasi</span><b>{detail.jenis}</b></div>
            </div>
            <div className="d-sec-head"><h3>Deskripsi pekerjaan</h3></div>
            <p className="d-desc">{detail.deskripsi || 'Deskripsi tidak tersedia di data BKN.'}</p>
            <div className="d-sec-head"><h3>Kualifikasi pendidikan</h3><span className="note">{detail.jurusan.length} jurusan</span></div>
            <p>{detail.jurusan.map((j) => <span key={j} className="chip">{j}</span>)}</p>
            {(Object.keys(detail.ketentuan).length > 0 || detail.butuhStr) && (
              <>
                <div className="d-sec-head"><h3>Ketentuan khusus</h3></div>
                <p>{Object.entries(detail.ketentuan).map(([k, v]) => <span key={k} className="chip">{k}: {v}</span>)}{detail.butuhStr && <span className="chip">Butuh STR: Ya</span>}</p>
              </>
            )}
            {detail.persyaratan.length > 0 && (
              <>
                <div className="d-sec-head"><h3>Persyaratan khusus</h3></div>
                <div className="d-docs">{detail.persyaratan.map((p, i) => (
                  <div className="d-doc" key={i}><span className="d-doc-no">{String(i + 1).padStart(2, '0')}</span><p>{p}</p></div>
                ))}</div>
              </>
            )}
            <div className="d-sec-head"><h3>Dokumen persyaratan</h3><span className="note">{detail.dokumen.length} dokumen</span></div>
            {detail.dokumen.length ? (
              <div className="d-docs">{detail.dokumen.map((p, i) => (
                <div className="d-doc" key={i}><span className="d-doc-no">{String(i + 1).padStart(2, '0')}</span><p>{p}</p><span className="d-wajib">Wajib</span></div>
              ))}</div>
            ) : (
              <p className="note">Lihat pengumuman resmi instansi.</p>
            )}
            <div className="d-actions">
              <button type="button" className="btn d-fav" onClick={() => setFav(fav.includes(detail.id) ? fav.filter((x) => x !== detail.id) : [...fav, detail.id])}>{fav.includes(detail.id) ? '★ Tersimpan' : '☆ Tambah ke favorit'}</button>
              <a className="btn d-sscasn" href="https://sscasn.bkn.go.id/daftar-formasi/" target="_blank" rel="noreferrer">Buka di SSCASN ↗</a>
            </div>
            <p className="d-foot">Data dari SSCASN BKN per {meta ? fmtDate(meta.fetchedAt || meta.importedAt) : '–'} WIB. Estimasi gaji bukan angka final; pendaftaran hanya melalui portal SSCASN resmi.</p>
          </div>
        </div>
      )}

      <footer>
        <p><b>MyFORMASI</b> adalah arsip independen — bukan situs resmi BKN. Datanya bersumber dari SSCASN BKN, pendaftaran tetap hanya lewat jalur resmi.</p>
        <p>Kontak &amp; update: <a href="https://www.instagram.com/alf.insr" target="_blank" rel="noreferrer">Instagram @alf.insr</a></p>
      </footer>
    </div>
  );
}

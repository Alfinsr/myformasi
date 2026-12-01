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
const fmtDate = (s: string | null) => { if (!s) return '–'; try { return new Date(s).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); } catch { return s; } };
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
  const [sort, setSort] = useState('kebutuhan');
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
      if (d.ok) { setSyncMsg('Sinkronisasi berhasil. Data sudah yang terbaru dari BKN.'); load(1); fetch('/api/status').then((x) => x.json()).then(setMeta).catch(() => {}); }
      else setSyncMsg(d.error || 'Sinkronisasi gagal. Data lama tetap tampil; coba lagi beberapa menit lagi.');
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
        <nav className="topnav" aria-label="Navigasi utama">
          <button type="button" className={tab === 'cari' ? 'active' : ''} onClick={() => setTab('cari')}>Jelajah</button>
          <button type="button" className={tab === 'angka' ? 'active' : ''} onClick={() => setTab('angka')}>Analitik</button>
          <button type="button" className={tab === 'kalender' ? 'active' : ''} onClick={() => setTab('kalender')}>Linimasa</button>
        </nav>
        <div className="top-actions">
          <span className="data-per">Data per {meta ? fmtDate(meta.fetchedAt || meta.importedAt) : '–'} WIB</span>
          <button type="button" className={`adu-btn ${cmp.length > 0 ? 'has-sel' : ''}`} onClick={() => setTab('adu')}>Adu ({cmp.length}/4)</button>
          <button type="button" className="btn small" onClick={() => { setShowFavOnly(!showFavOnly); setTab('cari'); }}>
            <IcStar /> {fav.length}
          </button>
        </div>
      </header>

      <div className="wrap">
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
                <div className="search-hint">Mulai ketik — saran jabatan, instansi, jurusan, dan provinsi muncul otomatis.</div>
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
                <div className="jur-hint">Isi jurusanmu biar cuma formasi yang menerima jurusanmu yang tampil.</div>
              </div>
            </div>

            {/* Chip statistik + baris sinkron, seperti versi yang disuka. */}
            <div className="stat-chips">
              <span className="stat-chip"><b>{meta?.sampleMode ? '–' : (meta ? meta.totalFormasi.toLocaleString('id-ID') : '…')}</b> formasi</span>
              <span className="stat-chip"><b>{meta?.sampleMode ? '–' : (meta ? meta.totalKebutuhan.toLocaleString('id-ID') : '…')}</b> kebutuhan</span>
              <span className="stat-chip"><b>{meta?.sampleMode ? '–' : (meta ? meta.totalInstansi.toLocaleString('id-ID') : '…')}</b> instansi</span>
              <span className="stat-chip">Data per {meta ? fmtDate(meta.fetchedAt || meta.importedAt) : '–'} WIB</span>
            </div>
            <div className="sync-line">
              <span>↻ Sinkron terakhir {meta ? fmtDate(meta.importedAt) : '–'} WIB · Sumber: SSCASN BKN · disinkronkan otomatis tiap jam</span>
              <button className="btn small" onClick={doSync} disabled={syncing}>{syncing ? 'Menyinkronkan…' : 'Sinkronkan Sekarang'}</button>
            </div>

            <div className="mobile-filter-row">
              <button type="button" className="btn" onClick={() => setShowFilters(!showFilters)}>Filter{activeCount ? ` (${activeCount})` : ''}</button>
              <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Urutkan">
                <option value="kebutuhan">Kebutuhan terbanyak</option>
                <option value="gaji">Gaji tertinggi</option>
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
                {/* Panel Bandingkan — seperti versi yang disuka. */}
                <div className="cmp-panel">
                  <div className="cmp-panel-head">
                    <div>
                      <h3>Bandingkan Formasi — {cmp.length} / 4 terpilih</h3>
                      <p>Bingung pilih yang mana? Ketuk tombol “+ Bandingkan Formasi Ini” di bawah tiap kartu (maksimal 4), lalu adu gaji, kebutuhan, usia, dan lokasinya berdampingan.</p>
                    </div>
                    <button type="button" className="btn accent" disabled={cmp.length === 0} onClick={() => setTab('adu')}>Adu Sekarang ({cmp.length})</button>
                  </div>
                  <div className="slots">
                    {[0, 1, 2, 3].map((i) => (
                      <div key={i} className="slot">
                        <span className="slot-label">SLOT {i + 1}</span>
                        <b>{cmp[i] ? cmp[i].jabatan : 'Belum dipilih'}</b>
                        {cmp[i] && <span className="slot-sub">{cmp[i].lokasi}</span>}
                      </div>
                    ))}
                  </div>
                </div>

                {/* PINTASAN */}
                <div className="pintasan">
                  <span className="pintasan-label">PINTASAN</span>
                  <button type="button" className={`pill-btn ${peng.includes('CPNS') ? 'active' : ''}`} onClick={() => toggle(peng, 'CPNS', setPeng)}>CPNS</button>
                  <button type="button" className={`pill-btn ${peng.includes('PPPK Guru') ? 'active' : ''}`} onClick={() => toggle(peng, 'PPPK Guru', setPeng)}>PPPK Guru</button>
                  <button type="button" className={`pill-btn ${peng.includes('PPPK Teknis') ? 'active' : ''}`} onClick={() => toggle(peng, 'PPPK Teknis', setPeng)}>PPPK Teknis</button>
                  <button type="button" className={`pill-btn ${gajiMin === 5000000 ? 'active' : ''}`} onClick={() => setGajiMin(gajiMin === 5000000 ? 0 : 5000000)}>Gaji ≥ 5 jt</button>
                  <button type="button" className={`pill-btn ${strOnly ? 'active' : ''}`} onClick={() => setStrOnly(!strOnly)}>Wajib STR</button>
                </div>

                <div className="total-row">
                  <h2 className="total-head">{meta?.sampleMode ? 'Data asli belum tersedia' : <><b>{total.toLocaleString('id-ID')}</b> formasi ditemukan</>} <span className="note">· {meta?.sampleMode ? 'hanya 6 formasi contoh' : `${totalKeb.toLocaleString('id-ID')} kebutuhan`}</span></h2>
                  <label className="sort-wrap">Urutan
                    <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Urutkan">
                      <option value="kebutuhan">Kebutuhan terbanyak</option>
                      <option value="gaji">Gaji tertinggi</option>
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
                  const cocok = jurusan.filter((j) => f.jurusan.some((x) => x.toLowerCase().includes(j.toLowerCase())));
                  const edu = eduBadge(f);
                  return (
                    <article key={f.id} className={`card ${isCmp ? 'sel' : ''}`}>
                      <div className="card-head">
                        <InstLogo instansi={f.instansi} />
                        <div className="card-title">
                          <div className="card-inst">{f.instansi}</div>
                          <h3><a onClick={() => setDetail(f)}>{f.jabatan}</a></h3>
                        </div>
                        <button type="button" className="fav-star" aria-label={isFav ? 'Hapus dari simpanan' : 'Simpan ke favorit'} onClick={() => setFav(isFav ? fav.filter((x) => x !== f.id) : [...fav, f.id])}>{isFav ? '★' : '☆'}</button>
                      </div>
                      <div className="meta-line">◎ {f.lokasi}</div>
                      <div style={{ marginTop: 6 }}><span className="badge badge-cpns">{f.pengadaan}</span><span className="badge">{f.jenis}</span>{edu && <span className="badge badge-edu">{edu}</span>}{f.isSample && <span className="badge">CONTOH</span>}</div>
                      {cocok.length > 0 && <div style={{ marginTop: 6 }}><span className="badge" style={{ borderColor: '#1d5c4d' }}>Jurusan cocok: {cocok.join(', ')}</span></div>}
                      <button type="button" className={`cmp-btn cmp-btn-dashed ${isCmp ? 'sel' : ''}`}
                        // SATU handler saja (pointerdown). Sebelumnya tombol ini punya
                        // onPointerDown DAN onClick yang keduanya memanggil toggleCmp:
                        // satu ketukan memicu toggle dua kali (pilih lalu langsung batal).
                        onPointerDown={(e) => { if (e.button !== 0) return; e.preventDefault(); toggleCmp(f); }}
                        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleCmp(f); } }}>
                        <span>{isCmp ? `✓ Terpilih untuk Dibandingkan · No. ${cmp.findIndex((x) => x.id === f.id) + 1}` : '＋ Bandingkan Formasi Ini'}</span>
                        <span className="cmp-sub">Pilih maks. 4 formasi, lalu adu berdampingan</span>
                      </button>
                      <button type="button" className="detail-btn" onClick={() => setDetail(f)}>Lihat Detail Formasi</button>
                      {f.jurusan.length > 0 && <div className="jur-line"><IcCap /> {f.jurusan.join(' · ')}</div>}
                      <div className="card-stats">
                        <div><span>Kebutuhan</span><b className="stat-orange">{f.kebutuhan.toLocaleString('id-ID')}</b></div>
                        <div><span>Usia</span><b>{f.usiaMin}–{f.usiaMax} th</b></div>
                        <div><span>Estimasi gaji</span><b>{fmtGajiRange(f.gajiMin, f.gajiMax)}</b></div>
                      </div>
                    </article>
                  );
                })}
                {!meta?.sampleMode && (
                  <div className="pagination">
                    <button className="btn small" disabled={page <= 1} onClick={() => load(page - 1)}>Sebelumnya</button>
                    <span>Halaman {page} dari {totalPages} · Menampilkan {items.length} dari {total.toLocaleString('id-ID')}</span>
                    <button className="btn small" disabled={page >= totalPages} onClick={() => load(page + 1)}>Berikutnya</button>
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
                <h2>Bedah Angka</h2>
                <p className="note">Ringkasan dataset yang sedang tampil — bukan salinan halaman lain, dihitung langsung dari {analitik ? analitik.totalFormasi.toLocaleString('id-ID') : '…'} formasi.</p>
              </div>
              <div className="seg-toggle" role="group" aria-label="Hitung berdasarkan">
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
                  <div className="angka-panel">
                    <h3>Riwayat Pembaruan Data</h3>
                    <p className="note">Catatan sinkronisasi dari SSCASN BKN.</p>
                    <div className="legend-row"><span>Data diambil</span><b>{analitik.riwayat?.fetchedAt ? fmtDate(analitik.riwayat.fetchedAt) : '–'} WIB</b></div>
                    <div className="legend-row"><span>Terakhir disinkronkan</span><b>{analitik.riwayat?.importedAt ? fmtDate(analitik.riwayat.importedAt) : '–'} WIB</b></div>
                    <div className="legend-row"><span>Status sync terakhir</span><b>{analitik.riwayat?.lastSyncStatus === 'ok' ? 'Berhasil' : analitik.riwayat?.lastSyncStatus === 'error' ? 'Gagal — data lama tetap tampil' : 'Belum pernah sync'}</b></div>
                    {analitik.riwayat?.lastAttemptAt && <div className="legend-row"><span>Percobaan sync terakhir</span><b>{fmtDate(analitik.riwayat.lastAttemptAt)} WIB</b></div>}
                    {analitik.riwayat?.lastError && <p className="note">Catatan: {analitik.riwayat.lastError}</p>}
                    <div className="legend-row"><span>Sumber</span><b>{analitik.riwayat?.datasetOrigin === 'januy-snapshot' ? 'Snapshot terakhir SSCASN BKN' : 'SSCASN BKN'}</b></div>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

{tab === 'kalender' && (
          <section>
            <h2>Linimasa pengadaan</h2>
            <p className="note">Satu seleksi, satu garis waktu. Pilih seleksinya dulu — tiap seleksi punya tahapan dan tanggalnya sendiri, jadi nomor tahap tidak lagi berulang.</p>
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
                <h2>Bandingkan formasi</h2>
                <p className="note">Pilih hingga 4 formasi dari daftar untuk melihatnya berdampingan. {cmp.length} / 4 terpilih.</p>
              </div>
              <div className="adu-head-actions">
                <label className="adu-toggle"><input type="checkbox" checked={sorotDiff} onChange={(e) => setSorotDiff(e.target.checked)} /> Sorot perbedaan</label>
                {cmp.length > 0 && <button className="btn small" onClick={() => setCmp([])}>Kosongkan</button>}
              </div>
            </div>
            {cmp.length === 0 ? <p>Belum ada yang dipilih. Kembali ke Jelajah dan ketuk tombol “＋ Bandingkan Formasi Ini” di kartu formasi.</p> : (() => {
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
                <div className="adu-verdict">
                  <div className="adu-verdict-top"><span className="adu-crown">★</span><div><h3>Paling direkomendasikan</h3><p className="note">Skor gabungan gaji, kebutuhan, dan kecocokan dengan Jurusanku.</p></div></div>
                  <p className="adu-winner"><b>{juara.f.jabatan}</b> — {juara.f.instansi} · {juara.f.lokasi}</p>
                  <div className="adu-scores">
                    {skorList.map(({ f, s }) => (
                      <div key={f.id} className="adu-score">
                        <div className="adu-score-label"><span>{f.jabatan}</span><b>{s}</b></div>
                        <div className="bar-mini"><span style={{ width: `${Math.min(100, s)}%` }} /></div>
                      </div>
                    ))}
                  </div>
                  <div className="adu-chips">
                    {maxGaji > 0 && <span className="chip win">Gaji Tertinggi: {cmp.find((f) => f.gajiMin === maxGaji)?.jabatan}</span>}
                    <span className="chip win">Kebutuhan Terbanyak: {cmp.find((f) => f.kebutuhan === maxKeb)?.jabatan} ({maxKeb.toLocaleString('id-ID')})</span>
                    <span className="chip win">Jurusan Terbanyak: {cmp.find((f) => f.jurusan.length === maxJur)?.jabatan} ({maxJur})</span>
                  </div>
                  <div className="adu-verdict-actions">
                    <button className="btn small" onClick={salinRingkasan}>Salin ringkasan adu</button>
                    {salinanAdu && <span className="note">{salinanAdu}</span>}
                  </div>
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
        <button className={`${tab === 'adu' ? 'active' : ''} ${cmp.length > 0 ? 'has-sel' : ''}`} onClick={() => setTab('adu')}><IcCols />Adu ({cmp.length}/4)</button>
      </nav>

      {detail && (
        <div className="drawer" onClick={() => setDetail(null)}>
          <div className="drawer-in" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button className="btn small" onClick={() => setDetail(null)}>← Kembali</button>
              <button className="btn small" onClick={() => setDetail(null)}>Tutup ×</button>
            </div>
            <h2 style={{ marginTop: 12 }}>{detail.jabatan}</h2>
            <p className="meta-line">{detail.instansi} · {detail.lokasi}</p>
            <p><span className="badge badge-cpns">{detail.pengadaan}</span><span className="badge">{detail.jenis}</span>{detail.isSample && <span className="badge">CONTOH</span>}</p>
            <div className="cols">
              <div>Kebutuhan<b>{detail.kebutuhan}</b></div>
              <div>Usia<b>{detail.usiaMin}–{detail.usiaMax} th</b></div>
              <div>Penghasilan<b>{fmtGajiRange(detail.gajiMin, detail.gajiMax)} / bulan</b></div>
            </div>
            <h3>Tentang jabatan ini</h3><p>{detail.deskripsi || 'Deskripsi tidak tersedia di data BKN.'}</p>
            <h3>Jurusan yang diterima ({detail.jurusan.length})</h3>
            <p>{detail.jurusan.map((j) => <span key={j} className="chip">{j}</span>)}</p>
            <h3>Ketentuan khusus</h3>
            <p>{Object.entries(detail.ketentuan).map(([k, v]) => <span key={k} className="chip">{k}: {v}</span>)}{detail.butuhStr && <span className="chip">Butuh STR: Ya</span>}</p>
            <h3>Persyaratan khusus</h3>
            <ol>{detail.persyaratan.length ? detail.persyaratan.map((p, i) => <li key={i}>{p}</li>) : <li>Tidak ada persyaratan khusus di data BKN.</li>}</ol>
            <h3>Dokumen yang diperlukan</h3>
            <ol>{detail.dokumen.length ? detail.dokumen.map((p, i) => <li key={i}>{p}</li>) : <li>Lihat pengumuman resmi instansi.</li>}</ol>
            <h3>Lokasi penempatan</h3><p>{detail.lokasi} ({detail.kebutuhan})</p>
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button className="btn" onClick={() => { try { navigator.clipboard.writeText(window.location.href); } catch {} }}>Salin tautan</button>
              <button className="btn" onClick={() => setFav(fav.includes(detail.id) ? fav.filter((x) => x !== detail.id) : [...fav, detail.id])}>{fav.includes(detail.id) ? '★ Tersimpan' : '☆ Tambah ke favorit'}</button>
            </div>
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

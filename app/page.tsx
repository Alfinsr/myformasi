'use client';
import { useEffect, useRef, useState } from 'react';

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
  const [showFavOnly, setShowFavOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [analitik, setAnalitik] = useState<any>(null);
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
  const cmpLabel = (f: Formasi) => `${f.jabatan} — ${f.lokasi}`;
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
          <button type="button" className="adu-btn" onClick={() => setTab('adu')}>Adu ({cmp.length}/4)</button>
          <button type="button" className="btn small" onClick={() => { setShowFavOnly(!showFavOnly); setTab('cari'); }}>
            <IcStar /> {fav.length}
          </button>
        </div>
      </header>

      <div className="wrap">
        {syncMsg && <div className="banner">{syncMsg}</div>}
        {meta && !meta.sampleMode && meta.datasetOrigin === 'januy-snapshot' && (
          <div className="banner"><b>Dataset sementara dari snapshot terakhir yang berhasil.</b> {meta.snapshotNote || ''} Data diambil {meta.fetchedAt ? fmtDate(meta.fetchedAt) : '—'} dari SSCASN BKN — ini bukan hasil sync live terbaru, karena server BKN sedang gangguan. Tekan <b>Sinkronkan Sekarang</b> untuk mencoba sync langsung dari BKN.</div>
        )}
        {meta?.sampleMode && (
          <div className="banner sample"><b>DATA CONTOH — BUKAN DATA ASLI.</b> Server BKN sedang tidak bisa dijangkau (HTTP 502), jadi data asli belum bisa di-sync. Yang tampil di bawah ini hanya 6 formasi contoh untuk melihat tampilan. Tekan <b>Sinkronkan Sekarang</b> untuk mencoba lagi — begitu BKN pulih, data asli akan menggantikan contoh ini. {meta.lastError || ''}</div>
        )}
        {meta && !meta.sampleMode && meta.stale && (
          <div className="banner err"><b>Data mungkin tidak terbaru.</b> Sinkronisasi terakhir gagal: {meta.lastError || 'coba lagi beberapa menit lagi.'} Data lama tetap ditampilkan.</div>
        )}

        {tab === 'cari' && (
          <>
            {/* Baris atas: pencarian kiri + Jurusanku kanan, seperti versi yang disuka. */}
            <div className="search-top">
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

              <div className="jur-box-card">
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
                        <span className="inst-logo" aria-hidden="true">{f.instansi.charAt(0)}</span>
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
            <h2>Bedah Angka</h2>
            {!analitik ? <p>Memuat…</p> : (
              <>
                <div className="stats">
                  <div className="stat"><b>{analitik.totalFormasi.toLocaleString('id-ID')}</b>Total formasi</div>
                  <div className="stat"><b>{analitik.totalKebutuhan.toLocaleString('id-ID')}</b>Total kebutuhan</div>
                  <div className="stat"><b>{fmtRp(analitik.medianGaji)}</b>Median gaji (batas bawah)</div>
                  <div className="stat"><b>{analitik.adaGaji.toLocaleString('id-ID')}</b>Ada estimasi gaji</div>
                  <div className="stat"><b>{analitik.butuhStr}</b>Butuh STR</div>
                </div>
                <h3>Formasi per instansi</h3>
                {(analitik.perInstansi || []).map((x: any) => (
                  <div key={x.label} style={{ marginBottom: 8 }}><div style={{ display: 'flex', justifyContent: 'space-between' }}><span>{x.label}</span><span>{x.formasi.toLocaleString('id-ID')}</span></div><div className="bar"><div style={{ width: `${Math.min(100, (x.formasi / Math.max(1, analitik.perInstansi[0].formasi)) * 100)}%` }} /></div></div>
                ))}
                <h3>Pengadaan</h3>
                {(analitik.perPengadaan || []).map((x: any) => <p key={x.label}>{x.label}: {x.formasi.toLocaleString('id-ID')} formasi · {x.kebutuhan.toLocaleString('id-ID')} kebutuhan</p>)}
                <h3>Jenis formasi</h3>
                {(analitik.perJenis || []).map((x: any) => <p key={x.label}>{x.label}: {x.formasi.toLocaleString('id-ID')} formasi</p>)}
                <h3>Jurusan paling banyak diterima</h3>
                {(analitik.perJurusan || []).map((x: any) => <p key={x.label}>{x.label}: {x.formasi} formasi</p>)}
              </>
            )}
          </section>
        )}

        {tab === 'kalender' && (
          <section>
            <h2>Linimasa pengadaan</h2>
            <p className="note">Seluruh tahapan pengadaan, dari pendaftaran sampai pengumuman.</p>
            <a className="btn" href="/api/ics">Tambah ke Kalender (.ics)</a>
            <ol style={{ marginTop: 16 }}>
              {tahapan.map((t: any) => (
                <li key={t.no} style={{ marginBottom: 10 }}><b>{t.no}. {t.nama}</b><br /><span className="note">{t.mulai} – {t.selesai} · {t.seleksi}</span></li>
              ))}
            </ol>
          </section>
        )}

        {tab === 'adu' && (
          <section>
            <h2>Bandingkan formasi</h2>
            <p className="note">Pilih hingga 4 formasi dari daftar untuk melihatnya berdampingan. {cmp.length} / 4 terpilih.</p>
            {cmp.length === 0 ? <p>Belum ada yang dipilih. Kembali ke Jelajah dan ketuk tombol “＋ Bandingkan Formasi Ini” di kartu formasi.</p> : (
              <>
                <button className="btn small" onClick={() => setCmp([])}>Kosongkan</button>
                <div style={{ overflowX: 'auto', marginTop: 12 }}>
                  <table className="cmp">
                    <thead><tr><th>Atribut</th>{cmp.map((f) => <th key={f.id}>{f.jabatan}<br /><span className="note">{f.instansi} · {f.lokasi}</span></th>)}</tr></thead>
                    <tbody>
                      <tr><td>Pengadaan</td>{cmp.map((f) => <td key={f.id}>{f.pengadaan}</td>)}</tr>
                      <tr><td>Jenis</td>{cmp.map((f) => <td key={f.id}>{f.jenis}</td>)}</tr>
                      <tr><td>Kebutuhan</td>{cmp.map((f) => <td key={f.id}>{f.kebutuhan}{f.kebutuhan === Math.max(...cmp.map((x) => x.kebutuhan)) ? ' — Terbanyak' : ''}</td>)}</tr>
                      <tr><td>Usia</td>{cmp.map((f) => <td key={f.id}>{f.usiaMin}–{f.usiaMax} th</td>)}</tr>
                      <tr><td>Gaji</td>{cmp.map((f) => <td key={f.id}>{fmtGajiRange(f.gajiMin, f.gajiMax)}{f.gajiMin === Math.max(...cmp.map((x) => x.gajiMin ?? 0)) && f.gajiMin ? ' — Tertinggi' : ''}</td>)}</tr>
                      <tr><td>Jurusan</td>{cmp.map((f) => <td key={f.id}>{f.jurusan.join(', ') || '–'}</td>)}</tr>
                      <tr><td>Butuh STR</td>{cmp.map((f) => <td key={f.id}>{f.butuhStr ? 'Ya' : 'Tidak'}</td>)}</tr>
                      <tr><td>Aksi</td>{cmp.map((f) => <td key={f.id}><button className="btn small" onClick={() => setDetail(f)}>Lihat detail</button> <button className="btn small" onClick={() => setCmp(cmp.filter((x) => x.id !== f.id))}>Hapus</button></td>)}</tr>
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        )}
      </div>

      <nav className="bottomnav">
        <button className={tab === 'cari' ? 'active' : ''} onClick={() => setTab('cari')}><IcSearch />Jelajah</button>
        <button className={tab === 'angka' ? 'active' : ''} onClick={() => setTab('angka')}><IcChart />Analitik</button>
        <button className={tab === 'kalender' ? 'active' : ''} onClick={() => setTab('kalender')}><IcCal />Linimasa</button>
        <button className={tab === 'adu' ? 'active' : ''} onClick={() => setTab('adu')}><IcCols />Adu ({cmp.length}/4)</button>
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
        <p><b>MyFORMASI</b> — arsip independen bikinan Alfin, bukan situs resmi BKN. Data dari SSCASN BKN.</p>
        <p>Kontak &amp; update: <a href="https://www.instagram.com/alf.insr" target="_blank" rel="noreferrer">Instagram @alf.insr</a></p>
      </footer>
    </div>
  );
}

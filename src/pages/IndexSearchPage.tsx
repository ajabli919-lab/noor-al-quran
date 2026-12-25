import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, BookOpen, Compass, Layers, Play } from 'lucide-react';
import { Ayah, Surah } from '../types';
import { apiFetch } from '../utils/api';
import { toArabicDigits } from '../utils/quranHelpers';
import { useAudio } from '../contexts/AudioContext';
import { TafsirModal } from '../components/TafsirModal';

interface JuzSummary {
  juz: number;
  start_surah: number;
  start_surah_name: string;
  start_ayah: number;
  start_page: number;
  end_page: number;
  ayah_count: number;
}

interface HizbQuarter {
  hizb_quarter: number;
  hizb_number: number;
  quarter_index: number;
  juz: number;
  surah_number: number;
  surah_name_ar: string;
  ayah_number: number;
  page: number;
  snippet: string;
}

const QUARTER_LABELS = ['بداية الحزب', 'ربع الحزب', 'نصف الحزب', 'ثلاثة أرباع الحزب'];

export function IndexSearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as 'surahs' | 'juz' | 'hizb' | 'search') || 'surahs';
  const [tab, setTab] = useState<'surahs' | 'juz' | 'hizb' | 'search'>(initialTab);

  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [juzList, setJuzList] = useState<JuzSummary[]>([]);
  const [hizbQuarters, setHizbQuarters] = useState<HizbQuarter[]>([]);
  const [revFilter, setRevFilter] = useState<'all' | 'مكية' | 'مدنية'>('all');

  const [query, setQuery] = useState('');
  const [surahFilter, setSurahFilter] = useState<string>('');
  const [searchSurahs, setSearchSurahs] = useState<Surah[]>([]);
  const [searchAyahs, setSearchAyahs] = useState<Ayah[]>([]);
  const [searching, setSearching] = useState(false);
  const [tafsirTarget, setTafsirTarget] = useState<{ surah: number; ayah: number } | null>(null);

  const { playSurah, playSingleAyah } = useAudio();

  useEffect(() => {
    document.title = 'الفهرس والبحث في القرآن الكريم | نور القرآن';
    Promise.all([
      apiFetch<{ surahs: Surah[] }>('/api/surahs'),
      apiFetch<{ juzList: JuzSummary[]; hizbQuarters: HizbQuarter[] }>('/api/mushaf/index'),
    ])
      .then(([sRes, idxRes]) => {
        setSurahs(sRes.surahs);
        setJuzList(idxRes.juzList);
        setHizbQuarters(idxRes.hizbQuarters);
      })
      .catch(() => {});
  }, []);

  const runSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!query.trim()) return;
    setTab('search');
    setSearching(true);
    try {
      const qs = new URLSearchParams({ q: query.trim() });
      if (surahFilter) qs.set('surah', surahFilter);
      const res = await apiFetch<{ surahs: Surah[]; ayahs: Ayah[] }>(`/api/search?${qs.toString()}`);
      setSearchSurahs(res.surahs);
      setSearchAyahs(res.ayahs);
    } finally {
      setSearching(false);
    }
  };

  const filteredSurahs = surahs.filter((s) => {
    if (revFilter !== 'all' && s.revelation_type !== revFilter) return false;
    if (query.trim() && tab === 'surahs') {
      return (
        s.name_ar.includes(query.trim()) ||
        s.name_en.toLowerCase().includes(query.trim().toLowerCase()) ||
        String(s.number) === query.trim()
      );
    }
    return true;
  });

  const switchTab = (next: 'surahs' | 'juz' | 'hizb' | 'search') => {
    setTab(next);
    setSearchParams({ tab: next });
  };

  return (
    <main className="page-section">
      <div className="container">
        <div className="section-header">
          <div>
            <h1 className="section-title">البحث وفهرس القرآن الكريم</h1>
            <p className="section-subtitle">
              ابحث عن أي كلمة أو آية أو سورة، وتصفح فهرس السور الـ ١١٤ والأجزاء الثلاثين والأحزاب والأرباع
            </p>
          </div>
        </div>

        {/* Search Bar */}
        <form
          onSubmit={runSearch}
          className="card"
          style={{
            padding: 20,
            marginBottom: 22,
            display: 'grid',
            gridTemplateColumns: '1fr 220px auto',
            gap: 12,
          }}
        >
          <input
            id="quran-search-input"
            type="search"
            className="input"
            placeholder="ابحث عن كلمة أو آية (مثال: الحمد لله، الصبر، آية الكرسي) أو اسم سورة..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className="select"
            value={surahFilter}
            onChange={(e) => setSurahFilter(e.target.value)}
            aria-label="تصفية حسب السورة"
          >
            <option value="">جميع السور (١١٤)</option>
            {surahs.map((s) => (
              <option key={s.number} value={s.number}>
                {toArabicDigits(s.number)}. {s.name_ar}
              </option>
            ))}
          </select>
          <button type="submit" id="quran-search-submit" className="btn btn-primary">
            <Search size={17} />
            <span>بحث في القرآن</span>
          </button>
        </form>

        {/* Index Tabs */}
        <div className="tabs-bar">
          <button
            type="button"
            className={`tab-pill ${tab === 'surahs' ? 'active' : ''}`}
            onClick={() => switchTab('surahs')}
          >
            <BookOpen size={15} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
            فهرس السور (١١٤)
          </button>
          <button
            type="button"
            className={`tab-pill ${tab === 'juz' ? 'active' : ''}`}
            onClick={() => switchTab('juz')}
          >
            <Compass size={15} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
            فهرس الأجزاء (٣٠)
          </button>
          <button
            type="button"
            className={`tab-pill ${tab === 'hizb' ? 'active' : ''}`}
            onClick={() => switchTab('hizb')}
          >
            <Layers size={15} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
            الأحزاب والأرباع (٦٠ حزباً / ٢٤٠ ربعاً)
          </button>
          <button
            type="button"
            className={`tab-pill ${tab === 'search' ? 'active' : ''}`}
            onClick={() => switchTab('search')}
          >
            <Search size={15} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
            نتائج البحث {searchAyahs.length > 0 ? `(${toArabicDigits(searchAyahs.length)})` : ''}
          </button>
        </div>

        {/* 114 Surahs Tab */}
        {tab === 'surahs' && (
          <>
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              {(['all', 'مكية', 'مدنية'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  className={`btn btn-sm ${revFilter === f ? 'btn-gold' : 'btn-outline'}`}
                  onClick={() => setRevFilter(f)}
                >
                  {f === 'all' ? 'الكل (١١٤)' : `السور ال${f}`}
                </button>
              ))}
            </div>
            <div className="grid-3">
              {filteredSurahs.map((s) => (
                <div key={s.number} className="card card-interactive surah-card">
                  <Link
                    to={`/mushaf/surah/${s.number}`}
                    style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1 }}
                  >
                    <div className="surah-num-star">
                      <span>{toArabicDigits(s.number)}</span>
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '1.05rem' }}>سورة {s.name_ar}</div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                        {s.revelation_type} • {toArabicDigits(s.ayah_count)} آية • ص{' '}
                        {toArabicDigits(s.start_page)}
                      </div>
                    </div>
                  </Link>
                  <button
                    type="button"
                    className="icon-btn-surface"
                    onClick={() => playSurah(s.number)}
                    title={`تشغيل سورة ${s.name_ar}`}
                  >
                    <Play size={15} />
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {/* 30 Juz Tab */}
        {tab === 'juz' && (
          <div className="grid-3">
            {juzList.map((j) => (
              <Link
                key={j.juz}
                to={`/mushaf/juz/${j.juz}`}
                className="card card-interactive"
                style={{ padding: 20 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span className="badge badge-gold">الجزء {toArabicDigits(j.juz)}</span>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    صفحة {toArabicDigits(j.start_page)} – {toArabicDigits(j.end_page)}
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '1.06rem', marginBottom: 4 }}>
                  يبدأ من سورة {j.start_surah_name} (الآية {toArabicDigits(j.start_ayah)})
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  عدد الآيات: {toArabicDigits(j.ayah_count)} آية
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* 60 Hizb & 240 Quarters Tab */}
        {tab === 'hizb' && (
          <div className="grid-3">
            {hizbQuarters.map((hq) => (
              <Link
                key={hq.hizb_quarter}
                to={`/mushaf/surah/${hq.surah_number}?ayah=${hq.ayah_number}`}
                className="card card-interactive"
                style={{ padding: 18 }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span className="badge badge-emerald">
                    الحزب {toArabicDigits(hq.hizb_number)} • {QUARTER_LABELS[hq.quarter_index]}
                  </span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    ص {toArabicDigits(hq.page)}
                  </span>
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: 4 }}>
                  سورة {hq.surah_name_ar} • الآية {toArabicDigits(hq.ayah_number)} (الجزء{' '}
                  {toArabicDigits(hq.juz)})
                </div>
                <div style={{ fontFamily: 'var(--font-quran)', fontSize: '1.1rem', color: 'var(--text-secondary)' }}>
                  {hq.snippet}...
                </div>
              </Link>
            ))}
          </div>
        )}

        {/* Search Results Tab */}
        {tab === 'search' && (
          <div>
            {searching ? (
              <div style={{ textAlign: 'center', padding: 40 }}>جارٍ البحث في الآيات...</div>
            ) : (
              <>
                {searchSurahs.length > 0 && (
                  <div style={{ marginBottom: 24 }}>
                    <h3 style={{ marginBottom: 12 }}>سور مطابقة ({toArabicDigits(searchSurahs.length)})</h3>
                    <div className="grid-4">
                      {searchSurahs.map((s) => (
                        <Link
                          key={s.number}
                          to={`/mushaf/surah/${s.number}`}
                          className="card card-interactive surah-card"
                        >
                          <div style={{ fontWeight: 700 }}>
                            {toArabicDigits(s.number)}. سورة {s.name_ar}
                          </div>
                          <span className="badge badge-emerald">{s.revelation_type}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                <h3 style={{ marginBottom: 12 }}>
                  الآيات المطابقة ({toArabicDigits(searchAyahs.length)})
                </h3>
                {searchAyahs.length === 0 ? (
                  <div className="card" style={{ padding: 28, textAlign: 'center', color: 'var(--text-secondary)' }}>
                    {query.trim()
                      ? 'لم يتم العثور على آيات مطابقة، جرب كلمة بحث أخرى.'
                      : 'اكتب كلمة أو آية في مربع البحث أعلاه للبحث في جميع آيات القرآن الكريم.'}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {searchAyahs.map((a) => (
                      <div key={a.id} className="card" style={{ padding: 20 }}>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginBottom: 10,
                            flexWrap: 'wrap',
                            gap: 8,
                          }}
                        >
                          <span className="badge badge-gold">
                            سورة {a.surah_name_ar} • الآية {toArabicDigits(a.ayah_number)} • صفحة{' '}
                            {toArabicDigits(a.page)}
                          </span>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => playSingleAyah(a.surah_number, a.ayah_number)}
                            >
                              <Play size={14} />
                              <span>استماع</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() =>
                                setTafsirTarget({ surah: a.surah_number, ayah: a.ayah_number })
                              }
                            >
                              التفسير
                            </button>
                            <Link
                              to={`/mushaf/surah/${a.surah_number}?ayah=${a.ayah_number}`}
                              className="btn btn-outline btn-sm"
                            >
                              عرض في المصحف
                            </Link>
                          </div>
                        </div>
                        <p
                          style={{
                            fontFamily: 'var(--font-quran)',
                            fontSize: '1.5rem',
                            lineHeight: 2.1,
                            margin: 0,
                          }}
                        >
                          {a.text_uthmani}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {tafsirTarget && (
        <TafsirModal
          surahNumber={tafsirTarget.surah}
          ayahNumber={tafsirTarget.ayah}
          onClose={() => setTafsirTarget(null)}
        />
      )}
    </main>
  );
}

import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  Play,
  Bookmark,
  ChevronRight,
  ChevronLeft,
  ZoomIn,
  ZoomOut,
  Sun,
  Moon,
  Search,
  BookOpen,
  CheckCircle2,
} from 'lucide-react';
import { Ayah, Surah } from '../types';
import { apiFetch } from '../utils/api';
import { formatAyahDisplayText, toArabicDigits } from '../utils/quranHelpers';
import { useReading } from '../contexts/ReadingContext';
import { useAudio } from '../contexts/AudioContext';
import { TafsirModal } from '../components/TafsirModal';

type ViewMode = 'surah' | 'page' | 'juz';

export function MushafPage() {
  const { surahId, pageId, juzId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialMode: ViewMode = pageId ? 'page' : juzId ? 'juz' : 'surah';
  const [mode, setMode] = useState<ViewMode>(initialMode);
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [currentSurah, setCurrentSurah] = useState<Surah | null>(null);
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageNum, setPageNum] = useState<number>(Number(pageId) || 1);
  const [juzNum, setJuzNum] = useState<number>(Number(juzId) || 1);
  const [surahNum, setSurahNum] = useState<number>(Number(surahId) || 1);
  const [jumpPageInput, setJumpPageInput] = useState('');
  const [quickSearch, setQuickSearch] = useState('');
  const [quickResults, setQuickResults] = useState<Ayah[]>([]);
  const [tafsirTarget, setTafsirTarget] = useState<{ surah: number; ayah: number } | null>(null);
  const [savedToast, setSavedToast] = useState(false);
  const [hizbStarts, setHizbStarts] = useState<Array<{ hizb_number: number; surah_number: number; surah_name_ar: string; ayah_number: number; page: number }>>([]);

  const {
    theme,
    toggleTheme,
    fontSize,
    increaseFont,
    decreaseFont,
    saveProgress,
    isFavorite,
  } = useReading();
  const { playSurah, activeAyahKey, currentReciter } = useAudio();

  useEffect(() => {
    apiFetch<{ surahs: Surah[] }>('/api/surahs').then((r) => setSurahs(r.surahs)).catch(() => {});
    apiFetch<{ hizbQuarters: Array<{ hizb_number: number; quarter_index: number; surah_number: number; surah_name_ar: string; ayah_number: number; page: number }> }>('/api/mushaf/index')
      .then((r) => setHizbStarts(r.hizbQuarters.filter((q) => q.quarter_index === 0)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (pageId) {
      setMode('page');
      setPageNum(Math.min(604, Math.max(1, Number(pageId))));
    } else if (juzId) {
      setMode('juz');
      setJuzNum(Math.min(30, Math.max(1, Number(juzId))));
    } else if (surahId) {
      setMode('surah');
      setSurahNum(Math.min(114, Math.max(1, Number(surahId))));
    }
  }, [surahId, pageId, juzId]);

  useEffect(() => {
    setLoading(true);
    if (mode === 'surah') {
      apiFetch<{ surah: Surah; ayahs: Ayah[] }>(`/api/surahs/${surahNum}`)
        .then((res) => {
          setCurrentSurah(res.surah);
          setAyahs(res.ayahs);
          document.title = `سورة ${res.surah.name_ar} | المصحف الشريف - نور القرآن`;
          const targetAyah = Number(searchParams.get('ayah')) || 1;
          const matchedAyah = res.ayahs.find((a) => a.ayah_number === targetAyah) || res.ayahs[0];
          if (matchedAyah) {
            saveProgress({
              surahNumber: res.surah.number,
              ayahNumber: matchedAyah.ayah_number,
              page: matchedAyah.page,
              juz: matchedAyah.juz,
              surahNameAr: res.surah.name_ar,
            });
          }
        })
        .finally(() => setLoading(false));
    } else if (mode === 'page') {
      apiFetch<{ page: number; ayahs: Ayah[] }>(`/api/mushaf/page/${pageNum}`)
        .then((res) => {
          setCurrentSurah(null);
          setAyahs(res.ayahs);
          document.title = `صفحة ${pageNum} من المصحف الشريف | نور القرآن`;
          const first = res.ayahs[0];
          if (first) {
            saveProgress({
              surahNumber: first.surah_number,
              ayahNumber: first.ayah_number,
              page: first.page,
              juz: first.juz,
              surahNameAr: first.surah_name_ar,
            });
          }
        })
        .finally(() => setLoading(false));
    } else {
      apiFetch<{ juz: number; ayahs: Ayah[] }>(`/api/mushaf/juz/${juzNum}`)
        .then((res) => {
          setCurrentSurah(null);
          setAyahs(res.ayahs);
          document.title = `الجزء ${juzNum} من القرآن الكريم | نور القرآن`;
          const first = res.ayahs[0];
          if (first) {
            saveProgress({
              surahNumber: first.surah_number,
              ayahNumber: first.ayah_number,
              page: first.page,
              juz: first.juz,
              surahNameAr: first.surah_name_ar,
            });
          }
        })
        .finally(() => setLoading(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, surahNum, pageNum, juzNum]);

  useEffect(() => {
    if (loading) return;
    const targetAyah = Number(searchParams.get('ayah'));
    if (targetAyah > 1 && mode === 'surah') {
      const el = document.getElementById(`ayah-${surahNum}:${targetAyah}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [loading, mode, surahNum, searchParams]);

  useEffect(() => {
    if (!activeAyahKey) return;
    const el = document.getElementById(`ayah-${activeAyahKey}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [activeAyahKey]);

  // Quick search inside Mushaf
  useEffect(() => {
    const q = quickSearch.trim();
    if (q.length < 2) {
      setQuickResults([]);
      return;
    }
    const timer = setTimeout(() => {
      apiFetch<{ ayahs: Ayah[] }>(`/api/search?q=${encodeURIComponent(q)}&limit=12`)
        .then((res) => setQuickResults(res.ayahs))
        .catch(() => {});
    }, 250);
    return () => clearTimeout(timer);
  }, [quickSearch]);

  // Group ayahs by Surah for Page/Juz multi-surah view
  const groupedAyahs = useMemo(() => {
    const groups: Array<{
      surahNumber: number;
      surahNameAr: string;
      surahNameUthmani: string;
      revelationType: string;
      items: Ayah[];
    }> = [];
    for (const a of ayahs) {
      const last = groups[groups.length - 1];
      if (!last || last.surahNumber !== a.surah_number) {
        groups.push({
          surahNumber: a.surah_number,
          surahNameAr: a.surah_name_ar || currentSurah?.name_ar || '',
          surahNameUthmani: a.surah_name_uthmani || currentSurah?.name_uthmani || '',
          revelationType: a.revelation_type || currentSurah?.revelation_type || '',
          items: [a],
        });
      } else {
        last.items.push(a);
      }
    }
    return groups;
  }, [ayahs, currentSurah]);

  const handleSaveManualProgress = async () => {
    const first = ayahs[0];
    if (!first) return;
    await saveProgress({
      surahNumber: first.surah_number,
      ayahNumber: first.ayah_number,
      page: first.page,
      juz: first.juz,
      surahNameAr: first.surah_name_ar || currentSurah?.name_ar,
    });
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  const handlePrev = () => {
    if (mode === 'surah') {
      navigate(`/mushaf/surah/${surahNum <= 1 ? 114 : surahNum - 1}`);
    } else if (mode === 'page') {
      navigate(`/mushaf/page/${pageNum <= 1 ? 604 : pageNum - 1}`);
    } else {
      navigate(`/mushaf/juz/${juzNum <= 1 ? 30 : juzNum - 1}`);
    }
  };

  const handleNext = () => {
    if (mode === 'surah') {
      navigate(`/mushaf/surah/${surahNum >= 114 ? 1 : surahNum + 1}`);
    } else if (mode === 'page') {
      navigate(`/mushaf/page/${pageNum >= 604 ? 1 : pageNum + 1}`);
    } else {
      navigate(`/mushaf/juz/${juzNum >= 30 ? 1 : juzNum + 1}`);
    }
  };

  const handlePageJump = (e: React.FormEvent) => {
    e.preventDefault();
    const p = Number(jumpPageInput);
    if (Number.isInteger(p) && p >= 1 && p <= 604) {
      navigate(`/mushaf/page/${p}`);
      setJumpPageInput('');
    }
  };

  return (
    <main className="page-section">
      <div className="container">
        {/* Mushaf Top Toolbar */}
        <div className="card" style={{ padding: 18, marginBottom: 20 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              marginBottom: 14,
            }}
          >
            <div>
              <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.8rem' }}>
                المصحف الشريف
              </h1>
              <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                اضغط على أي آية لعرض تفسيرها وترجمتها والاستماع إليها وحفظها في المفضلة
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="icon-btn-surface"
                onClick={decreaseFont}
                title="تصغير الخط"
                id="mushaf-font-minus"
              >
                <ZoomOut size={17} />
              </button>
              <span style={{ fontSize: '0.84rem', fontWeight: 700, minWidth: 38, textAlign: 'center' }}>
                {toArabicDigits(fontSize)}
              </span>
              <button
                type="button"
                className="icon-btn-surface"
                onClick={increaseFont}
                title="تكبير الخط"
                id="mushaf-font-plus"
              >
                <ZoomIn size={17} />
              </button>

              <button
                type="button"
                className="icon-btn-surface"
                onClick={toggleTheme}
                title={theme === 'light' ? 'الوضع الليلي' : 'الوضع النهاري'}
                id="mushaf-theme-btn"
              >
                {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
              </button>

              <button
                type="button"
                className="btn btn-gold btn-sm"
                onClick={handleSaveManualProgress}
                id="mushaf-save-progress"
              >
                {savedToast ? <CheckCircle2 size={15} /> : <Bookmark size={15} />}
                <span>{savedToast ? 'تم حفظ الموضع ✓' : 'حفظ موضع القراءة'}</span>
              </button>
            </div>
          </div>

          {/* Navigation Controls Row */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
              gap: 10,
              alignItems: 'center',
            }}
          >
            {/* Mode Switch */}
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`tab-pill ${mode === 'surah' ? 'active' : ''}`}
                style={{ flex: 1, padding: '7px 10px' }}
                onClick={() => navigate(`/mushaf/surah/${surahNum}`)}
              >
                السورة
              </button>
              <button
                type="button"
                className={`tab-pill ${mode === 'page' ? 'active' : ''}`}
                style={{ flex: 1, padding: '7px 10px' }}
                onClick={() => navigate(`/mushaf/page/${ayahs[0]?.page || pageNum}`)}
              >
                الصفحة
              </button>
              <button
                type="button"
                className={`tab-pill ${mode === 'juz' ? 'active' : ''}`}
                style={{ flex: 1, padding: '7px 10px' }}
                onClick={() => navigate(`/mushaf/juz/${ayahs[0]?.juz || juzNum}`)}
              >
                الجزء
              </button>
            </div>

            {/* Select Surah */}
            <select
              id="mushaf-surah-picker"
              className="select"
              value={mode === 'surah' ? surahNum : ayahs[0]?.surah_number || surahNum}
              onChange={(e) => navigate(`/mushaf/surah/${e.target.value}`)}
            >
              {surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {toArabicDigits(s.number)}. سورة {s.name_ar} ({s.revelation_type})
                </option>
              ))}
            </select>

            {/* Select Juz */}
            <select
              id="mushaf-juz-picker"
              className="select"
              value={mode === 'juz' ? juzNum : ayahs[0]?.juz || juzNum}
              onChange={(e) => navigate(`/mushaf/juz/${e.target.value}`)}
            >
              {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
                <option key={j} value={j}>
                  الجزء {toArabicDigits(j)}
                </option>
              ))}
            </select>

            {/* Select Hizb */}
            {hizbStarts.length > 0 && (
              <select
                id="mushaf-hizb-picker"
                className="select"
                value={Math.ceil((ayahs[0]?.hizb_quarter || 1) / 4)}
                onChange={(e) => {
                  const h = hizbStarts.find((item) => item.hizb_number === Number(e.target.value));
                  if (h) navigate(`/mushaf/page/${h.page}`);
                }}
              >
                {hizbStarts.map((h) => (
                  <option key={h.hizb_number} value={h.hizb_number}>
                    الحزب {toArabicDigits(h.hizb_number)} ({h.surah_name_ar})
                  </option>
                ))}
              </select>
            )}

            {/* Jump to Page */}
            <form onSubmit={handlePageJump} style={{ display: 'flex', gap: 6 }}>
              <input
                type="number"
                min={1}
                max={604}
                className="input"
                placeholder="انتقال لصفحة (١-٦٠٤)"
                value={jumpPageInput}
                onChange={(e) => setJumpPageInput(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                انتقال
              </button>
            </form>

            {/* Search in Quran */}
            <div style={{ position: 'relative' }}>
              <input
                type="search"
                className="input"
                placeholder="ابحث عن آية أو كلمة..."
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                style={{ paddingInlineStart: 34 }}
              />
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  insetInlineStart: 12,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-muted)',
                }}
              />
            </div>
          </div>

          {quickResults.length > 0 && (
            <div
              style={{
                marginTop: 12,
                padding: 12,
                borderRadius: 12,
                background: 'var(--bg-surface-alt)',
                border: '1px solid var(--border-gold)',
                maxHeight: 260,
                overflowY: 'auto',
              }}
            >
              <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 8 }}>
                نتائج البحث السريع ({toArabicDigits(quickResults.length)}):
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {quickResults.map((res) => (
                  <button
                    key={res.ayah_key}
                    type="button"
                    onClick={() => {
                      setQuickSearch('');
                      setQuickResults([]);
                      navigate(`/mushaf/surah/${res.surah_number}?ayah=${res.ayah_number}`);
                    }}
                    style={{
                      textAlign: 'right',
                      background: 'var(--bg-surface)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 10,
                      padding: '8px 12px',
                      cursor: 'pointer',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <div style={{ fontSize: '0.8rem', color: 'var(--gold-600)', fontWeight: 700 }}>
                      سورة {res.surah_name_ar} • الآية {toArabicDigits(res.ayah_number)} (صفحة{' '}
                      {toArabicDigits(res.page)})
                    </div>
                    <div style={{ fontFamily: 'var(--font-quran)', fontSize: '1.15rem' }}>
                      {res.text_uthmani}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Mushaf Reading Canvas */}
        <div className="mushaf-shell">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--text-secondary)' }}>
              جارٍ تحميل الآيات بالرسم العثماني...
            </div>
          ) : (
            <>
              {mode === 'page' && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 18,
                    fontSize: '0.9rem',
                    color: 'var(--text-secondary)',
                    fontWeight: 700,
                  }}
                >
                  <span>الصفحة {toArabicDigits(pageNum)} من ٦٠٤</span>
                  <span>الجزء {toArabicDigits(ayahs[0]?.juz || 1)}</span>
                </div>
              )}

              {mode === 'juz' && (
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 18,
                    fontSize: '0.9rem',
                    color: 'var(--text-secondary)',
                    fontWeight: 700,
                  }}
                >
                  <span>الجزء {toArabicDigits(juzNum)} من ٣٠</span>
                  <span>{toArabicDigits(ayahs.length)} آية</span>
                </div>
              )}

              {groupedAyahs.map((group) => {
                const showSurahBanner = mode === 'surah' || group.items[0]?.ayah_number === 1;
                const showBismillah =
                  group.surahNumber !== 1 &&
                  group.surahNumber !== 9 &&
                  group.items[0]?.ayah_number === 1;

                return (
                  <div key={`${group.surahNumber}-${group.items[0]?.id}`} style={{ marginBottom: 28 }}>
                    {showSurahBanner && (
                      <div className="mushaf-ornate-header">
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: 10,
                          }}
                        >
                          <span className="badge badge-emerald">
                            {group.revelationType} • {toArabicDigits(currentSurah?.ayah_count || group.items.length)} آية
                          </span>
                          <h2 className="mushaf-surah-title">
                            {group.surahNameUthmani || `سورة ${group.surahNameAr}`}
                          </h2>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => playSurah(group.surahNumber, currentReciter?.id)}
                          >
                            <Play size={14} />
                            <span>استماع للسورة</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {showBismillah && (
                      <div className="bismillah-line">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>
                    )}

                    <div className="quran-uthmani-flow" style={{ fontSize: `${fontSize}px` }}>
                      {group.items.map((ayah, idx) => {
                        const prevAyah = idx > 0 ? group.items[idx - 1] : null;
                        const showPageBreak =
                          mode !== 'page' && prevAyah && prevAyah.page !== ayah.page;
                        const displayText = formatAyahDisplayText(
                          ayah.surah_number,
                          ayah.ayah_number,
                          ayah.text_uthmani
                        );
                        const isActive = activeAyahKey === ayah.ayah_key;
                        const fav = isFavorite(ayah.ayah_key);
                        return (
                          <React.Fragment key={ayah.id}>
                            {showPageBreak && (
                              <span
                                style={{
                                  display: 'inline-block',
                                  fontFamily: 'var(--font-ui)',
                                  fontSize: '0.78rem',
                                  fontWeight: 700,
                                  color: 'var(--gold-600)',
                                  background: 'var(--gold-100)',
                                  border: '1px solid var(--border-gold)',
                                  borderRadius: 999,
                                  padding: '1px 10px',
                                  marginInline: 8,
                                  verticalAlign: 'middle',
                                }}
                              >
                                صفحة {toArabicDigits(ayah.page)}
                              </span>
                            )}
                            <span
                              id={`ayah-${ayah.ayah_key}`}
                              className={`ayah-span ${isActive ? 'active-ayah' : ''}`}
                              onClick={() =>
                                setTafsirTarget({ surah: ayah.surah_number, ayah: ayah.ayah_number })
                              }
                              title="اضغط لعرض التفسير والاستماع للآية"
                            >
                              {displayText}
                              <span className="ayah-end-badge">
                                ﴿{toArabicDigits(ayah.ayah_number)}
                                {fav ? ' ★' : ''}﴾
                              </span>{' '}
                            </span>
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Prev / Next Footer */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: 28,
                  paddingTop: 18,
                  borderTop: '1px solid var(--border-subtle)',
                  flexWrap: 'wrap',
                  gap: 12,
                }}
              >
                <button type="button" className="btn btn-outline" onClick={handlePrev}>
                  <ChevronRight size={17} />
                  <span>
                    {mode === 'surah' ? 'السورة السابقة' : mode === 'page' ? 'الصفحة السابقة' : 'الجزء السابق'}
                  </span>
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  <BookOpen size={16} />
                  <span>
                    صفحة {toArabicDigits(ayahs[0]?.page || pageNum)} • الجزء{' '}
                    {toArabicDigits(ayahs[0]?.juz || juzNum)}
                  </span>
                </div>

                <button type="button" className="btn btn-primary" onClick={handleNext}>
                  <span>
                    {mode === 'surah' ? 'السورة التالية' : mode === 'page' ? 'الصفحة التالية' : 'الجزء التالي'}
                  </span>
                  <ChevronLeft size={17} />
                </button>
              </div>
            </>
          )}
        </div>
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

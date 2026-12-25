import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Play, ChevronRight, ChevronLeft, BookOpen, Globe } from 'lucide-react';
import { Ayah, Surah } from '../types';
import { apiFetch } from '../utils/api';
import { toArabicDigits } from '../utils/quranHelpers';
import { useAudio } from '../contexts/AudioContext';

interface TafsirBundle {
  ayah: Ayah;
  tafsirs: Record<string, { sourceId: string; name: string; content: string }>;
  translations: Array<{ sourceId: string; lang: string; label: string; content: string }>;
}

export function TafsirPage() {
  const { surahId, ayahId } = useParams();
  const navigate = useNavigate();

  const surahNum = Math.min(114, Math.max(1, Number(surahId) || 1));
  const ayahNum = Math.max(1, Number(ayahId) || 1);

  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [bundle, setBundle] = useState<TafsirBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedSource, setSelectedSource] = useState<'muyassar' | 'ibn_kathir' | 'sadi'>('muyassar');

  const { playSingleAyah } = useAudio();

  useEffect(() => {
    apiFetch<{ surahs: Surah[] }>('/api/surahs').then((r) => setSurahs(r.surahs)).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    document.title = `التفسير والترجمة - سورة ${surahNum} آية ${ayahNum} | نور القرآن`;
    apiFetch<TafsirBundle>(`/api/tafsir/${surahNum}/${ayahNum}`)
      .then(setBundle)
      .catch(() => setBundle(null))
      .finally(() => setLoading(false));
  }, [surahNum, ayahNum]);

  const currentSurah = surahs.find((s) => s.number === surahNum);
  const maxAyahs = currentSurah?.ayah_count || 7;

  return (
    <main className="page-section">
      <div className="container">
        <div className="section-header">
          <div>
            <h1 className="section-title">التفسير الموثوق وترجمة معاني القرآن</h1>
            <p className="section-subtitle">
              تفسير ابن كثير، وتفسير السعدي، والتفسير الميسر، مع ترجمة المعاني إلى عدة لغات عالمية
            </p>
          </div>
        </div>

        {/* Selector Bar */}
        <div
          className="card"
          style={{
            padding: 18,
            marginBottom: 22,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
            alignItems: 'center',
          }}
        >
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 4 }}>
              السورة
            </label>
            <select
              className="select"
              value={surahNum}
              onChange={(e) => navigate(`/tafsir/${e.target.value}/1`)}
            >
              {surahs.map((s) => (
                <option key={s.number} value={s.number}>
                  {toArabicDigits(s.number)}. سورة {s.name_ar}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, marginBottom: 4 }}>
              رقم الآية (١ – {toArabicDigits(maxAyahs)})
            </label>
            <select
              className="select"
              value={Math.min(ayahNum, maxAyahs)}
              onChange={(e) => navigate(`/tafsir/${surahNum}/${e.target.value}`)}
            >
              {Array.from({ length: maxAyahs }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  الآية {toArabicDigits(n)}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: 8, alignSelf: 'end' }}>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              disabled={ayahNum <= 1}
              onClick={() => navigate(`/tafsir/${surahNum}/${Math.max(1, ayahNum - 1)}`)}
            >
              <ChevronRight size={15} />
              <span>الآية السابقة</span>
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={ayahNum >= maxAyahs}
              onClick={() => navigate(`/tafsir/${surahNum}/${Math.min(maxAyahs, ayahNum + 1)}`)}
            >
              <span>الآية التالية</span>
              <ChevronLeft size={15} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="card" style={{ padding: 50, textAlign: 'center' }}>
            جارٍ جلب التفسير والترجمات...
          </div>
        ) : bundle ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
            {/* Ayah Card */}
            <div className="mushaf-shell" style={{ padding: 26 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
                <span className="badge badge-gold">
                  سورة {bundle.ayah.surah_name_ar} • الآية {toArabicDigits(bundle.ayah.ayah_number)} • صفحة{' '}
                  {toArabicDigits(bundle.ayah.page)}
                </span>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => playSingleAyah(surahNum, ayahNum)}
                >
                  <Play size={15} />
                  <span>استماع للآية</span>
                </button>
              </div>
              <p
                style={{
                  fontFamily: 'var(--font-quran)',
                  fontSize: '2rem',
                  lineHeight: 2.2,
                  textAlign: 'center',
                  margin: 0,
                }}
              >
                {bundle.ayah.text_uthmani}
              </p>
            </div>

            {/* Tafsir Tabs */}
            <div className="card" style={{ padding: 24 }}>
              <div className="tabs-bar">
                <button
                  type="button"
                  className={`tab-pill ${selectedSource === 'muyassar' ? 'active' : ''}`}
                  onClick={() => setSelectedSource('muyassar')}
                >
                  <BookOpen size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 5 }} />
                  التفسير الميسر
                </button>
                <button
                  type="button"
                  className={`tab-pill ${selectedSource === 'ibn_kathir' ? 'active' : ''}`}
                  onClick={() => setSelectedSource('ibn_kathir')}
                >
                  تفسير ابن كثير
                </button>
                <button
                  type="button"
                  className={`tab-pill ${selectedSource === 'sadi' ? 'active' : ''}`}
                  onClick={() => setSelectedSource('sadi')}
                >
                  تفسير السعدي
                </button>
              </div>

              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', marginTop: 0 }}>
                {bundle.tafsirs[selectedSource]?.name}
              </h2>
              <div style={{ fontSize: '1.08rem', lineHeight: 2, whiteSpace: 'pre-line', color: 'var(--text-primary)' }}>
                {bundle.tafsirs[selectedSource]?.content}
              </div>
            </div>

            {/* Multi-language Translations */}
            <div className="card" style={{ padding: 24 }}>
              <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.45rem', marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
                <Globe size={20} color="#c9a24d" />
                <span>ترجمة معاني الآية إلى اللغات العالمية</span>
              </h2>
              <div className="grid-2">
                {bundle.translations.map((tr) => (
                  <div
                    key={tr.sourceId}
                    style={{
                      padding: 16,
                      borderRadius: 12,
                      background: 'var(--bg-surface-alt)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--gold-600)', marginBottom: 6 }}>
                      {tr.label}
                    </div>
                    <div dir={tr.lang === 'ur' ? 'rtl' : 'ltr'} style={{ fontSize: '0.98rem', lineHeight: 1.7 }}>
                      {tr.content}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="card" style={{ padding: 30 }}>
            تعذر العثور على الآية المطلوبة.
          </div>
        )}
      </div>
    </main>
  );
}

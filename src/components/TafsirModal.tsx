import React, { useEffect, useState } from 'react';
import { X, Play, Bookmark, Copy, Check, BookOpen, Globe } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Ayah } from '../types';
import { apiFetch } from '../utils/api';
import { toArabicDigits } from '../utils/quranHelpers';
import { useAudio } from '../contexts/AudioContext';
import { useReading } from '../contexts/ReadingContext';

interface TafsirModalProps {
  surahNumber: number;
  ayahNumber: number;
  onClose: () => void;
}

interface TafsirResponse {
  ayah: Ayah;
  tafsirs: Record<string, { sourceId: string; name: string; content: string }>;
  translations: Array<{ sourceId: string; lang: string; label: string; content: string }>;
}

export function TafsirModal({ surahNumber, ayahNumber, onClose }: TafsirModalProps) {
  const { playSingleAyah } = useAudio();
  const { isFavorite, toggleFavorite, updateFavoriteNote, favorites } = useReading();
  const [data, setData] = useState<TafsirResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'muyassar' | 'ibn_kathir' | 'sadi' | 'translations'>('muyassar');
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const ayahKey = `${surahNumber}:${ayahNumber}`;
  const fav = isFavorite(ayahKey);

  useEffect(() => {
    setLoading(true);
    apiFetch<TafsirResponse>(`/api/tafsir/${surahNumber}/${ayahNumber}`)
      .then((res) => setData(res))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [surahNumber, ayahNumber]);

  useEffect(() => {
    const existing = favorites.find((f) => f.ayah_key === ayahKey);
    setNote(existing?.note || '');
  }, [favorites, ayahKey]);

  const handleCopy = () => {
    if (!data?.ayah) return;
    navigator.clipboard.writeText(`${data.ayah.text_uthmani} [سورة ${data.ayah.surah_name_ar}: ${ayahNumber}]`);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleSaveNote = async () => {
    await updateFavoriteNote(ayahKey, surahNumber, ayahNumber, note);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <span className="badge badge-gold">
              سورة {data?.ayah?.surah_name_ar || surahNumber} — الآية {toArabicDigits(ayahNumber)}
            </span>
          </div>
          <button type="button" className="icon-btn-surface" onClick={onClose} aria-label="إغلاق">
            <X size={18} />
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-secondary)' }}>
            جارٍ تحميل الآية والتفسير الموثوق...
          </div>
        ) : data ? (
          <>
            <div
              style={{
                background: 'var(--bg-surface-alt)',
                border: '1px solid var(--border-gold)',
                borderRadius: 14,
                padding: '18px 20px',
                marginBottom: 16,
              }}
            >
              <p
                style={{
                  fontFamily: 'var(--font-quran)',
                  fontSize: '1.65rem',
                  lineHeight: 2.1,
                  margin: 0,
                  textAlign: 'center',
                }}
              >
                {data.ayah.text_uthmani}
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => playSingleAyah(surahNumber, ayahNumber)}
                >
                  <Play size={14} />
                  <span>استماع للآية</span>
                </button>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => toggleFavorite(ayahKey, surahNumber, ayahNumber, note)}
                >
                  <Bookmark size={14} />
                  <span>{fav ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}</span>
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={handleCopy}>
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? 'تم النسخ' : 'نسخ الآية'}</span>
                </button>
                <Link to={`/tafsir/${surahNumber}/${ayahNumber}`} onClick={onClose} className="btn btn-outline btn-sm">
                  <BookOpen size={14} />
                  <span>صفحة التفسير الكاملة</span>
                </Link>
              </div>
            </div>

            <div className="tabs-bar">
              <button
                type="button"
                className={`tab-pill ${activeTab === 'muyassar' ? 'active' : ''}`}
                onClick={() => setActiveTab('muyassar')}
              >
                التفسير الميسر
              </button>
              <button
                type="button"
                className={`tab-pill ${activeTab === 'ibn_kathir' ? 'active' : ''}`}
                onClick={() => setActiveTab('ibn_kathir')}
              >
                تفسير ابن كثير
              </button>
              <button
                type="button"
                className={`tab-pill ${activeTab === 'sadi' ? 'active' : ''}`}
                onClick={() => setActiveTab('sadi')}
              >
                تفسير السعدي
              </button>
              <button
                type="button"
                className={`tab-pill ${activeTab === 'translations' ? 'active' : ''}`}
                onClick={() => setActiveTab('translations')}
              >
                <Globe size={14} style={{ marginInlineEnd: 4, verticalAlign: 'middle' }} />
                الترجمات
              </button>
            </div>

            {activeTab !== 'translations' ? (
              <div
                style={{
                  background: 'var(--bg-page)',
                  borderRadius: 12,
                  padding: 18,
                  border: '1px solid var(--border-subtle)',
                  lineHeight: 1.95,
                  fontSize: '1.02rem',
                  whiteSpace: 'pre-line',
                }}
              >
                {data.tafsirs[activeTab]?.content || 'لا يتوفر نص التفسير حالياً.'}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {data.translations.map((tr) => (
                  <div
                    key={tr.sourceId}
                    style={{
                      padding: 14,
                      borderRadius: 12,
                      background: 'var(--bg-page)',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--gold-600)', marginBottom: 4 }}>
                      {tr.label}
                    </div>
                    <div dir={tr.lang === 'ur' ? 'rtl' : 'ltr'} style={{ fontSize: '0.96rem', lineHeight: 1.65 }}>
                      {tr.content}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Personal Note */}
            <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>
              <label style={{ display: 'block', fontWeight: 700, marginBottom: 6, fontSize: '0.9rem' }}>
                ملاحظتك الشخصية على هذه الآية
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  className="input"
                  placeholder="أضف خاطرة أو فائدة تدبّرية..."
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <button type="button" className="btn btn-gold btn-sm" onClick={handleSaveNote}>
                  {savedNotice ? 'تم الحفظ ✓' : 'حفظ الملاحظة'}
                </button>
              </div>
            </div>
          </>
        ) : (
          <p>تعذر تحميل بيانات الآية.</p>
        )}
      </div>
    </div>
  );
}

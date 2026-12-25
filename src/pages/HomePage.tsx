import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Headphones,
  BookMarked,
  Sparkles,
  Play,
  ArrowLeft,
  Compass,
  Library,
} from 'lucide-react';
import { Article, Ayah, Reciter, Surah } from '../types';
import { apiFetch } from '../utils/api';
import { toArabicDigits } from '../utils/quranHelpers';
import { useReading } from '../contexts/ReadingContext';
import { useAudio } from '../contexts/AudioContext';
import { TafsirModal } from '../components/TafsirModal';

interface HomeData {
  settings: Record<string, string>;
  dailyAyah: Ayah | null;
  topReciters: Reciter[];
  featuredSurahs: Surah[];
  articles: Article[];
  stats: { surahs: number; ayahs: number; juz: number; reciters: number };
}

export function HomePage() {
  const [data, setData] = useState<HomeData | null>(null);
  const [tafsirTarget, setTafsirTarget] = useState<{ surah: number; ayah: number } | null>(null);
  const { progress } = useReading();
  const { playSurah, playSingleAyah } = useAudio();

  useEffect(() => {
    document.title = 'نور القرآن | المصحف الشريف، التلاوات، التفسير والأذكار';
    apiFetch<HomeData>('/api/home').then(setData).catch(() => {});
  }, []);

  const resumeUrl = `/mushaf/surah/${progress.surahNumber}?ayah=${progress.ayahNumber}`;

  return (
    <main className="page-section" style={{ paddingTop: 0 }}>
      <div className="container">
        {/* Announcement Banner */}
        {data?.settings?.announcement_banner && (
          <div
            style={{
              marginTop: 16,
              padding: '10px 18px',
              borderRadius: 12,
              background: 'var(--gold-100)',
              border: '1px solid var(--border-gold)',
              color: 'var(--text-primary)',
              fontSize: '0.9rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              textAlign: 'center',
            }}
          >
            <Sparkles size={16} color="#c9a24d" />
            <span>{data.settings.announcement_banner}</span>
          </div>
        )}

        {/* Hero Section */}
        <section className="hero-banner">
          <img
            src="/images/hero-mushaf.jpg"
            alt="المصحف الشريف في رحاب نور القرآن"
            className="hero-bg-image"
          />
          <div className="hero-overlay">
            <div>
              <span
                className="badge"
                style={{
                  background: 'rgba(212,175,55,0.2)',
                  color: '#ebd8a0',
                  border: '1px solid rgba(212,175,55,0.45)',
                  marginBottom: 14,
                }}
              >
                بالرسم العثماني الموثق • 114 سورة • 30 جزءاً
              </span>
              <h1 className="hero-heading">
                بوابة <span>نور القرآن</span> الكريم
              </h1>
              <p className="hero-desc">
                اقرأ كتاب الله بالرسم العثماني الصحيح، واستمع إلى تلاوات كبار القرّاء، وتدبّر معاني الآيات من أمهات كتب التفسير، وحافظ على وردك من الأذكار اليومية.
              </p>

              <div className="hero-actions">
                <Link to={resumeUrl} className="btn btn-gold" id="hero-resume-reading">
                  <BookOpen size={18} />
                  <span>
                    متابعة القراءة ({progress.surahNameAr || `سورة ${toArabicDigits(progress.surahNumber)}`} - آية{' '}
                    {toArabicDigits(progress.ayahNumber)})
                  </span>
                </Link>

                <Link
                  to="/mushaf"
                  className="btn"
                  id="hero-open-mushaf"
                  style={{
                    background: 'rgba(255,255,255,0.12)',
                    color: '#fff',
                    borderColor: 'rgba(255,255,255,0.28)',
                  }}
                >
                  <span>تصفح المصحف الشريف</span>
                  <ArrowLeft size={17} />
                </Link>
              </div>
            </div>

            {/* Daily Ayah Card */}
            <div className="daily-ayah-card" id="daily-ayah-card">
              <div className="daily-ayah-label">
                <span>✦ آية اليوم</span>
                {data?.dailyAyah && (
                  <span style={{ fontWeight: 500 }}>
                    سورة {data.dailyAyah.surah_name_ar} • الآية {toArabicDigits(data.dailyAyah.ayah_number)}
                  </span>
                )}
              </div>

              <p className="daily-ayah-text">
                {data?.dailyAyah?.text_uthmani ||
                  'لَا يُكَلِّفُ ٱللَّهُ نَفْسًا إِلَّا وُسْعَهَا ۚ لَهَا مَا كَسَبَتْ وَعَلَيْهَا مَا ٱكْتَسَبَتْ'}
              </p>

              <div className="daily-ayah-footer">
                <span>
                  الجزء {toArabicDigits(data?.dailyAyah?.juz || 3)} • صفحة{' '}
                  {toArabicDigits(data?.dailyAyah?.page || 49)}
                </span>
                {data?.dailyAyah && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-gold btn-sm"
                      onClick={() =>
                        playSingleAyah(data.dailyAyah!.surah_number, data.dailyAyah!.ayah_number)
                      }
                    >
                      <Play size={14} />
                      <span>استماع</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{
                        background: 'rgba(255,255,255,0.12)',
                        color: '#fff',
                        borderColor: 'rgba(255,255,255,0.22)',
                      }}
                      onClick={() =>
                        setTafsirTarget({
                          surah: data.dailyAyah!.surah_number,
                          ayah: data.dailyAyah!.ayah_number,
                        })
                      }
                    >
                      <span>التفسير</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Quick Access Buttons */}
        <section className="quick-grid" aria-label="الوصول السريع">
          <Link to="/mushaf" className="card card-interactive quick-card" id="quick-mushaf">
            <div className="quick-icon">
              <BookOpen size={24} />
            </div>
            <div>
              <strong style={{ display: 'block', fontSize: '1.05rem' }}>القرآن الكريم</strong>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                ١١٤ سورة بالرسم العثماني
              </span>
            </div>
          </Link>

          <Link to="/reciters" className="card card-interactive quick-card" id="quick-reciters">
            <div className="quick-icon">
              <Headphones size={24} />
            </div>
            <div>
              <strong style={{ display: 'block', fontSize: '1.05rem' }}>مكتبة القرّاء</strong>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                تلاوات خاشعة لأشهر المشايخ
              </span>
            </div>
          </Link>

          <Link to="/tafsir" className="card card-interactive quick-card" id="quick-tafsir">
            <div className="quick-icon">
              <BookMarked size={24} />
            </div>
            <div>
              <strong style={{ display: 'block', fontSize: '1.05rem' }}>التفسير والترجمة</strong>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                ابن كثير، السعدي، والميسر
              </span>
            </div>
          </Link>

          <Link to="/adhkar" className="card card-interactive quick-card" id="quick-adhkar">
            <div className="quick-icon">
              <Sparkles size={24} />
            </div>
            <div>
              <strong style={{ display: 'block', fontSize: '1.05rem' }}>الأذكار والتسبيح</strong>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                أذكار المسلم والمسبحة الرقمية
              </span>
            </div>
          </Link>
        </section>

        {/* Most Listened Reciters */}
        <section className="page-section">
          <div className="section-header">
            <div>
              <h2 className="section-title">أكثر القرّاء استماعاً</h2>
              <p className="section-subtitle">
                استمع إلى تلاوات عذبة وموثوقة مع ميزة التشغيل المستمر في الخلفية
              </p>
            </div>
            <Link to="/reciters" className="btn btn-outline btn-sm">
              <span>عرض جميع القرّاء</span>
              <ArrowLeft size={15} />
            </Link>
          </div>

          <div className="grid-3">
            {(data?.topReciters || []).map((reciter) => (
              <div key={reciter.id} className="card card-interactive" style={{ padding: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
                  <div
                    style={{
                      width: 64,
                      height: 64,
                      borderRadius: '50%',
                      overflow: 'hidden',
                      border: '2px solid var(--gold-500)',
                      flexShrink: 0,
                      position: 'relative',
                    }}
                  >
                    <img
                      src={reciter.image_url || '/images/emblem-medallion.jpg'}
                      alt={reciter.name_ar}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <h3 style={{ margin: '0 0 3px', fontSize: '1.06rem' }}>{reciter.name_ar}</h3>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      {reciter.title_ar}
                    </div>
                    <span className="badge badge-gold" style={{ marginTop: 6 }}>
                      {reciter.riwayah}
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => playSurah(1, reciter.id)}
                  >
                    <Play size={14} />
                    <span>تشغيل التلاوة</span>
                  </button>
                  <Link to={`/reciters/${reciter.slug}`} className="btn btn-outline btn-sm">
                    <span>صفحة القارئ</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Organized Surahs & Juz */}
        <section className="page-section" style={{ paddingTop: 10 }}>
          <div className="section-header">
            <div>
              <h2 className="section-title">سور مختارة والأجزاء القرآنية</h2>
              <p className="section-subtitle">
                انتقل مباشرة إلى السور المباركة أو تصفح الأجزاء الثلاثين كاملة
              </p>
            </div>
            <Link to="/index" className="btn btn-outline btn-sm">
              <Compass size={15} />
              <span>فهرس السور والأجزاء والأحزاب</span>
            </Link>
          </div>

          <div className="grid-4" style={{ marginBottom: 26 }}>
            {(data?.featuredSurahs || []).map((surah) => (
              <Link
                key={surah.number}
                to={`/mushaf/surah/${surah.number}`}
                className="card card-interactive surah-card"
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div className="surah-num-star">
                    <span>{toArabicDigits(surah.number)}</span>
                  </div>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1rem' }}>سورة {surah.name_ar}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      {surah.revelation_type} • {toArabicDigits(surah.ayah_count)} آية
                    </div>
                  </div>
                </div>
                <span className="badge badge-emerald">ص {toArabicDigits(surah.start_page)}</span>
              </Link>
            ))}
          </div>

          {/* 30 Juz strip */}
          <div className="card" style={{ padding: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Library size={18} color="#c9a24d" />
                <strong>أجزاء القرآن الكريم (٣٠ جزءاً)</strong>
              </div>
              <Link to="/index?tab=juz" style={{ fontSize: '0.86rem', color: 'var(--gold-600)', fontWeight: 700 }}>
                عرض تفاصيل الأجزاء ←
              </Link>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {Array.from({ length: 30 }, (_, i) => i + 1).map((j) => (
                <Link
                  key={j}
                  to={`/mushaf/juz/${j}`}
                  className="tab-pill"
                  style={{ padding: '6px 12px', fontSize: '0.84rem' }}
                >
                  الجزء {toArabicDigits(j)}
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Featured Articles */}
        {data?.articles && data.articles.length > 0 && (
          <section className="page-section" style={{ paddingTop: 10 }}>
            <div className="section-header">
              <div>
                <h2 className="section-title">تأملات ومقالات قرآنية</h2>
                <p className="section-subtitle">إضاءات إيمانية وعلمية في تدبر القرآن الكريم</p>
              </div>
              <Link to="/articles" className="btn btn-outline btn-sm">
                <span>جميع المقالات</span>
              </Link>
            </div>
            <div className="grid-3">
              {data.articles.map((art) => (
                <Link key={art.id} to={`/articles/${art.slug}`} className="card card-interactive" style={{ padding: 22 }}>
                  <span className="badge badge-gold" style={{ marginBottom: 10 }}>
                    {art.category}
                  </span>
                  <h3 style={{ margin: '0 0 8px', fontSize: '1.12rem', lineHeight: 1.5 }}>{art.title}</h3>
                  <p style={{ margin: '0 0 14px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                    {art.excerpt}
                  </p>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {art.author} • {toArabicDigits(art.read_minutes)} دقائق قراءة
                  </div>
                </Link>
              ))}
            </div>
          </section>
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

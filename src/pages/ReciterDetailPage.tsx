import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Play, Download, BookOpen, Headphones, Search } from 'lucide-react';
import { Reciter, Surah } from '../types';
import { apiFetch } from '../utils/api';
import { toArabicDigits } from '../utils/quranHelpers';
import { useAudio } from '../contexts/AudioContext';

export function ReciterDetailPage() {
  const { id } = useParams();
  const [reciter, setReciter] = useState<Reciter | null>(null);
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const { playSurah, currentReciter, currentSurahNumber, isPlaying } = useAudio();

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    apiFetch<{ reciter: Reciter; surahs: Surah[] }>(`/api/reciters/${encodeURIComponent(id)}`)
      .then((res) => {
        setReciter(res.reciter);
        setSurahs(res.surahs);
        document.title = `${res.reciter.name_ar} | تلاوات القرآن الكريم - نور القرآن`;
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <main className="page-section">
        <div className="container" style={{ textAlign: 'center', padding: 60 }}>
          جارٍ تحميل صفحة القارئ...
        </div>
      </main>
    );
  }

  if (!reciter) {
    return (
      <main className="page-section">
        <div className="container card" style={{ padding: 40, textAlign: 'center' }}>
          القارئ غير موجود. <Link to="/reciters">العودة إلى مكتبة القراء</Link>
        </div>
      </main>
    );
  }

  const baseServer = reciter.server_url.endsWith('/') ? reciter.server_url : `${reciter.server_url}/`;
  const filteredSurahs = surahs.filter(
    (s) => s.name_ar.includes(search.trim()) || String(s.number) === search.trim()
  );

  return (
    <main className="page-section">
      <div className="container">
        {/* Reciter Profile Banner */}
        <div className="hero-banner" style={{ marginTop: 0, marginBottom: 24 }}>
          <div className="hero-overlay" style={{ gridTemplateColumns: 'auto 1fr', padding: '34px 30px' }}>
            <div
              style={{
                width: 120,
                height: 120,
                borderRadius: '50%',
                overflow: 'hidden',
                border: '3px solid #d4af37',
                background: '#062119',
              }}
            >
              <img
                src={reciter.image_url || '/images/emblem-medallion.jpg'}
                alt={reciter.name_ar}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>

            <div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                <span className="badge badge-gold">{reciter.riwayah}</span>
                {reciter.country && (
                  <span className="badge" style={{ background: 'rgba(255,255,255,0.14)', color: '#fff' }}>
                    {reciter.country}
                  </span>
                )}
              </div>
              <h1 style={{ margin: '0 0 6px', fontFamily: 'var(--font-display)', fontSize: '2.2rem', color: '#fff' }}>
                {reciter.name_ar}
              </h1>
              <div style={{ color: '#ebd8a0', marginBottom: 10, fontSize: '0.96rem' }}>
                {reciter.title_ar} • {toArabicDigits(reciter.listen_count)} استماع
              </div>
              <p style={{ margin: '0 0 16px', color: 'rgba(255,255,255,0.88)', maxWidth: 740 }}>
                {reciter.bio_ar}
              </p>
              <button
                type="button"
                className="btn btn-gold"
                onClick={() => playSurah(1, reciter.id)}
              >
                <Headphones size={18} />
                <span>بدء الاستماع من سورة الفاتحة</span>
              </button>
            </div>
          </div>
        </div>

        {/* Search Surahs for Reciter */}
        <div className="section-header">
          <div>
            <h2 className="section-title">السور المتوفرة بصوت {reciter.name_ar}</h2>
            <p className="section-subtitle">١١٤ سورة كاملة بجودة عالية للتشغيل المباشر أو التحميل</p>
          </div>
          <div style={{ position: 'relative', minWidth: 250 }}>
            <input
              type="search"
              className="input"
              placeholder="ابحث عن سورة..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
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

        <div className="grid-3">
          {filteredSurahs.map((s) => {
            const mp3Url = s.audio_override_url || `${baseServer}${String(s.number).padStart(3, '0')}.mp3`;
            const isActive = currentReciter?.id === reciter.id && currentSurahNumber === s.number && isPlaying;
            return (
              <div key={s.number} className="card surah-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div className="surah-num-star">
                    <span>{toArabicDigits(s.number)}</span>
                  </div>
                  <div>
                    <div style={{ fontWeight: 700 }}>سورة {s.name_ar}</div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      {s.revelation_type} • {toArabicDigits(s.ayah_count)} آية
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${isActive ? 'btn-gold' : 'btn-primary'}`}
                    onClick={() => playSurah(s.number, reciter.id)}
                    title={`تشغيل سورة ${s.name_ar}`}
                  >
                    <Play size={14} />
                    <span>{isActive ? 'يُتلى' : 'تشغيل'}</span>
                  </button>
                  <Link
                    to={`/mushaf/surah/${s.number}`}
                    className="icon-btn-surface"
                    title="قراءة في المصحف"
                    style={{ width: 34, height: 34 }}
                  >
                    <BookOpen size={15} />
                  </Link>
                  <a
                    href={mp3Url}
                    target="_blank"
                    rel="noreferrer"
                    download
                    className="icon-btn-surface"
                    title="تحميل MP3"
                    style={{ width: 34, height: 34 }}
                  >
                    <Download size={15} />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}

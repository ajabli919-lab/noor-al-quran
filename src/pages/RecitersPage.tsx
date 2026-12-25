import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Play, Headphones, Search, ArrowLeft } from 'lucide-react';
import { Reciter } from '../types';
import { apiFetch } from '../utils/api';
import { toArabicDigits } from '../utils/quranHelpers';
import { useAudio } from '../contexts/AudioContext';

export function RecitersPage() {
  const [reciters, setReciters] = useState<Reciter[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const { playSurah, currentReciter, isPlaying } = useAudio();

  useEffect(() => {
    document.title = 'مكتبة القرّاء والتلاوات | نور القرآن';
    apiFetch<{ reciters: Reciter[] }>('/api/reciters')
      .then((res) => setReciters(res.reciters))
      .finally(() => setLoading(false));
  }, []);

  const filtered = reciters.filter(
    (r) =>
      r.name_ar.includes(search.trim()) ||
      r.name_en.toLowerCase().includes(search.trim().toLowerCase()) ||
      r.country.includes(search.trim())
  );

  return (
    <main className="page-section">
      <div className="container">
        <div className="section-header">
          <div>
            <h1 className="section-title">مكتبة قرّاء القرآن الكريم</h1>
            <p className="section-subtitle">
              تلاوات كاملة للقرآن الكريم (١١٤ سورة) بأصوات نخبة من كبار القراء مع التشغيل المتزامن وفي الخلفية
            </p>
          </div>
          <div style={{ minWidth: 260 }}>
            <div style={{ position: 'relative' }}>
              <input
                type="search"
                className="input"
                placeholder="ابحث باسم القارئ..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ paddingInlineStart: 36 }}
              />
              <Search
                size={16}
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
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 50 }}>جارٍ تحميل مكتبة القرّاء...</div>
        ) : (
          <div className="grid-3">
            {filtered.map((r) => {
              const active = currentReciter?.id === r.id && isPlaying;
              return (
                <article key={r.id} className="card card-interactive" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                    <div
                      style={{
                        width: 72,
                        height: 72,
                        borderRadius: '50%',
                        overflow: 'hidden',
                        border: '2.5px solid var(--gold-500)',
                        flexShrink: 0,
                        background: 'var(--emerald-900)',
                      }}
                    >
                      <img
                        src={r.image_url || '/images/emblem-medallion.jpg'}
                        alt={r.name_ar}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <h2 style={{ margin: '0 0 4px', fontSize: '1.15rem', fontFamily: 'var(--font-display)' }}>
                        {r.name_ar}
                      </h2>
                      <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{r.title_ar}</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                        <span className="badge badge-gold">{r.riwayah}</span>
                        {r.quran_com_id && <span className="badge badge-emerald">تزامن آيات</span>}
                      </div>
                    </div>
                  </div>

                  <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.65 }}>
                    {r.bio_ar.slice(0, 125)}...
                  </p>

                  <div
                    style={{
                      marginTop: 'auto',
                      paddingTop: 12,
                      borderTop: '1px solid var(--border-subtle)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => playSurah(1, r.id)}
                    >
                      {active ? <Headphones size={15} /> : <Play size={15} />}
                      <span>{active ? 'قيد التشغيل' : 'تشغيل الفاتحة'}</span>
                    </button>

                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {toArabicDigits(r.listen_count)} استماع
                    </span>

                    <Link to={`/reciters/${r.slug}`} className="btn btn-outline btn-sm">
                      <span>السور</span>
                      <ArrowLeft size={14} />
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}

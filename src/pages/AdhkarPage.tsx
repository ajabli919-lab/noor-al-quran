import React, { useEffect, useState } from 'react';
import { RotateCcw, Sparkles, CheckCircle2 } from 'lucide-react';
import { Dhikr } from '../types';
import { apiFetch } from '../utils/api';
import { toArabicDigits } from '../utils/quranHelpers';

const CATEGORIES = [
  { id: 'all', label: 'جميع الأذكار' },
  { id: 'morning', label: 'أذكار الصباح' },
  { id: 'evening', label: 'أذكار المساء' },
  { id: 'prayer', label: 'أذكار الصلاة' },
  { id: 'sleep', label: 'أذكار النوم والاستيقاظ' },
  { id: 'duas', label: 'أدعية قرآنية ونبوية' },
];

const TASBIH_PHRASES = [
  'سبحان الله',
  'الحمد لله',
  'الله أكبر',
  'لا إله إلا الله',
  'سبحان الله وبحمده، سبحان الله العظيم',
  'أستغفر الله العظيم وأتوب إليه',
  'اللهم صلِّ وسلم على نبينا محمد',
];

export function AdhkarPage() {
  const [adhkar, setAdhkar] = useState<Dhikr[]>([]);
  const [category, setCategory] = useState('all');
  const [counts, setCounts] = useState<Record<number, number>>({});

  // Electronic Tasbih state
  const [tasbihPhrase, setTasbihPhrase] = useState(TASBIH_PHRASES[0]);
  const [tasbihTarget, setTasbihTarget] = useState<number>(33);
  const [tasbihCount, setTasbihCount] = useState<number>(() => {
    return Number(localStorage.getItem('noor_tasbih_count')) || 0;
  });
  const [totalTasbih, setTotalTasbih] = useState<number>(() => {
    return Number(localStorage.getItem('noor_tasbih_total')) || 0;
  });

  useEffect(() => {
    document.title = 'الأذكار والأدعية والمسبحة الإلكترونية | نور القرآن';
    apiFetch<{ adhkar: Dhikr[] }>('/api/adhkar')
      .then((res) => setAdhkar(res.adhkar))
      .catch(() => {});
  }, []);

  useEffect(() => {
    localStorage.setItem('noor_tasbih_count', String(tasbihCount));
    localStorage.setItem('noor_tasbih_total', String(totalTasbih));
  }, [tasbihCount, totalTasbih]);

  const handleDhikrTap = (d: Dhikr) => {
    setCounts((prev) => {
      const current = prev[d.id] || 0;
      if (current >= d.repeat_count) return prev;
      if ('vibrate' in navigator) navigator.vibrate(15);
      return { ...prev, [d.id]: current + 1 };
    });
  };

  const handleTasbihTap = () => {
    if ('vibrate' in navigator) navigator.vibrate(20);
    setTotalTasbih((t) => t + 1);
    setTasbihCount((c) => {
      if (tasbihTarget > 0 && c + 1 >= tasbihTarget) {
        if ('vibrate' in navigator) navigator.vibrate([40, 40, 60]);
        return tasbihTarget;
      }
      return c + 1;
    });
  };

  const filtered = category === 'all' ? adhkar : adhkar.filter((d) => d.category === category);

  return (
    <main className="page-section">
      <div className="container">
        <div className="section-header">
          <div>
            <h1 className="section-title">الأذكار والأدعية والمسبحة الإلكترونية</h1>
            <p className="section-subtitle">
              حصن المسلم اليومي من الكتاب والسنة مع عدّاد تفاعلي ومسبحة إلكترونية
            </p>
          </div>
        </div>

        {/* Electronic Tasbih Counter */}
        <section className="card" style={{ padding: 28, marginBottom: 28, textAlign: 'center' }} id="tasbih-section">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 14 }}>
            <Sparkles size={20} color="#c9a24d" />
            <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.65rem' }}>
              المسبحة الإلكترونية
            </h2>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: 10,
              marginBottom: 22,
              maxWidth: 680,
              marginInline: 'auto',
            }}
          >
            <select
              className="select"
              style={{ maxWidth: 320 }}
              value={tasbihPhrase}
              onChange={(e) => {
                setTasbihPhrase(e.target.value);
                setTasbihCount(0);
              }}
              aria-label="اختيار الذكر"
            >
              {TASBIH_PHRASES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              className="select"
              style={{ maxWidth: 160 }}
              value={tasbihTarget}
              onChange={(e) => {
                setTasbihTarget(Number(e.target.value));
                setTasbihCount(0);
              }}
              aria-label="الهدف"
            >
              <option value={33}>الهدف: ٣٣</option>
              <option value={99}>الهدف: ٩٩</option>
              <option value={100}>الهدف: ١٠٠</option>
              <option value={0}>مفتوح (بلا حد)</option>
            </select>

            <button
              type="button"
              id="tasbih-reset-btn"
              className="btn btn-outline btn-sm"
              onClick={() => setTasbihCount(0)}
            >
              <RotateCcw size={15} />
              <span>تصفير الدورة</span>
            </button>
          </div>

          <button
            type="button"
            id="tasbih-tap-btn"
            className="tasbih-circle"
            onClick={handleTasbihTap}
          >
            <span style={{ fontSize: '3.2rem', fontWeight: 800, lineHeight: 1 }}>
              {toArabicDigits(tasbihCount)}
            </span>
            <span style={{ fontSize: '0.9rem', color: '#ebd8a0', marginTop: 6 }}>
              {tasbihTarget > 0 ? `من ${toArabicDigits(tasbihTarget)}` : 'اضغط للتسبيح'}
            </span>
          </button>

          <p style={{ margin: '14px 0 6px', fontFamily: 'var(--font-display)', fontSize: '1.35rem', color: 'var(--emerald-800)' }}>
            {tasbihPhrase}
          </p>
          <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            مجموع تسبيحاتك المحفوظة: {toArabicDigits(totalTasbih)} تسبيحة
          </span>
        </section>

        {/* Adhkar Categories */}
        <div className="tabs-bar">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`tab-pill ${category === cat.id ? 'active' : ''}`}
              onClick={() => setCategory(cat.id)}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Adhkar Cards */}
        <div className="grid-2">
          {filtered.map((d) => {
            const doneCount = counts[d.id] || 0;
            const completed = doneCount >= d.repeat_count;
            return (
              <article key={d.id} className="card" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="badge badge-gold">{d.category_label}</span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{d.reference}</span>
                </div>

                <h3 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.3rem' }}>{d.title}</h3>

                <p
                  style={{
                    margin: 0,
                    fontFamily: 'var(--font-display)',
                    fontSize: '1.25rem',
                    lineHeight: 2,
                    background: 'var(--bg-surface-alt)',
                    padding: '14px 16px',
                    borderRadius: 12,
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  {d.text_ar}
                </p>

                {d.fadl && (
                  <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                    <strong>الفضل:</strong> {d.fadl}
                  </div>
                )}

                <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${completed ? 'btn-gold' : 'btn-primary'}`}
                    onClick={() => handleDhikrTap(d)}
                  >
                    {completed && <CheckCircle2 size={15} />}
                    <span>
                      {completed
                        ? `تمت القراءة (${toArabicDigits(d.repeat_count)})`
                        : `التكرار: ${toArabicDigits(doneCount)} / ${toArabicDigits(d.repeat_count)}`}
                    </span>
                  </button>

                  {doneCount > 0 && (
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => setCounts((p) => ({ ...p, [d.id]: 0 }))}
                    >
                      <RotateCcw size={14} />
                      <span>إعادة</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </main>
  );
}

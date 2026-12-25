import React, { useEffect, useState, useCallback } from 'react';
import {
  Shield,
  Users,
  Headphones,
  BookOpen,
  Sparkles,
  FileText,
  Settings,
  Plus,
  Trash2,
  Save,
  BookMarked,
  Edit3,
} from 'lucide-react';
import { Article, Dhikr, Reciter, Surah } from '../types';
import { apiFetch } from '../utils/api';
import { toArabicDigits } from '../utils/quranHelpers';
import { useAuth } from '../contexts/AuthContext';

type AdminTab = 'overview' | 'reciters' | 'surahs' | 'adhkar' | 'articles' | 'tafsir' | 'settings';

export function AdminDashboardPage() {
  const { user, isAdmin, login } = useAuth();
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginErr, setLoginErr] = useState('');

  const [tab, setTab] = useState<AdminTab>('overview');
  const [stats, setStats] = useState<Record<string, number>>({});
  const [reciters, setReciters] = useState<Reciter[]>([]);
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [adhkar, setAdhkar] = useState<Dhikr[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [toast, setToast] = useState('');

  const [editingReciterId, setEditingReciterId] = useState<number | null>(null);
  const [editingDhikrId, setEditingDhikrId] = useState<number | null>(null);
  const [editingArticleId, setEditingArticleId] = useState<number | null>(null);

  // Forms state
  const [newReciter, setNewReciter] = useState({
    name_ar: '',
    name_en: '',
    title_ar: 'قارئ القرآن الكريم',
    riwayah: 'حفص عن عاصم - مرتل',
    country: '',
    bio_ar: '',
    image_url: '/images/emblem-medallion.jpg',
    server_url: '',
    everyayah_folder: '',
  });

  const [newDhikr, setNewDhikr] = useState({
    category: 'morning',
    category_label: 'أذكار الصباح',
    title: '',
    text_ar: '',
    fadl: '',
    reference: '',
    repeat_count: 1,
  });

  const [newArticle, setNewArticle] = useState({
    title: '',
    excerpt: '',
    content: '',
    category: 'تأملات قرآنية',
    author: 'إدارة نور القرآن',
    read_minutes: 4,
  });

  const [surahOverrideInputs, setSurahOverrideInputs] = useState<Record<number, string>>({});

  // Tafsir Editor
  const [tafsirAyahKey, setTafsirAyahKey] = useState('1:1');
  const [tafsirSourceId, setTafsirSourceId] = useState('muyassar');
  const [tafsirContent, setTafsirContent] = useState('');

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const loadAdminData = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const [stRes, rRes, sRes, aRes, artRes, setRes] = await Promise.all([
        apiFetch<{ stats: Record<string, number> }>('/api/admin/stats'),
        apiFetch<{ reciters: Reciter[] }>('/api/admin/reciters'),
        apiFetch<{ surahs: Surah[] }>('/api/surahs'),
        apiFetch<{ adhkar: Dhikr[] }>('/api/admin/adhkar'),
        apiFetch<{ articles: Article[] }>('/api/admin/articles'),
        apiFetch<{ settings: Array<{ key: string; value: string }> }>('/api/admin/settings'),
      ]);
      setStats(stRes.stats);
      setReciters(rRes.reciters);
      setSurahs(sRes.surahs);
      setAdhkar(aRes.adhkar);
      setArticles(artRes.articles);
      const map: Record<string, string> = {};
      for (const s of setRes.settings) map[s.key] = s.value;
      setSettings(map);

      const ovMap: Record<number, string> = {};
      for (const s of sRes.surahs) ovMap[s.number] = s.audio_override_url || '';
      setSurahOverrideInputs(ovMap);
    } catch {
      // ignore
    }
  }, [isAdmin]);

  useEffect(() => {
    document.title = 'لوحة تحكم الإدارة | نور القرآن';
    loadAdminData();
  }, [loadAdminData]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErr('');
    try {
      const logged = await login(loginEmail, loginPass);
      if (logged.role !== 'admin') {
        setLoginErr('هذا الحساب لا يملك صلاحيات الإدارة.');
      }
    } catch (err) {
      setLoginErr(err instanceof Error ? err.message : 'فشل تسجيل الدخول');
    }
  };

  if (!user || !isAdmin) {
    return (
      <main className="page-section">
        <div className="container" style={{ maxWidth: 480 }}>
          <div className="card" style={{ padding: 30 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <Shield size={24} color="#c9a24d" />
              <h1 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.75rem' }}>
                بوابة إدارة نور القرآن
              </h1>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem', marginBottom: 18 }}>
              هذه المنطقة محمية ومخصصة لمدير المنصة فقط لإدارة القرّاء، التلاوات، الأذكار، المقالات، التفاسير، وإعدادات الموقع.
            </p>
            <form onSubmit={handleAdminLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input
                type="email"
                className="input"
                placeholder="البريد الإلكتروني للإدارة"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
                dir="ltr"
              />
              <input
                type="password"
                className="input"
                placeholder="كلمة المرور"
                value={loginPass}
                onChange={(e) => setLoginPass(e.target.value)}
                required
                dir="ltr"
              />
              {loginErr && (
                <div style={{ color: '#b91c1c', fontSize: '0.88rem', fontWeight: 700 }}>{loginErr}</div>
              )}
              <button type="submit" className="btn btn-primary" id="admin-login-submit">
                دخول إلى لوحة الإدارة
              </button>
            </form>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="page-section">
      <div className="container">
        <div className="section-header">
          <div>
            <h1 className="section-title">لوحة تحكم الإدارة</h1>
            <p className="section-subtitle">إدارة شاملة لمحتوى وبيانات وإعدادات منصة نور القرآن</p>
          </div>
          {toast && <span className="badge badge-gold">{toast}</span>}
        </div>

        {/* Admin Tabs */}
        <div className="tabs-bar">
          <button type="button" className={`tab-pill ${tab === 'overview' ? 'active' : ''}`} onClick={() => setTab('overview')}>
            <Users size={14} style={{ marginInlineEnd: 5 }} /> الإحصائيات
          </button>
          <button type="button" className={`tab-pill ${tab === 'reciters' ? 'active' : ''}`} onClick={() => setTab('reciters')}>
            <Headphones size={14} style={{ marginInlineEnd: 5 }} /> القرّاء
          </button>
          <button type="button" className={`tab-pill ${tab === 'surahs' ? 'active' : ''}`} onClick={() => setTab('surahs')}>
            <BookOpen size={14} style={{ marginInlineEnd: 5 }} /> السور والصوتيات
          </button>
          <button type="button" className={`tab-pill ${tab === 'adhkar' ? 'active' : ''}`} onClick={() => setTab('adhkar')}>
            <Sparkles size={14} style={{ marginInlineEnd: 5 }} /> الأذكار
          </button>
          <button type="button" className={`tab-pill ${tab === 'articles' ? 'active' : ''}`} onClick={() => setTab('articles')}>
            <FileText size={14} style={{ marginInlineEnd: 5 }} /> المقالات
          </button>
          <button type="button" className={`tab-pill ${tab === 'tafsir' ? 'active' : ''}`} onClick={() => setTab('tafsir')}>
            <BookMarked size={14} style={{ marginInlineEnd: 5 }} /> الآيات والتفاسير
          </button>
          <button type="button" className={`tab-pill ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}>
            <Settings size={14} style={{ marginInlineEnd: 5 }} /> إعدادات الموقع
          </button>
        </div>

        {/* Overview Tab */}
        {tab === 'overview' && (
          <div className="grid-3">
            {[
              { label: 'إجمالي المستخدمين', val: stats.usersCount || 0 },
              { label: 'القرّاء المسجلون', val: stats.recitersCount || 0 },
              { label: 'الأذكار والأدعية', val: stats.adhkarCount || 0 },
              { label: 'المقالات المنشورة', val: stats.articlesCount || 0 },
              { label: 'الآيات المحفوظة بالمفضلة', val: stats.favoritesCount || 0 },
              { label: 'سجلات التفسير المخزنة', val: stats.tafsirCount || 0 },
            ].map((item) => (
              <div key={item.label} className="card" style={{ padding: 24 }}>
                <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: 6 }}>
                  {item.label}
                </div>
                <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--gold-600)' }}>
                  {toArabicDigits(item.val)}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Reciters Management */}
        {tab === 'reciters' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <form
              className="card"
              style={{ padding: 22, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (editingReciterId) {
                  await apiFetch(`/api/admin/reciters/${editingReciterId}`, {
                    method: 'PUT',
                    body: JSON.stringify(newReciter),
                  });
                  notify('تم تحديث بيانات القارئ بنجاح ✓');
                  setEditingReciterId(null);
                } else {
                  await apiFetch('/api/admin/reciters', { method: 'POST', body: JSON.stringify(newReciter) });
                  notify('تمت إضافة القارئ بنجاح ✓');
                }
                setNewReciter({
                  name_ar: '', name_en: '', title_ar: 'قارئ القرآن الكريم',
                  riwayah: 'حفص عن عاصم - مرتل', country: '', bio_ar: '',
                  image_url: '/images/emblem-medallion.jpg', server_url: '', everyayah_folder: '',
                });
                loadAdminData();
              }}
            >
              <h3 style={{ gridColumn: '1 / -1', margin: 0 }}>
                {editingReciterId ? 'تعديل بيانات القارئ' : 'إضافة قارئ جديد'}
              </h3>
              <input className="input" placeholder="الاسم بالعربية" value={newReciter.name_ar} onChange={(e) => setNewReciter({ ...newReciter, name_ar: e.target.value })} required />
              <input className="input" placeholder="الاسم بالإنجليزية" value={newReciter.name_en} onChange={(e) => setNewReciter({ ...newReciter, name_en: e.target.value })} required dir="ltr" />
              <input className="input" placeholder="الصفة / اللقب" value={newReciter.title_ar} onChange={(e) => setNewReciter({ ...newReciter, title_ar: e.target.value })} />
              <input className="input" placeholder="الرواية" value={newReciter.riwayah} onChange={(e) => setNewReciter({ ...newReciter, riwayah: e.target.value })} />
              <input className="input" placeholder="الدولة" value={newReciter.country} onChange={(e) => setNewReciter({ ...newReciter, country: e.target.value })} />
              <input className="input" placeholder="رابط الصورة (اختياري)" value={newReciter.image_url} onChange={(e) => setNewReciter({ ...newReciter, image_url: e.target.value })} dir="ltr" />
              <input className="input" placeholder="رابط خادم السور MP3 (https://.../)" value={newReciter.server_url} onChange={(e) => setNewReciter({ ...newReciter, server_url: e.target.value })} required dir="ltr" />
              <input className="input" placeholder="مجلد EveryAyah (اختياري)" value={newReciter.everyayah_folder} onChange={(e) => setNewReciter({ ...newReciter, everyayah_folder: e.target.value })} dir="ltr" />
              <input className="input" style={{ gridColumn: '1 / -1' }} placeholder="نبذة تعريفية عن القارئ" value={newReciter.bio_ar} onChange={(e) => setNewReciter({ ...newReciter, bio_ar: e.target.value })} />
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-primary">
                  {editingReciterId ? <Save size={16} /> : <Plus size={16} />}
                  <span>{editingReciterId ? 'حفظ التعديلات' : 'إضافة القارئ'}</span>
                </button>
                {editingReciterId && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => {
                      setEditingReciterId(null);
                      setNewReciter({
                        name_ar: '', name_en: '', title_ar: 'قارئ القرآن الكريم',
                        riwayah: 'حفص عن عاصم - مرتل', country: '', bio_ar: '',
                        image_url: '/images/emblem-medallion.jpg', server_url: '', everyayah_folder: '',
                      });
                    }}
                  >
                    إلغاء
                  </button>
                )}
              </div>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {reciters.map((r) => (
                <div key={r.id} className="card" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <strong>{r.name_ar}</strong> ({r.riwayah})
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }} dir="ltr">{r.server_url}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-gold btn-sm"
                      onClick={() => {
                        setEditingReciterId(r.id);
                        setNewReciter({
                          name_ar: r.name_ar,
                          name_en: r.name_en,
                          title_ar: r.title_ar,
                          riwayah: r.riwayah,
                          country: r.country,
                          bio_ar: r.bio_ar,
                          image_url: r.image_url,
                          server_url: r.server_url,
                          everyayah_folder: r.everyayah_folder || '',
                        });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      <Edit3 size={14} /> تعديل
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={async () => {
                        await apiFetch(`/api/admin/reciters/${r.id}`, { method: 'DELETE' });
                        notify('تم حذف القارئ');
                        loadAdminData();
                      }}
                    >
                      <Trash2 size={14} /> حذف
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Surahs & Audio Overrides */}
        {tab === 'surahs' && (
          <div className="card" style={{ padding: 20 }}>
            <p style={{ marginTop: 0, color: 'var(--text-secondary)' }}>
              النص القرآني بالرسم العثماني محمي ولا يُعدّل. يمكنك من هنا تخصيص رابط صوتي بديل لأي سورة إذا لزم الأمر.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 520, overflowY: 'auto' }}>
              {surahs.map((s) => (
                <div key={s.number} style={{ display: 'grid', gridTemplateColumns: '180px 1fr auto', gap: 10, alignItems: 'center', paddingBottom: 8, borderBottom: '1px solid var(--border-subtle)' }}>
                  <strong>{toArabicDigits(s.number)}. سورة {s.name_ar}</strong>
                  <input
                    className="input"
                    dir="ltr"
                    placeholder="رابط صوتي مخصص للسورة (اختياري)"
                    value={surahOverrideInputs[s.number] ?? ''}
                    onChange={(e) => setSurahOverrideInputs((p) => ({ ...p, [s.number]: e.target.value }))}
                  />
                  <button
                    type="button"
                    className="btn btn-gold btn-sm"
                    onClick={async () => {
                      await apiFetch(`/api/admin/surahs/${s.number}`, {
                        method: 'PUT',
                        body: JSON.stringify({ audio_override_url: surahOverrideInputs[s.number] || '' }),
                      });
                      notify(`تم حفظ إعداد الصوت لسورة ${s.name_ar}`);
                    }}
                  >
                    <Save size={14} /> حفظ
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Adhkar Management */}
        {tab === 'adhkar' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <form
              className="card"
              style={{ padding: 22, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}
              onSubmit={async (e) => {
                e.preventDefault();
                const catLabels: Record<string, string> = {
                  morning: 'أذكار الصباح',
                  evening: 'أذكار المساء',
                  prayer: 'أذكار الصلاة',
                  sleep: 'أذكار النوم والاستيقاظ',
                  duas: 'أدعية قرآنية ونبوية',
                };
                const payload = { ...newDhikr, category_label: catLabels[newDhikr.category] || 'أدعية' };
                if (editingDhikrId) {
                  await apiFetch(`/api/admin/adhkar/${editingDhikrId}`, { method: 'PUT', body: JSON.stringify(payload) });
                  notify('تم تحديث الذكر ✓');
                  setEditingDhikrId(null);
                } else {
                  await apiFetch('/api/admin/adhkar', { method: 'POST', body: JSON.stringify(payload) });
                  notify('تمت إضافة الذكر ✓');
                }
                setNewDhikr({ category: 'morning', category_label: 'أذكار الصباح', title: '', text_ar: '', fadl: '', reference: '', repeat_count: 1 });
                loadAdminData();
              }}
            >
              <h3 style={{ gridColumn: '1 / -1', margin: 0 }}>
                {editingDhikrId ? 'تعديل الذكر' : 'إضافة ذكر أو دعاء جديد'}
              </h3>
              <select className="select" value={newDhikr.category} onChange={(e) => setNewDhikr({ ...newDhikr, category: e.target.value })}>
                <option value="morning">أذكار الصباح</option>
                <option value="evening">أذكار المساء</option>
                <option value="prayer">أذكار الصلاة</option>
                <option value="sleep">أذكار النوم والاستيقاظ</option>
                <option value="duas">أدعية قرآنية ونبوية</option>
              </select>
              <input className="input" placeholder="عنوان الذكر" value={newDhikr.title} onChange={(e) => setNewDhikr({ ...newDhikr, title: e.target.value })} required />
              <input className="input" type="number" min={1} placeholder="عدد التكرار" value={newDhikr.repeat_count} onChange={(e) => setNewDhikr({ ...newDhikr, repeat_count: Number(e.target.value) })} />
              <input className="input" placeholder="المصدر / التخريج" value={newDhikr.reference} onChange={(e) => setNewDhikr({ ...newDhikr, reference: e.target.value })} />
              <textarea className="textarea" style={{ gridColumn: '1 / -1' }} rows={3} placeholder="نص الذكر أو الدعاء" value={newDhikr.text_ar} onChange={(e) => setNewDhikr({ ...newDhikr, text_ar: e.target.value })} required />
              <input className="input" style={{ gridColumn: '1 / -1' }} placeholder="فضل الذكر" value={newDhikr.fadl} onChange={(e) => setNewDhikr({ ...newDhikr, fadl: e.target.value })} />
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-primary">
                  {editingDhikrId ? <Save size={16} /> : <Plus size={16} />}
                  <span>{editingDhikrId ? 'حفظ التعديلات' : 'إضافة الذكر'}</span>
                </button>
                {editingDhikrId && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => {
                      setEditingDhikrId(null);
                      setNewDhikr({ category: 'morning', category_label: 'أذكار الصباح', title: '', text_ar: '', fadl: '', reference: '', repeat_count: 1 });
                    }}
                  >
                    إلغاء
                  </button>
                )}
              </div>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {adhkar.map((d) => (
                <div key={d.id} className="card" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <span className="badge badge-gold">{d.category_label}</span>{' '}
                    <strong>{d.title}</strong> ({toArabicDigits(d.repeat_count)} مرات)
                    <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                      {d.text_ar.slice(0, 100)}...
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-gold btn-sm"
                      onClick={() => {
                        setEditingDhikrId(d.id);
                        setNewDhikr({
                          category: d.category,
                          category_label: d.category_label,
                          title: d.title,
                          text_ar: d.text_ar,
                          fadl: d.fadl,
                          reference: d.reference,
                          repeat_count: d.repeat_count,
                        });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      <Edit3 size={14} /> تعديل
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={async () => {
                        await apiFetch(`/api/admin/adhkar/${d.id}`, { method: 'DELETE' });
                        notify('تم حذف الذكر');
                        loadAdminData();
                      }}
                    >
                      <Trash2 size={14} /> حذف
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Articles Management */}
        {tab === 'articles' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <form
              className="card"
              style={{ padding: 22, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}
              onSubmit={async (e) => {
                e.preventDefault();
                if (editingArticleId) {
                  await apiFetch(`/api/admin/articles/${editingArticleId}`, { method: 'PUT', body: JSON.stringify(newArticle) });
                  notify('تم تحديث المقال بنجاح ✓');
                  setEditingArticleId(null);
                } else {
                  await apiFetch('/api/admin/articles', { method: 'POST', body: JSON.stringify(newArticle) });
                  notify('تم نشر المقال بنجاح ✓');
                }
                setNewArticle({ title: '', excerpt: '', content: '', category: 'تأملات قرآنية', author: 'إدارة نور القرآن', read_minutes: 4 });
                loadAdminData();
              }}
            >
              <h3 style={{ gridColumn: '1 / -1', margin: 0 }}>
                {editingArticleId ? 'تعديل المقال' : 'نشر مقال أو محتوى جديد'}
              </h3>
              <input className="input" placeholder="عنوان المقال" value={newArticle.title} onChange={(e) => setNewArticle({ ...newArticle, title: e.target.value })} required />
              <input className="input" placeholder="التصنيف" value={newArticle.category} onChange={(e) => setNewArticle({ ...newArticle, category: e.target.value })} />
              <input className="input" placeholder="الكاتب" value={newArticle.author} onChange={(e) => setNewArticle({ ...newArticle, author: e.target.value })} />
              <input className="input" style={{ gridColumn: '1 / -1' }} placeholder="ملخص المقال" value={newArticle.excerpt} onChange={(e) => setNewArticle({ ...newArticle, excerpt: e.target.value })} required />
              <textarea className="textarea" style={{ gridColumn: '1 / -1' }} rows={4} placeholder="محتوى المقال الكامل" value={newArticle.content} onChange={(e) => setNewArticle({ ...newArticle, content: e.target.value })} required />
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="submit" className="btn btn-primary">
                  {editingArticleId ? <Save size={16} /> : <Plus size={16} />}
                  <span>{editingArticleId ? 'حفظ التعديلات' : 'نشر المقال'}</span>
                </button>
                {editingArticleId && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => {
                      setEditingArticleId(null);
                      setNewArticle({ title: '', excerpt: '', content: '', category: 'تأملات قرآنية', author: 'إدارة نور القرآن', read_minutes: 4 });
                    }}
                  >
                    إلغاء
                  </button>
                )}
              </div>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {articles.map((art) => (
                <div key={art.id} className="card" style={{ padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <span className="badge badge-emerald">{art.category}</span> <strong>{art.title}</strong>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 4 }}>{art.excerpt}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-gold btn-sm"
                      onClick={() => {
                        setEditingArticleId(art.id);
                        setNewArticle({
                          title: art.title,
                          excerpt: art.excerpt,
                          content: art.content || '',
                          category: art.category,
                          author: art.author,
                          read_minutes: art.read_minutes,
                        });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      <Edit3 size={14} /> تعديل
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={async () => {
                        await apiFetch(`/api/admin/articles/${art.id}`, { method: 'DELETE' });
                        notify('تم حذف المقال');
                        loadAdminData();
                      }}
                    >
                      <Trash2 size={14} /> حذف
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Ayahs & Tafsir Overrides */}
        {tab === 'tafsir' && (
          <div className="card" style={{ padding: 24 }}>
            <h3 style={{ marginTop: 0 }}>إدارة وتخصيص التفاسير للآيات</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              أدخل مفتاح الآية (مثل <code>1:1</code> أو <code>2:255</code>) واختر مصدر التفسير لتحميل النص الحالي أو اعتماد صياغة منقحة.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <input
                className="input"
                style={{ maxWidth: 160 }}
                dir="ltr"
                placeholder="مثال: 2:255"
                value={tafsirAyahKey}
                onChange={(e) => setTafsirAyahKey(e.target.value)}
              />
              <select className="select" style={{ maxWidth: 220 }} value={tafsirSourceId} onChange={(e) => setTafsirSourceId(e.target.value)}>
                <option value="muyassar">التفسير الميسر</option>
                <option value="ibn_kathir">تفسير ابن كثير</option>
                <option value="sadi">تفسير السعدي</option>
              </select>
              <button
                type="button"
                className="btn btn-outline"
                onClick={async () => {
                  const [s, a] = tafsirAyahKey.split(':');
                  const res = await apiFetch<{ tafsirs: Record<string, { content: string }> }>(`/api/tafsir/${s}/${a}`);
                  setTafsirContent(res.tafsirs[tafsirSourceId]?.content || '');
                }}
              >
                جلب التفسير الحالي
              </button>
            </div>
            <textarea
              className="textarea"
              rows={6}
              placeholder="نص التفسير..."
              value={tafsirContent}
              onChange={(e) => setTafsirContent(e.target.value)}
            />
            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: 12 }}
              onClick={async () => {
                const names: Record<string, string> = {
                  muyassar: 'التفسير الميسر',
                  ibn_kathir: 'تفسير ابن كثير',
                  sadi: 'تفسير السعدي',
                };
                await apiFetch('/api/admin/tafsir', {
                  method: 'PUT',
                  body: JSON.stringify({
                    ayahKey: tafsirAyahKey,
                    sourceId: tafsirSourceId,
                    sourceName: names[tafsirSourceId],
                    content: tafsirContent,
                  }),
                });
                notify('تم حفظ وتوثيق التفسير بنجاح ✓');
              }}
            >
              <Save size={16} /> حفظ التفسير المعتمد
            </button>
          </div>
        )}

        {/* Site Settings */}
        {tab === 'settings' && (
          <form
            className="card"
            style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ settings }) });
              notify('تم حفظ إعدادات الموقع بنجاح ✓');
            }}
          >
            <h3 style={{ margin: 0 }}>إعدادات الموقع العامة</h3>
            <div>
              <label style={{ display: 'block', fontWeight: 700, marginBottom: 4 }}>اسم المنصة</label>
              <input className="input" value={settings.site_name || ''} onChange={(e) => setSettings({ ...settings, site_name: e.target.value })} />
            </div>
            <div>
              <label style={{ display: 'block', fontWeight: 700, marginBottom: 4 }}>شريط الترحيب والإعلانات</label>
              <input className="input" value={settings.announcement_banner || ''} onChange={(e) => setSettings({ ...settings, announcement_banner: e.target.value })} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontWeight: 700, marginBottom: 4 }}>نظام آية اليوم</label>
                <select className="select" value={settings.daily_ayah_mode || 'auto'} onChange={(e) => setSettings({ ...settings, daily_ayah_mode: e.target.value })}>
                  <option value="auto">تلقائي يتغير يومياً</option>
                  <option value="custom">تثبيت آية مخصصة</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontWeight: 700, marginBottom: 4 }}>مفتاح الآية المخصصة (مثال: 2:286)</label>
                <input className="input" dir="ltr" value={settings.daily_ayah_custom_key || '2:286'} onChange={(e) => setSettings({ ...settings, daily_ayah_custom_key: e.target.value })} />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" style={{ alignSelf: 'start' }}>
              <Save size={16} /> حفظ الإعدادات
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

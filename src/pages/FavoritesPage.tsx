import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, BookOpen, Plus, Trash2, Play, ListMusic, UserCheck } from 'lucide-react';
import { Surah } from '../types';
import { apiFetch } from '../utils/api';
import { toArabicDigits } from '../utils/quranHelpers';
import { useAuth } from '../contexts/AuthContext';
import { useReading } from '../contexts/ReadingContext';
import { useAudio } from '../contexts/AudioContext';

export function FavoritesPage() {
  const { user, setAuthModalOpen } = useAuth();
  const {
    favorites,
    surahLists,
    progress,
    refreshUserData,
    toggleFavorite,
    updateFavoriteNote,
  } = useReading();
  const { playSurah, playSingleAyah } = useAudio();

  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [newListName, setNewListName] = useState('');
  const [newListDesc, setNewListDesc] = useState('');
  const [selectedSurahByList, setSelectedSurahByList] = useState<Record<number, string>>({});
  const [editingNotes, setEditingNotes] = useState<Record<string, string>>({});
  const [savedKey, setSavedKey] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'المفضلة والملاحظات وقوائم السور | نور القرآن';
    apiFetch<{ surahs: Surah[] }>('/api/surahs').then((r) => setSurahs(r.surahs)).catch(() => {});
  }, []);

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListName.trim()) return;
    await apiFetch('/api/user/lists', {
      method: 'POST',
      body: JSON.stringify({ name: newListName, description: newListDesc }),
    });
    setNewListName('');
    setNewListDesc('');
    await refreshUserData();
  };

  const handleDeleteList = async (listId: number) => {
    await apiFetch(`/api/user/lists/${listId}`, { method: 'DELETE' });
    await refreshUserData();
  };

  const handleAddSurahToList = async (listId: number) => {
    const surahNumber = Number(selectedSurahByList[listId] || 1);
    await apiFetch(`/api/user/lists/${listId}/surahs`, {
      method: 'POST',
      body: JSON.stringify({ surahNumber }),
    });
    await refreshUserData();
  };

  const handleRemoveSurahFromList = async (listId: number, surahNumber: number) => {
    await apiFetch(`/api/user/lists/${listId}/surahs/${surahNumber}`, { method: 'DELETE' });
    await refreshUserData();
  };

  const handleSaveNote = async (ayahKey: string, surahNum: number, ayahNum: number, fallbackNote: string) => {
    const note = editingNotes[ayahKey] ?? fallbackNote;
    await updateFavoriteNote(ayahKey, surahNum, ayahNum, note);
    setSavedKey(ayahKey);
    setTimeout(() => setSavedKey(null), 1600);
  };

  return (
    <main className="page-section">
      <div className="container">
        <div className="section-header">
          <div>
            <h1 className="section-title">المفضلة والملاحظات وتقدم القراءة</h1>
            <p className="section-subtitle">
              احفظ آياتك المفضلة، ودوّن خواطرك التدبّرية، وأنشئ قوائم مخصصة للسور
            </p>
          </div>
          {!user && (
            <button type="button" className="btn btn-gold" onClick={() => setAuthModalOpen(true)}>
              <UserCheck size={17} />
              <span>سجّل الدخول لمزامنة بياناتك</span>
            </button>
          )}
        </div>

        {/* Reading Progress Summary */}
        <section className="card" style={{ padding: 22, marginBottom: 24, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <span className="badge badge-gold" style={{ marginBottom: 6 }}>آخر موضع للقراءة</span>
            <h2 style={{ margin: '4px 0', fontFamily: 'var(--font-display)', fontSize: '1.5rem' }}>
              سورة {progress.surahNameAr || progress.surahNumber} — الآية {toArabicDigits(progress.ayahNumber)}
            </h2>
            <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              صفحة {toArabicDigits(progress.page)} • الجزء {toArabicDigits(progress.juz)}
            </div>
          </div>
          <Link
            to={`/mushaf/surah/${progress.surahNumber}?ayah=${progress.ayahNumber}`}
            className="btn btn-primary"
          >
            <BookOpen size={17} />
            <span>متابعة القراءة الآن</span>
          </Link>
        </section>

        {/* Favorite Ayahs & Notes */}
        <section style={{ marginBottom: 32 }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.55rem', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Heart size={20} color="#c9a24d" />
            <span>الآيات المحفوظة والملاحظات ({toArabicDigits(favorites.length)})</span>
          </h2>

          {favorites.length === 0 ? (
            <div className="card" style={{ padding: 28, textAlign: 'center', color: 'var(--text-secondary)' }}>
              لم تحفظ أي آية في المفضلة بعد. اضغط على أي آية أثناء قراءة المصحف لحفظها وإضافة ملاحظاتك.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {favorites.map((fav) => (
                <div key={fav.ayah_key} className="card" style={{ padding: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
                    <span className="badge badge-emerald">
                      سورة {fav.surah_name_ar} • الآية {toArabicDigits(fav.ayah_number)} • ص{' '}
                      {toArabicDigits(fav.page)}
                    </span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => playSingleAyah(fav.surah_number, fav.ayah_number)}
                      >
                        <Play size={14} />
                        <span>استماع</span>
                      </button>
                      <Link
                        to={`/mushaf/surah/${fav.surah_number}?ayah=${fav.ayah_number}`}
                        className="btn btn-outline btn-sm"
                      >
                        عرض في المصحف
                      </Link>
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={() => toggleFavorite(fav.ayah_key, fav.surah_number, fav.ayah_number)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <p style={{ fontFamily: 'var(--font-quran)', fontSize: '1.5rem', lineHeight: 2.1, margin: '0 0 12px' }}>
                    {fav.text_uthmani}
                  </p>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      type="text"
                      className="input"
                      placeholder="أضف ملاحظتك الشخصية هنا..."
                      value={editingNotes[fav.ayah_key] ?? fav.note ?? ''}
                      onChange={(e) =>
                        setEditingNotes((prev) => ({ ...prev, [fav.ayah_key]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-gold btn-sm"
                      onClick={() =>
                        handleSaveNote(fav.ayah_key, fav.surah_number, fav.ayah_number, fav.note)
                      }
                    >
                      {savedKey === fav.ayah_key ? 'تم الحفظ ✓' : 'حفظ الملاحظة'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Custom Surah Lists */}
        <section>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.55rem', marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ListMusic size={20} color="#c9a24d" />
            <span>قوائم السور المفضلة</span>
          </h2>

          {!user ? (
            <div className="card" style={{ padding: 24, textAlign: 'center' }}>
              <p style={{ margin: '0 0 12px', color: 'var(--text-secondary)' }}>
                سجّل الدخول لإنشاء قوائمك الخاصة للسور المفضلة وحفظها في قاعدة البيانات.
              </p>
              <button type="button" className="btn btn-primary" onClick={() => setAuthModalOpen(true)}>
                تسجيل الدخول / إنشاء حساب
              </button>
            </div>
          ) : (
            <>
              <form
                onSubmit={handleCreateList}
                className="card"
                style={{
                  padding: 18,
                  marginBottom: 18,
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr auto',
                  gap: 10,
                }}
              >
                <input
                  type="text"
                  className="input"
                  placeholder="اسم القائمة الجديدة (مثال: ورد يوم الجمعة)"
                  value={newListName}
                  onChange={(e) => setNewListName(e.target.value)}
                  required
                />
                <input
                  type="text"
                  className="input"
                  placeholder="وصف مختصر (اختياري)"
                  value={newListDesc}
                  onChange={(e) => setNewListDesc(e.target.value)}
                />
                <button type="submit" className="btn btn-primary">
                  <Plus size={16} />
                  <span>إنشاء قائمة</span>
                </button>
              </form>

              <div className="grid-2">
                {surahLists.map((list) => (
                  <div key={list.id} className="card" style={{ padding: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <div>
                        <h3 style={{ margin: 0 }}>{list.name}</h3>
                        {list.description && (
                          <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                            {list.description}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        className="icon-btn-surface"
                        onClick={() => handleDeleteList(list.id)}
                        title="حذف القائمة"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
                      <select
                        className="select"
                        value={selectedSurahByList[list.id] || '1'}
                        onChange={(e) =>
                          setSelectedSurahByList((p) => ({ ...p, [list.id]: e.target.value }))
                        }
                      >
                        {surahs.map((s) => (
                          <option key={s.number} value={s.number}>
                            {toArabicDigits(s.number)}. {s.name_ar}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-gold btn-sm"
                        onClick={() => handleAddSurahToList(list.id)}
                      >
                        إضافة
                      </button>
                    </div>

                    {list.surahs.length === 0 ? (
                      <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                        القائمة فارغة، أضف سوراً من الأعلى.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {list.surahs.map((s) => (
                          <div
                            key={s.number}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              padding: '8px 12px',
                              borderRadius: 10,
                              background: 'var(--bg-surface-alt)',
                            }}
                          >
                            <Link to={`/mushaf/surah/${s.number}`} style={{ fontWeight: 700 }}>
                              {toArabicDigits(s.number)}. سورة {s.name_ar}
                            </Link>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button
                                type="button"
                                className="icon-btn-surface"
                                style={{ width: 30, height: 30 }}
                                onClick={() => playSurah(s.number)}
                                title="تشغيل"
                              >
                                <Play size={13} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn-surface"
                                style={{ width: 30, height: 30 }}
                                onClick={() => handleRemoveSurahFromList(list.id, s.number)}
                                title="إزالة"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

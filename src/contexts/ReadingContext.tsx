import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { FavoriteAyah, ReadingProgress, SurahList } from '../types';
import { apiFetch } from '../utils/api';
import { useAuth } from './AuthContext';

interface ReadingContextValue {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  fontSize: number;
  increaseFont: () => void;
  decreaseFont: () => void;
  progress: ReadingProgress;
  saveProgress: (p: ReadingProgress) => Promise<void>;
  favorites: FavoriteAyah[];
  surahLists: SurahList[];
  refreshUserData: () => Promise<void>;
  toggleFavorite: (ayahKey: string, surahNumber: number, ayahNumber: number, note?: string) => Promise<void>;
  updateFavoriteNote: (ayahKey: string, surahNumber: number, ayahNumber: number, note: string) => Promise<void>;
  isFavorite: (ayahKey: string) => boolean;
}

const DEFAULT_PROGRESS: ReadingProgress = {
  surahNumber: 1,
  ayahNumber: 1,
  page: 1,
  juz: 1,
  surahNameAr: 'الفاتحة',
};

const ReadingContext = createContext<ReadingContextValue | null>(null);

export function ReadingProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return (localStorage.getItem('noor_theme') as 'light' | 'dark') || 'light';
  });
  const [fontSize, setFontSize] = useState<number>(() => {
    const saved = Number(localStorage.getItem('noor_font_size'));
    return Number.isFinite(saved) && saved >= 20 && saved <= 44 ? saved : 28;
  });
  const [progress, setProgress] = useState<ReadingProgress>(() => {
    try {
      const raw = localStorage.getItem('noor_reading_progress');
      return raw ? (JSON.parse(raw) as ReadingProgress) : DEFAULT_PROGRESS;
    } catch {
      return DEFAULT_PROGRESS;
    }
  });
  const [favorites, setFavorites] = useState<FavoriteAyah[]>([]);
  const [surahLists, setSurahLists] = useState<SurahList[]>([]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('noor_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('noor_font_size', String(fontSize));
  }, [fontSize]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const increaseFont = useCallback(() => {
    setFontSize((s) => Math.min(44, s + 2));
  }, []);

  const decreaseFont = useCallback(() => {
    setFontSize((s) => Math.max(20, s - 2));
  }, []);

  const refreshUserData = useCallback(async () => {
    if (!user) {
      try {
        const localFavs = JSON.parse(localStorage.getItem('noor_guest_favorites') || '[]') as FavoriteAyah[];
        setFavorites(localFavs);
      } catch {
        setFavorites([]);
      }
      setSurahLists([]);
      return;
    }
    try {
      const [favRes, listsRes, progRes] = await Promise.all([
        apiFetch<{ favorites: FavoriteAyah[] }>('/api/user/favorites'),
        apiFetch<{ lists: SurahList[] }>('/api/user/lists'),
        apiFetch<{ progress: { surah_number: number; ayah_number: number; page: number; juz: number; surah_name_ar: string; updated_at: string } | null }>('/api/user/progress'),
      ]);
      setFavorites(favRes.favorites);
      setSurahLists(listsRes.lists);
      if (progRes.progress) {
        const p: ReadingProgress = {
          surahNumber: progRes.progress.surah_number,
          ayahNumber: progRes.progress.ayah_number,
          page: progRes.progress.page,
          juz: progRes.progress.juz,
          surahNameAr: progRes.progress.surah_name_ar,
          updatedAt: progRes.progress.updated_at,
        };
        setProgress(p);
        localStorage.setItem('noor_reading_progress', JSON.stringify(p));
      }
    } catch {
      // keep existing state
    }
  }, [user]);

  useEffect(() => {
    refreshUserData();
  }, [refreshUserData]);

  const saveProgress = useCallback(
    async (p: ReadingProgress) => {
      const next = { ...p, updatedAt: new Date().toISOString() };
      setProgress(next);
      localStorage.setItem('noor_reading_progress', JSON.stringify(next));
      if (user) {
        await apiFetch('/api/user/progress', {
          method: 'PUT',
          body: JSON.stringify({
            surahNumber: p.surahNumber,
            ayahNumber: p.ayahNumber,
            page: p.page,
            juz: p.juz,
          }),
        }).catch(() => {});
      }
    },
    [user]
  );

  const toggleFavorite = useCallback(
    async (ayahKey: string, surahNumber: number, ayahNumber: number, note = '') => {
      const exists = favorites.some((f) => f.ayah_key === ayahKey);
      if (!user) {
        if (exists) {
          const next = favorites.filter((f) => f.ayah_key !== ayahKey);
          setFavorites(next);
          localStorage.setItem('noor_guest_favorites', JSON.stringify(next));
        } else {
          // Fetch ayah snippet for guest favorite
          try {
            const surahData = await apiFetch<{ surah: { name_ar: string }; ayahs: Array<{ ayah_key: string; text_uthmani: string; page: number; juz: number }> }>(`/api/surahs/${surahNumber}`);
            const found = surahData.ayahs.find((a) => a.ayah_key === ayahKey);
            if (found) {
              const next: FavoriteAyah[] = [
                {
                  ayah_key: ayahKey,
                  surah_number: surahNumber,
                  ayah_number: ayahNumber,
                  note,
                  text_uthmani: found.text_uthmani,
                  page: found.page,
                  juz: found.juz,
                  surah_name_ar: surahData.surah.name_ar,
                  updated_at: new Date().toISOString(),
                },
                ...favorites,
              ];
              setFavorites(next);
              localStorage.setItem('noor_guest_favorites', JSON.stringify(next));
            }
          } catch {
            // ignore
          }
        }
        return;
      }

      if (exists && !note) {
        await apiFetch(`/api/user/favorites/${encodeURIComponent(ayahKey)}`, { method: 'DELETE' });
      } else {
        await apiFetch('/api/user/favorites', {
          method: 'POST',
          body: JSON.stringify({ ayahKey, note }),
        });
      }
      await refreshUserData();
    },
    [user, favorites, refreshUserData]
  );

  const updateFavoriteNote = useCallback(
    async (ayahKey: string, surahNumber: number, ayahNumber: number, note: string) => {
      if (!user) {
        const exists = favorites.some((f) => f.ayah_key === ayahKey);
        if (!exists) {
          await toggleFavorite(ayahKey, surahNumber, ayahNumber, note);
          return;
        }
        const next = favorites.map((f) => (f.ayah_key === ayahKey ? { ...f, note } : f));
        setFavorites(next);
        localStorage.setItem('noor_guest_favorites', JSON.stringify(next));
        return;
      }
      await apiFetch('/api/user/favorites', {
        method: 'POST',
        body: JSON.stringify({ ayahKey, note }),
      });
      await refreshUserData();
    },
    [user, favorites, refreshUserData, toggleFavorite]
  );

  const isFavorite = useCallback(
    (ayahKey: string) => favorites.some((f) => f.ayah_key === ayahKey),
    [favorites]
  );

  return (
    <ReadingContext.Provider
      value={{
        theme,
        toggleTheme,
        fontSize,
        increaseFont,
        decreaseFont,
        progress,
        saveProgress,
        favorites,
        surahLists,
        refreshUserData,
        toggleFavorite,
        updateFavoriteNote,
        isFavorite,
      }}
    >
      {children}
    </ReadingContext.Provider>
  );
}

export function useReading(): ReadingContextValue {
  const ctx = useContext(ReadingContext);
  if (!ctx) throw new Error('useReading must be used inside ReadingProvider');
  return ctx;
}

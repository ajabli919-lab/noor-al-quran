import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { Reciter, Surah, TimestampSegment } from '../types';
import { apiFetch } from '../utils/api';

export type RepeatMode = 'none' | 'surah' | 'ayah';

interface AudioContextValue {
  reciters: Reciter[];
  surahs: Surah[];
  currentReciter: Reciter | null;
  currentSurahNumber: number;
  currentSurahName: string;
  isPlaying: boolean;
  isLoading: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  repeatMode: RepeatMode;
  autoNext: boolean;
  activeAyahKey: string | null;
  playingSingleAyah: string | null;
  hasTimestamps: boolean;
  playSurah: (surahNumber: number, reciterId?: number) => Promise<void>;
  playSingleAyah: (surahNumber: number, ayahNumber: number, reciterId?: number) => Promise<void>;
  togglePlayPause: () => void;
  seekTo: (time: number) => void;
  skipSeconds: (delta: number) => void;
  setPlaybackRate: (rate: number) => void;
  cycleRepeatMode: () => void;
  setAutoNext: (v: boolean) => void;
  selectReciter: (reciterId: number) => void;
  nextSurah: () => void;
  prevSurah: () => void;
}

const AudioContext = createContext<AudioContextValue | null>(null);

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [reciters, setReciters] = useState<Reciter[]>([]);
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [currentReciter, setCurrentReciter] = useState<Reciter | null>(null);
  const [currentSurahNumber, setCurrentSurahNumber] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('none');
  const [autoNext, setAutoNext] = useState(true);
  const [timestamps, setTimestamps] = useState<TimestampSegment[]>([]);
  const [activeAyahKey, setActiveAyahKey] = useState<string | null>(null);
  const [playingSingleAyah, setPlayingSingleAyah] = useState<string | null>(null);

  const repeatRef = useRef(repeatMode);
  const autoNextRef = useRef(autoNext);
  const surahNumRef = useRef(currentSurahNumber);
  const reciterRef = useRef(currentReciter);
  const timestampsRef = useRef(timestamps);
  const playingSingleRef = useRef(playingSingleAyah);
  const fallbackQueueRef = useRef<string[]>([]);

  repeatRef.current = repeatMode;
  autoNextRef.current = autoNext;
  surahNumRef.current = currentSurahNumber;
  reciterRef.current = currentReciter;
  timestampsRef.current = timestamps;
  playingSingleRef.current = playingSingleAyah;

  useEffect(() => {
    Promise.all([
      apiFetch<{ reciters: Reciter[] }>('/api/reciters'),
      apiFetch<{ surahs: Surah[] }>('/api/surahs'),
    ])
      .then(([rRes, sRes]) => {
        setReciters(rRes.reciters);
        setSurahs(sRes.surahs);
        const preferred =
          rRes.reciters.find((r) => r.slug === 'mishary-al-afasy') || rRes.reciters[0] || null;
        setCurrentReciter(preferred);
      })
      .catch(() => {});
  }, []);

  const currentSurahName =
    surahs.find((s) => s.number === currentSurahNumber)?.name_ar || `سورة ${currentSurahNumber}`;

  const updateMediaSession = useCallback((surahName: string, reciterName: string) => {
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `سورة ${surahName}`,
        artist: reciterName,
        album: 'نور القرآن الكريم',
        artwork: [{ src: '/images/emblem-medallion.jpg', sizes: '512x512', type: 'image/jpeg' }],
      });
    }
  }, []);

  const playSurah = useCallback(
    async (surahNumber: number, reciterId?: number) => {
      const targetReciter =
        (reciterId ? reciters.find((r) => r.id === reciterId) : currentReciter) || reciters[0];
      if (!targetReciter || !audioRef.current) return;

      setIsLoading(true);
      setPlayingSingleAyah(null);
      setCurrentReciter(targetReciter);
      setCurrentSurahNumber(surahNumber);
      setActiveAyahKey(null);

      try {
        const data = await apiFetch<{
          surahAudioUrl: string;
          fallbackSurahUrl: string;
          surahName: string;
          reciterName: string;
          timestamps: TimestampSegment[];
        }>(`/api/recitations/${targetReciter.id}/${surahNumber}`);

        setTimestamps(data.timestamps || []);
        const candidates = [
          data.surahAudioUrl,
          data.fallbackSurahUrl,
          `/api/audio-stream?url=${encodeURIComponent(data.fallbackSurahUrl)}`,
          `/api/audio-stream?url=${encodeURIComponent(data.surahAudioUrl)}`,
        ].filter((u, idx, arr) => Boolean(u) && arr.indexOf(u) === idx);

        fallbackQueueRef.current = candidates.slice(1);
        audioRef.current.src = candidates[0];
        audioRef.current.playbackRate = playbackRate;
        await audioRef.current.play();
        setIsPlaying(true);
        updateMediaSession(data.surahName, data.reciterName);
        apiFetch(`/api/reciters/${targetReciter.id}/listen`, { method: 'POST' }).catch(() => {});
      } catch {
        setIsPlaying(false);
      } finally {
        setIsLoading(false);
      }
    },
    [reciters, currentReciter, playbackRate, updateMediaSession]
  );

  const playSingleAyah = useCallback(
    async (surahNumber: number, ayahNumber: number, reciterId?: number) => {
      const targetReciter =
        (reciterId ? reciters.find((r) => r.id === reciterId) : currentReciter) || reciters[0];
      if (!targetReciter || !audioRef.current) return;

      setIsLoading(true);
      setCurrentReciter(targetReciter);
      setCurrentSurahNumber(surahNumber);
      const ayahKey = `${surahNumber}:${ayahNumber}`;
      setPlayingSingleAyah(ayahKey);
      setActiveAyahKey(ayahKey);
      setTimestamps([]);

      try {
        const sPad = String(surahNumber).padStart(3, '0');
        const aPad = String(ayahNumber).padStart(3, '0');
        const url = targetReciter.everyayah_folder
          ? `https://everyayah.com/data/${targetReciter.everyayah_folder}/${sPad}${aPad}.mp3`
          : `https://everyayah.com/data/Alafasy_128kbps/${sPad}${aPad}.mp3`;

        fallbackQueueRef.current = [`/api/audio-stream?url=${encodeURIComponent(url)}`];
        audioRef.current.src = url;
        audioRef.current.playbackRate = playbackRate;
        await audioRef.current.play();
        setIsPlaying(true);
        const sName = surahs.find((s) => s.number === surahNumber)?.name_ar || String(surahNumber);
        updateMediaSession(`${sName} - آية ${ayahNumber}`, targetReciter.name_ar);
      } catch {
        setIsPlaying(false);
      } finally {
        setIsLoading(false);
      }
    },
    [reciters, currentReciter, playbackRate, surahs, updateMediaSession]
  );

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.src) {
      playSurah(currentSurahNumber);
      return;
    }
    if (audio.paused) {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentSurahNumber, playSurah]);

  const seekTo = useCallback((time: number) => {
    if (!audioRef.current) return;
    audioRef.current.currentTime = time;
    setCurrentTime(time);
  }, []);

  const skipSeconds = useCallback((delta: number) => {
    if (!audioRef.current) return;
    const next = Math.max(0, Math.min(audioRef.current.duration || 0, audioRef.current.currentTime + delta));
    audioRef.current.currentTime = next;
    setCurrentTime(next);
  }, []);

  const setPlaybackRate = useCallback((rate: number) => {
    setPlaybackRateState(rate);
    if (audioRef.current) audioRef.current.playbackRate = rate;
  }, []);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => (prev === 'none' ? 'surah' : prev === 'surah' ? 'ayah' : 'none'));
  }, []);

  const selectReciter = useCallback(
    (reciterId: number) => {
      const found = reciters.find((r) => r.id === reciterId);
      if (!found) return;
      setCurrentReciter(found);
      if (isPlaying || audioRef.current?.src) {
        playSurah(currentSurahNumber, reciterId);
      }
    },
    [reciters, isPlaying, currentSurahNumber, playSurah]
  );

  const nextSurah = useCallback(() => {
    const next = currentSurahNumber >= 114 ? 1 : currentSurahNumber + 1;
    playSurah(next);
  }, [currentSurahNumber, playSurah]);

  const prevSurah = useCallback(() => {
    const prev = currentSurahNumber <= 1 ? 114 : currentSurahNumber - 1;
    playSurah(prev);
  }, [currentSurahNumber, playSurah]);

  // Setup MediaSession background playback handlers
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', () => {
        audioRef.current?.play();
        setIsPlaying(true);
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        audioRef.current?.pause();
        setIsPlaying(false);
      });
      navigator.mediaSession.setActionHandler('seekbackward', () => skipSeconds(-10));
      navigator.mediaSession.setActionHandler('seekforward', () => skipSeconds(10));
      navigator.mediaSession.setActionHandler('nexttrack', () => nextSurah());
      navigator.mediaSession.setActionHandler('previoustrack', () => prevSurah());
    } catch {
      // ignore unsupported MediaSession actions
    }
  }, [skipSeconds, nextSurah, prevSurah]);

  // Handle audio element events
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audioRef.current = audio;

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      const ms = audio.currentTime * 1000;
      const segs = timestampsRef.current;
      if (segs.length > 0 && !playingSingleRef.current) {
        const active = segs.find((s) => ms >= s.timestamp_from && ms <= s.timestamp_to);
        if (active) {
          setActiveAyahKey(active.verse_key);
        }
      }
    };

    const onLoadedMetadata = () => setDuration(audio.duration || 0);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    const onError = () => {
      const nextFallback = fallbackQueueRef.current.shift();
      if (nextFallback) {
        audio.src = nextFallback;
        audio.play().catch(() => setIsPlaying(false));
      } else {
        setIsPlaying(false);
      }
    };

    const onEnded = () => {
      // Repeat single ayah or current surah
      if (repeatRef.current === 'ayah') {
        if (playingSingleRef.current) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
          return;
        }
        // If surah playback with timestamps, loop current ayah
        const ms = audio.currentTime * 1000;
        const active = timestampsRef.current.find((s) => ms >= s.timestamp_from && ms <= s.timestamp_to);
        if (active) {
          audio.currentTime = active.timestamp_from / 1000;
          audio.play().catch(() => {});
          return;
        }
      }
      if (repeatRef.current === 'surah') {
        audio.currentTime = 0;
        audio.play().catch(() => {});
        return;
      }
      if (playingSingleRef.current) {
        setIsPlaying(false);
        return;
      }
      if (autoNextRef.current) {
        const next = surahNumRef.current >= 114 ? 1 : surahNumRef.current + 1;
        playSurah(next, reciterRef.current?.id);
      } else {
        setIsPlaying(false);
      }
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Also loop active ayah seamlessly when repeatMode === 'ayah' during surah playback with timestamps
  useEffect(() => {
    if (repeatMode !== 'ayah' || playingSingleAyah || timestamps.length === 0) return;
    const seg = timestamps.find((t) => t.verse_key === activeAyahKey);
    if (!seg) return;
    if (currentTime * 1000 >= seg.timestamp_to - 120 && audioRef.current && !audioRef.current.paused) {
      audioRef.current.currentTime = seg.timestamp_from / 1000;
    }
  }, [currentTime, repeatMode, playingSingleAyah, timestamps, activeAyahKey]);

  return (
    <AudioContext.Provider
      value={{
        reciters,
        surahs,
        currentReciter,
        currentSurahNumber,
        currentSurahName,
        isPlaying,
        isLoading,
        currentTime,
        duration,
        playbackRate,
        repeatMode,
        autoNext,
        activeAyahKey,
        playingSingleAyah,
        hasTimestamps: timestamps.length > 0,
        playSurah,
        playSingleAyah,
        togglePlayPause,
        seekTo,
        skipSeconds,
        setPlaybackRate,
        cycleRepeatMode,
        setAutoNext,
        selectReciter,
        nextSurah,
        prevSurah,
      }}
    >
      {children}
    </AudioContext.Provider>
  );
}

export function useAudio(): AudioContextValue {
  const ctx = useContext(AudioContext);
  if (!ctx) throw new Error('useAudio must be used inside AudioProvider');
  return ctx;
}

import React from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  Repeat,
  Repeat1,
  Volume2,
  Loader2,
} from 'lucide-react';
import { useAudio } from '../contexts/AudioContext';
import { formatDuration, toArabicDigits } from '../utils/quranHelpers';

export function AudioPlayerBar() {
  const {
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
    hasTimestamps,
    playSurah,
    togglePlayPause,
    seekTo,
    skipSeconds,
    setPlaybackRate,
    cycleRepeatMode,
    setAutoNext,
    selectReciter,
    nextSurah,
    prevSurah,
  } = useAudio();

  const repeatLabel =
    repeatMode === 'none'
      ? 'بدون تكرار'
      : repeatMode === 'surah'
      ? 'تكرار السورة'
      : 'تكرار الآية';

  return (
    <aside className="audio-dock" aria-label="مشغل القرآن الصوتي">
      <div className="audio-dock-inner">
        {/* Reciter & Surah Pickers */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              background: 'rgba(212, 175, 55, 0.16)',
              border: '1px solid rgba(212, 175, 55, 0.45)',
              display: 'grid',
              placeItems: 'center',
              color: '#e5c97b',
              flexShrink: 0,
            }}
          >
            <Volume2 size={20} />
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <select
                id="player-surah-select"
                aria-label="اختيار السورة"
                value={currentSurahNumber}
                onChange={(e) => playSurah(Number(e.target.value))}
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  color: '#fff',
                  border: '1px solid rgba(212,175,55,0.35)',
                  borderRadius: 8,
                  padding: '3px 8px',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  maxWidth: 145,
                }}
              >
                {surahs.map((s) => (
                  <option key={s.number} value={s.number} style={{ color: '#111' }}>
                    {toArabicDigits(s.number)}. {s.name_ar}
                  </option>
                ))}
              </select>

              {activeAyahKey && (
                <span
                  style={{
                    fontSize: '0.74rem',
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: 'rgba(212,175,55,0.22)',
                    color: '#ebd8a0',
                    whiteSpace: 'nowrap',
                  }}
                >
                  الآية {toArabicDigits(activeAyahKey.split(':')[1] || '')}
                </span>
              )}
            </div>

            <select
              id="player-reciter-select"
              aria-label="اختيار القارئ"
              value={currentReciter?.id || ''}
              onChange={(e) => selectReciter(Number(e.target.value))}
              style={{
                width: 'auto',
                maxWidth: '100%',
                background: 'transparent',
                color: '#ebd8a0',
                border: 'none',
                fontSize: '0.82rem',
                padding: '0 0 0 6px',
                cursor: 'pointer',
              }}
            >
              {reciters.map((r) => (
                <option key={r.id} value={r.id} style={{ color: '#111' }}>
                  {r.name_ar}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Center Controls + Seekbar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
            <button
              type="button"
              id="player-prev-surah"
              className="icon-btn"
              onClick={prevSurah}
              title="السورة السابقة"
              style={{ width: 32, height: 32 }}
            >
              <SkipForward size={16} />
            </button>

            <button
              type="button"
              id="player-rewind-10"
              className="icon-btn"
              onClick={() => skipSeconds(-10)}
              title="تأخير ١٠ ثوانٍ"
              style={{ width: 32, height: 32 }}
            >
              <RotateCw size={15} />
            </button>

            <button
              type="button"
              id="player-play-pause"
              onClick={togglePlayPause}
              title={isPlaying ? 'إيقاف مؤقت' : `تشغيل سورة ${currentSurahName}`}
              style={{
                width: 42,
                height: 42,
                borderRadius: '50%',
                border: 'none',
                background: 'linear-gradient(135deg, #d4af37, #b0862e)',
                color: '#071e17',
                display: 'grid',
                placeItems: 'center',
                cursor: 'pointer',
                boxShadow: '0 4px 14px rgba(212,175,55,0.35)',
              }}
            >
              {isLoading ? (
                <Loader2 size={18} className="spin" />
              ) : isPlaying ? (
                <Pause size={18} />
              ) : (
                <Play size={18} />
              )}
            </button>

            <button
              type="button"
              id="player-forward-10"
              className="icon-btn"
              onClick={() => skipSeconds(10)}
              title="تقديم ١٠ ثوانٍ"
              style={{ width: 32, height: 32 }}
            >
              <RotateCcw size={15} />
            </button>

            <button
              type="button"
              id="player-next-surah"
              className="icon-btn"
              onClick={nextSurah}
              title="السورة التالية"
              style={{ width: 32, height: 32 }}
            >
              <SkipBack size={16} />
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.75rem', color: '#cbd5d0' }}>
            <span style={{ minWidth: 42, textAlign: 'center' }}>{formatDuration(currentTime)}</span>
            <input
              type="range"
              aria-label="شريط التقدم الصوتي"
              className="audio-progress-track"
              min={0}
              max={duration || 100}
              value={Math.min(currentTime, duration || 100)}
              onChange={(e) => seekTo(Number(e.target.value))}
            />
            <span style={{ minWidth: 42, textAlign: 'center' }}>{formatDuration(duration)}</span>
          </div>
        </div>

        {/* Playback Rate, Repeat, Auto-next */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            id="player-repeat-btn"
            onClick={cycleRepeatMode}
            title={repeatLabel}
            style={{
              padding: '5px 10px',
              borderRadius: 8,
              border: '1px solid rgba(212,175,55,0.35)',
              background: repeatMode !== 'none' ? 'rgba(212,175,55,0.2)' : 'rgba(255,255,255,0.06)',
              color: repeatMode !== 'none' ? '#ebd8a0' : '#fff',
              fontSize: '0.76rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: 'pointer',
            }}
          >
            {repeatMode === 'ayah' ? <Repeat1 size={14} /> : <Repeat size={14} />}
            <span>{repeatLabel}</span>
          </button>

          <select
            id="player-speed-select"
            aria-label="سرعة التلاوة"
            value={playbackRate}
            onChange={(e) => setPlaybackRate(Number(e.target.value))}
            style={{
              background: 'rgba(255,255,255,0.08)',
              color: '#fff',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: 8,
              padding: '5px 8px',
              fontSize: '0.76rem',
              cursor: 'pointer',
            }}
          >
            <option value={0.75} style={{ color: '#111' }}>0.75x</option>
            <option value={1} style={{ color: '#111' }}>1.0x</option>
            <option value={1.25} style={{ color: '#111' }}>1.25x</option>
            <option value={1.5} style={{ color: '#111' }}>1.5x</option>
          </select>

          <button
            type="button"
            id="player-autonext-btn"
            onClick={() => setAutoNext(!autoNext)}
            title="الانتقال التلقائي للسورة التالية"
            style={{
              padding: '5px 10px',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.2)',
              background: autoNext ? 'rgba(22, 99, 76, 0.7)' : 'rgba(255,255,255,0.05)',
              color: '#fff',
              fontSize: '0.75rem',
              cursor: 'pointer',
            }}
          >
            {autoNext ? 'تلقائي ✓' : 'تلقائي ✕'}
          </button>

          {hasTimestamps && (
            <span
              title="متزامن مع الآيات"
              style={{
                fontSize: '0.72rem',
                color: '#9be0c5',
                paddingInline: 4,
              }}
            >
              تزامن حي
            </span>
          )}
        </div>
      </div>
    </aside>
  );
}

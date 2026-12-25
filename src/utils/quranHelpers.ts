const ARABIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicDigits(num: number | string): string {
  return String(num).replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] ?? d);
}

const BISMILLAH_PREFIX_1 = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ';
const BISMILLAH_PREFIX_2 = 'بِّسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ';

/**
 * Strips the prepended Bismillah on Ayah 1 of Surahs 2-114 (except Surah 9)
 * solely for display underneath the ornate Bismillah banner, without altering the DB text.
 */
export function formatAyahDisplayText(
  surahNumber: number,
  ayahNumber: number,
  textUthmani: string
): string {
  if (surahNumber === 1 || surahNumber === 9 || ayahNumber !== 1) {
    return textUthmani;
  }
  if (textUthmani.startsWith(BISMILLAH_PREFIX_1)) {
    return textUthmani.slice(BISMILLAH_PREFIX_1.length);
  }
  if (textUthmani.startsWith(BISMILLAH_PREFIX_2)) {
    return textUthmani.slice(BISMILLAH_PREFIX_2.length);
  }
  return textUthmani;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface Surah {
  number: number;
  name_uthmani: string;
  name_ar: string;
  name_en: string;
  revelation_type: 'مكية' | 'مدنية' | string;
  revelation_order: number;
  ayah_count: number;
  start_page: number;
  end_page: number;
  juz_start: number;
  bismillah_pre: number;
  audio_override_url?: string | null;
}

export interface Ayah {
  id: number;
  surah_number: number;
  ayah_number: number;
  ayah_key: string;
  text_uthmani: string;
  text_simple: string;
  juz: number;
  manzil: number;
  page: number;
  ruku: number;
  hizb_quarter: number;
  sajda: number;
  surah_name_ar?: string;
  surah_name_uthmani?: string;
  revelation_type?: string;
  surah_ayah_count?: number;
  bismillah_pre?: number;
}

export interface Reciter {
  id: number;
  slug: string;
  name_ar: string;
  name_en: string;
  title_ar: string;
  riwayah: string;
  country: string;
  bio_ar: string;
  image_url: string;
  server_url: string;
  everyayah_folder: string;
  quran_com_id: number | null;
  listen_count: number;
  is_featured: number;
  is_active: number;
}

export interface Dhikr {
  id: number;
  category: string;
  category_label: string;
  title: string;
  text_ar: string;
  fadl: string;
  reference: string;
  repeat_count: number;
  sort_order: number;
  is_active: number;
}

export interface Article {
  id: number;
  slug: string;
  title: string;
  excerpt: string;
  content?: string;
  category: string;
  author: string;
  read_minutes: number;
  is_published?: number;
  created_at: string;
}

export interface ReadingProgress {
  surahNumber: number;
  ayahNumber: number;
  page: number;
  juz: number;
  surahNameAr?: string;
  updatedAt?: string;
}

export interface User {
  id: number;
  name: string;
  email: string;
  role: 'user' | 'admin';
}

export interface FavoriteAyah {
  id?: number;
  ayah_key: string;
  surah_number: number;
  ayah_number: number;
  note: string;
  text_uthmani: string;
  page: number;
  juz: number;
  surah_name_ar: string;
  updated_at?: string;
}

export interface SurahList {
  id: number;
  name: string;
  description: string;
  surahs: Surah[];
}

export interface TimestampSegment {
  verse_key: string;
  timestamp_from: number;
  timestamp_to: number;
}

import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_SERVER_DATA = path.resolve(process.cwd(), 'server', 'data');
const DATA_DIR = fs.existsSync(path.resolve(process.cwd(), 'server'))
  ? ROOT_SERVER_DATA
  : path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const DB_PATH = path.join(DATA_DIR, 'noor_quran.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS surahs (
      number INTEGER PRIMARY KEY,
      name_uthmani TEXT NOT NULL,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      revelation_type TEXT NOT NULL,
      revelation_order INTEGER DEFAULT 0,
      ayah_count INTEGER NOT NULL,
      start_page INTEGER NOT NULL,
      end_page INTEGER NOT NULL,
      juz_start INTEGER NOT NULL,
      bismillah_pre INTEGER NOT NULL DEFAULT 1,
      audio_override_url TEXT
    );

    CREATE TABLE IF NOT EXISTS ayahs (
      id INTEGER PRIMARY KEY,
      surah_number INTEGER NOT NULL,
      ayah_number INTEGER NOT NULL,
      ayah_key TEXT NOT NULL UNIQUE,
      text_uthmani TEXT NOT NULL,
      text_simple TEXT NOT NULL,
      search_text TEXT NOT NULL,
      juz INTEGER NOT NULL,
      manzil INTEGER NOT NULL,
      page INTEGER NOT NULL,
      ruku INTEGER NOT NULL,
      hizb_quarter INTEGER NOT NULL,
      sajda INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (surah_number) REFERENCES surahs(number) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_ayahs_surah ON ayahs(surah_number, ayah_number);
    CREATE INDEX IF NOT EXISTS idx_ayahs_page ON ayahs(page);
    CREATE INDEX IF NOT EXISTS idx_ayahs_juz ON ayahs(juz);
    CREATE INDEX IF NOT EXISTS idx_ayahs_hizb ON ayahs(hizb_quarter);
    CREATE INDEX IF NOT EXISTS idx_ayahs_search ON ayahs(search_text);

    CREATE TABLE IF NOT EXISTS reciters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name_ar TEXT NOT NULL,
      name_en TEXT NOT NULL,
      title_ar TEXT NOT NULL,
      riwayah TEXT NOT NULL DEFAULT 'حفص عن عاصم - مرتل',
      country TEXT NOT NULL DEFAULT '',
      bio_ar TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '/images/emblem-medallion.jpg',
      server_url TEXT NOT NULL,
      everyayah_folder TEXT DEFAULT '',
      quran_com_id INTEGER,
      listen_count INTEGER NOT NULL DEFAULT 0,
      is_featured INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS adhkar (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      category_label TEXT NOT NULL,
      title TEXT NOT NULL,
      text_ar TEXT NOT NULL,
      fadl TEXT NOT NULL DEFAULT '',
      reference TEXT NOT NULL DEFAULT '',
      repeat_count INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS articles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      excerpt TEXT NOT NULL,
      content TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'تأملات قرآنية',
      author TEXT NOT NULL DEFAULT 'فريق نور القرآن',
      read_minutes INTEGER NOT NULL DEFAULT 4,
      is_published INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tafsir_cache (
      ayah_key TEXT NOT NULL,
      source_id TEXT NOT NULL,
      source_name TEXT NOT NULL,
      lang TEXT NOT NULL DEFAULT 'ar',
      content TEXT NOT NULL,
      is_admin_override INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (ayah_key, source_id)
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      label_ar TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      ayah_key TEXT NOT NULL,
      surah_number INTEGER NOT NULL,
      ayah_number INTEGER NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, ayah_key),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS surah_lists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS surah_list_items (
      list_id INTEGER NOT NULL,
      surah_number INTEGER NOT NULL,
      added_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (list_id, surah_number),
      FOREIGN KEY (list_id) REFERENCES surah_lists(id) ON DELETE CASCADE,
      FOREIGN KEY (surah_number) REFERENCES surahs(number) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reading_progress (
      user_id INTEGER PRIMARY KEY,
      surah_number INTEGER NOT NULL DEFAULT 1,
      ayah_number INTEGER NOT NULL DEFAULT 1,
      page INTEGER NOT NULL DEFAULT 1,
      juz INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
}

export function normalizeArabicForSearch(input: string): string {
  return input
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\uFEFF]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, original] = stored.split(':');
  if (!salt || !original) return false;
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(original, 'hex'));
}

const JWT_SECRET = process.env.JWT_SECRET || 'noor_al_quran_secret_key_2026_islamic_heritage';

export interface TokenPayload {
  userId: number;
  email: string;
  role: 'user' | 'admin';
  name: string;
  exp: number;
}

export function signToken(payload: Omit<TokenPayload, 'exp'>): string {
  const fullPayload: TokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 14, // 14 days
  };
  const data = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', JWT_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const [data, sig] = token.split('.');
    if (!data || !sig) return null;
    const expected = crypto.createHmac('sha256', JWT_SECRET).update(data).digest('base64url');
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

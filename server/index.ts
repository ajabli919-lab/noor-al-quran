import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  db,
  normalizeArabicForSearch,
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  TokenPayload,
} from './db.js';
import { ensureSeeded } from './seed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '2mb' }));

app.use((req, res, next) => {
  res.on('finish', () => {
    if (req.path.startsWith('/api') && res.statusCode >= 400) {
      console.warn(`[API ${res.statusCode}] ${req.method} ${req.originalUrl}`);
    }
  });
  next();
});

// Static assets in public/
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
if (fs.existsSync(PUBLIC_DIR)) {
  app.use(express.static(PUBLIC_DIR));
}

interface AuthedRequest extends Request {
  user?: TokenPayload;
}

function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (auth?.startsWith('Bearer ')) {
    const token = auth.slice(7);
    const payload = verifyToken(token);
    if (payload) req.user = payload;
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'يرجى تسجيل الدخول للمتابعة' });
    return;
  }
  const payload = verifyToken(auth.slice(7));
  if (!payload) {
    res.status(401).json({ error: 'انتهت صلاحية الجلسة، يرجى تسجيل الدخول مجدداً' });
    return;
  }
  req.user = payload;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ error: 'هذه الصلاحية مخصصة لمدير المنصة فقط' });
    return;
  }
  next();
}

function stripHtmlClean(html: string): string {
  return html
    .replace(/<sup[^>]*>.*?<\/sup>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function fetchQuranComJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'NoorAlQuran/1.0 (+https://nooralquran.local)' },
  });
  if (!res.ok) {
    throw new Error(`Upstream HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

const DAILY_AYAH_KEYS = [
  '2:286', '3:8', '2:152', '2:186', '13:28', '94:5', '94:6', '39:53',
  '65:3', '16:97', '29:69', '55:13', '3:139', '14:7', '40:60', '2:255',
  '17:9', '18:10', '20:114', '24:35', '33:56', '49:13', '59:22', '112:1',
  '3:173', '8:46', '11:88', '21:87', '25:74', '28:24', '31:17',
];

// Health
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'noor-al-quran' });
});

// Home bundle
app.get('/api/home', (_req, res) => {
  const settingsRows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = {};
  for (const r of settingsRows) settings[r.key] = r.value;

  let dailyKey = settings.daily_ayah_custom_key || '2:286';
  if (settings.daily_ayah_mode !== 'custom') {
    const dayIndex = Math.floor(Date.now() / 86400000) % DAILY_AYAH_KEYS.length;
    dailyKey = DAILY_AYAH_KEYS[dayIndex];
  }

  const dailyAyah = db
    .prepare(
      `SELECT a.*, s.name_ar as surah_name_ar, s.name_uthmani as surah_name_uthmani, s.revelation_type
       FROM ayahs a JOIN surahs s ON s.number = a.surah_number
       WHERE a.ayah_key = ?`
    )
    .get(dailyKey);

  const topReciters = db
    .prepare('SELECT * FROM reciters WHERE is_active = 1 ORDER BY listen_count DESC LIMIT 6')
    .all();

  const featuredSurahs = db
    .prepare('SELECT * FROM surahs WHERE number IN (1, 2, 18, 36, 55, 56, 67, 78, 87, 112, 113, 114) ORDER BY number ASC')
    .all();

  const articles = db
    .prepare('SELECT id, slug, title, excerpt, category, author, read_minutes, created_at FROM articles WHERE is_published = 1 ORDER BY id DESC LIMIT 3')
    .all();

  res.json({
    settings,
    dailyAyah,
    topReciters,
    featuredSurahs,
    articles,
    stats: {
      surahs: 114,
      ayahs: 6236,
      juz: 30,
      reciters: (db.prepare('SELECT COUNT(*) as c FROM reciters WHERE is_active = 1').get() as { c: number }).c,
    },
  });
});

// Surahs
app.get('/api/surahs', (_req, res) => {
  const surahs = db.prepare('SELECT * FROM surahs ORDER BY number ASC').all();
  res.json({ surahs });
});

app.get('/api/surahs/:number', (req, res) => {
  const num = Number(req.params.number);
  if (!Number.isInteger(num) || num < 1 || num > 114) {
    res.status(400).json({ error: 'رقم السورة غير صحيح' });
    return;
  }
  const surah = db.prepare('SELECT * FROM surahs WHERE number = ?').get(num);
  const ayahs = db
    .prepare('SELECT * FROM ayahs WHERE surah_number = ? ORDER BY ayah_number ASC')
    .all(num);
  res.json({ surah, ayahs });
});

// Mushaf by Page (1..604)
app.get('/api/mushaf/page/:page', (req, res) => {
  const page = Number(req.params.page);
  if (!Number.isInteger(page) || page < 1 || page > 604) {
    res.status(400).json({ error: 'رقم الصفحة يجب أن يكون بين 1 و 604' });
    return;
  }
  const ayahs = db
    .prepare(
      `SELECT a.*, s.name_ar as surah_name_ar, s.name_uthmani as surah_name_uthmani,
              s.revelation_type, s.ayah_count as surah_ayah_count, s.bismillah_pre
       FROM ayahs a JOIN surahs s ON s.number = a.surah_number
       WHERE a.page = ?
       ORDER BY a.id ASC`
    )
    .all(page);
  res.json({ page, totalPages: 604, ayahs });
});

// Mushaf by Juz (1..30)
app.get('/api/mushaf/juz/:juz', (req, res) => {
  const juz = Number(req.params.juz);
  if (!Number.isInteger(juz) || juz < 1 || juz > 30) {
    res.status(400).json({ error: 'رقم الجزء يجب أن يكون بين 1 و 30' });
    return;
  }
  const ayahs = db
    .prepare(
      `SELECT a.*, s.name_ar as surah_name_ar, s.name_uthmani as surah_name_uthmani,
              s.revelation_type, s.ayah_count as surah_ayah_count, s.bismillah_pre
       FROM ayahs a JOIN surahs s ON s.number = a.surah_number
       WHERE a.juz = ?
       ORDER BY a.id ASC`
    )
    .all(juz);
  res.json({ juz, totalJuz: 30, ayahs });
});

// Index metadata: 30 Juz & 240 Hizb Quarters
app.get('/api/mushaf/index', (_req, res) => {
  const juzList = db
    .prepare(
      `SELECT a.juz,
              MIN(a.id) as first_ayah_id,
              a.surah_number as start_surah,
              s.name_ar as start_surah_name,
              a.ayah_number as start_ayah,
              a.page as start_page,
              (SELECT MAX(page) FROM ayahs WHERE juz = a.juz) as end_page,
              (SELECT COUNT(*) FROM ayahs WHERE juz = a.juz) as ayah_count
       FROM ayahs a
       JOIN surahs s ON s.number = a.surah_number
       GROUP BY a.juz
       ORDER BY a.juz ASC`
    )
    .all();

  const hizbQuarters = db
    .prepare(
      `SELECT a.hizb_quarter,
              ((a.hizb_quarter - 1) / 4) + 1 as hizb_number,
              ((a.hizb_quarter - 1) % 4) as quarter_index,
              a.juz,
              a.surah_number,
              s.name_ar as surah_name_ar,
              a.ayah_number,
              a.page,
              SUBSTR(a.text_uthmani, 1, 70) as snippet
       FROM ayahs a
       JOIN surahs s ON s.number = a.surah_number
       WHERE a.id IN (SELECT MIN(id) FROM ayahs GROUP BY hizb_quarter)
       ORDER BY a.hizb_quarter ASC`
    )
    .all();

  res.json({ juzList, hizbQuarters });
});

// Full Arabic Quran & Surah Search
app.get('/api/search', (req, res) => {
  const qRaw = String(req.query.q || '').trim();
  const surahFilter = req.query.surah ? Number(req.query.surah) : null;
  const limit = Math.min(Number(req.query.limit) || 60, 150);

  if (!qRaw) {
    res.json({ query: '', surahs: [], ayahs: [] });
    return;
  }

  const normalized = normalizeArabicForSearch(qRaw);
  const matchingSurahs = db
    .prepare(
      `SELECT * FROM surahs
       WHERE name_ar LIKE ? OR name_en LIKE ? OR CAST(number AS TEXT) = ?
       ORDER BY number ASC LIMIT 20`
    )
    .all(`%${qRaw}%`, `%${qRaw}%`, qRaw);

  let ayahs: unknown[] = [];
  if (normalized.length >= 2) {
    if (surahFilter && surahFilter >= 1 && surahFilter <= 114) {
      ayahs = db
        .prepare(
          `SELECT a.*, s.name_ar as surah_name_ar, s.revelation_type
           FROM ayahs a JOIN surahs s ON s.number = a.surah_number
           WHERE a.surah_number = ? AND a.search_text LIKE ?
           ORDER BY a.id ASC LIMIT ?`
        )
        .all(surahFilter, `%${normalized}%`, limit);
    } else {
      ayahs = db
        .prepare(
          `SELECT a.*, s.name_ar as surah_name_ar, s.revelation_type
           FROM ayahs a JOIN surahs s ON s.number = a.surah_number
           WHERE a.search_text LIKE ?
           ORDER BY a.id ASC LIMIT ?`
        )
        .all(`%${normalized}%`, limit);
    }
  }

  res.json({ query: qRaw, surahs: matchingSurahs, ayahs });
});

// Tafsir & Multi-language Translations (Ibn Kathir 14, Al-Sa'di 91, Al-Muyassar 16)
const TAFSIR_SOURCES: Record<string, { quranComId: number; name: string }> = {
  muyassar: { quranComId: 16, name: 'التفسير الميسر' },
  ibn_kathir: { quranComId: 14, name: 'تفسير ابن كثير' },
  sadi: { quranComId: 91, name: 'تفسير السعدي' },
};

const TRANSLATION_META: Record<number, { key: string; lang: string; label: string }> = {
  20: { key: 'tr_en', lang: 'en', label: 'English (Saheeh International)' },
  136: { key: 'tr_fr', lang: 'fr', label: 'Français (Montada)' },
  234: { key: 'tr_ur', lang: 'ur', label: 'اردو (جالندھری)' },
  134: { key: 'tr_id', lang: 'id', label: 'Bahasa Indonesia' },
  83: { key: 'tr_es', lang: 'es', label: 'Español (Isa Garcia)' },
};

app.get('/api/tafsir/:surah/:ayah', async (req, res) => {
  const surah = Number(req.params.surah);
  const ayah = Number(req.params.ayah);
  if (!Number.isInteger(surah) || surah < 1 || surah > 114 || !Number.isInteger(ayah) || ayah < 1) {
    res.status(400).json({ error: 'بيانات الآية غير صالحة' });
    return;
  }

  const ayahKey = `${surah}:${ayah}`;
  const ayahRow = db
    .prepare(
      `SELECT a.*, s.name_ar as surah_name_ar, s.name_uthmani as surah_name_uthmani
       FROM ayahs a JOIN surahs s ON s.number = a.surah_number
       WHERE a.ayah_key = ?`
    )
    .get(ayahKey);

  if (!ayahRow) {
    res.status(404).json({ error: 'الآية غير موجودة' });
    return;
  }

  const cachedRows = db
    .prepare('SELECT * FROM tafsir_cache WHERE ayah_key = ?')
    .all(ayahKey) as Array<{
      ayah_key: string;
      source_id: string;
      source_name: string;
      lang: string;
      content: string;
      is_admin_override: number;
    }>;

  const cachedMap = new Map(cachedRows.map((r) => [r.source_id, r]));

  const upsertCache = db.prepare(`
    INSERT INTO tafsir_cache (ayah_key, source_id, source_name, lang, content, is_admin_override, updated_at)
    VALUES (?, ?, ?, ?, ?, 0, datetime('now'))
    ON CONFLICT(ayah_key, source_id) DO UPDATE SET
      content = CASE WHEN tafsir_cache.is_admin_override = 1 THEN tafsir_cache.content ELSE excluded.content END,
      updated_at = datetime('now')
  `);

  // Fetch missing tafsirs on demand
  const tafsirs: Record<string, { sourceId: string; name: string; content: string; isAdminOverride: boolean }> = {};
  await Promise.all(
    Object.entries(TAFSIR_SOURCES).map(async ([key, meta]) => {
      const existing = cachedMap.get(key);
      if (existing) {
        tafsirs[key] = {
          sourceId: key,
          name: meta.name,
          content: existing.content,
          isAdminOverride: existing.is_admin_override === 1,
        };
        return;
      }
      try {
        const data = await fetchQuranComJson<{ tafsir?: { text?: string } }>(
          `https://api.quran.com/api/v4/tafsirs/${meta.quranComId}/by_ayah/${ayahKey}`
        );
        const text = stripHtmlClean(data.tafsir?.text || 'لا يتوفر نص التفسير لهذه الآية حالياً.');
        upsertCache.run(ayahKey, key, meta.name, 'ar', text);
        tafsirs[key] = { sourceId: key, name: meta.name, content: text, isAdminOverride: false };
      } catch {
        tafsirs[key] = {
          sourceId: key,
          name: meta.name,
          content: 'تعذر تحميل التفسير من المصدر الخارجي في هذه اللحظة.',
          isAdminOverride: false,
        };
      }
    })
  );

  // Fetch missing translations on demand
  const translations: Array<{ sourceId: string; lang: string; label: string; content: string }> = [];
  const missingTranslations = Object.values(TRANSLATION_META).some((m) => !cachedMap.has(m.key));

  if (missingTranslations) {
    try {
      const ids = Object.keys(TRANSLATION_META).join(',');
      const vData = await fetchQuranComJson<{
        verse?: { translations?: Array<{ resource_id: number; text: string }> };
      }>(`https://api.quran.com/api/v4/verses/by_key/${ayahKey}?translations=${ids}`);
      for (const tr of vData.verse?.translations || []) {
        const meta = TRANSLATION_META[tr.resource_id];
        if (!meta) continue;
        const clean = stripHtmlClean(tr.text);
        upsertCache.run(ayahKey, meta.key, meta.label, meta.lang, clean);
        cachedMap.set(meta.key, {
          ayah_key: ayahKey,
          source_id: meta.key,
          source_name: meta.label,
          lang: meta.lang,
          content: clean,
          is_admin_override: 0,
        });
      }
    } catch {
      // ignore upstream error gracefully
    }
  }

  for (const meta of Object.values(TRANSLATION_META)) {
    const row = cachedMap.get(meta.key);
    if (row) {
      translations.push({
        sourceId: meta.key,
        lang: meta.lang,
        label: meta.label,
        content: row.content,
      });
    }
  }

  res.json({ ayah: ayahRow, tafsirs, translations });
});

// Reciters
app.get('/api/reciters', (_req, res) => {
  const reciters = db
    .prepare('SELECT * FROM reciters WHERE is_active = 1 ORDER BY listen_count DESC, id ASC')
    .all();
  res.json({ reciters });
});

app.get('/api/reciters/:idOrSlug', (req, res) => {
  const param = req.params.idOrSlug;
  const reciter = /^\d+$/.test(param)
    ? db.prepare('SELECT * FROM reciters WHERE id = ?').get(Number(param))
    : db.prepare('SELECT * FROM reciters WHERE slug = ?').get(param);
  if (!reciter) {
    res.status(404).json({ error: 'القارئ غير موجود' });
    return;
  }
  const surahs = db.prepare('SELECT * FROM surahs ORDER BY number ASC').all();
  res.json({ reciter, surahs });
});

app.post('/api/reciters/:id/listen', (req, res) => {
  const id = Number(req.params.id);
  if (Number.isInteger(id)) {
    db.prepare('UPDATE reciters SET listen_count = listen_count + 1 WHERE id = ?').run(id);
  }
  res.json({ ok: true });
});

// Recitation audio URL + optional synchronized ayah timestamps
const timestampCache = new Map<string, Array<{ verse_key: string; timestamp_from: number; timestamp_to: number }>>();

app.get('/api/recitations/:reciterId/:surahNumber', async (req, res) => {
  const reciterId = Number(req.params.reciterId);
  const surahNumber = Number(req.params.surahNumber);

  const reciter = db.prepare('SELECT * FROM reciters WHERE id = ?').get(reciterId) as {
    id: number;
    name_ar: string;
    server_url: string;
    everyayah_folder: string;
    quran_com_id: number | null;
  } | undefined;

  const surah = db.prepare('SELECT * FROM surahs WHERE number = ?').get(surahNumber) as {
    number: number;
    name_ar: string;
    ayah_count: number;
    audio_override_url: string | null;
  } | undefined;

  if (!reciter || !surah) {
    res.status(404).json({ error: 'التلاوة المطلوبة غير متوفرة' });
    return;
  }

  const padded = String(surahNumber).padStart(3, '0');
  const baseServer = reciter.server_url.endsWith('/') ? reciter.server_url : `${reciter.server_url}/`;
  const surahAudioUrl = surah.audio_override_url?.trim()
    ? surah.audio_override_url.trim()
    : `${baseServer}${padded}.mp3`;

  const everyayahBase = reciter.everyayah_folder
    ? `https://everyayah.com/data/${reciter.everyayah_folder}/`
    : null;

  let timestamps: Array<{ verse_key: string; timestamp_from: number; timestamp_to: number }> = [];
  let quranComAudioUrl: string | null = null;

  if (reciter.quran_com_id) {
    const cacheKey = `${reciter.quran_com_id}:${surahNumber}`;
    if (timestampCache.has(cacheKey)) {
      timestamps = timestampCache.get(cacheKey)!;
    } else {
      try {
        const data = await fetchQuranComJson<{
          audio_file?: {
            audio_url?: string;
            timestamps?: Array<{ verse_key: string; timestamp_from: number; timestamp_to: number }>;
          };
        }>(`https://api.quran.com/api/v4/chapter_recitations/${reciter.quran_com_id}/${surahNumber}?segments=true`);
        if (data.audio_file?.timestamps) {
          timestamps = data.audio_file.timestamps.map((t) => ({
            verse_key: t.verse_key,
            timestamp_from: t.timestamp_from,
            timestamp_to: t.timestamp_to,
          }));
          timestampCache.set(cacheKey, timestamps);
        }
        quranComAudioUrl = data.audio_file?.audio_url ?? null;
      } catch {
        // Fallback smoothly to mp3quran surah MP3 without timestamps
      }
    }
  }

  res.json({
    reciterId: reciter.id,
    reciterName: reciter.name_ar,
    surahNumber: surah.number,
    surahName: surah.name_ar,
    ayahCount: surah.ayah_count,
    surahAudioUrl: quranComAudioUrl && timestamps.length > 0 ? quranComAudioUrl : surahAudioUrl,
    fallbackSurahUrl: surahAudioUrl,
    everyayahBase,
    timestamps,
  });
});

// Adhkar
app.get('/api/adhkar', (req, res) => {
  const category = req.query.category ? String(req.query.category) : null;
  const rows = category && category !== 'all'
    ? db.prepare('SELECT * FROM adhkar WHERE is_active = 1 AND category = ? ORDER BY sort_order ASC, id ASC').all(category)
    : db.prepare('SELECT * FROM adhkar WHERE is_active = 1 ORDER BY sort_order ASC, id ASC').all();
  res.json({ adhkar: rows });
});

// Articles
app.get('/api/articles', (_req, res) => {
  const articles = db
    .prepare('SELECT * FROM articles WHERE is_published = 1 ORDER BY id DESC')
    .all();
  res.json({ articles });
});

app.get('/api/articles/:slug', (req, res) => {
  const article = db
    .prepare('SELECT * FROM articles WHERE slug = ? AND is_published = 1')
    .get(String(req.params.slug));
  if (!article) {
    res.status(404).json({ error: 'المقال غير موجود' });
    return;
  }
  res.json({ article });
});

// Settings public
app.get('/api/settings', (_req, res) => {
  const rows = db.prepare('SELECT key, value FROM site_settings').all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json({ settings });
});

// ================= AUTH =================
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body as { name?: string; email?: string; password?: string };
  if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
    res.status(400).json({ error: 'يرجى إدخال الاسم والبريد الإلكتروني وكلمة مرور لا تقل عن 6 أحرف' });
    return;
  }
  const normalizedEmail = email.trim().toLowerCase();
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
  if (exists) {
    res.status(409).json({ error: 'البريد الإلكتروني مسجل مسبقاً' });
    return;
  }
  const result = db
    .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
    .run(name.trim(), normalizedEmail, hashPassword(password), 'user');

  const userId = Number(result.lastInsertRowid);
  const token = signToken({ userId, email: normalizedEmail, role: 'user', name: name.trim() });
  res.status(201).json({
    token,
    user: { id: userId, name: name.trim(), email: normalizedEmail, role: 'user' },
  });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email?.trim() || !password) {
    res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور' });
    return;
  }
  const user = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(email.trim().toLowerCase()) as
    | { id: number; name: string; email: string; password_hash: string; role: 'user' | 'admin' }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' });
    return;
  }

  const token = signToken({ userId: user.id, email: user.email, role: user.role, name: user.name });
  res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
});

app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});

// ================= USER DATA (Favorites, Notes, Surah Lists, Reading Progress) =================
app.get('/api/user/favorites', requireAuth, (req: AuthedRequest, res) => {
  const favorites = db
    .prepare(
      `SELECT f.*, a.text_uthmani, a.page, a.juz, s.name_ar as surah_name_ar
       FROM favorites f
       JOIN ayahs a ON a.ayah_key = f.ayah_key
       JOIN surahs s ON s.number = f.surah_number
       WHERE f.user_id = ?
       ORDER BY f.updated_at DESC`
    )
    .all(req.user!.userId);
  res.json({ favorites });
});

app.post('/api/user/favorites', requireAuth, (req: AuthedRequest, res) => {
  const { ayahKey, note = '' } = req.body as { ayahKey?: string; note?: string };
  if (!ayahKey || !/^\d+:\d+$/.test(ayahKey)) {
    res.status(400).json({ error: 'مفتاح الآية غير صالح' });
    return;
  }
  const [surahStr, ayahStr] = ayahKey.split(':');
  db.prepare(
    `INSERT INTO favorites (user_id, ayah_key, surah_number, ayah_number, note, updated_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id, ayah_key) DO UPDATE SET note = excluded.note, updated_at = datetime('now')`
  ).run(req.user!.userId, ayahKey, Number(surahStr), Number(ayahStr), note);
  res.json({ ok: true });
});

app.delete('/api/user/favorites/:ayahKey', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('DELETE FROM favorites WHERE user_id = ? AND ayah_key = ?').run(
    req.user!.userId,
    String(req.params.ayahKey)
  );
  res.json({ ok: true });
});

app.get('/api/user/lists', requireAuth, (req: AuthedRequest, res) => {
  const lists = db
    .prepare('SELECT * FROM surah_lists WHERE user_id = ? ORDER BY id DESC')
    .all(req.user!.userId) as Array<{ id: number; name: string; description: string }>;

  const enriched = lists.map((list) => {
    const items = db
      .prepare(
        `SELECT s.* FROM surah_list_items sli
         JOIN surahs s ON s.number = sli.surah_number
         WHERE sli.list_id = ?
         ORDER BY s.number ASC`
      )
      .all(list.id);
    return { ...list, surahs: items };
  });
  res.json({ lists: enriched });
});

app.post('/api/user/lists', requireAuth, (req: AuthedRequest, res) => {
  const { name, description = '' } = req.body as { name?: string; description?: string };
  if (!name?.trim()) {
    res.status(400).json({ error: 'يرجى كتابة اسم القائمة' });
    return;
  }
  const info = db
    .prepare('INSERT INTO surah_lists (user_id, name, description) VALUES (?, ?, ?)')
    .run(req.user!.userId, name.trim(), description.trim());
  res.status(201).json({ id: Number(info.lastInsertRowid), name: name.trim(), description: description.trim(), surahs: [] });
});

app.delete('/api/user/lists/:listId', requireAuth, (req: AuthedRequest, res) => {
  db.prepare('DELETE FROM surah_lists WHERE id = ? AND user_id = ?').run(
    Number(req.params.listId),
    req.user!.userId
  );
  res.json({ ok: true });
});

app.post('/api/user/lists/:listId/surahs', requireAuth, (req: AuthedRequest, res) => {
  const listId = Number(req.params.listId);
  const { surahNumber } = req.body as { surahNumber?: number };
  const owner = db
    .prepare('SELECT id FROM surah_lists WHERE id = ? AND user_id = ?')
    .get(listId, req.user!.userId);
  if (!owner || !surahNumber) {
    res.status(404).json({ error: 'القائمة غير موجودة' });
    return;
  }
  db.prepare('INSERT OR IGNORE INTO surah_list_items (list_id, surah_number) VALUES (?, ?)').run(
    listId,
    Number(surahNumber)
  );
  res.json({ ok: true });
});

app.delete('/api/user/lists/:listId/surahs/:surahNumber', requireAuth, (req: AuthedRequest, res) => {
  const listId = Number(req.params.listId);
  const owner = db
    .prepare('SELECT id FROM surah_lists WHERE id = ? AND user_id = ?')
    .get(listId, req.user!.userId);
  if (!owner) {
    res.status(404).json({ error: 'القائمة غير موجودة' });
    return;
  }
  db.prepare('DELETE FROM surah_list_items WHERE list_id = ? AND surah_number = ?').run(
    listId,
    Number(req.params.surahNumber)
  );
  res.json({ ok: true });
});

app.get('/api/user/progress', requireAuth, (req: AuthedRequest, res) => {
  const progress = db
    .prepare(
      `SELECT rp.*, s.name_ar as surah_name_ar
       FROM reading_progress rp
       JOIN surahs s ON s.number = rp.surah_number
       WHERE rp.user_id = ?`
    )
    .get(req.user!.userId);
  res.json({ progress: progress || null });
});

app.put('/api/user/progress', requireAuth, (req: AuthedRequest, res) => {
  const { surahNumber, ayahNumber, page, juz } = req.body as {
    surahNumber: number;
    ayahNumber: number;
    page: number;
    juz: number;
  };
  db.prepare(
    `INSERT INTO reading_progress (user_id, surah_number, ayah_number, page, juz, updated_at)
     VALUES (?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(user_id) DO UPDATE SET
       surah_number = excluded.surah_number,
       ayah_number = excluded.ayah_number,
       page = excluded.page,
       juz = excluded.juz,
       updated_at = datetime('now')`
  ).run(req.user!.userId, surahNumber || 1, ayahNumber || 1, page || 1, juz || 1);
  res.json({ ok: true });
});

// ================= PROTECTED ADMIN PANEL APIs =================
app.get('/api/admin/stats', requireAuth, requireAdmin, (_req, res) => {
  const usersCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const recitersCount = (db.prepare('SELECT COUNT(*) as c FROM reciters').get() as { c: number }).c;
  const adhkarCount = (db.prepare('SELECT COUNT(*) as c FROM adhkar').get() as { c: number }).c;
  const articlesCount = (db.prepare('SELECT COUNT(*) as c FROM articles').get() as { c: number }).c;
  const favoritesCount = (db.prepare('SELECT COUNT(*) as c FROM favorites').get() as { c: number }).c;
  const tafsirCount = (db.prepare('SELECT COUNT(*) as c FROM tafsir_cache').get() as { c: number }).c;
  res.json({
    stats: { usersCount, recitersCount, adhkarCount, articlesCount, favoritesCount, tafsirCount },
  });
});

// Admin Reciters CRUD
app.get('/api/admin/reciters', requireAuth, requireAdmin, (_req, res) => {
  const reciters = db.prepare('SELECT * FROM reciters ORDER BY id ASC').all();
  res.json({ reciters });
});

app.post('/api/admin/reciters', requireAuth, requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const slug = String(b.slug || '').trim() || `reciter-${Date.now()}`;
  const info = db
    .prepare(
      `INSERT INTO reciters (slug, name_ar, name_en, title_ar, riwayah, country, bio_ar, image_url, server_url, everyayah_folder, quran_com_id, is_featured, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug,
      String(b.name_ar || ''),
      String(b.name_en || ''),
      String(b.title_ar || 'قارئ القرآن الكريم'),
      String(b.riwayah || 'حفص عن عاصم - مرتل'),
      String(b.country || ''),
      String(b.bio_ar || ''),
      String(b.image_url || '/images/emblem-medallion.jpg'),
      String(b.server_url || ''),
      String(b.everyayah_folder || ''),
      b.quran_com_id ? Number(b.quran_com_id) : null,
      b.is_featured === false ? 0 : 1,
      b.is_active === false ? 0 : 1
    );
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/admin/reciters/:id', requireAuth, requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  db.prepare(
    `UPDATE reciters SET
      name_ar = ?, name_en = ?, title_ar = ?, riwayah = ?, country = ?, bio_ar = ?,
      image_url = ?, server_url = ?, everyayah_folder = ?, quran_com_id = ?, is_active = ?
     WHERE id = ?`
  ).run(
    String(b.name_ar || ''),
    String(b.name_en || ''),
    String(b.title_ar || ''),
    String(b.riwayah || ''),
    String(b.country || ''),
    String(b.bio_ar || ''),
    String(b.image_url || '/images/emblem-medallion.jpg'),
    String(b.server_url || ''),
    String(b.everyayah_folder || ''),
    b.quran_com_id ? Number(b.quran_com_id) : null,
    b.is_active === false || b.is_active === 0 ? 0 : 1,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

app.delete('/api/admin/reciters/:id', requireAuth, requireAdmin, (req, res) => {
  db.prepare('DELETE FROM reciters WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Admin Surahs audio override
app.put('/api/admin/surahs/:number', requireAuth, requireAdmin, (req, res) => {
  const { audio_override_url } = req.body as { audio_override_url?: string };
  db.prepare('UPDATE surahs SET audio_override_url = ? WHERE number = ?').run(
    audio_override_url?.trim() || null,
    Number(req.params.number)
  );
  res.json({ ok: true });
});

// Admin Adhkar CRUD
app.get('/api/admin/adhkar', requireAuth, requireAdmin, (_req, res) => {
  const adhkar = db.prepare('SELECT * FROM adhkar ORDER BY sort_order ASC, id ASC').all();
  res.json({ adhkar });
});

app.post('/api/admin/adhkar', requireAuth, requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const labels: Record<string, string> = {
    morning: 'أذكار الصباح',
    evening: 'أذكار المساء',
    prayer: 'أذكار الصلاة',
    sleep: 'أذكار النوم والاستيقاظ',
    duas: 'أدعية قرآنية ونبوية',
  };
  const cat = String(b.category || 'duas');
  const info = db
    .prepare(
      `INSERT INTO adhkar (category, category_label, title, text_ar, fadl, reference, repeat_count, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(
      cat,
      String(b.category_label || labels[cat] || 'أدعية'),
      String(b.title || ''),
      String(b.text_ar || ''),
      String(b.fadl || ''),
      String(b.reference || ''),
      Number(b.repeat_count) || 1
    );
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/admin/adhkar/:id', requireAuth, requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  db.prepare(
    `UPDATE adhkar SET category = ?, category_label = ?, title = ?, text_ar = ?, fadl = ?, reference = ?, repeat_count = ?, is_active = ? WHERE id = ?`
  ).run(
    String(b.category || 'duas'),
    String(b.category_label || ''),
    String(b.title || ''),
    String(b.text_ar || ''),
    String(b.fadl || ''),
    String(b.reference || ''),
    Number(b.repeat_count) || 1,
    b.is_active === false || b.is_active === 0 ? 0 : 1,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

app.delete('/api/admin/adhkar/:id', requireAuth, requireAdmin, (req, res) => {
  db.prepare('DELETE FROM adhkar WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Admin Articles CRUD
app.get('/api/admin/articles', requireAuth, requireAdmin, (_req, res) => {
  const articles = db.prepare('SELECT * FROM articles ORDER BY id DESC').all();
  res.json({ articles });
});

app.post('/api/admin/articles', requireAuth, requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  const slug = String(b.slug || '').trim() || `article-${Date.now()}`;
  const info = db
    .prepare(
      `INSERT INTO articles (slug, title, excerpt, content, category, author, read_minutes, is_published)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      slug,
      String(b.title || ''),
      String(b.excerpt || ''),
      String(b.content || ''),
      String(b.category || 'تأملات قرآنية'),
      String(b.author || 'مدير المنصة'),
      Number(b.read_minutes) || 4,
      b.is_published === false || b.is_published === 0 ? 0 : 1
    );
  res.status(201).json({ id: Number(info.lastInsertRowid) });
});

app.put('/api/admin/articles/:id', requireAuth, requireAdmin, (req, res) => {
  const b = req.body as Record<string, unknown>;
  db.prepare(
    `UPDATE articles SET title = ?, excerpt = ?, content = ?, category = ?, author = ?, read_minutes = ?, is_published = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(
    String(b.title || ''),
    String(b.excerpt || ''),
    String(b.content || ''),
    String(b.category || ''),
    String(b.author || ''),
    Number(b.read_minutes) || 4,
    b.is_published === false || b.is_published === 0 ? 0 : 1,
    Number(req.params.id)
  );
  res.json({ ok: true });
});

app.delete('/api/admin/articles/:id', requireAuth, requireAdmin, (req, res) => {
  db.prepare('DELETE FROM articles WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// Admin Tafsir overrides
app.get('/api/admin/tafsir', requireAuth, requireAdmin, (req, res) => {
  const ayahKey = req.query.ayahKey ? String(req.query.ayahKey) : null;
  const rows = ayahKey
    ? db.prepare('SELECT * FROM tafsir_cache WHERE ayah_key = ?').all(ayahKey)
    : db.prepare('SELECT * FROM tafsir_cache ORDER BY updated_at DESC LIMIT 50').all();
  res.json({ entries: rows });
});

app.put('/api/admin/tafsir', requireAuth, requireAdmin, (req, res) => {
  const { ayahKey, sourceId, sourceName, content } = req.body as {
    ayahKey: string;
    sourceId: string;
    sourceName?: string;
    content: string;
  };
  if (!ayahKey || !sourceId || !content?.trim()) {
    res.status(400).json({ error: 'بيانات التفسير غير مكتملة' });
    return;
  }
  db.prepare(
    `INSERT INTO tafsir_cache (ayah_key, source_id, source_name, lang, content, is_admin_override, updated_at)
     VALUES (?, ?, ?, 'ar', ?, 1, datetime('now'))
     ON CONFLICT(ayah_key, source_id) DO UPDATE SET
       content = excluded.content,
       is_admin_override = 1,
       updated_at = datetime('now')`
  ).run(ayahKey, sourceId, sourceName || sourceId, content.trim());
  res.json({ ok: true });
});

// Admin Site Settings
app.get('/api/admin/settings', requireAuth, requireAdmin, (_req, res) => {
  const settings = db.prepare('SELECT * FROM site_settings ORDER BY key ASC').all();
  res.json({ settings });
});

app.put('/api/admin/settings', requireAuth, requireAdmin, (req, res) => {
  const { settings } = req.body as { settings: Record<string, string> };
  const stmt = db.prepare("UPDATE site_settings SET value = ?, updated_at = datetime('now') WHERE key = ?");
  for (const [key, val] of Object.entries(settings || {})) {
    stmt.run(String(val), key);
  }
  res.json({ ok: true });
});

// Safe audio stream proxy with HTTP Range support for trusted Quran CDNs
const ALLOWED_AUDIO_HOSTS = [
  'cdn.mp3quran.net',
  'everyayah.com',
  'download.quranicaudio.com',
];

function isTrustedAudioHost(hostname: string): boolean {
  if (ALLOWED_AUDIO_HOSTS.includes(hostname)) return true;
  if (/^server\d+\.mp3quran\.net$/.test(hostname)) return true;
  return false;
}

app.get('/api/audio-stream', async (req, res) => {
  const rawUrl = String(req.query.url || '');
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    res.status(400).json({ error: 'رابط الصوت غير صالح' });
    return;
  }

  if (parsed.protocol !== 'https:' || !isTrustedAudioHost(parsed.hostname)) {
    res.status(403).json({ error: 'مصدر الصوت غير مصرح به' });
    return;
  }

  try {
    const upstreamHeaders: Record<string, string> = {
      'User-Agent': 'NoorAlQuran/1.0',
    };
    if (req.headers.range) {
      upstreamHeaders['Range'] = String(req.headers.range);
    }

    const upstream = await fetch(parsed.toString(), { headers: upstreamHeaders });
    if (!upstream.ok && upstream.status !== 206) {
      res.status(upstream.status).end();
      return;
    }

    res.status(upstream.status);
    for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges', 'cache-control']) {
      const val = upstream.headers.get(h);
      if (val) res.setHeader(h, val);
    }

    if (!upstream.body) {
      res.end();
      return;
    }

    const reader = upstream.body.getReader();
    const pump = async () => {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          res.end();
          break;
        }
        if (!res.writableEnded) {
          res.write(Buffer.from(value));
        }
      }
    };
    req.on('close', () => reader.cancel().catch(() => {}));
    await pump();
  } catch {
    if (!res.headersSent) {
      res.status(502).json({ error: 'تعذر بث الملف الصوتي' });
    }
  }
});

// Dynamic SEO Sitemap
app.get('/sitemap.xml', (req, res) => {
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const staticPaths = ['/', '/mushaf', '/reciters', '/tafsir', '/index', '/adhkar', '/articles'];
  const surahs = db.prepare('SELECT number FROM surahs ORDER BY number ASC').all() as Array<{ number: number }>;
  const reciters = db.prepare('SELECT slug FROM reciters WHERE is_active = 1').all() as Array<{ slug: string }>;

  const urls = [
    ...staticPaths.map((p) => `<url><loc>${baseUrl}${p}</loc><changefreq>daily</changefreq></url>`),
    ...surahs.map((s) => `<url><loc>${baseUrl}/mushaf/surah/${s.number}</loc><changefreq>monthly</changefreq></url>`),
    ...reciters.map((r) => `<url><loc>${baseUrl}/reciters/${r.slug}</loc><changefreq>weekly</changefreq></url>`),
  ];

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`);
});

// Serve built frontend in production
const DIST_DIR = path.join(__dirname, '..', 'dist');
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      next();
      return;
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

// Start server after ensuring DB is seeded
ensureSeeded()
  .then(() => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Noor Al-Quran server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed starting server:', err);
    process.exit(1);
  });

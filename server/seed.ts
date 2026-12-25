import { db, initSchema, normalizeArabicForSearch, hashPassword } from './db.js';

interface AlQuranAyah {
  number: number;
  text: string;
  numberInSurah: number;
  juz: number;
  manzil: number;
  page: number;
  ruku: number;
  hizbQuarter: number;
  sajda: boolean | { id: number; recommended: boolean; obligatory: boolean };
}

interface AlQuranSurah {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: 'Meccan' | 'Medinan';
  ayahs: AlQuranAyah[];
}

interface QuranComChapter {
  id: number;
  revelation_place: string;
  revelation_order: number;
  bismillah_pre: boolean;
  name_simple: string;
  name_arabic: string;
  verses_count: number;
  pages: [number, number];
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'NoorAlQuran/1.0 (+https://nooralquran.local)' },
  });
  if (!res.ok) {
    throw new Error(`Failed fetching ${url}: ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export async function ensureSeeded(force = false): Promise<void> {
  initSchema();

  const ayahCountRow = db.prepare('SELECT COUNT(*) as cnt FROM ayahs').get() as { cnt: number };
  if (!force && ayahCountRow.cnt === 6236) {
    return;
  }

  console.log('Seeding Noor Al-Quran database with authentic Quranic data...');

  if (ayahCountRow.cnt !== 6236 || force) {
    console.log('Fetching Uthmani Quran text from api.alquran.cloud...');
    const [uthmaniRes, simpleRes, chaptersRes] = await Promise.all([
      fetchJson<{ data: { surahs: AlQuranSurah[] } }>('https://api.alquran.cloud/v1/quran/quran-uthmani'),
      fetchJson<{ data: { surahs: AlQuranSurah[] } }>('https://api.alquran.cloud/v1/quran/quran-simple-clean'),
      fetchJson<{ chapters: QuranComChapter[] }>('https://api.quran.com/api/v4/chapters?language=ar'),
    ]);

    const uthmaniSurahs = uthmaniRes.data.surahs;
    const simpleSurahs = simpleRes.data.surahs;
    const chaptersMap = new Map<number, QuranComChapter>(
      chaptersRes.chapters.map((c) => [c.id, c])
    );

    const insertSurah = db.prepare(`
      INSERT OR REPLACE INTO surahs
      (number, name_uthmani, name_ar, name_en, revelation_type, revelation_order, ayah_count, start_page, end_page, juz_start, bismillah_pre)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertAyah = db.prepare(`
      INSERT OR REPLACE INTO ayahs
      (id, surah_number, ayah_number, ayah_key, text_uthmani, text_simple, search_text, juz, manzil, page, ruku, hizb_quarter, sajda)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    db.exec('BEGIN TRANSACTION;');
    try {
      for (let i = 0; i < uthmaniSurahs.length; i++) {
        const sU = uthmaniSurahs[i];
        const sS = simpleSurahs[i];
        const qc = chaptersMap.get(sU.number);

        const startPage = qc?.pages?.[0] ?? sU.ayahs[0]?.page ?? 1;
        const endPage = qc?.pages?.[1] ?? sU.ayahs[sU.ayahs.length - 1]?.page ?? startPage;
        const juzStart = sU.ayahs[0]?.juz ?? 1;
        const nameAr = qc?.name_arabic || sU.name.replace(/^سُورَةُ\s+/, '');
        const revType = sU.revelationType === 'Meccan' ? 'مكية' : 'مدنية';
        const bismillahPre = sU.number === 1 || sU.number === 9 ? 0 : 1;

        insertSurah.run(
          sU.number,
          sU.name,
          nameAr,
          sU.englishName,
          revType,
          qc?.revelation_order ?? 0,
          sU.ayahs.length,
          startPage,
          endPage,
          juzStart,
          bismillahPre
        );

        for (let j = 0; j < sU.ayahs.length; j++) {
          const aU = sU.ayahs[j];
          const aS = sS.ayahs[j];
          const cleanUthmani = aU.text.replace(/^\uFEFF/, '');
          const cleanSimple = aS.text.replace(/^\uFEFF/, '');
          const searchText = normalizeArabicForSearch(cleanSimple);
          const sajdaFlag = aU.sajda ? 1 : 0;

          insertAyah.run(
            aU.number,
            sU.number,
            aU.numberInSurah,
            `${sU.number}:${aU.numberInSurah}`,
            cleanUthmani,
            cleanSimple,
            searchText,
            aU.juz,
            aU.manzil,
            aU.page,
            aU.ruku,
            aU.hizbQuarter,
            sajdaFlag
          );
        }
      }
      db.exec('COMMIT;');
      console.log('Seeded 114 surahs and 6,236 ayahs in authentic Uthmani script.');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }

  // Seed 10 authentic Reciters if empty
  const reciterCount = (db.prepare('SELECT COUNT(*) as cnt FROM reciters').get() as { cnt: number }).cnt;
  if (reciterCount === 0 || force) {
    const reciters = [
      {
        slug: 'abdulrahman-al-sudais',
        name_ar: 'الشيخ عبد الرحمن السديس',
        name_en: 'Abdurrahman Al-Sudais',
        title_ar: 'إمام وخطيب المسجد الحرام',
        riwayah: 'حفص عن عاصم - مرتل',
        country: 'المملكة العربية السعودية',
        bio_ar: 'الشيخ الدكتور عبد الرحمن بن عبد العزيز السديس، الرئيس العام لشؤون المسجد الحرام والمسجد النبوي سابقاً وإمام وخطيب المسجد الحرام، يُعد من أشهر قراء العالم الإسلامي وأكثرهم تأثيراً بصوته الخاشع في التراويح والتهجد.',
        server_url: 'https://cdn.mp3quran.net/audio/abdulrahman-sudais/r1/',
        everyayah_folder: 'Abdurrahmaan_As-Sudais_192kbps',
        quran_com_id: 3,
        listen_count: 158420,
      },
      {
        slug: 'saud-al-shuraim',
        name_ar: 'الشيخ سعود الشريم',
        name_en: 'Saud Al-Shuraim',
        title_ar: 'إمام وخطيب المسجد الحرام',
        riwayah: 'حفص عن عاصم - مرتل',
        country: 'المملكة العربية السعودية',
        bio_ar: 'الشيخ الدكتور سعود بن إبراهيم الشريم، إمام وخطيب المسجد الحرام لأكثر من ثلاثة عقود، يتميز بأسلوبه الهادئ الرصين وتلاوته المتقنة التي تجمع بين الوقار والتدبر.',
        server_url: 'https://cdn.mp3quran.net/audio/saud-shuraim/r1/',
        everyayah_folder: 'Saood_ash-Shuraym_128kbps',
        quran_com_id: 10,
        listen_count: 132500,
      },
      {
        slug: 'maher-al-muaiqly',
        name_ar: 'الشيخ ماهر المعيقلي',
        name_en: 'Maher Al-Muaiqly',
        title_ar: 'إمام وخطيب المسجد الحرام',
        riwayah: 'حفص عن عاصم - مرتل',
        country: 'المملكة العربية السعودية',
        bio_ar: 'الشيخ الدكتور ماهر بن حمد المعيقلي، إمام وخطيب المسجد الحرام، حاز صوته العذب وتلاوته المتقنة محبة الملايين في مشارق الأرض ومغاربها.',
        server_url: 'https://cdn.mp3quran.net/audio/maher-muaiqly/r1/',
        everyayah_folder: 'MaherAlMuaiqly128kbps',
        quran_com_id: null,
        listen_count: 184900,
      },
      {
        slug: 'mishary-al-afasy',
        name_ar: 'الشيخ مشاري العفاسي',
        name_en: 'Mishary Rashid Alafasy',
        title_ar: 'إمام المسجد الكبير بالكويت',
        riwayah: 'حفص عن عاصم - مرتل',
        country: 'دولة الكويت',
        bio_ar: 'القارئ الشيخ مشاري بن راشد العفاسي، أحد أبرز قراء القرآن الكريم في العصر الحديث، يتميز بعذوبة الصوت وإتقان المقامات والقراءات.',
        server_url: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/',
        everyayah_folder: 'Alafasy_128kbps',
        quran_com_id: 7,
        listen_count: 196300,
      },
      {
        slug: 'abdulbasit-abdulsamad',
        name_ar: 'الشيخ عبد الباسط عبد الصمد',
        name_en: 'Abdulbasit Abdulsamad',
        title_ar: 'صوت مكة والحنجرة الذهبية',
        riwayah: 'حفص عن عاصم - مرتل',
        country: 'جمهورية مصر العربية',
        bio_ar: 'الشيخ عبد الباسط محمد عبد الصمد (رحمه الله)، أحد أعظم قراء القرآن الكريم في التاريخ الإسلامي، لُقّب بصوت مكة لجمال أدائه وروعة نفسه القرآني الفريد.',
        server_url: 'https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r3/',
        everyayah_folder: 'Abdul_Basit_Murattal_192kbps',
        quran_com_id: 2,
        listen_count: 164800,
      },
      {
        slug: 'muhammad-siddiq-al-minshawi',
        name_ar: 'الشيخ محمد صديق المنشاوي',
        name_en: 'Muhammad Siddiq Al-Minshawi',
        title_ar: 'القارئ الباكي الخاشع',
        riwayah: 'حفص عن عاصم - مرتل',
        country: 'جمهورية مصر العربية',
        bio_ar: 'الشيخ محمد صديق المنشاوي (رحمه الله)، رمز التلاوة الخاشعة المؤثرة، اشتهر بصدق الأداء وخشوع الصوت الذي يلامس القلوب قبل الآذان.',
        server_url: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r1/',
        everyayah_folder: 'Minshawy_Murattal_128kbps',
        quran_com_id: 9,
        listen_count: 149200,
      },
      {
        slug: 'mahmoud-khalil-al-husary',
        name_ar: 'الشيخ محمود خليل الحصري',
        name_en: 'Mahmoud Khalil Al-Husary',
        title_ar: 'شيخ المقارئ المصرية',
        riwayah: 'حفص عن عاصم - مرتل',
        country: 'جمهورية مصر العربية',
        bio_ar: 'الشيخ محمود خليل الحصري (رحمه الله)، أول من سجل المصحف المرتل صوتياً برواية حفص عن عاصم، يُعد مرجعاً أساسياً في التجويد وضبط مخارج الحروف.',
        server_url: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r1/',
        everyayah_folder: 'Husary_128kbps',
        quran_com_id: 6,
        listen_count: 138700,
      },
      {
        slug: 'yasser-al-dosari',
        name_ar: 'الشيخ ياسر الدوسري',
        name_en: 'Yasser Al-Dosari',
        title_ar: 'إمام وخطيب المسجد الحرام',
        riwayah: 'حفص عن عاصم - مرتل',
        country: 'المملكة العربية السعودية',
        bio_ar: 'الشيخ الدكتور ياسر بن راشد الدوسري، إمام وخطيب المسجد الحرام، يتميز بصوت شجي مؤثر وتلاوة خاشعة تجمع بين القوة والعذوبة.',
        server_url: 'https://cdn.mp3quran.net/audio/yasser-dosari/r1/',
        everyayah_folder: 'Yasser_Ad-Dussary_128kbps',
        quran_com_id: null,
        listen_count: 171400,
      },
      {
        slug: 'fares-abbad',
        name_ar: 'الشيخ فارس عباد',
        name_en: 'Fares Abbad',
        title_ar: 'القارئ ذو الصوت الشجي',
        riwayah: 'حفص عن عاصم - مرتل',
        country: 'الجمهورية اليمنية',
        bio_ar: 'الشيخ فارس عبد ربه محمد عباد، أحد القراء المتميزين في العالم العربي، اشتهر بصوته الندي العذب وإمامته في جامع علي بن أبي طالب بالدمام.',
        server_url: 'https://cdn.mp3quran.net/audio/fares-abbad/r1/',
        everyayah_folder: 'Fares_Abbad_64kbps',
        quran_com_id: null,
        listen_count: 112600,
      },
      {
        slug: 'ahmad-al-ajmi',
        name_ar: 'الشيخ أحمد العجمي',
        name_en: 'Ahmad Al-Ajmi',
        title_ar: 'القارئ الشيخ أحمد بن علي العجمي',
        riwayah: 'حفص عن عاصم - مرتل',
        country: 'المملكة العربية السعودية',
        bio_ar: 'الشيخ الدكتور أحمد بن علي العجمي، من كبار قراء القرآن الكريم في المملكة العربية السعودية، يتميز بصوت جهوري خاشع وتلاوة محببة لدى ملايين المستمعين.',
        server_url: 'https://cdn.mp3quran.net/audio/ahmad-ajmi/r1/',
        everyayah_folder: 'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net',
        quran_com_id: null,
        listen_count: 127900,
      },
    ];

    const insertReciter = db.prepare(`
      INSERT OR IGNORE INTO reciters
      (slug, name_ar, name_en, title_ar, riwayah, country, bio_ar, image_url, server_url, everyayah_folder, quran_com_id, listen_count, is_featured, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)
    `);
    for (const r of reciters) {
      insertReciter.run(
        r.slug,
        r.name_ar,
        r.name_en,
        r.title_ar,
        r.riwayah,
        r.country,
        r.bio_ar,
        '/images/emblem-medallion.jpg',
        r.server_url,
        r.everyayah_folder,
        r.quran_com_id,
        r.listen_count
      );
    }
    console.log('Seeded 10 authentic Quran reciters.');
  }

  // Seed authentic Adhkar & Duas
  const adhkarCount = (db.prepare('SELECT COUNT(*) as cnt FROM adhkar').get() as { cnt: number }).cnt;
  if (adhkarCount === 0 || force) {
    if (force) db.exec('DELETE FROM adhkar;');
    const adhkarList = [
      // أذكار الصباح
      {
        category: 'morning',
        category_label: 'أذكار الصباح',
        title: 'آية الكرسي',
        text_ar: 'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ',
        fadl: 'من قالها حين يصبح أُجير من الجن حتى يمسي، ومن قالها حين يمسي أُجير منهم حتى يصبح.',
        reference: 'سورة البقرة: 255 — رواه الحاكم',
        repeat_count: 1,
      },
      {
        category: 'morning',
        category_label: 'أذكار الصباح',
        title: 'سيد الاستغفار',
        text_ar: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ.',
        fadl: 'من قالها موقناً بها حين يصبح فمات من يومه دخل الجنة، ومن قالها موقناً بها حين يمسي فمات من ليلته دخل الجنة.',
        reference: 'صحيح البخاري',
        repeat_count: 1,
      },
      {
        category: 'morning',
        category_label: 'أذكار الصباح',
        title: 'أصبحنا وأصبح الملك لله',
        text_ar: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ.',
        fadl: 'دعاء جامع لافتتاح اليوم بطلب الخير والاستعاذة من الشر والكسل.',
        reference: 'صحيح مسلم',
        repeat_count: 1,
      },
      {
        category: 'morning',
        category_label: 'أذكار الصباح',
        title: 'الحفظ من كل ضر',
        text_ar: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ.',
        fadl: 'من قالها ثلاثاً إذا أصبح لم تصبه فجأة بلاء حتى يمسي، ومن قالها ثلاثاً إذا أمسى لم تصبه فجأة بلاء حتى يصبح.',
        reference: 'أبو داود والترمذي',
        repeat_count: 3,
      },
      {
        category: 'morning',
        category_label: 'أذكار الصباح',
        title: 'سبحان الله وبحمده',
        text_ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.',
        fadl: 'من قالها مائة مرة حين يصبح وحين يمسي لم يأتِ أحد يوم القيامة بأفضل مما جاء به إلا أحد قال مثل ما قال أو زاد عليه.',
        reference: 'صحيح مسلم',
        repeat_count: 100,
      },
      {
        category: 'morning',
        category_label: 'أذكار الصباح',
        title: 'حسبي الله لا إله إلا هو',
        text_ar: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ.',
        fadl: 'من قالها حين يصبح وحين يمسي سبع مرات كفاه الله ما أهمه من أمر الدنيا والآخرة.',
        reference: 'سورة التوبة: 129 — سنن أبي داود',
        repeat_count: 7,
      },
      // أذكار المساء
      {
        category: 'evening',
        category_label: 'أذكار المساء',
        title: 'أمسينا وأمسى الملك لله',
        text_ar: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ.',
        fadl: 'تُقال عند دخول المساء تفويضاً للأمر إلى الله تعالى وطلب الحفظ والخير.',
        reference: 'صحيح مسلم',
        repeat_count: 1,
      },
      {
        category: 'evening',
        category_label: 'أذكار المساء',
        title: 'المعوذات الثلاث',
        text_ar: 'قُلْ هُوَ اللَّهُ أَحَدٌ ۝ قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ قُلْ أَعُوذُ بِرَبِّ النَّاسِ.',
        fadl: 'من قرأ الإخلاص والمعوذتين ثلاث مرات حين يمسي وحين يصبح كفته من كل شيء.',
        reference: 'أبو داود والترمذي',
        repeat_count: 3,
      },
      {
        category: 'evening',
        category_label: 'أذكار المساء',
        title: 'التحصن بكلمات الله التامات',
        text_ar: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.',
        fadl: 'من قالها حين يمسي ثلاث مرات لم يضره لدغ حية أو سوء في تلك الليلة.',
        reference: 'صحيح مسلم',
        repeat_count: 3,
      },
      {
        category: 'evening',
        category_label: 'أذكار المساء',
        title: 'الرضا بالله وبالإسلام وبمحمد ﷺ',
        text_ar: 'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا.',
        fadl: 'من قالها ثلاثاً حين يصبح وحين يمسي كان حقاً على الله أن يرضيه يوم القيامة.',
        reference: 'أحمد وأبو داود والترمذي',
        repeat_count: 3,
      },
      {
        category: 'evening',
        category_label: 'أذكار المساء',
        title: 'دعاء العافية في الدنيا والآخرة',
        text_ar: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي، اللَّهُمَّ اسْتُرْ عَوْرَاتِي، وَآمِنْ رَوْعَاتِي، اللَّهُمَّ احْفَظْنِي مِنْ بَيْنِ يَدَيَّ، وَمِنْ خَلْفِي، وَعَنْ يَمِينِي، وَعَنْ شِمَالِي، وَمِنْ فَوْقِي، وَأَعُوذُ بِعَظَمَتِكَ أَنْ أُغْتَالَ مِنْ تَحْتِي.',
        fadl: 'لم يكن النبي ﷺ يدع هؤلاء الدعوات حين يمسي وحين يصبح.',
        reference: 'سنن أبي داود وابن ماجه',
        repeat_count: 1,
      },
      // أذكار الصلاة
      {
        category: 'prayer',
        category_label: 'أذكار الصلاة',
        title: 'الاستغفار بعد السلام',
        text_ar: 'أَسْتَغْفِرُ اللَّهَ (ثَلَاثًا) اللَّهُمَّ أَنْتَ السَّلَامُ وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ.',
        fadl: 'كان رسول الله ﷺ إذا انصرف من صلاته استغفر ثلاثاً وقال هذا الذكر.',
        reference: 'صحيح مسلم',
        repeat_count: 1,
      },
      {
        category: 'prayer',
        category_label: 'أذكار الصلاة',
        title: 'التهليل بعد الفريضة',
        text_ar: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، اللَّهُمَّ لَا مَانِعَ لِمَا أَعْطَيْتَ، وَلَا مُعْطِيَ لِمَا مَنَعْتَ، وَلَا يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ.',
        fadl: 'ذكر مأثور دبر كل صلاة مكتوبة.',
        reference: 'متفق عليه',
        repeat_count: 1,
      },
      {
        category: 'prayer',
        category_label: 'أذكار الصلاة',
        title: 'التسبيح دبر الصلاة',
        text_ar: 'سُبْحَانَ اللَّهِ (٣٣) وَالْحَمْدُ لِلَّهِ (٣٣) وَاللَّهُ أَكْبَرُ (٣٣)، وَتَمَامُ الْمِائَةِ: لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
        fadl: 'من سبح الله دبر كل صلاة ثلاثاً وثلاثين وحمده وكبره وختم بلا إله إلا الله غُفرت خطاياه وإن كانت مثل زبد البحر.',
        reference: 'صحيح مسلم',
        repeat_count: 33,
      },
      {
        category: 'prayer',
        category_label: 'أذكار الصلاة',
        title: 'دعاء الإعانة على الذكر والشكر',
        text_ar: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ، وَشُكْرِكَ، وَحُسْنِ عِبَادَتِكَ.',
        fadl: 'أوصى النبي ﷺ معاذ بن جبل ألا يدع قولها دبر كل صلاة.',
        reference: 'سنن أبي داود والنسائي',
        repeat_count: 1,
      },
      // أذكار النوم والاستيقاظ
      {
        category: 'sleep',
        category_label: 'أذكار النوم والاستيقاظ',
        title: 'دعاء قبل النوم',
        text_ar: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا.',
        fadl: 'كان النبي ﷺ إذا أخذ مضجعه من الليل وضع يده تحت خده ثم يقول هذا الدعاء.',
        reference: 'صحيح البخاري',
        repeat_count: 1,
      },
      {
        category: 'sleep',
        category_label: 'أذكار النوم والاستيقاظ',
        title: 'تفويض النفس عند النوم',
        text_ar: 'بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي، وَبِكَ أَرْفَعُهُ، فَإِنْ أَمْسَكْتَ نَفْسِي فَارْحَمْهَا، وَإِنْ أَرْسَلْتَهَا فَاحْفَظْهَا بِمَا تَحْفَظُ بِهِ عِبَادَكَ الصَّالِحِينَ.',
        fadl: 'من السنة النبوية عند الاضطجاع للنوم.',
        reference: 'متفق عليه',
        repeat_count: 1,
      },
      {
        category: 'sleep',
        category_label: 'أذكار النوم والاستيقاظ',
        title: 'تسبيح النوم (التسبيح الفاطمي)',
        text_ar: 'سُبْحَانَ اللَّهِ (٣٣) وَالْحَمْدُ لِلَّهِ (٣٣) وَاللَّهُ أَكْبَرُ (٣٤).',
        fadl: 'خير للمسلم عند نومه من خادم، ويعين على القوة والبركة.',
        reference: 'متفق عليه',
        repeat_count: 34,
      },
      {
        category: 'sleep',
        category_label: 'أذكار النوم والاستيقاظ',
        title: 'دعاء الاستيقاظ من النوم',
        text_ar: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ.',
        fadl: 'كان النبي ﷺ إذا استيقظ من منامه حمد الله بهذا الذكر العظيم.',
        reference: 'صحيح البخاري',
        repeat_count: 1,
      },
      // أدعية قرآنية ونبوية
      {
        category: 'duas',
        category_label: 'أدعية قرآنية ونبوية',
        title: 'دعاء الحسنات في الدارين',
        text_ar: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ.',
        fadl: 'كان أكثر دعاء النبي ﷺ، جامع لخيري الدنيا والآخرة.',
        reference: 'سورة البقرة: 201 — متفق عليه',
        repeat_count: 1,
      },
      {
        category: 'duas',
        category_label: 'أدعية قرآنية ونبوية',
        title: 'دعاء الثبات على الهداية',
        text_ar: 'رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِن لَّدُنكَ رَحْمَةً ۚ إِنَّكَ أَنتَ الْوَهَّابُ.',
        fadl: 'دعاء الراسخين في العلم بطلب الثبات والرحمة.',
        reference: 'سورة آل عمران: 8',
        repeat_count: 1,
      },
      {
        category: 'duas',
        category_label: 'أدعية قرآنية ونبوية',
        title: 'دعاء انشراح الصدر وتيسير الأمر',
        text_ar: 'رَبِّ اشْرَحْ لِي صَدْرِي ۝ وَيَسِّرْ لِي أَمْرِي ۝ وَاحْلُلْ عُقْدَةً مِّن لِّسَانِي ۝ يَفْقَهُوا قَوْلِي.',
        fadl: 'دعاء نبي الله موسى عليه السلام عند الشدائد والمهام العظيمة.',
        reference: 'سورة طه: 25-28',
        repeat_count: 1,
      },
      {
        category: 'duas',
        category_label: 'أدعية قرآنية ونبوية',
        title: 'دعاء الكرب والتسبيح (دعوة ذي النون)',
        text_ar: 'لَّا إِلَٰهَ إِلَّا أَنتَ سُبْحَانَكَ إِنِّي كُنتُ مِنَ الظَّالِمِينَ.',
        fadl: 'لم يدعُ بها رجل مسلم في شيء قط إلا استجاب الله له.',
        reference: 'سورة الأنبياء: 87 — سنن الترمذي',
        repeat_count: 3,
      },
      {
        category: 'duas',
        category_label: 'أدعية قرآنية ونبوية',
        title: 'دعاء الهدى والتقى والغنى',
        text_ar: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَى وَالتُّقَى وَالْعَفَافَ وَالْغِنَى.',
        fadl: 'من جوامع الدعاء النبوي لصلاح القلب والجوارح.',
        reference: 'صحيح مسلم',
        repeat_count: 1,
      },
      {
        category: 'duas',
        category_label: 'أدعية قرآنية ونبوية',
        title: 'دعاء تثبيت القلب',
        text_ar: 'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ.',
        fadl: 'كان أكثر دعاء النبي ﷺ لثبات الإيمان.',
        reference: 'سنن الترمذي',
        repeat_count: 1,
      },
    ];

    const insertDhikr = db.prepare(`
      INSERT INTO adhkar (category, category_label, title, text_ar, fadl, reference, repeat_count, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    adhkarList.forEach((d, idx) => {
      insertDhikr.run(d.category, d.category_label, d.title, d.text_ar, d.fadl, d.reference, d.repeat_count, idx + 1);
    });
    console.log('Seeded authentic Adhkar & Duas.');
  }

  // Seed Articles
  const articleCount = (db.prepare('SELECT COUNT(*) as cnt FROM articles').get() as { cnt: number }).cnt;
  if (articleCount === 0 || force) {
    const articles = [
      {
        slug: 'tadabbur-al-quran-keys',
        title: 'مفاتيح تدبّر القرآن الكريم في حياتنا اليومية',
        excerpt: 'كيف نحول القراءة اليومية إلى رحلة قلبية عميقة تلامس الروح وتنير البصيرة؟ تعرف على آداب التدبر وخطواته العملية.',
        content: `إن القرآن الكريم هو كتاب الهداية والنور، وقد أنزله الله تعالى لنتدبّر آياته ونعمل بأحكامه، قال سبحانه: ﴿كِتَابٌ أَنزَلْنَاهُ إِلَيْكَ مُبَارَكٌ لِّيَدَّبَّرُوا آيَاتِهِ وَلِيَتَذَكَّرَ أُولُو الْأَلْبَابِ﴾.\n\nأولاً: تهيئة القلب واستحضار النية قبل الشروع في التلاوة، والبدء بالاستعاذة والبسملة بتأنٍ وخشوع.\n\nثانياً: القراءة بتدبر وبطء دون عجلة، مع التوقف عند الآيات التي تحرك القلب وتكرارها، والرجوع إلى كتب التفسير الموثوقة كالتفسير الميسر وتفسير السعدي وتفسير ابن كثير لفهم المعنى الدقيق.\n\nثالثاً: ربط الآيات بالواقع العملي، بسؤال النفس: ما الذي تطلب مني هذه الآية أن أصلحه في قلبي وسلوكي اليوم؟`,
        category: 'تدبّر القرآن',
        author: 'هيئة تحرير نور القرآن',
        read_minutes: 4,
      },
      {
        slug: 'virtues-of-surah-al-kahf',
        title: 'أنوار سورة الكهف وهداياتها الأربع للمسلم',
        excerpt: 'تأملات في القصص الأربع التي جمعتها سورة الكهف: أصحاب الكهف، صاحب الجنتين، موسى والخضر، وذو القرنين.',
        content: `تتوسط سورة الكهف القرآن الكريم وتحمل في طياتها أربع قصص عظيمة تعالج أربع فتن كبرى يمر بها الإنسان: فتنة الدين، وفتنة المال، وفتنة العلم، وفتنة الملك والسلطان.\n\nكما ورد في السنة النبوية الصحيحة الحث على قراءتها يوم الجمعة؛ فعن أبي سعيد الخدري رضي الله عنه أن النبي ﷺ قال: «من قرأ سورة الكهف في يوم الجمعة أضاء له من النور ما بين الجمعتين».\n\nوفيها تذكير دائم بأن الفرار إلى الله هو العصمة عند الفتن، وأن التواضع للعلم وأدب المتعلم مع معلمه هما طريق الحكمة، وأن تمكين القوة في الأرض يجب أن يُسخّر في العدل والإصلاح.`,
        category: 'هدايات السور',
        author: 'د. عبد الله المنصور',
        read_minutes: 5,
      },
      {
        slug: 'etiquette-of-memorizing-quran',
        title: 'الطريقة المنهجية لحفظ القرآن الكريم وتثبيته',
        excerpt: 'خطوات عملية مجربة لإتقان الحفظ والربط بين الآيات والمحافظة على الورد اليومي للمراجعة.',
        content: `حفظ كتاب الله شرف عظيم ومنحة ربانية تُنال بالصدق والمواظبة. ولإتقان الحفظ وتثبيته ينصح أهل العلم بالالتزام بمصحف واحد ذي رسم واضح كالرسم العثماني لتثبت صورة الصفحة في الذهن.\n\nكما يُستحب تقسيم الحفظ إلى ورد صغير متقن مع سماع التلاوة المجودة من القراء المتقنين كالشيخ محمود خليل الحصري أو الشيخ محمد صديق المنشاوي لضبط النطق والتجويد قبل الحفظ.\n\nولا يقل تعهد المحفوظ أهمية عن الحفظ الجديد؛ فالمراجعة اليومية المنتظمة هي سر دوام التثبيت وإشراق القلب بالقرآن.`,
        category: 'علوم القرآن',
        author: 'الشيخ محمد السالم',
        read_minutes: 6,
      },
    ];

    const insertArticle = db.prepare(`
      INSERT OR IGNORE INTO articles (slug, title, excerpt, content, category, author, read_minutes, is_published)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `);
    for (const a of articles) {
      insertArticle.run(a.slug, a.title, a.excerpt, a.content, a.category, a.author, a.read_minutes);
    }
    console.log('Seeded articles.');
  }

  // Seed Site Settings
  const settings: Array<[string, string, string]> = [
    ['site_name', 'نور القرآن', 'اسم الموقع'],
    ['site_tagline', 'منصة إسلامية متكاملة للقرآن الكريم والتلاوات والتفسير والأذكار', 'الوصف المختصر للموقع'],
    ['daily_ayah_mode', 'auto', 'وضع آية اليوم (auto تلقائي يومي / custom مخصص)'],
    ['daily_ayah_custom_key', '2:286', 'مفتاح الآية المخصصة لآية اليوم'],
    ['default_reciter_id', '4', 'القارئ الافتراضي للمشغل'],
    ['announcement_banner', 'مرحباً بكم في منصة نور القرآن — نسأل الله أن يجعل القرآن ربيع قلوبنا ونور صدورنا.', 'شريط الإعلانات'],
  ];
  const insertSetting = db.prepare(`
    INSERT OR IGNORE INTO site_settings (key, value, label_ar) VALUES (?, ?, ?)
  `);
  for (const [k, v, l] of settings) {
    insertSetting.run(k, v, l);
  }

  // Seed Admin & Demo User
  const existingAdmin = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@nooralquran.com');
  if (!existingAdmin) {
    db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
      .run('مدير المنصة', 'admin@nooralquran.com', hashPassword('Admin@2026!'), 'admin');
  }
  const existingDemo = db.prepare('SELECT id FROM users WHERE email = ?').get('user@nooralquran.com');
  if (!existingDemo) {
    db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
      .run('عبد الله القارئ', 'user@nooralquran.com', hashPassword('User@2026!'), 'user');
  }

  console.log('Database seeding completed successfully.');
}

// Allow running directly via `tsx server/seed.ts`
if (import.meta.url === `file://${process.argv[1]}`) {
  ensureSeeded(process.argv.includes('--force'))
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}

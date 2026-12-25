import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: 28,
            paddingBottom: 24,
            borderBottom: '1px solid rgba(212,175,55,0.2)',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <BookOpen size={22} color="#d4af37" />
              <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', fontWeight: 700, color: '#fff' }}>
                نور القرآن
              </span>
            </div>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'rgba(255,255,255,0.75)' }}>
              منصة إسلامية متكاملة لقراءة القرآن الكريم بالرسم العثماني الصحيح، والاستماع للتلاوات الخاشعة، وتدبّر التفسير والأذكار اليومية.
            </p>
          </div>

          <div>
            <h4 style={{ margin: '0 0 10px', color: '#ebd8a0', fontSize: '1rem' }}>أقسام المنصة</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.9rem' }}>
              <Link to="/mushaf">المصحف الشريف</Link>
              <Link to="/reciters">مكتبة القراء</Link>
              <Link to="/tafsir">التفسير والترجمة</Link>
              <Link to="/index">الفهرس والبحث</Link>
            </div>
          </div>

          <div>
            <h4 style={{ margin: '0 0 10px', color: '#ebd8a0', fontSize: '1rem' }}>الذكر والتدبر</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: '0.9rem' }}>
              <Link to="/adhkar">الأذكار والمسبحة الإلكترونية</Link>
              <Link to="/favorites">المفضلة والملاحظات</Link>
              <Link to="/articles">مقالات وتأملات قرآنية</Link>
              <Link to="/admin">لوحة تحكم الإدارة</Link>
            </div>
          </div>
        </div>

        <div
          style={{
            paddingTop: 18,
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            fontSize: '0.84rem',
            color: 'rgba(255,255,255,0.65)',
          }}
        >
          <span>© {new Date().getFullYear()} منصة نور القرآن — النص القرآني بالرسم العثماني الموثق</span>
          <span>نسأل الله أن يجعله صدقةً جارية ونفعاً للمسلمين</span>
        </div>
      </div>
    </footer>
  );
}

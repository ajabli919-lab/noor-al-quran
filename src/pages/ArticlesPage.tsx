import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import { Article } from '../types';
import { apiFetch } from '../utils/api';
import { toArabicDigits } from '../utils/quranHelpers';

export function ArticlesPage() {
  const { slug } = useParams();
  const [articles, setArticles] = useState<Article[]>([]);
  const [article, setArticle] = useState<Article | null>(null);

  useEffect(() => {
    if (slug) {
      apiFetch<{ article: Article }>(`/api/articles/${encodeURIComponent(slug)}`)
        .then((res) => {
          setArticle(res.article);
          document.title = `${res.article.title} | نور القرآن`;
        })
        .catch(() => setArticle(null));
    } else {
      document.title = 'المقالات والتأملات القرآنية | نور القرآن';
      apiFetch<{ articles: Article[] }>('/api/articles')
        .then((res) => setArticles(res.articles))
        .catch(() => {});
    }
  }, [slug]);

  if (slug) {
    return (
      <main className="page-section">
        <div className="container" style={{ maxWidth: 820 }}>
          <Link to="/articles" className="btn btn-outline btn-sm" style={{ marginBottom: 18 }}>
            <ArrowRight size={15} />
            <span>العودة إلى المقالات</span>
          </Link>

          {article ? (
            <article className="card" style={{ padding: 32 }}>
              <span className="badge badge-gold" style={{ marginBottom: 12 }}>
                {article.category}
              </span>
              <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2.1rem', margin: '0 0 10px' }}>
                {article.title}
              </h1>
              <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 24 }}>
                بقلم: {article.author} • {toArabicDigits(article.read_minutes)} دقائق للقراءة
              </div>
              <div style={{ fontSize: '1.1rem', lineHeight: 2.05, whiteSpace: 'pre-line' }}>
                {article.content}
              </div>
            </article>
          ) : (
            <div className="card" style={{ padding: 30 }}>المقال غير موجود.</div>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="page-section">
      <div className="container">
        <div className="section-header">
          <div>
            <h1 className="section-title">المقالات والتأملات القرآنية</h1>
            <p className="section-subtitle">محتوى إيماني وعلمي موثوق في علوم القرآن والتدبر</p>
          </div>
        </div>

        <div className="grid-3">
          {articles.map((a) => (
            <Link key={a.id} to={`/articles/${a.slug}`} className="card card-interactive" style={{ padding: 24 }}>
              <span className="badge badge-gold" style={{ marginBottom: 10 }}>{a.category}</span>
              <h2 style={{ margin: '0 0 8px', fontSize: '1.22rem', fontFamily: 'var(--font-display)' }}>{a.title}</h2>
              <p style={{ margin: '0 0 14px', color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                {a.excerpt}
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                <BookOpen size={14} />
                <span>{a.author} • {toArabicDigits(a.read_minutes)} دقائق</span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}

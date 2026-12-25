import React, { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import {
  BookOpen,
  Moon,
  Sun,
  User,
  Menu,
  X,
  Shield,
  LogOut,
  Heart,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useReading } from '../contexts/ReadingContext';

export function Navbar() {
  const { user, isAdmin, setAuthModalOpen, logout } = useAuth();
  const { theme, toggleTheme } = useReading();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { to: '/', label: 'الرئيسية', end: true },
    { to: '/mushaf', label: 'المصحف الشريف' },
    { to: '/reciters', label: 'القراء' },
    { to: '/tafsir', label: 'التفسير والترجمة' },
    { to: '/index', label: 'الفهرس والبحث' },
    { to: '/adhkar', label: 'الأذكار والتسبيح' },
    { to: '/favorites', label: 'المفضلة' },
  ];

  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link to="/" className="brand-link" id="nav-brand-logo">
          <div className="brand-emblem">
            <BookOpen size={22} />
          </div>
          <div>
            <div className="brand-title">نور القرآن</div>
            <span className="brand-subtitle">المصحف الشريف • التلاوات • التفسير</span>
          </div>
        </Link>

        <nav className="main-nav" aria-label="التنقل الرئيسي">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              {item.label}
            </NavLink>
          ))}
          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              لوحة الإدارة
            </NavLink>
          )}
        </nav>

        <div className="header-actions">
          <button
            type="button"
            id="theme-toggle-btn"
            className="icon-btn"
            onClick={toggleTheme}
            title={theme === 'light' ? 'تفعيل الوضع الليلي' : 'تفعيل الوضع النهاري'}
            aria-label="تبديل الوضع الليلي والنهاري"
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>

          <Link
            to="/favorites"
            className="icon-btn"
            title="المفضلة والملاحظات"
            aria-label="المفضلة"
          >
            <Heart size={18} />
          </Link>

          {user ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {isAdmin && (
                <Link to="/admin" className="btn btn-gold btn-sm" id="nav-admin-btn">
                  <Shield size={15} />
                  <span>الإدارة</span>
                </Link>
              )}
              <button
                type="button"
                id="logout-btn"
                className="icon-btn"
                onClick={logout}
                title={`تسجيل الخروج (${user.name})`}
                aria-label="تسجيل الخروج"
              >
                <LogOut size={17} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              id="open-auth-btn"
              className="btn btn-gold btn-sm"
              onClick={() => setAuthModalOpen(true)}
            >
              <User size={15} />
              <span>حسابي</span>
            </button>
          )}

          <button
            type="button"
            id="mobile-menu-toggle"
            className="icon-btn mobile-menu-btn"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="القائمة"
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          style={{
            background: '#062119',
            borderTop: '1px solid rgba(212, 175, 55, 0.25)',
            padding: '12px 20px 18px',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
            <NavLink
              to="/articles"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              مقالات وتأملات
            </NavLink>
            <NavLink
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              لوحة الإدارة
            </NavLink>
          </div>
        </div>
      )}
    </header>
  );
}

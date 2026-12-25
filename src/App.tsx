import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ReadingProvider } from './contexts/ReadingContext';
import { AudioProvider } from './contexts/AudioContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { AudioPlayerBar } from './components/AudioPlayerBar';
import { AuthModal } from './components/AuthModal';
import { HomePage } from './pages/HomePage';
import { MushafPage } from './pages/MushafPage';
import { RecitersPage } from './pages/RecitersPage';
import { ReciterDetailPage } from './pages/ReciterDetailPage';
import { TafsirPage } from './pages/TafsirPage';
import { IndexSearchPage } from './pages/IndexSearchPage';
import { AdhkarPage } from './pages/AdhkarPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { ArticlesPage } from './pages/ArticlesPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ReadingProvider>
          <AudioProvider>
            <div className="app-shell">
              <Navbar />
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/mushaf" element={<MushafPage />} />
                <Route path="/mushaf/surah/:surahId" element={<MushafPage />} />
                <Route path="/mushaf/page/:pageId" element={<MushafPage />} />
                <Route path="/mushaf/juz/:juzId" element={<MushafPage />} />
                <Route path="/reciters" element={<RecitersPage />} />
                <Route path="/reciters/:id" element={<ReciterDetailPage />} />
                <Route path="/tafsir" element={<TafsirPage />} />
                <Route path="/tafsir/:surahId/:ayahId" element={<TafsirPage />} />
                <Route path="/index" element={<IndexSearchPage />} />
                <Route path="/adhkar" element={<AdhkarPage />} />
                <Route path="/favorites" element={<FavoritesPage />} />
                <Route path="/articles" element={<ArticlesPage />} />
                <Route path="/articles/:slug" element={<ArticlesPage />} />
                <Route path="/admin" element={<AdminDashboardPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
              <Footer />
              <AudioPlayerBar />
              <AuthModal />
            </div>
          </AudioProvider>
        </ReadingProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;

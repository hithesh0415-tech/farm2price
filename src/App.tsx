import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Monitor, Smartphone } from 'lucide-react';
import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import { ViewModeProvider, useViewMode } from './context/ViewModeContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ProtectedAdminRoute } from './components/ProtectedAdminRoute';
import { HomePage } from './pages/HomePage';
import { MarketPricesPage } from './pages/MarketPricesPage';
import { PriceComparisonPage } from './pages/PriceComparisonPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { UserLoginPage } from './pages/UserLoginPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

function AppShell() {
  const { viewMode, setViewMode, isEmbedded } = useViewMode();
  const location = useLocation();

  if (!isEmbedded && viewMode === 'mobile') {
    const basePrefix = import.meta.env.BASE_URL.replace(/\/+$/, '');
    const iframeSrc = `${basePrefix}${location.pathname}${location.search}` || '/';
    return (
      <div className="min-h-screen bg-[#12372A] flex flex-col items-center justify-start py-4 px-3 sm:py-6">
        <div className="mb-4 flex flex-wrap items-center justify-center gap-3 rounded-2xl bg-white/10 border border-white/15 px-4 py-2 text-white backdrop-blur-xs">
          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#F4C430]">
            <Smartphone className="h-4 w-4" />
            Mobile View (390px)
          </span>
          <button
            type="button"
            onClick={() => setViewMode('website')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-extrabold text-[#12372A] hover:bg-[#FAF8F2] transition cursor-pointer"
          >
            <Monitor className="h-3.5 w-3.5" />
            <span>Switch to Website View</span>
          </button>
        </div>

        <div className="w-full max-w-[390px] h-[82vh] min-h-[600px] max-h-[844px] rounded-[2.25rem] border-[8px] border-[#0A2018] bg-[#FAF8F2] shadow-2xl overflow-hidden">
          <iframe
            title="Farm2Price Mobile View"
            src={iframeSrc}
            className="h-full w-full border-0 bg-[#FAF8F2]"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F2] overflow-x-hidden">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/prices" element={<MarketPricesPage />} />
          <Route path="/compare" element={<PriceComparisonPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/login" element={<UserLoginPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route
            path="/admin"
            element={
              <ProtectedAdminRoute>
                <AdminDashboardPage />
              </ProtectedAdminRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <ViewModeProvider>
          <BrowserRouter basename={import.meta.env.BASE_URL}>
            <AppShell />
          </BrowserRouter>
        </ViewModeProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;

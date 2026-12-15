import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Apple,
  BarChart3,
  Carrot,
  Globe,
  Home,
  Info,
  LayoutDashboard,
  LogIn,
  LogOut,
  Mail,
  Menu,
  Monitor,
  ShieldCheck,
  Smartphone,
  Store,
  User,
  Wheat,
  X,
} from 'lucide-react';
import { Farm2PriceLogo } from './Farm2PriceLogo';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useViewMode } from '../context/ViewModeContext';

export function Navbar() {
  const { lang, setLang, t } = useLanguage();
  const { user, admin, logoutUser, logoutAdmin } = useAuth();
  const { viewMode, setViewMode, isEmbedded } = useViewMode();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  const handleAdminLogout = async () => {
    await logoutAdmin();
    setMenuOpen(false);
    navigate('/');
  };

  const handleUserLogout = () => {
    logoutUser();
    setMenuOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-[#E2E8DF] shadow-xs">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-3 sm:px-6 lg:px-8 gap-2">
        {/* Left: Farm2Price Logo and Name */}
        <Link to="/" className="focus:outline-none shrink-0">
          <Farm2PriceLogo variant="light-bg" size="sm" />
        </Link>

        {/* Right: View Switcher, Language Switcher, Active User/Admin Pill, and Hamburger Menu */}
        <div className="flex items-center gap-1.5 sm:gap-3">
          {!isEmbedded && (
            <div
              className="hidden md:inline-flex items-center rounded-full border border-[#D4DFD0] bg-[#FAF8F2] p-0.5 text-xs font-semibold"
              role="group"
              aria-label="Website or Mobile view"
            >
              <button
                type="button"
                onClick={() => setViewMode('website')}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition cursor-pointer ${
                  viewMode === 'website'
                    ? 'bg-[#12372A] text-white shadow-xs'
                    : 'text-[#35523A] hover:text-[#12372A]'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>Website</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('mobile')}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition cursor-pointer ${
                  viewMode === 'mobile'
                    ? 'bg-[#12372A] text-white shadow-xs'
                    : 'text-[#35523A] hover:text-[#12372A]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Mobile</span>
              </button>
            </div>
          )}
          {admin && (
            <Link
              to="/admin"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#12372A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1B4D3E] transition"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#F4C430]" />
              <span>{t('navAdminDashboard')}</span>
            </Link>
          )}

          {!admin && user && (
            <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#EBF5EC] border border-[#C6E1C8] px-3 py-1.5 text-xs font-semibold text-[#1E5631]">
              <User className="h-3.5 w-3.5" />
              <span className="max-w-[120px] truncate">{user.displayName}</span>
            </div>
          )}

          {/* English / ಕನ್ನಡ Language Toggle */}
          <div
            className="inline-flex items-center rounded-full border border-[#D4DFD0] bg-[#FAF8F2] p-0.5 text-xs font-semibold"
            role="group"
            aria-label="Language selection"
          >
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`rounded-full px-2 sm:px-2.5 py-1 transition cursor-pointer ${
                lang === 'en'
                  ? 'bg-[#2E7D32] text-white shadow-xs'
                  : 'text-[#35523A] hover:text-[#12372A]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('kn')}
              className={`rounded-full px-2 sm:px-2.5 py-1 transition cursor-pointer ${
                lang === 'kn'
                  ? 'bg-[#2E7D32] text-white shadow-xs'
                  : 'text-[#35523A] hover:text-[#12372A]'
              }`}
            >
              ಕನ್ನಡ
            </button>
          </div>

          {/* Hamburger Menu Button */}
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? t('closeMenu') : t('menuLabel')}
            data-testid="hamburger-menu-btn"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D4DFD0] bg-white text-[#12372A] hover:bg-[#F1F6EF] transition cursor-pointer"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Hamburger Drawer Menu */}
      {menuOpen && (
        <div className="border-t border-[#E2E8DF] bg-white shadow-lg">
          <nav
            aria-label="Main navigation"
            className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8"
          >
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
              <MenuLink to="/" icon={<Home className="h-4 w-4" />} label={t('navHome')} />
              <MenuLink
                to="/prices"
                icon={<Store className="h-4 w-4" />}
                label={t('navMarketPrices')}
              />
              <MenuLink
                to="/compare"
                icon={<BarChart3 className="h-4 w-4" />}
                label={t('navPriceComparison')}
              />
              <MenuLink
                to="/prices?category=fruits"
                icon={<Apple className="h-4 w-4" />}
                label={t('navFruits')}
              />
              <MenuLink
                to="/prices?category=vegetables"
                icon={<Carrot className="h-4 w-4" />}
                label={t('navVegetables')}
              />
              <MenuLink
                to="/prices?category=grains"
                icon={<Wheat className="h-4 w-4" />}
                label={t('navGrains')}
              />
              <MenuLink to="/about" icon={<Info className="h-4 w-4" />} label={t('navAbout')} />
              <MenuLink to="/contact" icon={<Mail className="h-4 w-4" />} label={t('navContact')} />

              {!user && (
                <MenuLink
                  to="/login"
                  icon={<LogIn className="h-4 w-4" />}
                  label={t('navUserLogin')}
                />
              )}
              {user && (
                <button
                  type="button"
                  onClick={handleUserLogout}
                  className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-[#1E4D3B] hover:bg-[#F1F6EF] transition text-left cursor-pointer"
                >
                  <LogOut className="h-4 w-4 text-[#2E7D32]" />
                  <span>
                    {t('navLogoutUser')} ({user.displayName})
                  </span>
                </button>
              )}

              {admin ? (
                <>
                  <MenuLink
                    to="/admin"
                    icon={<LayoutDashboard className="h-4 w-4" />}
                    label={t('navAdminDashboard')}
                    highlight
                  />
                  <button
                    type="button"
                    onClick={handleAdminLogout}
                    className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50 transition text-left cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>{t('navLogoutAdmin')}</span>
                  </button>
                </>
              ) : (
                <MenuLink
                  to="/admin/login"
                  icon={<ShieldCheck className="h-4 w-4" />}
                  label={t('navAdminLogin')}
                  highlight
                />
              )}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-[#E8EDE5] pt-3 text-xs text-[#436850]">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Globe className="h-3.5 w-3.5" />
                English / ಕನ್ನಡ
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setLang('en')}
                  className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                    lang === 'en' ? 'bg-[#12372A] text-white' : 'bg-[#F1F6EF] text-[#12372A]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLang('kn')}
                  className={`rounded-lg px-2.5 py-1 font-semibold cursor-pointer ${
                    lang === 'kn' ? 'bg-[#12372A] text-white' : 'bg-[#F1F6EF] text-[#12372A]'
                  }`}
                >
                  ಕನ್ನಡ
                </button>
              </div>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

function MenuLink({
  to,
  icon,
  label,
  highlight = false,
}: {
  to: string;
  icon: React.ReactNode;
  label: string;
  highlight?: boolean;
}) {
  return (
    <Link
      to={to}
      className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
        highlight
          ? 'bg-[#12372A] text-white hover:bg-[#1E4D3B]'
          : 'text-[#1A3321] hover:bg-[#F1F6EF]'
      }`}
    >
      <span className={highlight ? 'text-[#F4C430]' : 'text-[#2E7D32]'}>{icon}</span>
      <span>{label}</span>
    </Link>
  );
}

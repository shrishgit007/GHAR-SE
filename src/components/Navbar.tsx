import React, { useState } from 'react';
import { Menu, ShoppingBag, User, ShieldCheck, X } from 'lucide-react';
import { Language, StudentProfile } from '../types';
import { UI_TEXT } from '../data/i18n';

export type ActivePage = 'home' | 'shop' | 'send' | 'orders' | 'about';

interface NavbarProps {
  lang: Language;
  onToggleLang: (lang: Language) => void;
  activePage: ActivePage;
  onNavigate: (page: ActivePage) => void;
  onOpenTrackParcel: () => void;
  cartCount: number;
  onOpenCart: () => void;
  onOpenAuth: () => void;
  userContactLabel: string | null;
  studentProfile: StudentProfile | null;
  showAdminShortcut?: boolean;
  onOpenAdminRoute?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  lang,
  onToggleLang,
  activePage,
  onNavigate,
  onOpenTrackParcel,
  cartCount,
  onOpenCart,
  onOpenAuth,
  userContactLabel,
  studentProfile,
  showAdminShortcut = false,
  onOpenAdminRoute,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const t = UI_TEXT[lang].nav;

  const navItems: { id: ActivePage | 'track'; label: string }[] = [
    { id: 'home', label: t.home },
    { id: 'send', label: t.sendFromIndia },
    { id: 'shop', label: t.shop },
    { id: 'track', label: t.trackParcel },
    { id: 'orders', label: t.myOrders },
  ];

  const handleNavClick = (id: ActivePage | 'track') => {
    setMobileMenuOpen(false);
    if (id === 'track') {
      onOpenTrackParcel();
      return;
    }
    onNavigate(id);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 h-16 sm:h-[76px] grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        {/* Zone 1 (Left): Mobile Menu Toggle + Desktop Typography Nav Links */}
        <div className="justify-self-start flex items-center min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle Menu"
            className="xl:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <nav className="hidden xl:flex items-center gap-4 2xl:gap-5" aria-label="Primary Navigation">
            {navItems.map((item) => {
              const isActive = item.id !== 'track' && activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`text-[13px] 2xl:text-sm font-medium whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b-2 ${
                    isActive
                      ? 'text-slate-900 border-orange-600'
                      : 'text-slate-600 border-transparent hover:text-slate-900 hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Zone 2 (Center): Bold Centered Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="justify-self-center font-display text-3xl sm:text-4xl font-black tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-orange-600 rounded px-2"
        >
          Dhire<span className="text-orange-600">sh</span>
        </button>

        {/* Zone 3 (Right): Compact Action Controls */}
        <div className="justify-self-end flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Language Segmented Switch */}
          <div
            className="hidden sm:flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200"
            role="group"
            aria-label="Language switcher"
          >
            <button
              type="button"
              onClick={() => onToggleLang('en')}
              className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => onToggleLang('ru')}
              className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                lang === 'ru' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              RU
            </button>
          </div>

          {onOpenAdminRoute && (
            <button
              type="button"
              onClick={onOpenAdminRoute}
              aria-label="Admin Login"
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
                showAdminShortcut
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                  : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-orange-600 shrink-0" />
              <span className="hidden md:inline">
                {showAdminShortcut ? `${t.admin} Editor` : 'Admin Login'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={t.cart}
            className="relative inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">{t.cart}</span>
            <span className="font-mono tabular-nums text-orange-700 font-bold">{cartCount}</span>
          </button>

          <button
            type="button"
            onClick={() => (userContactLabel ? handleNavClick('orders') : onOpenAuth())}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <User className="w-3.5 h-3.5" />
            <span className="max-w-[110px] truncate">
              {userContactLabel ? studentProfile?.fullName?.split(' ')[0] || t.account : t.login}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="xl:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <span className="text-xs font-medium text-slate-500">Language / Язык</span>
            <div className="flex items-center p-0.5 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => onToggleLang('en')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onToggleLang('ru')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md ${
                  lang === 'ru' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Русский
              </button>
            </div>
          </div>

          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                item.id !== 'track' && activePage === item.id
                  ? 'bg-orange-50 text-orange-800'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.label}
            </button>
          ))}

          <button
            type="button"
            onClick={() => handleNavClick('about')}
            className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              activePage === 'about' ? 'bg-orange-50 text-orange-800' : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            {t.aboutUs}
          </button>

          {onOpenAdminRoute && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAdminRoute();
              }}
              className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold flex items-center gap-2 ${
                showAdminShortcut
                  ? 'text-emerald-800 bg-emerald-50'
                  : 'text-slate-800 bg-slate-100 hover:bg-slate-200'
              }`}
            >
              <ShieldCheck className="w-4 h-4 text-orange-600" />
              {showAdminShortcut ? `${t.admin} Editor` : 'Admin Login (2 Admins)'}
            </button>
          )}
        </div>
      )}
    </header>
  );
};

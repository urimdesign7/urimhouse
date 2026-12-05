import { useState } from 'react';
import { LayoutDashboard, Menu, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { STUDIO_INFO } from '../data/bakeryData';
import { SafeImage } from './SafeImage';

interface NavbarProps {
  onReserveClick: () => void;
  onAdminClick: () => void;
}

const NAV_LINKS = [
  { href: '#story', label: '공방 소개' },
  { href: '#catalog', label: '메뉴' },
  { href: '#specials', label: '스페셜' },
  { href: '#faq', label: '자주 묻는 질문' },
  { href: '#instagram', label: '공방의 하루' },
];

export function Navbar({ onReserveClick, onAdminClick }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, isAdmin } = useAuth();

  const handleNavClick = (href: string) => {
    setMobileOpen(false);
    const el = document.querySelector(href);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const adminLabel = user && !isAdmin ? '내 문의 관리' : '관리페이지';

  return (
    <header className="sticky top-0 z-40 bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-[#E7E5E0]">
      <div className="max-w-[1200px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Logo + Single-line Wordmark */}
        <a
          href="#top"
          className="inline-flex items-center gap-2.5 font-serif text-xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3A5A40]"
        >
          <SafeImage
            src={STUDIO_INFO.logoImage}
            alt="우림하우스 로고"
            className="w-9 h-9 rounded-full object-contain bg-white border border-[#E7E5E0] p-1 shrink-0"
          />
          <span>우림하우스</span>
        </a>

        {/* Zone 2: 5 concise single-line text links */}
        <nav
          aria-label="주 메뉴"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="hover:text-[#1C1917] hover:underline underline-offset-4 decoration-[#3A5A40] transition-colors duration-150 whitespace-nowrap shrink-0 py-1 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#3A5A40]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Instagram & Admin icon buttons right before Class Inquiry CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={STUDIO_INFO.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Instagram ${STUDIO_INFO.instagramHandle}`}
            title={`Instagram ${STUDIO_INFO.instagramHandle}`}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E7E5E0] bg-white hover:bg-[#F3F1EC] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A5A40]"
          >
            <svg viewBox="0 0 24 24" className="w-[22px] h-[22px]" aria-hidden="true">
              <defs>
                <radialGradient id="urim-nav-ig-grad" cx="30%" cy="107%" r="150%">
                  <stop offset="0%" stopColor="#FDF497" />
                  <stop offset="5%" stopColor="#FDF497" />
                  <stop offset="45%" stopColor="#FD5949" />
                  <stop offset="60%" stopColor="#D6249F" />
                  <stop offset="90%" stopColor="#285AEB" />
                </radialGradient>
              </defs>
              <rect width="24" height="24" rx="6" fill="url(#urim-nav-ig-grad)" />
              <rect
                x="5"
                y="5"
                width="14"
                height="14"
                rx="4"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.8"
              />
              <circle
                cx="12"
                cy="12"
                r="3.2"
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.8"
              />
              <circle cx="16.3" cy="7.7" r="1.1" fill="#FFFFFF" />
            </svg>
          </a>

          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onAdminClick();
            }}
            aria-label={adminLabel}
            title={adminLabel}
            className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E7E5E0] bg-white text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3F1EC] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A5A40]"
          >
            <LayoutDashboard className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onReserveClick();
            }}
            className="hidden sm:inline-flex items-center justify-center ml-1 px-5 py-2.5 text-sm font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3A5A40]"
          >
            클래스 문의
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? '메뉴 닫기' : '메뉴 열기'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg text-[#1C1917] hover:bg-[#F3F1EC] transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E7E5E0] bg-[#FAF9F6] px-5 py-4 space-y-2">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={(e) => {
                e.preventDefault();
                handleNavClick(link.href);
              }}
              className="block py-2.5 text-base font-medium text-[#1C1917] hover:text-[#3A5A40] border-b border-[#E7E5E0]/60 last:border-b-0"
            >
              {link.label}
            </a>
          ))}

          <div className="pt-2">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onReserveClick();
              }}
              className="w-full py-3 px-5 text-sm font-medium text-white bg-[#3A5A40] hover:bg-[#2D4732] rounded-lg transition-colors cursor-pointer"
            >
              클래스 문의하기
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

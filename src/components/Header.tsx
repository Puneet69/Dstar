import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { DstarLogo } from './DstarLogo.tsx';

interface HeaderProps {
  currentPath: string;
  onNavigate: (path: string) => void;
  cartCount: number;
  onOpenCart: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentPath,
  onNavigate,
  cartCount,
  onOpenCart,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: 'Shop', path: '/shop' },
    { label: 'Track Order', path: '/track' },
    { label: 'Account', path: '/account' },
    { label: 'Brand', path: '/brand' },
    { label: 'Admin', path: '/admin' },
  ];

  const handleLink = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FAFAF8]/95 backdrop-blur-sm border-b border-[#E5E3DC]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => handleLink(e, '/')}
          className="flex items-center whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#141413] rounded"
          aria-label="DSTAR Home"
        >
          <DstarLogo variant="full-color" height={26} />
        </a>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C5B57]">
          {navItems.map((item) => {
            const active =
              currentPath === item.path ||
              (item.path === '/shop' && currentPath.startsWith('/product/'));
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleLink(e, item.path)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  active
                    ? 'text-[#141413] border-[#141413]'
                    : 'border-transparent hover:text-[#141413] hover:border-[#141413]/30'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#141413] text-[#FAFAF8] rounded-md hover:bg-[#2A2A28] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Bag</span>
            <span className="font-mono tabular-nums">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden p-2 text-[#141413] rounded-md border border-[#E5E3DC]"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#E5E3DC] bg-[#FAFAF8] px-4 py-3 space-y-1">
          {navItems.map((item) => (
            <a
              key={item.path}
              href={item.path}
              onClick={(e) => handleLink(e, item.path)}
              className="block py-2.5 px-2 text-sm font-medium text-[#141413] rounded hover:bg-[#F1EFE9]"
            >
              {item.label}
            </a>
          ))}
        </div>
      )}
    </header>
  );
};

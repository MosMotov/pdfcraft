'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Lock, HardDrive, Github, Twitter, Globe } from 'lucide-react';
import { type Locale, locales, localeConfig, getLocalizedPath } from '@/lib/i18n/config';
import { saveLanguagePreference } from './LanguageSelector';
import { BrandMark } from './BrandMark';

export interface FooterProps {
  locale: Locale;
}

export const Footer: React.FC<FooterProps> = ({ locale }) => {
  const t = useTranslations('common');
  const currentYear = new Date().getFullYear();
  const router = useRouter();
  const pathname = usePathname();

  const footerLinks = [
    { href: `/${locale}/about`, label: t('navigation.about') },
    { href: `/${locale}/faq`, label: t('navigation.faq') },
    { href: `/${locale}/privacy`, label: t('navigation.privacy') },
    { href: `/${locale}/contact`, label: t('navigation.contact') },
  ];

  const handleLanguageChange = (newLocale: Locale) => {
    saveLanguagePreference(newLocale);
    const newPath = getLocalizedPath(pathname, newLocale);
    router.push(newPath);
  };

  const linkClass =
    'text-sm text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))] transition-colors';

  return (
    <footer
      className="w-full border-t border-[hsl(var(--color-border))] bg-[hsl(var(--color-background))] pt-16 pb-8"
      role="contentinfo"
    >
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-[2fr_1fr_1fr] gap-12 mb-12">
          {/* Brand Column */}
          <div className="flex flex-col gap-4">
            <Link
              href={`/${locale}`}
              className="flex items-center gap-2 text-[hsl(var(--color-foreground))]"
              aria-label={`${t('brand')} - ${t('navigation.home')}`}
            >
              <BrandMark className="h-6 w-6" />
              <span className="text-base font-medium" data-testid="footer-brand-name">{t('brand')}</span>
            </Link>
            <p className="text-sm text-[hsl(var(--color-muted-foreground))] leading-relaxed max-w-xs">
              {t('tagline') || 'PDF tools that run in your browser'}
            </p>
            <div className="flex gap-1 -ml-2">
              <a
                href="https://github.com/PDFCraftTool/pdfcraft"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))] hover:bg-[hsl(var(--color-muted))] transition-colors"
                aria-label="GitHub"
              >
                <Github className="w-4 h-4" aria-hidden="true" />
              </a>
              <a
                href="https://x.com/PDFCraftTool"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))] hover:bg-[hsl(var(--color-muted))] transition-colors"
                aria-label="X"
              >
                <Twitter className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Links */}
          <div>
            <h3 className="text-sm font-medium text-[hsl(var(--color-foreground))] mb-4">Resources</h3>
            <ul className="flex flex-col gap-3">
              {footerLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={linkClass}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* How files are handled */}
          <div>
            <h3 className="text-sm font-medium text-[hsl(var(--color-foreground))] mb-4">Privacy</h3>
            <ul className="flex flex-col gap-3 text-sm text-[hsl(var(--color-muted-foreground))]">
              <li className="flex items-start gap-2">
                <Lock className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>Processed in your browser</span>
              </li>
              <li className="flex items-start gap-2">
                <HardDrive className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>Files stay on your device</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Language Switcher */}
        <div className="py-6 border-t border-[hsl(var(--color-border))]">
          <div className="flex items-center gap-2 mb-3 text-sm text-[hsl(var(--color-muted-foreground))]">
            <Globe className="h-4 w-4" aria-hidden="true" />
            <span>{t('buttons.selectLanguage')}</span>
          </div>
          <div className="flex flex-wrap gap-1 -ml-2">
            {locales.map((loc) => {
              const config = localeConfig[loc];
              const isActive = loc === locale;
              return (
                <button
                  key={loc}
                  onClick={() => handleLanguageChange(loc)}
                  className={`h-8 px-2 text-sm rounded-lg transition-colors ${isActive
                    ? 'bg-[hsl(var(--color-muted))] text-[hsl(var(--color-foreground))]'
                    : 'text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))]'
                    }`}
                  aria-current={isActive ? 'true' : undefined}
                >
                  {config.nativeName}
                </button>
              );
            })}
          </div>
        </div>

        {/* Copyright */}
        <div className="pt-6 border-t border-[hsl(var(--color-border))] flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm text-[hsl(var(--color-muted-foreground))]">
            {t('footer.copyright', { year: currentYear })}
          </p>
          <Link href={`/${locale}/privacy`} className={linkClass}>
            {t('navigation.privacy')}
          </Link>
        </div>
      </div>
    </footer>
  );
};

export default Footer;


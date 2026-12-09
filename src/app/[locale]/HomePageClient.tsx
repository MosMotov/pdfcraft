'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { ArrowRight, Edit, FileInput, FileOutput, FolderOpen, Gauge, ShieldCheck } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ToolGrid } from '@/components/tools/ToolGrid';
import { MergePreview } from '@/components/home/MergePreview';
import { getAllTools, getToolsByCategory, getPopularTools } from '@/config/tools';
import { locales, type Locale } from '@/lib/i18n/config';
import { type ToolCategory } from '@/types/tool';

interface HomePageClientProps {
  locale: Locale;
  localizedToolContent?: Record<string, { title: string; description: string }>;
}

const categoryIcons: Record<ToolCategory, typeof Edit> = {
  'edit-annotate': Edit,
  'convert-to-pdf': FileInput,
  'convert-from-pdf': FileOutput,
  'organize-manage': FolderOpen,
  'optimize-repair': Gauge,
  'secure-pdf': ShieldCheck,
};

const categoryTranslationKeys: Record<ToolCategory, string> = {
  'edit-annotate': 'editAnnotate',
  'convert-to-pdf': 'convertToPdf',
  'convert-from-pdf': 'convertFromPdf',
  'organize-manage': 'organizeManage',
  'optimize-repair': 'optimizeRepair',
  'secure-pdf': 'securePdf',
};

const categoryOrder: ToolCategory[] = [
  'edit-annotate',
  'convert-to-pdf',
  'convert-from-pdf',
  'organize-manage',
  'optimize-repair',
  'secure-pdf',
];

const quietLink =
  'inline-flex items-center gap-1.5 text-sm text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))] transition-colors';

function SectionHeader({ id, title, description, action }: { id: string; title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <h2 id={id} className="text-2xl font-medium text-[hsl(var(--color-foreground))]">
          {title}
        </h2>
        <p className="mt-1 text-base text-[hsl(var(--color-muted-foreground))]">{description}</p>
      </div>
      {action}
    </div>
  );
}

export default function HomePageClient({ locale, localizedToolContent }: HomePageClientProps) {
  const t = useTranslations();
  const allTools = getAllTools();
  const popularTools = getPopularTools();
  const toolCount = allTools.length;
  const organizeTools = getToolsByCategory('organize-manage');

  const facts = [
    { value: String(toolCount), label: t('home.stats.pdfTools') },
    { value: '0', label: t('home.stats.filesUploaded') },
    { value: String(locales.length), label: t('home.stats.languages') },
    { value: '$0', label: t('home.stats.freeToUse') },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[hsl(var(--color-background))]">
      <Header locale={locale} />

      <main id="main-content" className="flex-1" tabIndex={-1}>
        {/* Hero */}
        <section className="pt-28 pb-8 lg:pt-36 lg:pb-12" aria-labelledby="hero-title">
          <div className="container mx-auto px-4">
            <div className="grid items-center gap-12 lg:grid-cols-[1fr_minmax(0,520px)] lg:gap-16">
              <div className="max-w-xl">
                <h1
                  id="hero-title"
                  className="font-display text-[40px] leading-[1.08] md:text-[56px] md:leading-[1.04] lg:text-[64px] text-[hsl(var(--color-foreground))]"
                >
                  {t('home.hero.title')}
                </h1>
                <p className="mt-6 max-w-[36rem] text-lg leading-[1.6] text-[hsl(var(--color-muted-foreground))]">
                  {t('home.hero.subtitle', { count: toolCount })}
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href={`/${locale}/studio`}
                    className="inline-flex h-11 items-center rounded-lg bg-[hsl(var(--color-primary))] px-5 text-[15px] font-medium text-[hsl(var(--color-primary-foreground))] hover:bg-[hsl(var(--color-primary-hover))] active:scale-[0.98] transition-[background-color,transform]"
                  >
                    {locale === 'zh' ? '进入 Studio 工作台' : 'Open PDF Studio'}
                  </Link>
                  <Link
                    href={`/${locale}/tools`}
                    className="inline-flex h-11 items-center rounded-lg border border-[hsl(var(--color-border))] bg-[hsl(var(--color-card))] px-5 text-[15px] font-medium text-[hsl(var(--color-foreground))] hover:bg-[hsl(var(--color-muted))] active:scale-[0.98] transition-[background-color,transform]"
                  >
                    {t('home.hero.cta')}
                  </Link>
                </div>
              </div>

              <MergePreview
                title={localizedToolContent?.['merge-pdf']?.title || 'Merge PDF'}
                downloadLabel={t('common.buttons.download')}
                deviceLabel={t('home.hero.onDevice')}
              />
            </div>

            {/* Facts */}
            <dl className="mt-16 grid grid-cols-2 gap-y-8 border-t border-[hsl(var(--color-border))] pt-8 md:grid-cols-4 lg:mt-24">
              {facts.map((fact) => (
                <div key={fact.label} className="pe-4">
                  <dt className="text-sm text-[hsl(var(--color-muted-foreground))]">{fact.label}</dt>
                  <dd className="mt-2 text-[32px] leading-none font-medium tabular-nums text-[hsl(var(--color-foreground))]">
                    {fact.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* Popular tools */}
        <section className="py-16" aria-labelledby="popular-tools-heading">
          <div className="container mx-auto px-4">
            <SectionHeader
              id="popular-tools-heading"
              title={t('home.popularTools.title')}
              description={t('home.popularTools.description')}
              action={
                <Link href={`/${locale}/tools`} className={quietLink}>
                  {t('home.hero.cta')}
                  <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                </Link>
              }
            />
            <ToolGrid tools={popularTools} locale={locale} localizedToolContent={localizedToolContent} />
          </div>
        </section>

        {/* Organize & manage */}
        <section className="py-16" aria-labelledby="featured-tools-heading">
          <div className="container mx-auto px-4">
            <SectionHeader
              id="featured-tools-heading"
              title={t(`home.categories.${categoryTranslationKeys['organize-manage']}`)}
              description={t(`home.categoriesDescription.${categoryTranslationKeys['organize-manage']}`)}
              action={
                <Link href={`/${locale}/tools?category=organize-manage`} className={quietLink}>
                  {t('home.categoriesSection.toolsCount', { count: organizeTools.length })}
                  <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
                </Link>
              }
            />
            <ToolGrid tools={organizeTools.slice(0, 8)} locale={locale} localizedToolContent={localizedToolContent} />
          </div>
        </section>

        {/* Categories */}
        <section className="pt-16 pb-24" aria-labelledby="categories-heading">
          <div className="container mx-auto px-4">
            <SectionHeader
              id="categories-heading"
              title={t('home.categoriesSection.title')}
              description={t('home.categoriesSection.description', { count: toolCount })}
            />
            <ul className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[hsl(var(--color-border))] bg-[hsl(var(--color-border))] sm:grid-cols-2 lg:grid-cols-3">
              {categoryOrder.map((category) => {
                const Icon = categoryIcons[category];
                const key = categoryTranslationKeys[category];
                return (
                  <li key={category} className="bg-[hsl(var(--color-card))]">
                    <Link
                      href={`/${locale}/tools?category=${category}`}
                      className="group flex h-full items-start gap-3 p-5 transition-colors hover:bg-[hsl(var(--color-muted))]"
                    >
                      <Icon
                        className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[hsl(var(--color-muted-foreground))] transition-colors group-hover:text-[hsl(var(--color-primary))]"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-3">
                          <span className="text-[15px] font-medium text-[hsl(var(--color-foreground))]">
                            {t(`home.categories.${key}`)}
                          </span>
                          <span className="slug">{getToolsByCategory(category).length}</span>
                        </span>
                        <span className="mt-1 block text-sm text-[hsl(var(--color-muted-foreground))]">
                          {t(`home.categoriesDescription.${key}`)}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </main>

      <Footer locale={locale} />
    </div>
  );
}

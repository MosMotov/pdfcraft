'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { Shield, Zap, Globe, Heart, Code, Users, ArrowRight } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { type Locale } from '@/lib/i18n/config';
import { getAllTools } from '@/config/tools';

interface AboutPageClientProps {
  locale: Locale;
}

export default function AboutPageClient({ locale }: AboutPageClientProps) {
  const t = useTranslations('aboutPage');
  const tCommon = useTranslations('common');
  const allTools = getAllTools();

  const values = [
    {
      icon: Shield,
      title: t('values.privacy.title'),
      description: t('values.privacy.description'),
    },
    {
      icon: Zap,
      title: t('values.fast.title'),
      description: t('values.fast.description'),
    },
    {
      icon: Globe,
      title: t('values.accessible.title'),
      description: t('values.accessible.description'),
    },
    {
      icon: Heart,
      title: t('values.free.title'),
      description: t('values.free.description'),
    },
    {
      icon: Code,
      title: t('values.openSource.title'),
      description: t('values.openSource.description'),
    },
    {
      icon: Users,
      title: t('values.community.title'),
      description: t('values.community.description'),
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <Header locale={locale} />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="pt-28 pb-12 md:pt-36 md:pb-16">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto [&>*]:max-w-3xl">
              <h1 className="font-display text-[40px] md:text-[52px] leading-[1.08] text-[hsl(var(--color-foreground))] mb-4">
                {t('title', { brand: tCommon('brand') })}
              </h1>
              <p className="text-lg leading-relaxed text-[hsl(var(--color-muted-foreground))]">
                {t('description', { brand: tCommon('brand'), count: allTools.length })}
              </p>
            </div>
          </div>
        </section>

        {/* Mission Section */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto [&>*]:max-w-3xl">
              <h2 className="text-2xl font-medium text-[hsl(var(--color-foreground))] mb-4">
                {t('mission.title')}
              </h2>
              <div className="prose prose-lg max-w-none text-[hsl(var(--color-muted-foreground))]">
                <p className="mb-4">
                  {t('mission.p1', { brand: tCommon('brand') })}
                </p>
                <p className="mb-4">
                  {t('mission.p2', { brand: tCommon('brand') })}
                </p>
                <p>
                  {t('mission.p3', { brand: tCommon('brand') })}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Values Section */}
        <section className="py-16 border-t border-[hsl(var(--color-border))]">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto">
              <h2 className="text-2xl font-medium text-[hsl(var(--color-foreground))] mb-6">
                {t('values.title')}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {values.map((value, index) => {
                  const Icon = value.icon;
                  return (
                    <Card key={index} className="p-6">
                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-[hsl(var(--color-muted))] flex items-center justify-center">
                          <Icon className="h-5 w-5 text-[hsl(var(--color-foreground))]" strokeWidth={1.5} aria-hidden="true" />
                        </div>
                        <div>
                          <h3 className="font-medium text-[hsl(var(--color-foreground))] mb-2">
                            {value.title}
                          </h3>
                          <p className="text-sm text-[hsl(var(--color-muted-foreground))]">
                            {value.description}
                          </p>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Technology Section */}
        <section className="py-16">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto [&>*]:max-w-3xl">
              <h2 className="text-2xl font-medium text-[hsl(var(--color-foreground))] mb-4">
                {t('technology.title')}
              </h2>
              <div className="prose prose-lg max-w-none text-[hsl(var(--color-muted-foreground))]">
                <p className="mb-4">
                  {t('technology.description', { brand: tCommon('brand') })}
                </p>
                <ul className="list-disc pl-6 space-y-2 mb-4">
                  <li>{t.rich('technology.list.nextjs', { strong1: (chunks) => <strong>{chunks}</strong> })}</li>
                  <li>{t.rich('technology.list.wasm', { strong1: (chunks) => <strong>{chunks}</strong> })}</li>
                  <li>{t.rich('technology.list.workers', { strong1: (chunks) => <strong>{chunks}</strong> })}</li>
                  <li>{t.rich('technology.list.pdflib', { strong1: (chunks) => <strong>{chunks}</strong> })}</li>
                  <li>{t.rich('technology.list.indexeddb', { strong1: (chunks) => <strong>{chunks}</strong> })}</li>
                </ul>
                <p>
                  {t('technology.summary')}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-16 border-t border-[hsl(var(--color-border))]">
          <div className="container mx-auto px-4">
            <div className="max-w-5xl mx-auto [&>*]:max-w-3xl">
              <h2 className="text-2xl font-medium text-[hsl(var(--color-foreground))] mb-2">
                {t('cta.title')}
              </h2>
              <p className="text-[hsl(var(--color-muted-foreground))] mb-8">
                {t('cta.description', { brand: tCommon('brand'), count: allTools.length })}
              </p>
              <Link href={`/${locale}/tools`}>
                <Button variant="primary" size="lg">
                  {t('cta.button')}
                  <ArrowRight className="h-4 w-4 rtl:-scale-x-100" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer locale={locale} />
    </div>
  );
}

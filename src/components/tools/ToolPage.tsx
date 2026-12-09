'use client';

import { useTranslations } from 'next-intl';
import { Tool, ToolContent, HowToStep, UseCase, FAQ, ToolCategory } from '@/types/tool';
import { Card } from '@/components/ui/Card';
import { getToolById } from '@/config/tools';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { type Locale } from '@/lib/i18n/config';
import { ToolProvider } from '@/lib/contexts/ToolContext';
import { getToolIcon } from '@/config/icons';
import Link from 'next/link';
import { Home, ChevronRight, Check } from 'lucide-react';
import { ToolCard, formatLine } from './ToolCard';
import { FavoriteButton } from '@/components/ui/FavoriteButton';
import { useMemo } from 'react';
import { sanitizeHtml } from '@/lib/utils/html-sanitizer';

export interface ToolPageProps {
  /** Tool data */
  tool: Tool;
  /** Tool content for SEO and documentation */
  content: ToolContent;
  /** Current locale */
  locale: string;
  /** Children for the tool interface area */
  children?: React.ReactNode;
  /** Localized content for related tools */
  localizedRelatedTools?: Record<string, { title: string; description: string }>;
}

const categoryTranslationKeys: Record<ToolCategory, string> = {
  'edit-annotate': 'editAnnotate',
  'convert-to-pdf': 'convertToPdf',
  'convert-from-pdf': 'convertFromPdf',
  'organize-manage': 'organizeManage',
  'optimize-repair': 'optimizeRepair',
  'secure-pdf': 'securePdf',
};

/**
 * ToolPage layout component provides the structure for individual tool pages.
 * Includes tool interface, description, how-to, use cases, FAQ, and related tools.
 */
export function ToolPage({ tool, content, locale, children, localizedRelatedTools = {} }: ToolPageProps) {
  // Get related tools data
  const relatedTools = tool.relatedTools
    .map(id => getToolById(id))
    .filter((t): t is Tool => t !== undefined);

  const t = useTranslations();

  // Get tool display name
  const toolDisplayName = content.title || tool.id
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return (
    <ToolProvider toolSlug={tool.slug} toolName={toolDisplayName}>
      <div className="min-h-screen flex flex-col" data-testid="tool-page">
        <Header locale={locale as Locale} />

        <main id="main-content" className="flex-1" tabIndex={-1}>
          <div className="max-w-7xl mx-auto px-4 pt-24 pb-8">
            {/* Breadcrumb Navigation */}
            <nav aria-label="Breadcrumb" className="mb-8 flex items-center text-sm text-[hsl(var(--color-muted-foreground))]">
              <Link
                href={`/${locale}`}
                className="flex items-center hover:text-[hsl(var(--color-foreground))] transition-colors"
                title={t('common.navigation.home')}
              >
                <Home className="w-4 h-4" />
              </Link>
              <ChevronRight className="w-4 h-4 mx-1.5 text-[hsl(var(--color-muted-foreground)/0.5)]" aria-hidden="true" />
              <Link
                href={`/${locale}/tools`}
                className="hover:text-[hsl(var(--color-foreground))] transition-colors"
              >
                {t('common.navigation.tools')}
              </Link>
              <ChevronRight className="w-4 h-4 mx-1.5 text-[hsl(var(--color-muted-foreground)/0.5)]" aria-hidden="true" />
              <Link
                href={`/${locale}/tools/category/${tool.category}`}
                className="hover:text-[hsl(var(--color-foreground))] transition-colors"
              >
                {t(`home.categories.${categoryTranslationKeys[tool.category]}`)}
              </Link>
              <ChevronRight className="w-4 h-4 mx-1.5 text-[hsl(var(--color-muted-foreground)/0.5)]" aria-hidden="true" />
              <span className="text-[hsl(var(--color-foreground))] truncate max-w-[200px] sm:max-w-md" aria-current="page">
                {content.title || toolDisplayName}
              </span>
            </nav>

            {/* Tool Header */}
            <ToolHeader tool={tool} content={content} />

            {/* Tool Interface Area */}
            <section
              className="mt-8"
              data-testid="tool-page-interface"
              aria-label="Tool interface"
            >
              {children}
            </section>

            {/* Description Section */}
            <DescriptionSection description={content.description} />

            {/* How to Use Section */}
            <HowToUseSection steps={content.howToUse} />

            {/* Use Cases Section */}
            <UseCasesSection useCases={content.useCases} />

            {/* FAQ Section */}
            <FAQSection faq={content.faq} />

            {/* Related Tools Section */}
            <RelatedToolsSection
              tools={relatedTools}
              locale={locale}
              localizedRelatedTools={localizedRelatedTools}
            />
          </div>
        </main>

        <Footer locale={locale as Locale} />
      </div>
    </ToolProvider>
  );
}

/**
 * Tool header with icon, name, and brief description
 */
interface ToolHeaderProps {
  tool: Tool;
  content: ToolContent;
}

function ToolHeader({ tool, content }: ToolHeaderProps) {
  const toolName = tool.id
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  const IconComponent = getToolIcon(tool.icon);

  return (
    <header data-testid="tool-page-header" itemScope itemType="https://schema.org/SoftwareApplication">
      <meta itemProp="applicationCategory" content="UtilitiesApplication" />
      <meta itemProp="operatingSystem" content="Web Browser" />
      <meta itemProp="offers" itemScope itemType="https://schema.org/Offer" content="" />
      <meta itemProp="price" content="0" />
      <meta itemProp="priceCurrency" content="USD" />
      <div className="flex items-start gap-4">
        <div
          className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[hsl(var(--color-muted))] text-[hsl(var(--color-foreground))]"
          aria-hidden="true"
        >
          <IconComponent className="w-6 h-6" strokeWidth={1.5} />
        </div>
        <div className="flex-1 min-w-0">
          <h1
            className="text-[28px] md:text-[32px] leading-tight font-medium text-[hsl(var(--color-foreground))]"
            data-testid="tool-page-title"
            itemProp="name"
          >
            {content.title || toolName}
          </h1>
          <p
            className="mt-2 text-base text-[hsl(var(--color-muted-foreground))] max-w-2xl leading-relaxed"
            data-testid="tool-page-subtitle"
            itemProp="description"
          >
            {content.metaDescription}
          </p>
          <p className="slug mt-3">{formatLine(tool)}</p>
        </div>
        <div className="shrink-0">
          <FavoriteButton toolId={tool.id} size="lg" showLabel />
        </div>
      </div>
    </header>
  );
}

/**
 * Description section with detailed tool information
 */
interface DescriptionSectionProps {
  description: string;
}

function DescriptionSection({ description }: DescriptionSectionProps) {
  const t = useTranslations();
  const sanitizedDescription = useMemo(() => sanitizeHtml(description), [description]);
  if (!description) return null;

  return (
    <section
      className="mt-16"
      data-testid="tool-page-description"
      aria-labelledby="description-heading"
    >
      <h2
        id="description-heading"
        className="text-xl font-medium text-[hsl(var(--color-foreground))] mb-4"
      >
        {t('tools.about')}
      </h2>
      <div
        className="max-w-[68ch] text-[15px] leading-7 text-[hsl(var(--color-foreground)/0.8)] [&_p+p]:mt-4 [&_a]:text-[hsl(var(--color-primary))] [&_a]:underline [&_a]:underline-offset-2 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:pl-5 [&_strong]:font-medium [&_strong]:text-[hsl(var(--color-foreground))]"
        dangerouslySetInnerHTML={{ __html: sanitizedDescription }}
      />
    </section>
  );
}

/**
 * How to use section with numbered steps
 */
interface HowToUseSectionProps {
  steps: HowToStep[];
}

function HowToUseSection({ steps }: HowToUseSectionProps) {
  const t = useTranslations();
  if (!steps || steps.length === 0) return null;

  return (
    <section
      className="mt-16"
      data-testid="tool-page-how-to-use"
      aria-labelledby="how-to-use-heading"
      itemScope
      itemType="https://schema.org/HowTo"
    >
      <h2
        id="how-to-use-heading"
        className="text-xl font-medium text-[hsl(var(--color-foreground))] mb-4"
        itemProp="name"
      >
        {t('tools.howToUse')}
      </h2>
      <ol className="grid gap-4 md:grid-cols-3" data-testid="how-to-use-steps">
        {steps.map((step) => (
          <li
            key={step.step}
            className="flex flex-col h-full"
            data-testid={`how-to-step-${step.step}`}
            id={`step-${step.step}`}
            itemScope
            itemProp="step"
            itemType="https://schema.org/HowToStep"
          >
            <meta itemProp="position" content={String(step.step)} />
            <Card size="lg" className="flex-1 h-full">
              <div className="slug mb-3" aria-hidden="true">
                {String(step.step).padStart(2, '0')}
              </div>
              <h3 className="text-base font-medium text-[hsl(var(--color-foreground))] mb-1" itemProp="name">
                {step.title}
              </h3>
              <p className="text-sm text-[hsl(var(--color-muted-foreground))]" itemProp="text">
                {step.description}
              </p>
            </Card>
          </li>
        ))}
      </ol>
    </section>
  );
}

/**
 * Use cases section with practical scenarios
 */
interface UseCasesSectionProps {
  useCases: UseCase[];
}

function UseCasesSection({ useCases }: UseCasesSectionProps) {
  const t = useTranslations();
  if (!useCases || useCases.length === 0) return null;

  return (
    <section
      className="mt-16"
      data-testid="tool-page-use-cases"
      aria-labelledby="use-cases-heading"
    >
      <h2
        id="use-cases-heading"
        className="text-xl font-medium text-[hsl(var(--color-foreground))] mb-4"
      >
        {t('tools.useCases')}
      </h2>
      <div
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        data-testid="use-cases-grid"
      >
        {useCases.map((useCase, index) => (
          <Card
            key={index}
            variant="default"
            size="lg"
            data-testid={`use-case-${index}`}
          >
            <div className="flex items-start gap-3">
              <Check className="w-4 h-4 mt-1 shrink-0 text-[hsl(var(--color-muted-foreground))]" aria-hidden="true" />
              <div>
                <h3 className="font-medium text-[hsl(var(--color-foreground))] mb-1">
                  {useCase.title}
                </h3>
                <p className="text-sm text-[hsl(var(--color-muted-foreground))]">
                  {useCase.description}
                </p>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </section>
  );
}

/**
 * FAQ section with common questions and answers
 */
interface FAQSectionProps {
  faq: FAQ[];
}

function FAQSection({ faq }: FAQSectionProps) {
  const t = useTranslations();
  if (!faq || faq.length === 0) return null;

  return (
    <section
      className="mt-16"
      data-testid="tool-page-faq"
      aria-labelledby="faq-heading"
      itemScope
      itemType="https://schema.org/FAQPage"
    >
      <h2
        id="faq-heading"
        className="text-xl font-medium text-[hsl(var(--color-foreground))] mb-4"
      >
        {t('tools.faq')}
      </h2>
      <div className="surface-card rounded-xl divide-y divide-[hsl(var(--color-border))]" data-testid="faq-list">
        {faq.map((item, index) => (
          <div
            key={index}
            className="p-5"
            data-testid={`faq-item-${index}`}
            itemScope
            itemProp="mainEntity"
            itemType="https://schema.org/Question"
          >
            <h3 className="font-medium text-[hsl(var(--color-foreground))]" itemProp="name">
              {item.question}
            </h3>
            <div itemScope itemProp="acceptedAnswer" itemType="https://schema.org/Answer">
              <p className="mt-2 text-sm text-[hsl(var(--color-muted-foreground))]" itemProp="text">
                {item.answer}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Related tools section
 */
interface RelatedToolsSectionProps {
  tools: Tool[];
  locale: string;
  localizedRelatedTools: Record<string, { title: string; description: string }>;
}

function RelatedToolsSection({ tools, locale, localizedRelatedTools }: RelatedToolsSectionProps) {
  const t = useTranslations();
  if (!tools || tools.length === 0) return null;

  return (
    <section
      className="mt-16"
      data-testid="tool-page-related-tools"
      aria-labelledby="related-tools-heading"
    >
      <h2
        id="related-tools-heading"
        className="text-xl font-medium text-[hsl(var(--color-foreground))] mb-4"
      >
        {t('tools.relatedTools')}
      </h2>
      <div
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        data-testid="related-tools-grid"
      >
        {tools.map(tool => (
          <ToolCard
            key={tool.id}
            tool={tool}
            locale={locale}
            localizedContent={localizedRelatedTools[tool.id]}
          />
        ))}
      </div>
    </section>
  );
}

export default ToolPage;

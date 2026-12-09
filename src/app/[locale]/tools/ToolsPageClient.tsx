'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Search, X, Filter, Star } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ToolGrid } from '@/components/tools/ToolGrid';
import { ToolCard } from '@/components/tools/ToolCard';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { getAllTools, getToolsByCategory, getToolById } from '@/config/tools';
import { toolMatchesQuery } from '@/lib/utils/search';
import { type Locale } from '@/lib/i18n/config';
import { CATEGORY_INFO, type ToolCategory } from '@/types/tool';
import { useFavorites } from '@/hooks/useFavorites';

type CategoryFilter = ToolCategory | 'all' | 'favorites';

interface ToolsPageClientProps {
  locale: Locale;
  localizedToolContent?: Record<string, { title: string; description: string }>;
}

export default function ToolsPageClient({ locale, localizedToolContent }: ToolsPageClientProps) {
  const t = useTranslations();
  const searchParams = useSearchParams();
  const allTools = getAllTools();
  const { favorites, isLoaded: favoritesLoaded, favoritesCount } = useFavorites();

  const categoryTranslationKeys: Record<ToolCategory, string> = {
    'edit-annotate': 'editAnnotate',
    'convert-to-pdf': 'convertToPdf',
    'convert-from-pdf': 'convertFromPdf',
    'organize-manage': 'organizeManage',
    'optimize-repair': 'optimizeRepair',
    'secure-pdf': 'securePdf',
  };

  // Read initial values from URL search params (client-side)
  const initialCategory = searchParams.get('category') || 'all';
  const initialQuery = searchParams.get('q') || '';

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>(
    (initialCategory as ToolCategory) || 'all'
  );

  // Sync state with URL params when they change
  useEffect(() => {
    const category = searchParams.get('category') || 'all';
    const query = searchParams.get('q') || '';
    setSelectedCategory(category as CategoryFilter);
    setSearchQuery(query);
  }, [searchParams]);
  const [showFilters, setShowFilters] = useState(false);

  // Filter tools based on search and category
  const filteredTools = useMemo(() => {
    let tools = allTools;

    // Filter by category
    if (selectedCategory === 'favorites') {
      // Filter to only show favorite tools
      tools = favorites
        .map(id => getToolById(id))
        .filter((tool): tool is NonNullable<typeof tool> => tool !== undefined);
    } else if (selectedCategory !== 'all') {
      tools = getToolsByCategory(selectedCategory as ToolCategory);
    }

    // Filter by search query (supports current language search)
    if (searchQuery.trim()) {
      tools = tools.filter(tool =>
        toolMatchesQuery(tool, searchQuery, localizedToolContent?.[tool.id])
      );
    }

    return tools;
  }, [allTools, selectedCategory, searchQuery, favorites]);

  // Category options
  const categories: { value: CategoryFilter; label: string; icon?: React.ReactNode }[] = [
    { value: 'all', label: t('toolsPage.allTools') },
    {
      value: 'favorites',
      label: t('tools.favorite.title'),
      icon: <Star className="w-3.5 h-3.5" aria-hidden="true" />
    },
    { value: 'edit-annotate', label: t('home.categories.editAnnotate') },
    { value: 'convert-to-pdf', label: t('home.categories.convertToPdf') },
    { value: 'convert-from-pdf', label: t('home.categories.convertFromPdf') },
    { value: 'organize-manage', label: t('home.categories.organizeManage') },
    { value: 'optimize-repair', label: t('home.categories.optimizeRepair') },
    { value: 'secure-pdf', label: t('home.categories.securePdf') },
  ];

  const handleClearSearch = useCallback(() => {
    setSearchQuery('');
  }, []);

  const handleClearFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedCategory('all');
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[hsl(var(--color-background))]">
      <Header locale={locale} />

      <main className="flex-1">
        {/* Page Header */}
        <section className="pt-28 pb-8 lg:pt-32">
          <div className="container mx-auto px-4">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl">
                <h1 className="text-[32px] md:text-[40px] leading-tight font-medium text-[hsl(var(--color-foreground))]">
                  {t('toolsPage.title')}
                </h1>
                <p className="mt-2 text-base text-[hsl(var(--color-muted-foreground))] leading-relaxed">
                  {t('toolsPage.subtitle', { count: allTools.length })}
                </p>
              </div>

              {/* Search Bar */}
              <div className="relative w-full lg:max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[hsl(var(--color-muted-foreground))]" aria-hidden="true" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('tools.search.placeholder')}
                  className="w-full h-10 pl-9 pr-10 text-sm rounded-lg border border-[hsl(var(--color-border))] bg-[hsl(var(--color-card))] text-[hsl(var(--color-foreground))] placeholder:text-[hsl(var(--color-muted-foreground))] focus:outline-none focus:border-[hsl(var(--color-primary))] transition-colors"
                  aria-label="Search tools"
                />
                {searchQuery && (
                  <button
                    onClick={handleClearSearch}
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 flex items-center justify-center rounded-md text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))] transition-colors"
                    aria-label="Clear search"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Filters and Tools */}
        <section className="pb-24 min-h-[500px]">
          <div className="container mx-auto px-4">
            {/* Filter Bar */}
            <div className="sticky top-16 z-40 -mx-4 mb-6 flex flex-col md:flex-row md:items-center gap-3 border-b border-[hsl(var(--color-border))] bg-[hsl(var(--color-background))] px-4 py-3">
              {/* Mobile Filter Toggle */}
              <Button
                variant="outline"
                className="md:hidden w-full"
                onClick={() => setShowFilters(!showFilters)}
                aria-expanded={showFilters}
                aria-controls="category-filters"
              >
                <Filter className="h-4 w-4" aria-hidden="true" />
                {t('toolsPage.filters')}
              </Button>

              {/* Category Filters */}
              <div
                id="category-filters"
                className={`flex flex-wrap gap-1 ${showFilters ? 'flex w-full' : 'hidden md:flex flex-1'}`}
                role="group"
                aria-label="Filter by category"
              >
                {categories.map((cat) => {
                  const active = selectedCategory === cat.value;
                  const count = cat.value === 'favorites'
                    ? (favoritesLoaded ? favoritesCount : null)
                    : cat.value !== 'all'
                      ? getToolsByCategory(cat.value as ToolCategory).length
                      : null;
                  return (
                    <button
                      key={cat.value}
                      onClick={() => setSelectedCategory(cat.value)}
                      aria-pressed={active}
                      className={`h-8 px-3 rounded-lg text-sm transition-colors flex items-center gap-1.5 ${active
                        ? 'bg-[hsl(var(--color-foreground))] text-[hsl(var(--color-background))]'
                        : 'text-[hsl(var(--color-muted-foreground))] hover:bg-[hsl(var(--color-muted))] hover:text-[hsl(var(--color-foreground))]'
                        }`}
                    >
                      {cat.icon}
                      {cat.label}
                      {count !== null && (
                        <span className="font-mono text-xs tabular-nums opacity-60">{count}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Clear Filters */}
              {(searchQuery || selectedCategory !== 'all') && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClearFilters}
                  className="md:ml-auto text-[hsl(var(--color-muted-foreground))]"
                >
                  {t('toolsPage.clearAll')}
                </Button>
              )}
            </div>

            {/* Results Count */}
            <div className="mb-6">
              <p className="text-sm text-[hsl(var(--color-muted-foreground))]">
                {selectedCategory === 'favorites'
                  ? `${filteredTools.length} ${t('tools.favorite.title').toLowerCase()}`
                  : filteredTools.length === allTools.length
                    ? t('toolsPage.showingAll', { count: allTools.length })
                    : t('toolsPage.showingFiltered', { filtered: filteredTools.length, total: allTools.length })}
                {searchQuery && ` ${t('toolsPage.forQuery', { query: searchQuery })}`}
                {selectedCategory !== 'all' && selectedCategory !== 'favorites' && ` ${t('toolsPage.inCategory', { category: t(`home.categories.${categoryTranslationKeys[selectedCategory as ToolCategory]}`) })}`}
              </p>
            </div>

            {/* Tools Grid */}
            {filteredTools.length > 0 ? (
              selectedCategory === 'all' && !searchQuery ? (
                // Show grouped by category when no filters
                <ToolGrid
                  tools={filteredTools}
                  locale={locale}
                  localizedToolContent={localizedToolContent}
                  showCategoryHeaders
                />
              ) : (
                // Show flat grid when filtered
                <ToolGrid
                  tools={filteredTools}
                  locale={locale}
                  localizedToolContent={localizedToolContent}
                />
              )
            ) : selectedCategory === 'favorites' ? (
              // Empty favorites state
              <Card className="p-16 text-center border-dashed">
                <div className="max-w-md mx-auto flex flex-col items-center">
                  <Star className="h-6 w-6 mb-4 text-[hsl(var(--color-muted-foreground))]" strokeWidth={1.5} aria-hidden="true" />
                  <h3 className="text-lg font-medium text-[hsl(var(--color-foreground))] mb-1">
                    {t('tools.favorite.empty')}
                  </h3>
                  <p className="text-sm text-[hsl(var(--color-muted-foreground))] mb-6">
                    {t('tools.favorite.hint')}
                  </p>
                  <Button variant="outline" onClick={() => setSelectedCategory('all')} >
                    {t('toolsPage.allTools')}
                  </Button>
                </div>
              </Card>
            ) : (
              // No results
              <Card className="p-16 text-center border-dashed">
                <div className="max-w-md mx-auto flex flex-col items-center">
                  <Search className="h-6 w-6 mb-4 text-[hsl(var(--color-muted-foreground))]" strokeWidth={1.5} aria-hidden="true" />
                  <h3 className="text-lg font-medium text-[hsl(var(--color-foreground))] mb-1">
                    {t('toolsPage.noToolsFound')}
                  </h3>
                  <p className="text-sm text-[hsl(var(--color-muted-foreground))] mb-6">
                    {t('tools.search.noResults', { query: searchQuery })}
                  </p>
                  <Button variant="outline" onClick={handleClearFilters} >
                    {t('toolsPage.clearFilters')}
                  </Button>
                </div>
              </Card>
            )}
          </div>
        </section>
      </main>

      <Footer locale={locale} />
    </div>
  );
}

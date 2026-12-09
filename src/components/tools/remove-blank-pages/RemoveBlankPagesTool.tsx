'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { FileUploader } from '../FileUploader';
import { ProcessingProgress, ProcessingStatus } from '../ProcessingProgress';
import { DownloadButton } from '../DownloadButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { configurePdfjsWorker } from '@/lib/pdf/loader';
import { removeBlankPages } from '@/lib/pdf/processors/remove-blank-pages';
import type { ProcessOutput } from '@/types/pdf';
import { 
  Trash2, 
  RefreshCw, 
  Check, 
  AlertCircle, 
  Loader2, 
  X, 
  Sliders, 
  FileText,
  Eye,
  Settings2,
  Undo2,
  FileCheck
} from 'lucide-react';

interface PageInfo {
  pageNumber: number;
  entropy: number;
  dataUrl: string;
  aspectRatio: number;
}

export interface RemoveBlankPagesToolProps { 
  className?: string; 
}

export function RemoveBlankPagesTool({ className = '' }: RemoveBlankPagesToolProps) {
  const t = useTranslations('common');
  const tTools = useTranslations('tools');

  // File states
  const [file, setFile] = useState<File | null>(null);
  const [pages, setPages] = useState<PageInfo[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzingProgress, setAnalyzingProgress] = useState(0);

  // Configuration states
  const [threshold, setThreshold] = useState(99);
  const [userOverrides, setUserOverrides] = useState<Record<number, boolean>>({});
  const [filterMode, setFilterMode] = useState<'all' | 'blanks' | 'keeps'>('all');

  // Process & outcome states
  const [status, setStatus] = useState<ProcessingStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removedCount, setRemovedCount] = useState(0);

  const cancelledRef = useRef(false);

  // Helper: calculate Shannon entropy on imageData
  const calculateEntropy = (imageData: ImageData): number => {
    const data = imageData.data;
    const totalPixels = data.length / 4;
    const histogram = new Float32Array(256);
    
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      histogram[gray]++;
    }

    let entropy = 0;
    const eps = 1e-10;
    
    for (let i = 0; i < 256; i++) {
      const prob = histogram[i] / totalPixels;
      if (prob > 0) {
        entropy -= prob * Math.log2(prob + eps);
      }
    }
    return entropy;
  };

  // Check if a page is considered blank (auto + override)
  const isPageBlankAuto = (entropy: number, currentThreshold: number): boolean => {
    const entropyLimit = (100 - currentThreshold) * 0.02;
    return entropy < Math.max(0.01, entropyLimit);
  };

  const isPageRemoved = useCallback((page: PageInfo) => {
    const override = userOverrides[page.pageNumber];
    if (override !== undefined) {
      return override;
    }
    return isPageBlankAuto(page.entropy, threshold);
  }, [userOverrides, threshold]);

  /**
   * Render and analyze PDF pages in the background
   */
  const loadAndAnalyzePdf = async (selectedFile: File) => {
    setIsAnalyzing(true);
    setAnalyzingProgress(0);
    setPages([]);
    setUserOverrides({});
    setError(null);
    setResult(null);

    try {
      const pdfjsLib = await import('pdfjs-dist');
      configurePdfjsWorker(pdfjsLib);

      const arrayBuffer = await selectedFile.arrayBuffer();
      const pdfDoc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      const totalPages = pdfDoc.numPages;

      const loadedPages: PageInfo[] = [];

      for (let i = 1; i <= totalPages; i++) {
        const page = await pdfDoc.getPage(i);
        const viewport = page.getViewport({ scale: 0.3 }); // Small preview for faster rendering

        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        
        if (context) {
          canvas.width = viewport.width;
          canvas.height = viewport.height;

          await page.render({
            canvasContext: context,
            viewport: viewport,
          }).promise;

          const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
          const entropy = calculateEntropy(imageData);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.6);

          loadedPages.push({
            pageNumber: i,
            entropy,
            dataUrl,
            aspectRatio: viewport.width / viewport.height,
          });
        }
        
        setAnalyzingProgress(Math.round((i / totalPages) * 100));
        // Progressive update for responsive loading feel
        setPages([...loadedPages]);
      }
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to analyze PDF pages.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFileSelected = useCallback((files: File[]) => {
    if (files.length > 0) {
      const selectedFile = files[0];
      setFile(selectedFile);
      loadAndAnalyzePdf(selectedFile);
    }
  }, []);

  const handleTogglePage = (pageNumber: number) => {
    const page = pages.find(p => p.pageNumber === pageNumber);
    if (!page) return;

    const autoIsBlank = isPageBlankAuto(page.entropy, threshold);
    const currentlyRemoved = isPageRemoved(page);

    setUserOverrides(prev => ({
      ...prev,
      // If toggle flips it from normal state, we mark the opposite as override.
      // If toggle returns it to auto state, we clear override.
      [pageNumber]: !currentlyRemoved === autoIsBlank ? undefined : !currentlyRemoved
    } as Record<number, boolean>));
  };

  const handleResetOverrides = () => {
    setUserOverrides({});
  };

  const handleSelectAllAsBlank = () => {
    const overrides: Record<number, boolean> = {};
    pages.forEach(p => {
      overrides[p.pageNumber] = true;
    });
    setUserOverrides(overrides);
  };

  const handleKeepAll = () => {
    const overrides: Record<number, boolean> = {};
    pages.forEach(p => {
      overrides[p.pageNumber] = false;
    });
    setUserOverrides(overrides);
  };

  const handleProcess = useCallback(async () => {
    if (!file || pages.length === 0) return;
    cancelledRef.current = false;
    setStatus('processing'); 
    setProgress(0); 
    setError(null); 
    setResult(null); 
    setRemovedCount(0);

    // Collect 1-indexed pages that are flagged for deletion
    const explicitPagesToRemove = pages
      .filter(p => isPageRemoved(p))
      .map(p => p.pageNumber);

    if (explicitPagesToRemove.length === pages.length) {
      setError('Cannot remove all pages from PDF. Keep at least 1 page.');
      setStatus('error');
      return;
    }

    try {
      const output: ProcessOutput = await removeBlankPages(
        file, 
        { explicitPagesToRemove }, 
        (prog) => { 
          if (!cancelledRef.current) setProgress(prog); 
        }
      );

      if (cancelledRef.current) {
        setStatus('idle');
        return;
      }

      if (output.success && output.result) {
        setResult(output.result as Blob);
        setRemovedCount(explicitPagesToRemove.length);
        setStatus('complete');
      } else { 
        setError(output.error?.message || 'Failed to apply blank page filter.'); 
        setStatus('error'); 
      }
    } catch (err) { 
      setError(err instanceof Error ? err.message : 'Error processing PDF'); 
      setStatus('error'); 
    }
  }, [file, pages, isPageRemoved]);

  const handleClear = () => {
    setFile(null);
    setPages([]);
    setResult(null);
    setError(null);
    setUserOverrides({});
    setStatus('idle');
  };

  const isProcessing = status === 'processing';

  // Computed visual counters
  const blankPagesCount = pages.filter(p => isPageRemoved(p)).length;
  const keepPagesCount = pages.length - blankPagesCount;

  // Filter pages to display in grid
  const displayedPages = pages.filter(p => {
    const removed = isPageRemoved(p);
    if (filterMode === 'blanks') return removed;
    if (filterMode === 'keeps') return !removed;
    return true;
  });

  return (
    <div className={`space-y-6 ${className}`.trim()}>
      
      {/* Upload Zone */}
      {!file && (
        <FileUploader 
          accept={['application/pdf', '.pdf']} 
          multiple={false} 
          maxFiles={1} 
          onFilesSelected={handleFileSelected} 
          onError={setError} 
          disabled={isProcessing} 
          label={tTools('removeBlankPages.uploadLabel')} 
          description={tTools('removeBlankPages.uploadDescription')} 
        />
      )}

      {/* Error message */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5 text-red-500" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {/* Analyzing Phase */}
      {isAnalyzing && (
        <Card variant="outlined" className="p-8 rounded-2xl text-center space-y-4">
          <div className="flex justify-center">
            <div className="relative w-16 h-16 flex items-center justify-center">
              <Loader2 className="w-10 h-10 text-[hsl(var(--color-primary))] animate-spin" />
            </div>
          </div>
          <div className="space-y-2 max-w-sm mx-auto">
            <h3 className="text-sm font-medium text-[hsl(var(--color-foreground))]">
              {tTools('removeBlankPages.analyzingPages')}
            </h3>
            <p className="text-xs tabular-nums text-[hsl(var(--color-muted-foreground))]">
              {analyzingProgress}% complete
            </p>
            <div className="w-full bg-[hsl(var(--color-muted))] h-1.5 rounded-full overflow-hidden">
              <div 
                className="bg-[hsl(var(--color-primary))] h-full rounded-full transition-[width] duration-300"
                style={{ width: `${analyzingProgress}%` }}
              />
            </div>
          </div>
        </Card>
      )}

      {/* Main Workspace (After file loaded and analyzed) */}
      {file && !isAnalyzing && status !== 'complete' && (
        <div className="space-y-6">
          
          {/* File Header Bar */}
          <Card variant="outlined" className="p-4 flex flex-wrap items-center justify-between rounded-2xl gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[hsl(var(--color-muted))] flex items-center justify-center text-[hsl(var(--color-muted-foreground))]">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <p className="font-medium text-sm text-[hsl(var(--color-foreground))] truncate max-w-[280px]" title={file.name}>
                  {file.name}
                </p>
                <p className="slug">
                  {t('removeBlankPages.pagesCount', { count: pages.length, size: (file.size / (1024 * 1024)).toFixed(2) })}
                </p>
              </div>
            </div>
            
            <Button variant="ghost" size="sm" onClick={handleClear} disabled={isProcessing} className="hover:bg-red-500/10 hover:text-red-500">
              {t('buttons.remove') || 'Remove'}
            </Button>
          </Card>

          {/* Control Workshop Controls */}
          <Card variant="default" className="p-6 rounded-2xl space-y-6">
            
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              
              {/* Left Column: Sensitivity Threshold Slider */}
              <div className="md:col-span-7 space-y-3">
                <h4 className="text-sm font-medium text-[hsl(var(--color-foreground))] flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                  {tTools('removeBlankPages.sensitivity')}
                </h4>
                
                <div className="flex items-center gap-4">
                  <input 
                    type="range" 
                    value={threshold} 
                    onChange={(e) => setThreshold(parseInt(e.target.value))} 
                    min={90} 
                    max={100} 
                    className="flex-1 accent-[hsl(var(--color-primary))] cursor-pointer h-2 bg-[hsl(var(--color-muted))] rounded-lg appearance-none" 
                    disabled={isProcessing} 
                  />
                  <span className="font-mono text-sm tabular-nums text-[hsl(var(--color-foreground))]">
                    {threshold}%
                  </span>
                </div>
                
                <p className="text-xs text-[hsl(var(--color-muted-foreground))] leading-relaxed">
                  {tTools('removeBlankPages.sensitivityHint')}
                </p>
              </div>

              {/* Right Column: Summaries & Quick Action buttons */}
              <div className="md:col-span-5 flex flex-col justify-between border-t md:border-t-0 md:border-l border-[hsl(var(--color-border))] pt-6 md:pt-0 md:pl-6 space-y-4">
                <div className="space-y-1">
                  <h4 className="text-xs font-medium text-[hsl(var(--color-muted-foreground))]">
                    {t('removeBlankPages.summaryTitle')}
                  </h4>
                  <div className="flex flex-wrap items-center gap-4 pt-1 text-xs tabular-nums text-[hsl(var(--color-muted-foreground))]">
                    <span>
                      {t('removeBlankPages.totalLabel', { count: pages.length })}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                      {t('removeBlankPages.blankLabel', { count: blankPagesCount })}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                      {t('removeBlankPages.keepLabel', { count: keepPagesCount })}
                    </span>
                  </div>
                </div>

                {/* Batch Actions */}
                <div className="flex flex-wrap gap-2">
                  <Button variant="ghost" size="sm" onClick={handleResetOverrides} disabled={Object.keys(userOverrides).length === 0} className="text-xs flex items-center gap-1">
                    <Undo2 className="w-4 h-4" /> {t('removeBlankPages.resetBtn')}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={handleKeepAll} className="text-xs">
                    {t('removeBlankPages.keepAllBtn')}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={handleSelectAllAsBlank} className="text-xs text-red-500 hover:text-red-600">
                    {t('removeBlankPages.deleteAllBtn')}
                  </Button>
                </div>
              </div>
              
            </div>

            {/* View filter mode tabs */}
            <div className="border-t border-[hsl(var(--color-border))] pt-4 flex items-center justify-between flex-wrap gap-4">
              <div className="flex rounded-lg bg-[hsl(var(--color-muted))] p-1">
                <button
                  onClick={() => setFilterMode('all')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    filterMode === 'all' 
                      ? 'bg-[hsl(var(--color-card))] text-[hsl(var(--color-foreground))] shadow-sm' 
                      : 'text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))]'
                  }`}
                >
                  {t('removeBlankPages.tabAll', { count: pages.length })}
                </button>
                <button
                  onClick={() => setFilterMode('blanks')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    filterMode === 'blanks' 
                      ? 'bg-[hsl(var(--color-card))] text-[hsl(var(--color-foreground))] shadow-sm' 
                      : 'text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))]'
                  }`}
                >
                  {t('removeBlankPages.tabBlanks', { count: blankPagesCount })}
                </button>
                <button
                  onClick={() => setFilterMode('keeps')}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                    filterMode === 'keeps' 
                      ? 'bg-[hsl(var(--color-card))] text-[hsl(var(--color-foreground))] shadow-sm' 
                      : 'text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))]'
                  }`}
                >
                  {t('removeBlankPages.tabKeeps', { count: keepPagesCount })}
                </button>
              </div>

              {/* Apply action triggers */}
              <div className="flex gap-2">
                <Button 
                  variant="primary" 
                  size="md" 
                  onClick={handleProcess} 
                  disabled={isProcessing || keepPagesCount === 0} 
                  loading={isProcessing}
                  className="flex items-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  {isProcessing ? t('status.processing') : tTools('removeBlankPages.removeButton')}
                </Button>
              </div>
            </div>
            
          </Card>

          {/* Pages grid */}
          {displayedPages.length === 0 ? (
            <Card variant="outlined" className="p-12 text-center rounded-2xl border-dashed">
              <Eye className="w-10 h-10 text-[hsl(var(--color-muted-foreground))] opacity-50 mx-auto mb-3" />
              <p className="text-sm text-[hsl(var(--color-muted-foreground))] font-medium">
                {t('removeBlankPages.noPagesToDisplay') || 'No pages to display'}
              </p>
            </Card>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-6 py-4">
              {displayedPages.map((page) => {
                const autoIsBlank = isPageBlankAuto(page.entropy, threshold);
                const removed = isPageRemoved(page);
                const override = userOverrides[page.pageNumber];
                
                const isManualKeep = override === false;
                const isManualRemove = override === true;

                return (
                  <PageCard
                    key={page.pageNumber}
                    page={page}
                    isRemoved={removed}
                    isAutoBlank={autoIsBlank}
                    isManualKeep={isManualKeep}
                    isManualRemove={isManualRemove}
                    onToggle={() => handleTogglePage(page.pageNumber)}
                  />
                );
              })}
            </div>
          )}

        </div>
      )}

      {/* Complete State Screen */}
      {status === 'complete' && result && (
        <Card variant="default" className="p-8 rounded-2xl text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-green-500/10 text-green-600 dark:text-green-400 flex items-center justify-center mx-auto">
            <FileCheck className="w-8 h-8" />
          </div>

          <div className="space-y-2 max-w-sm mx-auto">
            <h3 className="text-base font-medium text-[hsl(var(--color-foreground))]">
              {tTools('removeBlankPages.successMessage')}
            </h3>
            <p className="text-xs text-[hsl(var(--color-muted-foreground))]">
              {removedCount > 0 
                ? t('removeBlankPages.successPurged', { count: removedCount }) 
                : t('removeBlankPages.successNoChange')
              }
            </p>
          </div>

          <div className="flex gap-3 justify-center max-w-xs mx-auto">
            <DownloadButton 
              file={result} 
              filename={file?.name.replace(/\.pdf$/i, '_no_blanks.pdf') || 'cleaned_document.pdf'} 
              variant="primary" 
              size="lg" 
              className="flex-1"
              showFileSize 
            />
            <Button variant="ghost" size="lg" onClick={handleClear} className="border border-[hsl(var(--color-border))]">
              {t('removeBlankPages.processNewFile') || 'Process New File'}
            </Button>
          </div>
        </Card>
      )}

      {/* In-processing spinner overlay */}
      {isProcessing && (
        <ProcessingProgress 
          progress={progress} 
          status={status} 
          onCancel={() => { cancelledRef.current = true; setStatus('idle'); }} 
          showPercentage 
        />
      )}
      
    </div>
  );
}

/**
 * Page card: thumbnail, page number and entropy, click to toggle removal
 */
interface PageCardProps {
  key?: number;
  page: PageInfo;
  isRemoved: boolean;
  isAutoBlank: boolean;
  isManualKeep: boolean;
  isManualRemove: boolean;
  onToggle: () => void;
}

function PageCard({ page, isRemoved, isAutoBlank, isManualKeep, isManualRemove, onToggle }: PageCardProps) {
  const t = useTranslations('common');

  return (
    <div
      onClick={onToggle}
      className={`relative group cursor-pointer transition-colors duration-200 ease-out rounded-xl overflow-hidden select-none bg-[hsl(var(--color-card))] border ${
        isRemoved 
          ? 'border-red-500/50 ring-1 ring-red-500/30' 
          : 'border-[hsl(var(--color-border))] hover:border-[hsl(var(--color-muted-foreground)/0.4)]'
      }`}
    >
      {/* Aspect Ratio Box */}
      <div 
        className="w-full relative overflow-hidden bg-[hsl(var(--color-muted))] flex items-center justify-center p-3"
        style={{ aspectRatio: page.aspectRatio ? `${page.aspectRatio}` : '0.707' }}
      >
        <img 
          src={page.dataUrl} 
          alt={`Page ${page.pageNumber}`} 
          className={`w-full h-auto object-contain rounded shadow-sm select-none pointer-events-none transition-transform duration-500 ${
            isRemoved ? 'filter grayscale opacity-30 scale-[0.98]' : ''
          }`}
        />

        {/* Gray blur overlay for removed pages */}
        {isRemoved && (
          <div className="absolute inset-0 bg-zinc-950/40 dark:bg-zinc-950/60 flex flex-col items-center justify-center text-center p-2 z-10 transition-opacity duration-300">
            {/* Removed marker */}
            <div className="p-2 rounded-full bg-red-500/10 text-red-500 border border-red-500/25">
              <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                <circle cx="12" cy="12" r="10" />
                <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
              </svg>
            </div>
          </div>
        )}

        {/* Hover action overlay indicator */}
        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-200 z-20 pointer-events-none">
          <span className="text-xs text-white bg-black/60 px-2 py-1 rounded-md">
            {isRemoved ? t('removeBlankPages.clickToKeep') : t('removeBlankPages.clickToDelete')}
          </span>
        </div>
      </div>

      {/* Card Header & Page Number Indicator */}
      <div className={`p-2 flex items-center justify-between text-[11px] font-medium border-t ${
        isRemoved 
          ? 'bg-red-500/5 border-red-500/20' 
          : 'bg-[hsl(var(--color-muted)/0.5)] border-[hsl(var(--color-border))]'
      }`}>
        <span className={isRemoved ? 'text-red-500' : 'text-[hsl(var(--color-muted-foreground))]'}>
          {t('removeBlankPages.pageNumberLabel', { num: page.pageNumber })}
        </span>
        
        {/* Entropy Tag */}
        <span className="text-[10px] font-mono tabular-nums text-[hsl(var(--color-muted-foreground))]" title={`Shannon Entropy: ${page.entropy.toFixed(4)}`}>
          {t('removeBlankPages.entropyLabel', { val: page.entropy.toFixed(3) })}
        </span>
      </div>

      {/* Floating Badge Indicator (Top Right) */}
      <div className="absolute top-2 right-2 z-20 pointer-events-none">
        {isManualRemove && (
          <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-red-600 text-white">
            {t('removeBlankPages.badgeForceDelete')}
          </span>
        )}
        {isManualKeep && (
          <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-green-600 text-white">
            {t('removeBlankPages.badgeForceKeep')}
          </span>
        )}
        {!isManualKeep && !isManualRemove && isAutoBlank && (
          <span className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-red-600/90 text-white">
            {t('removeBlankPages.badgeEmptyPage')}
          </span>
        )}
      </div>

    </div>
  );
}

export default RemoveBlankPagesTool;

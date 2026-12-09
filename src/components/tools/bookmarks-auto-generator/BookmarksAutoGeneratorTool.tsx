'use client';

import React, { useState, useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { FileUploader } from '../FileUploader';
import { ProcessingProgress, ProcessingStatus } from '../ProcessingProgress';
import { DownloadButton } from '../DownloadButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { autoGenerateBookmarks, type BookmarksAutoOptions } from '@/lib/pdf/processors/bookmarks-auto-generator';
import type { ProcessOutput } from '@/types/pdf';
import { BookMarked, Sliders, CheckSquare, ListTree, Loader2 } from 'lucide-react';

export interface BookmarksAutoGeneratorToolProps {
  className?: string;
}

export function BookmarksAutoGeneratorTool({ className = '' }: BookmarksAutoGeneratorToolProps) {
  const t = useTranslations('common');
  const [file, setFile] = useState<File | null>(null);
  const [strategy, setStrategy] = useState<'regex' | 'font-size' | 'both'>('both');
  const [minFontSize, setMinFontSize] = useState(16);

  const [status, setStatus] = useState<ProcessingStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cancelledRef = useRef(false);

  const handleFileSelected = useCallback((selectedFiles: File[]) => {
    if (selectedFiles.length === 0) return;
    setFile(selectedFiles[0]);
    setError(null);
    setResultBlob(null);
  }, []);

  const handleAutoGenerate = async () => {
    if (!file) return;
    cancelledRef.current = false;
    setStatus('processing');
    setProgress(0);
    setError(null);

    try {
      const output: ProcessOutput = await autoGenerateBookmarks(
        [file],
        {
          detectStrategy: strategy,
          minFontSize,
        },
        (prog, message) => {
          if (!cancelledRef.current) {
            setProgress(prog);
            setProgressMessage(message || 'Deducing bookmarks structure...');
          }
        }
      );

      if (cancelledRef.current) {
        setStatus('idle');
        return;
      }

      if (output.success && output.result) {
        setResultBlob(output.result as Blob);
        setStatus('complete');
      } else {
        setError(output.error?.message || 'Failed to auto-generate PDF bookmarks.');
        setStatus('error');
      }
    } catch (err) {
      if (!cancelledRef.current) {
        setError(err instanceof Error ? err.message : 'Error deducing bookmarks.');
        setStatus('error');
      }
    }
  };

  const handleClear = () => {
    setFile(null);
    setResultBlob(null);
    setStatus('idle');
  };

  return (
    <div className={`space-y-6 ${className}`.trim()}>
      {!file && (
        <FileUploader
          accept={['application/pdf']}
          multiple={false}
          onFilesSelected={handleFileSelected}
          onError={setError}
          disabled={status === 'processing'}
          label={t('bookmarksAutoGenerator.uploadLabel')}
          description={t('bookmarksAutoGenerator.uploadDescription')}
        />
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-700 dark:text-red-400 text-sm">
          {error}
        </div>
      )}

      {file && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-4">
            <Card variant="outlined" className="p-6 relative overflow-hidden rounded-2xl min-h-[380px] flex flex-col justify-between">
              <div className="flex items-center justify-between pb-3 border-b border-[hsl(var(--color-border))]">
                <span className="text-xs font-medium text-[hsl(var(--color-muted-foreground))] flex items-center gap-1.5">
                  <BookMarked className="w-4 h-4" />
                  {t('bookmarksAutoGenerator.previewTitle')}
                </span>
                <Button variant="ghost" size="sm" onClick={handleClear} disabled={status === 'processing'}>
                  {t('bookmarksAutoGenerator.clearButton')}
                </Button>
              </div>

              <div className="flex-1 flex flex-col items-center justify-center p-6 relative">
                {status === 'processing' && (
                  <div className="absolute inset-0 bg-[hsl(var(--color-card)/0.7)] flex flex-col items-center justify-center pointer-events-none">
                    <Loader2 className="w-6 h-6 text-[hsl(var(--color-muted-foreground))] animate-spin" />
                  </div>
                )}
                <div className="max-w-md text-center space-y-3">
                  <div className="w-12 h-12 bg-[hsl(var(--color-muted))] rounded-xl flex items-center justify-center mx-auto text-[hsl(var(--color-muted-foreground))]">
                    <ListTree className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-medium text-[hsl(var(--color-foreground))]">
                    {file.name}
                  </h4>
                  <p className="text-xs text-[hsl(var(--color-muted-foreground))]">
                    {t('bookmarksAutoGenerator.emptyStateDescription')}
                  </p>
                </div>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-4 space-y-6">
            <Card variant="default" className="p-6 rounded-2xl flex flex-col justify-between min-h-[380px]">
              <div className="space-y-6">
                <div className="border-b border-[hsl(var(--color-border))] pb-3 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                  <h3 className="text-sm font-medium text-[hsl(var(--color-foreground))]">{t('bookmarksAutoGenerator.optionsTitle')}</h3>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-[hsl(var(--color-muted-foreground))]">{t('bookmarksAutoGenerator.detectStrategyLabel')}</label>
                    <select
                      value={strategy}
                      onChange={(e) => setStrategy(e.target.value as any)}
                      className="w-full text-xs bg-[hsl(var(--color-background))] border border-[hsl(var(--color-border))] rounded-lg p-3 focus:outline-none focus:ring-1 focus:ring-primary"
                    >
                      <option value="both">{t('bookmarksAutoGenerator.detectStrategyBoth')}</option>
                      <option value="regex">{t('bookmarksAutoGenerator.detectStrategyRegex')}</option>
                      <option value="font-size">{t('bookmarksAutoGenerator.detectStrategyFontSize')}</option>
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-medium text-[hsl(var(--color-muted-foreground))]">{t('bookmarksAutoGenerator.minFontSizeLabel')}</label>
                    <input
                      type="number"
                      value={minFontSize}
                      onChange={(e) => setMinFontSize(parseInt(e.target.value) || 16)}
                      className="w-full text-xs bg-[hsl(var(--color-background))] border border-[hsl(var(--color-border))] rounded-lg p-3"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-[hsl(var(--color-border))] mt-6">
                {status === 'complete' && resultBlob ? (
                  <DownloadButton
                    file={resultBlob}
                    filename={`${file.name.replace(/\.pdf$/i, '')}_auto_bookmarked.pdf`}
                    variant="primary"
                    size="lg"
                    className="w-full font-medium"
                    showFileSize
                  />
                ) : (
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full font-medium"
                    onClick={handleAutoGenerate}
                    disabled={status === 'processing'}
                  >
                    {t('bookmarksAutoGenerator.processButton')}
                  </Button>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {status === 'processing' && (
        <ProcessingProgress
          progress={progress}
          status={status}
          message={progressMessage}
          onCancel={() => { cancelledRef.current = true; setStatus('idle'); }}
          showPercentage
        />
      )}
    </div>
  );
}

export default BookmarksAutoGeneratorTool;

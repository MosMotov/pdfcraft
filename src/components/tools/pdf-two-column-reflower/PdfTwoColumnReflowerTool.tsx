'use client';

import React, { useState, useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { FileUploader } from '../FileUploader';
import { ProcessingProgress, ProcessingStatus } from '../ProcessingProgress';
import { DownloadButton } from '../DownloadButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { reflowTwoColumnPDF, type PdfTwoColumnReflowerOptions } from '@/lib/pdf/processors/pdf-two-column-reflower';
import type { ProcessOutput } from '@/types/pdf';
import { Sliders, BookOpen, Layers, RefreshCw, ArrowRight } from 'lucide-react';

export interface PdfTwoColumnReflowerToolProps {
  className?: string;
}

export function PdfTwoColumnReflowerTool({ className = '' }: PdfTwoColumnReflowerToolProps) {
  const t = useTranslations('common');
  const [file, setFile] = useState<File | null>(null);
  const [middleGapRatio, setMiddleGapRatio] = useState(0.5);
  const [horizontalReading, setHorizontalReading] = useState(false);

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

  const handleReflow = async () => {
    if (!file) return;
    cancelledRef.current = false;
    setStatus('processing');
    setProgress(0);
    setError(null);

    try {
      const output: ProcessOutput = await reflowTwoColumnPDF(
        [file],
        { middleGapRatio, horizontalReading },
        (prog, message) => {
          if (!cancelledRef.current) {
            setProgress(prog);
            setProgressMessage(message || 'Rearranging layout grids...');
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
        setError(output.error?.message || 'Failed to reflow double columns.');
        setStatus('error');
      }
    } catch (err) {
      if (!cancelledRef.current) {
        setError(err instanceof Error ? err.message : 'Error reflowing layout.');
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
          label={t('pdfTwoColumnReflower.uploadLabel')}
          description={t('pdfTwoColumnReflower.uploadDescription')}
        />
      )}

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 text-red-600 text-sm">
          {error}
        </div>
      )}

      {file && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-4">
            <Card variant="outlined" className="p-6 bg-[hsl(var(--color-muted))] relative overflow-hidden rounded-2xl min-h-[380px] flex flex-col justify-between">
              <div className="flex items-center justify-between pb-3 border-b border-[hsl(var(--color-border))]">
                <span className="text-xs font-medium text-[hsl(var(--color-muted-foreground))] flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" />
                  {t('pdfTwoColumnReflower.previewTitle')}
                </span>
                <Button variant="ghost" size="sm" onClick={handleClear} disabled={status === 'processing'}>
                  {t('pdfTwoColumnReflower.clearButton')}
                </Button>
              </div>

              <div className="flex-1 flex flex-col md:flex-row items-center justify-center gap-8 p-6 relative">
                {/* Before and after pages */}
                <div className="w-44 h-56 bg-[hsl(var(--color-card))] border border-[hsl(var(--color-border))] rounded-xl p-3 shadow-sm transform -rotate-6 relative flex flex-col gap-2">
                  <span className="absolute top-2 right-2 text-[8px] bg-[hsl(var(--color-muted))] text-[hsl(var(--color-muted-foreground))] px-1.5 py-0.5 rounded font-mono font-medium">Before</span>
                  <div className="h-6 w-1/2 bg-[hsl(var(--color-border))] rounded" />
                  <div className="flex-1 grid grid-cols-2 gap-2 mt-2">
                    <div className="border-r border-dashed border-[hsl(var(--color-border))] space-y-1.5 pr-1">
                      <div className="h-2 w-full bg-[hsl(var(--color-muted))] rounded" />
                      <div className="h-2 w-3/4 bg-[hsl(var(--color-muted))] rounded" />
                      <div className="h-2 w-full bg-[hsl(var(--color-muted))] rounded" />
                    </div>
                    <div className="space-y-1.5 pl-1">
                      <div className="h-2 w-full bg-[hsl(var(--color-muted))] rounded" />
                      <div className="h-2 w-full bg-[hsl(var(--color-muted))] rounded" />
                      <div className="h-2 w-2/3 bg-[hsl(var(--color-muted))] rounded" />
                    </div>
                  </div>
                </div>

                <ArrowRight className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />

                <div className="w-44 h-56 bg-[hsl(var(--color-card))] border border-[hsl(var(--color-border))] rounded-xl p-3 shadow-sm transform rotate-6 relative flex flex-col gap-2">
                  <span className="absolute top-2 right-2 text-[8px] bg-[hsl(var(--color-primary)/0.1)] text-[hsl(var(--color-primary))] px-1.5 py-0.5 rounded font-mono font-medium">After</span>
                  <div className="h-6 w-1/2 bg-[hsl(var(--color-border))] rounded" />
                  <div className="flex-1 space-y-2 mt-2">
                    <div className="space-y-1">
                      <div className="h-2 w-full bg-primary/10 rounded" />
                      <div className="h-2 w-3/4 bg-primary/10 rounded" />
                    </div>
                    <div className="border-t border-dashed border-primary/20 my-1" />
                    <div className="space-y-1">
                      <div className="h-2 w-full bg-primary/10 rounded" />
                      <div className="h-2 w-2/3 bg-primary/10 rounded" />
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-4 space-y-6">
            <Card variant="default" className="p-6 rounded-2xl flex flex-col justify-between min-h-[380px]">
              <div className="space-y-6">
                <div className="border-b border-[hsl(var(--color-border))] pb-3 flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                  <h3 className="text-sm font-medium text-[hsl(var(--color-foreground))]">{t('pdfTwoColumnReflower.optionsTitle')}</h3>
                </div>

                <div className="space-y-4 text-xs">
                  <div className="space-y-1">
                    <label className="text-[hsl(var(--color-muted-foreground))] font-medium flex justify-between">
                      {t('pdfTwoColumnReflower.splitRatio')}
                      <span className="font-mono tabular-nums text-[hsl(var(--color-foreground))] font-medium">{(middleGapRatio * 100).toFixed(0)}%</span>
                    </label>
                    <input
                      type="range"
                      min="0.4"
                      max="0.6"
                      step="0.01"
                      value={middleGapRatio}
                      onChange={(e) => setMiddleGapRatio(parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-[hsl(var(--color-muted))] rounded-lg appearance-none cursor-pointer accent-primary"
                    />
                  </div>

                  <div className="space-y-1.5">
                    {t('pdfTwoColumnReflower.readingFlowLabel')}
                    <select
                      value={horizontalReading ? 'horizontal' : 'vertical'}
                      onChange={(e) => setHorizontalReading(e.target.value === 'horizontal')}
                      className="w-full text-xs bg-[hsl(var(--color-background))] border border-[hsl(var(--color-border))] rounded-lg p-3"
                    >
                      <option value="vertical">{t('pdfTwoColumnReflower.flowVertical')}</option>
                      <option value="horizontal">{t('pdfTwoColumnReflower.flowHorizontal')}</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-[hsl(var(--color-border))] mt-6">
                {status === 'complete' && resultBlob ? (
                  <DownloadButton
                    file={resultBlob}
                    filename={`${file.name.replace(/\.[^/.]+$/, '')}_single_column.pdf`}
                    variant="primary"
                    size="lg"
                    className="w-full py-4 font-medium"
                    showFileSize
                  />
                ) : (
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full py-4 font-medium flex items-center justify-center gap-2"
                    onClick={handleReflow}
                    disabled={status === 'processing'}
                  >
                    <RefreshCw className={`w-4 h-4 ${status === 'processing' ? 'animate-spin' : ''}`} />
                    {t('pdfTwoColumnReflower.processButton')}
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

export default PdfTwoColumnReflowerTool;

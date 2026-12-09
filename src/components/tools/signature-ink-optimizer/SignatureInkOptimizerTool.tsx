'use client';

import React, { useState, useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { FileUploader } from '../FileUploader';
import { ProcessingProgress, ProcessingStatus } from '../ProcessingProgress';
import { DownloadButton } from '../DownloadButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { optimizeSignatureInk, type SignatureInkOptions } from '@/lib/pdf/processors/signature-ink-optimizer';
import type { ProcessOutput } from '@/types/pdf';
import { Brush, Sliders, CheckSquare, Loader2, FileImage } from 'lucide-react';

export interface SignatureInkOptimizerToolProps {
  className?: string;
}

export function SignatureInkOptimizerTool({ className = '' }: SignatureInkOptimizerToolProps) {
  const t = useTranslations('common');
  const [file, setFile] = useState<File | null>(null);
  const [threshold, setThreshold] = useState(200);
  const [inkType, setInkType] = useState<'dark-ink' | 'red-stamp' | 'auto'>('auto');
  const [contrast, setContrast] = useState(1.5);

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

  const handleOptimize = async () => {
    if (!file) return;
    cancelledRef.current = false;
    setStatus('processing');
    setProgress(0);
    setError(null);

    try {
      const output: ProcessOutput = await optimizeSignatureInk(
        [file],
        {
          threshold,
          inkType,
          contrast,
        },
        (prog, message) => {
          if (!cancelledRef.current) {
            setProgress(prog);
            setProgressMessage(message || 'Purifying ink curves...');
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
        setError(output.error?.message || 'Failed to purify ink stamps.');
        setStatus('error');
      }
    } catch (err) {
      if (!cancelledRef.current) {
        setError(err instanceof Error ? err.message : 'Error purifying ink.');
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
          accept={['image/jpeg', 'image/png']}
          multiple={false}
          onFilesSelected={handleFileSelected}
          onError={setError}
          disabled={status === 'processing'}
          label={t('signatureInkOptimizer.uploadLabel')}
          description={t('signatureInkOptimizer.uploadDescription')}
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
            <Card variant="outlined" className="p-6 bg-[hsl(var(--color-muted)/0.5)] relative overflow-hidden rounded-2xl min-h-[380px] flex flex-col justify-between">
              <div className="flex items-center justify-between pb-3 border-b border-[hsl(var(--color-border))]">
                <span className="text-xs font-medium text-[hsl(var(--color-muted-foreground))] flex items-center gap-1.5">
                  <Brush className="w-4 h-4" />
                  {t('signatureInkOptimizer.previewTitle')}
                </span>
                <Button variant="ghost" size="sm" onClick={handleClear} disabled={status === 'processing'}>
                  {t('signatureInkOptimizer.clearButton')}
                </Button>
              </div>

              {/* Preview area */}
              <div className="flex-1 flex flex-col items-center justify-center p-6 relative">
                {status === 'processing' && (
                  <div className="absolute inset-0 bg-[hsl(var(--color-background)/0.6)] flex flex-col items-center justify-center pointer-events-none">
                    <Loader2 className="w-8 h-8 animate-spin text-[hsl(var(--color-muted-foreground))]" />
                  </div>
                )}
                <div className="max-w-md text-center space-y-3">
                  <div className="w-16 h-16 bg-[hsl(var(--color-muted))] rounded-2xl flex items-center justify-center mx-auto text-[hsl(var(--color-muted-foreground))]">
                    <FileImage className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-medium text-[hsl(var(--color-foreground))]">
                    {file.name}
                  </h4>
                  <p className="text-xs text-[hsl(var(--color-muted-foreground))]">
                    {t('signatureInkOptimizer.emptyStateDescription')}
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
                  <h3 className="text-sm font-medium text-[hsl(var(--color-foreground))]">{t('signatureInkOptimizer.optionsTitle')}</h3>
                </div>

                <div className="space-y-4 text-xs">
                  <div className="space-y-1.5">
                    <label className="text-[hsl(var(--color-muted-foreground))] font-medium">{t('signatureInkOptimizer.optimizerTypeLabel')}</label>
                    <select
                      value={inkType}
                      onChange={(e) => setInkType(e.target.value as any)}
                      className="w-full text-xs bg-[hsl(var(--color-background))] border border-[hsl(var(--color-border))] rounded-lg p-3"
                    >
                      <option value="auto">{t('signatureInkOptimizer.optimizerTypeAuto')}</option>
                      <option value="dark-ink">{t('signatureInkOptimizer.optimizerTypeDark')}</option>
                      <option value="red-stamp">{t('signatureInkOptimizer.optimizerTypeRed')}</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[hsl(var(--color-muted-foreground))] font-medium flex justify-between">
                      <span>{t('signatureInkOptimizer.thresholdLabel')}</span>
                      <span className="font-mono tabular-nums text-[hsl(var(--color-foreground))]">{threshold}</span>
                    </label>
                    <input
                      type="range"
                      min="100"
                      max="245"
                      value={threshold}
                      onChange={(e) => setThreshold(parseInt(e.target.value))}
                      className="w-full h-1.5 bg-[hsl(var(--color-muted))] rounded-lg appearance-none cursor-pointer accent-primary"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[hsl(var(--color-muted-foreground))] font-medium flex justify-between">
                      <span>{t('signatureInkOptimizer.contrastLabel')}</span>
                      <span className="font-mono tabular-nums text-[hsl(var(--color-foreground))]">{contrast.toFixed(1)}x</span>
                    </label>
                    <input
                      type="range"
                      min="1.0"
                      max="3.0"
                      step="0.1"
                      value={contrast}
                      onChange={(e) => setContrast(parseFloat(e.target.value))}
                      className="w-full h-1.5 bg-[hsl(var(--color-muted))] rounded-lg appearance-none cursor-pointer accent-primary"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-[hsl(var(--color-border))] mt-6">
                {status === 'complete' && resultBlob ? (
                  <DownloadButton
                    file={resultBlob}
                    filename={`${file.name.replace(/\.[^/.]+$/, '')}_ink_purified.png`}
                    variant="primary"
                    size="lg"
                    className="w-full py-4"
                    showFileSize
                  />
                ) : (
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full py-4"
                    onClick={handleOptimize}
                    disabled={status === 'processing'}
                  >
                    {t('signatureInkOptimizer.processButton')}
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

export default SignatureInkOptimizerTool;

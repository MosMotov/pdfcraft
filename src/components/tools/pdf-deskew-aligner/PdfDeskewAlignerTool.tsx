'use client';

import React, { useState, useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { FileUploader } from '../FileUploader';
import { ProcessingProgress, ProcessingStatus } from '../ProcessingProgress';
import { DownloadButton } from '../DownloadButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { deskewPDFAligner, type PdfDeskewAlignerOptions } from '@/lib/pdf/processors/pdf-deskew-aligner';
import type { ProcessOutput } from '@/types/pdf';
import { Sliders, HelpCircle, Compass, RefreshCw, Layers } from 'lucide-react';

export interface PdfDeskewAlignerToolProps {
  className?: string;
}

export function PdfDeskewAlignerTool({ className = '' }: PdfDeskewAlignerToolProps) {
  const t = useTranslations('common');
  const [file, setFile] = useState<File | null>(null);
  const [threshold, setThreshold] = useState(10);
  const [dpi, setDpi] = useState(150);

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

  const handleDeskew = async () => {
    if (!file) return;
    cancelledRef.current = false;
    setStatus('processing');
    setProgress(0);
    setError(null);

    try {
      const output: ProcessOutput = await deskewPDFAligner(
        [file],
        { threshold, dpi },
        (prog, message) => {
          if (!cancelledRef.current) {
            setProgress(prog);
            setProgressMessage(message || 'Straightening scan axes...');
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
        setError(output.error?.message || 'Failed to align tilted PDF.');
        setStatus('error');
      }
    } catch (err) {
      if (!cancelledRef.current) {
        setError(err instanceof Error ? err.message : 'Error aligning scan.');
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
          label={t('pdfDeskewAligner.uploadLabel')}
          description={t('pdfDeskewAligner.uploadDescription')}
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
                  <Compass className="w-4 h-4" />
                  {t('pdfDeskewAligner.compassTitle')}
                </span>
                <Button variant="ghost" size="sm" onClick={handleClear} disabled={status === 'processing'}>
                  {t('pdfTwoColumnReflower.clearButton')}
                </Button>
              </div>

              <div className="flex-1 flex flex-col items-center justify-center p-6 relative">
                <div className="w-36 h-36 border-2 border-[hsl(var(--color-border))] bg-[hsl(var(--color-card))] rounded-full flex items-center justify-center relative">
                  <div className="absolute inset-2 border border-[hsl(var(--color-border))] rounded-full border-dashed" />
                  <div className="absolute w-1.5 h-16 bg-primary rounded-full origin-bottom -translate-y-8 transform" style={{ transform: 'rotate(-4deg)', transition: 'transform 0.5s ease-in-out' }} />
                  <Compass className="w-10 h-10 text-[hsl(var(--color-muted-foreground)/0.5)] absolute" />
                </div>
                <div className="max-w-md text-center mt-6 space-y-2">
                  <h4 className="text-sm font-medium text-[hsl(var(--color-foreground))]">
                    {file.name}
                  </h4>
                  <p className="text-xs text-[hsl(var(--color-muted-foreground))]">
                    {t('pdfDeskewAligner.gyroHelp')}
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
                  <h3 className="text-sm font-medium text-[hsl(var(--color-foreground))]">{t('pdfDeskewAligner.optionsTitle')}</h3>
                </div>

                <div className="space-y-4 text-xs">
                  <div className="space-y-1">
                    <label className="text-[hsl(var(--color-muted-foreground))] font-medium flex justify-between">
                      {t('pdfDeskewAligner.dpiLabel')}
                      <span className="font-mono tabular-nums text-[hsl(var(--color-foreground))] font-medium">{dpi} DPI</span>
                    </label>
                    <select
                      value={dpi}
                      onChange={(e) => setDpi(parseInt(e.target.value))}
                      className="w-full text-xs bg-[hsl(var(--color-background))] border border-[hsl(var(--color-border))] rounded-lg p-3"
                    >
                      {t('pdfDeskewAligner.dpi72')}
                      {t('pdfDeskewAligner.dpi150')}
                      {t('pdfDeskewAligner.dpi300')}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[hsl(var(--color-muted-foreground))] font-medium flex justify-between">
                      {t('pdfDeskewAligner.thresholdLabel')}
                      <span className="font-mono tabular-nums text-[hsl(var(--color-foreground))] font-medium">{threshold}°</span>
                    </label>
                    <input
                      type="range"
                      min="1"
                      max="30"
                      value={threshold}
                      onChange={(e) => setThreshold(parseInt(e.target.value))}
                      className="w-full h-1.5 bg-[hsl(var(--color-muted))] rounded-lg appearance-none cursor-pointer accent-primary"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-[hsl(var(--color-border))] mt-6">
                {status === 'complete' && resultBlob ? (
                  <DownloadButton
                    file={resultBlob}
                    filename={`${file.name.replace(/\.[^/.]+$/, '')}_aligned.pdf`}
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
                    onClick={handleDeskew}
                    disabled={status === 'processing'}
                  >
                    <RefreshCw className={`w-4 h-4 ${status === 'processing' ? 'animate-spin' : ''}`} />
                    {t('pdfDeskewAligner.processButton')}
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

export default PdfDeskewAlignerTool;

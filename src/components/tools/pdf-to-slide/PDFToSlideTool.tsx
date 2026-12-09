'use client';

import React, { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { FileUploader } from '../FileUploader';
import { ProcessingProgress, ProcessingStatus } from '../ProcessingProgress';
import { DownloadButton } from '../DownloadButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { reconstructPDFToSlide } from '@/lib/pdf/processors/pdf-to-slide';
import {
  Presentation,
  Palette,
  ChevronRight,
  Download,
  BookOpen
} from 'lucide-react';

interface SlidePreview {
  title: string;
  bullets: string[];
}

export function PDFToSlideTool() {
  const t = useTranslations('common');
  const tTools = useTranslations('tools.pdfToSlide');

  const [file, setFile] = useState<File | null>(null);
  const [themeColor, setThemeColor] = useState('#6366f1'); // Indigo default
  const [isAnimating, setIsAnimating] = useState(false);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);

  const [status, setStatus] = useState<ProcessingStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [slides, setSlides] = useState<SlidePreview[]>([]);

  const handleUpload = (uploadedFiles: File[]) => {
    if (uploadedFiles.length > 0) {
      setFile(uploadedFiles[0]);
      setResult(null);
      setError(null);
      setStatus('idle');
      setSlides([]);
    }
  };

  const handleProcess = async () => {
    if (!file) return;

    setStatus('processing');
    setProgress(10);
    setError(null);
    setIsAnimating(true);

    try {
      const output = await reconstructPDFToSlide(
        file,
        { themeColor },
        (p) => setProgress(p)
      );

      if (output.success && output.result) {
        setResult(output.result as Blob);
        setStatus('complete');
        // Extract slides metadata returned from processor
        if (output.metadata && output.metadata.slides) {
          setSlides(output.metadata.slides as SlidePreview[]);
        }
      } else {
        setError(output.error?.message || 'Failed to reconstruct slides.');
        setStatus('error');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred.');
      setStatus('error');
    } finally {
      // Keep the transition view up briefly after processing
      setTimeout(() => {
        setIsAnimating(false);
      }, 1500);
    }
  };

  const handleReset = () => {
    setFile(null);
    setResult(null);
    setError(null);
    setStatus('idle');
    setSlides([]);
    setActiveSlideIdx(0);
  };

  return (
    <Card className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 rounded-lg bg-[hsl(var(--color-muted))] text-[hsl(var(--color-muted-foreground))]">
          <Presentation className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-xl font-medium text-[hsl(var(--color-foreground))]">
            {tTools('optionsTitle')}
          </h2>
          <p className="text-xs text-[hsl(var(--color-muted-foreground))]">
            {tTools('uploadDescription')}
          </p>
        </div>
      </div>

      {!file ? (
        <FileUploader
          accept={['.pdf']}
          onFilesSelected={handleUpload}
          label={tTools('uploadLabel')}
          description={tTools('uploadDescription')}
        />
      ) : (
        <div className="space-y-6">
          <div className="flex items-center justify-between p-3 rounded-lg bg-[hsl(var(--color-muted))] border border-[hsl(var(--color-border))]">
            <div className="flex items-center gap-3 min-w-0">
              <BookOpen className="w-4 h-4 shrink-0 text-[hsl(var(--color-muted-foreground))]" />
              <span className="text-sm font-medium truncate max-w-md">{file.name}</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleReset}
              className="text-xs"
            >
              {t('buttons.reset')}
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Left Column: Color Picker & Action */}
            <div className="space-y-6 md:col-span-1">
              <div className="space-y-3">
                <label className="text-sm font-medium text-[hsl(var(--color-foreground))] flex items-center gap-2">
                  <Palette className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                  {t('pdfToSlide.themeLabel')}
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#ef4444'].map((color) => (
                    <button
                      key={color}
                      onClick={() => setThemeColor(color)}
                      className={`h-8 w-8 rounded-full border-2 transition-colors ${
                        themeColor === color ? 'border-[hsl(var(--color-foreground))]' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              {status === 'idle' && (
                <Button
                  onClick={handleProcess}
                  className="w-full font-medium flex items-center justify-center gap-2"
                >
                  <Presentation className="w-4 h-4" />
                  {tTools('processButton')}
                </Button>
              )}

              {status === 'processing' && (
                <ProcessingProgress progress={progress} status={status} />
              )}

              {status === 'complete' && result && (
                <div className="space-y-3">
                  <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-green-700 dark:text-green-400 text-sm text-center">
                    {tTools('successMessage')}
                  </div>
                  <DownloadButton
                    file={result}
                    filename={file.name.replace(/\.pdf$/i, '.pptx')}
                    className="w-full font-medium"
                  />
                </div>
              )}

              {status === 'error' && error && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-700 dark:text-red-400 text-sm">
                  {error}
                </div>
              )}
            </div>

            {/* Right Column: Slide Outlines & Transition View */}
            <div className="md:col-span-2 space-y-4">
              {isAnimating ? (
                /* Text objects -> slide transition */
                <div className="relative h-64 bg-[hsl(var(--color-muted))] rounded-xl overflow-hidden flex flex-col items-center justify-center border border-[hsl(var(--color-border))]">
                  <div className="space-y-3 text-center">
                    <div className="flex gap-2 justify-center">
                      <div className="p-4 rounded-xl bg-[hsl(var(--color-card))] border border-[hsl(var(--color-border))]">
                        <span className="text-xs font-medium text-[hsl(var(--color-muted-foreground))] font-mono">Text objects</span>
                      </div>
                      <div className="flex items-center text-[hsl(var(--color-muted-foreground))]">
                        <ChevronRight className="w-4 h-4" />
                      </div>
                      <div className="p-4 rounded-xl bg-[hsl(var(--color-card))] border border-[hsl(var(--color-primary)/0.4)]">
                        <span className="text-xs font-medium text-[hsl(var(--color-foreground))] font-mono">PPTX slide</span>
                      </div>
                    </div>
                    <p className="text-xs text-[hsl(var(--color-muted-foreground))] mt-4">
                      {t('pdfToSlide.progressReconstructing')}
                    </p>
                  </div>
                </div>
              ) : slides.length > 0 ? (
                /* Slide Previews Panel */
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-[hsl(var(--color-muted-foreground))]">
                    <span>Reconstructed outlines <span className="font-mono tabular-nums">({slides.length})</span></span>
                    <span className="font-mono tabular-nums">{activeSlideIdx + 1} / {slides.length}</span>
                  </div>

                  {/* Slide preview card */}
                  <div
                    className="p-6 rounded-xl border bg-[hsl(var(--color-card))] min-h-[220px] flex flex-col justify-between transition-colors duration-300"
                    style={{ borderColor: themeColor }}
                  >
                    <div>
                      {/* Accent indicator */}
                      <div
                        className="w-12 h-1.5 rounded mb-4"
                        style={{ backgroundColor: themeColor }}
                      />
                      <h3 className="text-lg font-medium text-[hsl(var(--color-foreground))] leading-snug">
                        {slides[activeSlideIdx].title}
                      </h3>
                      <ul className="mt-4 space-y-2">
                        {slides[activeSlideIdx].bullets.map((bullet, bIdx) => (
                          <li key={bIdx} className="text-xs text-[hsl(var(--color-muted-foreground))] flex items-start gap-2">
                            <span className="mt-1" style={{ color: themeColor }}>•</span>
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Pagination buttons */}
                    <div className="flex gap-2 justify-end mt-6 border-t border-[hsl(var(--color-border))] pt-3">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={activeSlideIdx === 0}
                        onClick={() => setActiveSlideIdx(p => p - 1)}
                        className="text-xs"
                      >
                        {t('pdfToSlide.prevPage')}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={activeSlideIdx === slides.length - 1}
                        onClick={() => setActiveSlideIdx(p => p + 1)}
                        className="text-xs"
                      >
                        {t('pdfToSlide.nextPage')}
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                /* Idle/Help display */
                <div className="h-64 rounded-xl border border-dashed border-[hsl(var(--color-border))] flex items-center justify-center p-6 text-center">
                  <div className="space-y-2 max-w-sm">
                    <p className="text-sm font-medium text-[hsl(var(--color-foreground))]">{t('pdfToSlide.outlinePreviewTitle')}</p>
                    <p className="text-xs text-[hsl(var(--color-muted-foreground))]">{t('pdfToSlide.outlinePreviewDesc')}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

export default PDFToSlideTool;

'use client';

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import { FileUploader } from '../FileUploader';
import { ProcessingProgress, ProcessingStatus } from '../ProcessingProgress';
import { DownloadButton } from '../DownloadButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import {
  ocrPDF,
  type OCROptions,
  type OCRLanguage,
  OCR_LANGUAGES,
  OCR_LANGUAGE_NAMES,
  getDefaultOcrLanguages,
  parseOcrPageRange,
} from '@/lib/pdf/processors/ocr';
import { Select } from '@/components/ui/FormField';
import type { UploadedFile, ProcessOutput } from '@/types/pdf';
import { 
  Scan, 
  Settings2, 
  Trash2, 
  Check, 
  HelpCircle,
  ShieldCheck,
  Languages,
  Copy,
  CheckCheck,
  ExternalLink,
  SlidersHorizontal,
  BarChart3,
  FileCode,
  FileText
} from 'lucide-react';

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export interface OCRPDFToolProps {
  className?: string;
}

export function OCRPDFTool({ className = '' }: OCRPDFToolProps) {
  const t = useTranslations('common');
  const tTools = useTranslations('tools');
  const router = useRouter();
  const locale = useLocale();
  
  // State
  const [file, setFile] = useState<UploadedFile | null>(null);
  const [status, setStatus] = useState<ProcessingStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<Blob | null>(null);
  const [textPreview, setTextPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  
  // Enhanced metrics & interaction state
  const [stats, setStats] = useState<{
    pageCount?: number;
    totalWords?: number;
    totalChars?: number;
    avgConfidence?: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const [enhanceContrast, setEnhanceContrast] = useState(true);

  // Options state
  const [languages, setLanguages] = useState<OCRLanguage[]>(() => getDefaultOcrLanguages(locale));
  const [outputFormat, setOutputFormat] = useState<OCROptions['outputFormat']>('searchable-pdf'); // Default to searchable PDF
  const [scale, setScale] = useState(2);
  const [pageRange, setPageRange] = useState('');
  
  // Canvas Ref for 3D Laser Mesh Scan animation
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);
  const cancelledRef = useRef(false);

  // Render 3D wavy scanner grid in Canvas
  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = 320;
    canvas.height = 200;

    let time = 0;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (status === 'processing') {
        time += 0.05;
        
        ctx.strokeStyle = 'rgba(59, 130, 246, 0.25)'; // Blue ink mesh
        ctx.lineWidth = 1;

        const cols = 15;
        const rows = 10;
        const colWidth = canvas.width / cols;
        const rowHeight = canvas.height / rows;

        // Draw 3D projected perspective wireframe grid
        for (let r = 0; r <= rows; r++) {
          ctx.beginPath();
          for (let c = 0; c <= cols; c++) {
            // Apply 3D wavy distortion using sin/cos
            const z = Math.sin(c * 0.5 + time) * Math.cos(r * 0.4 + time) * 15;
            
            // 3D perspective projection formula
            const px = c * colWidth;
            const py = r * rowHeight + z;

            if (c === 0) {
              ctx.moveTo(px, py);
            } else {
              ctx.lineTo(px, py);
            }
          }
          ctx.stroke();
        }

        for (let c = 0; c <= cols; c++) {
          ctx.beginPath();
          for (let r = 0; r <= rows; r++) {
            const z = Math.sin(c * 0.5 + time) * Math.cos(r * 0.4 + time) * 15;
            const px = c * colWidth;
            const py = r * rowHeight + z;

            if (r === 0) {
              ctx.moveTo(px, py);
            } else {
              ctx.lineTo(px, py);
            }
          }
          ctx.stroke();
        }

        // Scanner line sliding top-to-bottom
        const laserY = (canvas.height / 2) + (canvas.height / 2.3) * Math.sin(time * 0.7);
        const gradient = ctx.createLinearGradient(0, laserY, canvas.width, laserY);
        gradient.addColorStop(0, 'rgba(59, 130, 246, 0)');
        gradient.addColorStop(0.5, 'rgba(59, 130, 246, 0.9)');
        gradient.addColorStop(1, 'rgba(59, 130, 246, 0)');

        ctx.strokeStyle = gradient;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(10, laserY);
        ctx.lineTo(canvas.width - 10, laserY);
        ctx.stroke();
      } else {
        // Flat static grid in idle state
        ctx.strokeStyle = 'rgba(113, 113, 122, 0.15)';
        ctx.lineWidth = 0.5;
        for (let x = 0; x < canvas.width; x += 20) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, canvas.height);
          ctx.stroke();
        }
        for (let y = 0; y < canvas.height; y += 20) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(canvas.width, y);
          ctx.stroke();
        }
      }

      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationRef.current);
    };
  }, [status]);

  /**
   * Handle file selection
   */
  const handleFilesSelected = useCallback((newFiles: File[]) => {
    if (newFiles.length > 0) {
      const uploadedFile: UploadedFile = {
        id: generateId(),
        file: newFiles[0],
        status: 'pending' as const,
      };
      setFile(uploadedFile);
      setError(null);
      setResult(null);
      setTextPreview(null);
    }
  }, []);

  const handleUploadError = useCallback((errorMessage: string) => {
    setError(errorMessage);
  }, []);

  const handleRemoveFile = useCallback(() => {
    setFile(null);
    setResult(null);
    setTextPreview(null);
    setError(null);
    setStatus('idle');
    setProgress(0);
  }, []);

  const toggleLanguage = useCallback((lang: OCRLanguage) => {
    setLanguages(prev => {
      if (prev.includes(lang)) {
        if (prev.length === 1) return prev;
        return prev.filter(l => l !== lang);
      }
      return [...prev, lang];
    });
  }, []);

  /**
   * Run OCR Parser
   */
  const handleOCR = useCallback(async () => {
    if (!file) {
      setError('Please upload a PDF file.');
      return;
    }

    cancelledRef.current = false;
    setStatus('processing');
    setProgress(0);
    setError(null);
    setResult(null);
    setTextPreview(null);
    setStats(null);

    const options: Partial<OCROptions> = {
      languages,
      outputFormat,
      scale,
      pages: parseOcrPageRange(pageRange),
      enhanceContrast,
    };

    try {
      const output: ProcessOutput = await ocrPDF(
        file.file,
        options,
        (prog, message) => {
          if (!cancelledRef.current) {
            setProgress(prog);
            setProgressMessage(message || 'Initializing model workers...');
          }
        }
      );

      if (cancelledRef.current) {
        setStatus('idle');
        return;
      }

      if (output.success && output.result) {
        const blob = output.result as Blob;
        setResult(blob);
        setStats({
          pageCount: output.metadata?.pageCount as number | undefined,
          totalWords: output.metadata?.totalWords as number | undefined,
          totalChars: output.metadata?.totalChars as number | undefined,
          avgConfidence: output.metadata?.avgConfidence as number | undefined,
        });
        
        if (outputFormat === 'text' || outputFormat === 'markdown' || outputFormat === 'json') {
          const text = await blob.text();
          setTextPreview(text);
        } else if (output.metadata?.rawText) {
          setTextPreview(output.metadata.rawText as string);
        }
        
        setStatus('complete');
      } else {
        const errMsg = output.error?.message || 'Failed to perform OCR on PDF.';
        const errDetails = output.error?.details ? ` (${output.error.details})` : '';
        setError(`${errMsg}${errDetails}`);
        setStatus('error');
      }
    } catch (err) {
      if (!cancelledRef.current) {
        setError(err instanceof Error ? err.message : 'An unexpected error occurred.');
        setStatus('error');
      }
    }
  }, [file, languages, outputFormat, scale, pageRange, enhanceContrast]);

  const handleCopy = useCallback(async () => {
    if (!textPreview) return;
    try {
      await navigator.clipboard.writeText(textPreview);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = textPreview;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [textPreview]);

  const handleOpenInEditor = useCallback(() => {
    if (!result || !file) return;
    const fileName = `${file.file.name.replace(/\.[^.]+$/, '')}_ocr.pdf`;
    const targetFile = new File([result], fileName, { type: 'application/pdf' });
    
    // Store in global memory
    (window as any).__PDFCRAFT_PENDING_EDIT_FILE__ = targetFile;

    // Fallback to sessionStorage
    try {
      const reader = new FileReader();
      reader.onloadend = () => {
        try {
          window.sessionStorage.setItem('pdfcraft_pending_edit_file', JSON.stringify({
            name: fileName,
            type: 'application/pdf',
            data: reader.result,
          }));
        } catch {
          // ignore quota exceeded
        }
      };
      reader.readAsDataURL(result);
    } catch {
      // ignore
    }

    router.push(`/${locale}/tools/edit-pdf`);
  }, [result, file, router, locale]);

  const handleCancel = useCallback(() => {
    cancelledRef.current = true;
    setStatus('idle');
    setProgress(0);
  }, []);

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const isProcessing = status === 'processing' || status === 'uploading';
  const canProcess = file && !isProcessing;

  const getLanguageLabel = (lang: OCRLanguage): string => {
    const key = `ocr.languages.${lang}`;
    return t.has(key) ? t(key) : OCR_LANGUAGE_NAMES[lang];
  };

  return (
    <div className={`space-y-6 ${className}`.trim()}>
      
      {/* File Upload Zone */}
      {!file && (
        <FileUploader
          accept={['application/pdf', '.pdf', 'image/png', '.png', 'image/jpeg', '.jpg', '.jpeg', 'image/webp', '.webp']}
          multiple={false}
          maxFiles={1}
          onFilesSelected={handleFilesSelected}
          onError={handleUploadError}
          disabled={isProcessing}
          label={tTools('ocrPdf.uploadLabel') || 'Upload PDF or Scanned Image'}
          description={tTools('ocrPdf.uploadDescription') || 'Drag and drop a scanned PDF or image (PNG, JPG, WebP) here, or click to browse.'}
        />
      )}

      {/* Error Block */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400">
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      {/* File metadata bar */}
      {file && (
        <Card variant="outlined" className="p-4 flex items-center justify-between rounded-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[hsl(var(--color-muted))] flex items-center justify-center">
              <svg className="w-5 h-5 text-[hsl(var(--color-muted-foreground))]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
              </svg>
            </div>
            <div>
              <p className="font-medium text-sm text-[hsl(var(--color-foreground))]">{file.file.name}</p>
              <p className="slug">{formatSize(file.file.size)}</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleRemoveFile} disabled={isProcessing}>
            {t('buttons.remove') || 'Remove'}
          </Button>
        </Card>
      )}

      {/* Primary Workspace */}
      {file && status !== 'complete' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          
          {/* LEFT: OCR Options */}
          <div className="lg:col-span-7 flex flex-col justify-between">
            <Card variant="default" className="flex-1 p-6 rounded-2xl flex flex-col justify-between space-y-6">
              
              <div className="space-y-4 flex-1">
                <div className="border-b border-[hsl(var(--color-border))] pb-3">
                  <h3 className="text-base font-medium text-[hsl(var(--color-foreground))] flex items-center gap-2">
                    <Settings2 className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                    {t('ocr.optionsTitle')}
                  </h3>
                </div>

                {/* Multi language choice */}
                <div className="space-y-2">
                  <label className="text-xs font-medium text-[hsl(var(--color-muted-foreground))] flex items-center gap-1.5">
                    <Languages className="w-4 h-4" /> {t('ocr.selectLang')}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {OCR_LANGUAGES.map(lang => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => toggleLanguage(lang)}
                        disabled={isProcessing}
                        className={`
                          px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border
                          ${languages.includes(lang)
                            ? 'bg-[hsl(var(--color-primary))] text-[hsl(var(--color-primary-foreground))] border-[hsl(var(--color-primary))]'
                            : 'bg-[hsl(var(--color-card))] text-[hsl(var(--color-muted-foreground))] border-[hsl(var(--color-border))]'
                          }
                        `}
                      >
                        {getLanguageLabel(lang)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Format Output */}
                  <div>
                    <label className="block text-[11px] font-medium text-[hsl(var(--color-muted-foreground))] mb-2">
                      {t('ocr.outputFormat')}
                    </label>
                    <Select
                      value={outputFormat}
                      onChange={(e) => setOutputFormat(e.target.value as OCROptions['outputFormat'])}
                      disabled={isProcessing}
                    >
                      <option value="searchable-pdf">{t('ocr.formatSearchablePdf')}</option>
                      <option value="text">{t('ocr.formatText')}</option>
                      <option value="markdown">{t('ocr.formatMarkdown')}</option>
                      <option value="json">{t('ocr.formatJson')}</option>
                    </Select>
                  </div>

                  {/* Resolution scale */}
                  <div>
                    <label className="block text-[11px] font-medium text-[hsl(var(--color-muted-foreground))] mb-2">
                      {t('ocr.accuracyTitle')}
                    </label>
                    <Select
                      value={scale}
                      onChange={(e) => setScale(parseFloat(e.target.value))}
                      disabled={isProcessing}
                    >
                      <option value="1">{t('ocr.accuracySd')}</option>
                      <option value="2">{t('ocr.accuracyHd')}</option>
                      <option value="3">{t('ocr.accuracyUd')}</option>
                    </Select>
                  </div>

                  {/* Range */}
                  <div>
                    <label className="block text-[11px] font-medium text-[hsl(var(--color-muted-foreground))] mb-2">
                      {t('ocr.specifyPages')}
                    </label>
                    <input
                      type="text"
                      value={pageRange}
                      onChange={(e) => setPageRange(e.target.value)}
                      placeholder={t('ocr.pagesPlaceholder')}
                      disabled={isProcessing}
                      className="w-full px-3 py-2 rounded-lg border border-[hsl(var(--color-border))] bg-[hsl(var(--color-background))] text-xs focus:ring-1 focus:ring-[hsl(var(--color-primary))]"
                    />
                  </div>
                </div>

                {/* Contrast enhancement toggle */}
                <div className="flex items-center justify-between p-4 rounded-xl bg-[hsl(var(--color-muted))] border border-[hsl(var(--color-border))] transition-colors hover:border-[hsl(var(--color-primary)/0.4)]">
                  <div className="space-y-0.5 pr-3">
                    <div className="flex items-center gap-2">
                      <SlidersHorizontal className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                      <span className="text-xs font-medium text-[hsl(var(--color-foreground))]">
                        {t('ocr.enhanceContrast')}
                      </span>
                    </div>
                    <p className="text-[11px] text-[hsl(var(--color-muted-foreground))] pl-6">
                      {t('ocr.enhanceContrastDesc')}
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                    <input
                      type="checkbox"
                      checked={enhanceContrast}
                      onChange={(e) => setEnhanceContrast(e.target.checked)}
                      disabled={isProcessing}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-zinc-200 dark:bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-4 after:w-4 after:transition peer-checked:bg-[hsl(var(--color-primary))]"></div>
                  </label>
                </div>
              </div>

              {/* Start Trigger */}
              <div className="pt-4 border-t border-[hsl(var(--color-border))] mt-6">
                <Button
                  variant="primary"
                  size="lg"
                  className="w-full py-4 font-medium flex items-center justify-center gap-2"
                  onClick={handleOCR}
                  disabled={!canProcess}
                >
                  <Scan className="w-5 h-5" />
                  {t('ocr.startOcr')}
                </Button>
              </div>

            </Card>
          </div>

          {/* RIGHT: scan visualizer */}
          <div className="lg:col-span-5 flex flex-col justify-between">
            <Card variant="outlined" className="flex-1 p-6 bg-[hsl(var(--color-muted))] rounded-2xl flex flex-col items-center justify-center relative overflow-hidden h-full min-h-[380px]">
              
              {/* Scan grid canvas */}
              <div className="relative w-full aspect-video flex items-center justify-center z-10">
                <canvas ref={canvasRef} className="w-full max-w-[280px] h-full" />
                {/* Floating alert */}
                {status === 'processing' && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <div className="px-3 py-1.5 rounded-full bg-[hsl(var(--color-card))] border border-[hsl(var(--color-border))] text-[hsl(var(--color-muted-foreground))] font-medium text-[10px]">
                      Analyzing pixels
                    </div>
                  </div>
                )}
              </div>

              {/* Info text box */}
              <div className="w-full mt-4 bg-[hsl(var(--color-card))] border border-[hsl(var(--color-border))] rounded-xl p-4 z-20 space-y-1.5">
                <h4 className="text-xs font-medium text-[hsl(var(--color-foreground))]">
                  {t('ocr.advantageTitle')}
                </h4>
                <p className="text-[10px] text-[hsl(var(--color-muted-foreground))] leading-relaxed">
                  {t.rich('ocr.advantageDesc', {
                    b: (chunks) => <b>{chunks}</b>
                  })}
                </p>
              </div>

            </Card>
          </div>

        </div>
      )}

      {/* Progress Block */}
      {isProcessing && progress > 5 && (
        <ProcessingProgress
          progress={progress}
          status={status}
          message={progressMessage}
          onCancel={handleCancel}
          showPercentage
        />
      )}

      {/* Complete Outcomes screen */}
      {status === 'complete' && result && (
        <Card variant="default" className="p-8 rounded-2xl text-center space-y-6">
          <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-500 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-10 h-10" />
          </div>

          <div className="space-y-2 max-w-sm mx-auto">
            <h3 className="text-base font-medium text-[hsl(var(--color-foreground))]">{t('ocr.successTitle')}</h3>
            <p className="text-xs text-[hsl(var(--color-muted-foreground))]">
              {outputFormat === 'searchable-pdf' 
                ? t('ocr.successSearchablePdf') 
                : t('ocr.successText')
              }
            </p>
          </div>

          {/* Stats Bar */}
          {stats && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-lg mx-auto py-1">
              <div className="p-3 rounded-xl bg-[hsl(var(--color-muted))] border border-[hsl(var(--color-border))] text-center">
                <p className="text-[10px] font-medium text-[hsl(var(--color-muted-foreground))]">{t('ocr.statsPages')}</p>
                <p className="text-base font-medium tabular-nums text-[hsl(var(--color-foreground))]">{stats.pageCount || 1}</p>
              </div>
              <div className="p-3 rounded-xl bg-[hsl(var(--color-muted))] border border-[hsl(var(--color-border))] text-center">
                <p className="text-[10px] font-medium text-[hsl(var(--color-muted-foreground))]">{t('ocr.statsWords')}</p>
                <p className="text-base font-medium tabular-nums text-[hsl(var(--color-foreground))]">{stats.totalWords || 0}</p>
              </div>
              <div className="p-3 rounded-xl bg-[hsl(var(--color-muted))] border border-[hsl(var(--color-border))] text-center">
                <p className="text-[10px] font-medium text-[hsl(var(--color-muted-foreground))]">{t('ocr.statsChars')}</p>
                <p className="text-base font-medium tabular-nums text-[hsl(var(--color-foreground))]">{stats.totalChars || 0}</p>
              </div>
              <div className="p-3 rounded-xl bg-[hsl(var(--color-muted))] border border-[hsl(var(--color-border))] text-center">
                <p className="text-[10px] font-medium text-[hsl(var(--color-muted-foreground))]">{t('ocr.statsConfidence')}</p>
                <p className="text-base font-medium tabular-nums text-[hsl(var(--color-foreground))]">{stats.avgConfidence ? `${stats.avgConfidence}%` : "—"}</p>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3 justify-center max-w-lg mx-auto">
            <DownloadButton
              file={result}
              filename={`${file?.file.name.replace(/\.(pdf|png|jpe?g|webp|bmp|tiff?)$/i, '')}_ocr.${
                outputFormat === 'text' ? 'txt' : outputFormat === 'markdown' ? 'md' : outputFormat === 'json' ? 'json' : 'pdf'
              }`}
              variant="primary"
              size="lg"
              className="flex-1 font-medium min-w-[140px]"
              showFileSize
            />

            {outputFormat === 'searchable-pdf' && (
              <Button
                variant="secondary"
                size="lg"
                onClick={handleOpenInEditor}
                className="flex-1 font-medium border-2 border-[hsl(var(--color-primary)/0.4)] text-[hsl(var(--color-primary))] hover:bg-[hsl(var(--color-primary)/0.08)] flex items-center justify-center gap-2 min-w-[160px]"
              >
                <ExternalLink className="w-4 h-4" />
                {t('ocr.openInEditor')}
              </Button>
            )}

            {textPreview && (
              <Button
                variant="outline"
                size="lg"
                onClick={handleCopy}
                className="font-medium flex items-center justify-center gap-2"
              >
                {copied ? <CheckCheck className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                {copied ? t('ocr.copied') : t('ocr.copyText')}
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Pure text/JSON preview box */}
      {textPreview && (
        <Card variant="outlined" size="lg" className="rounded-2xl shadow-sm space-y-3">
          <div className="flex items-center justify-between border-b border-[hsl(var(--color-border))] pb-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
              <h3 className="text-sm font-medium text-[hsl(var(--color-foreground))]">
                {t('ocr.previewTitle')}
              </h3>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-mono bg-[hsl(var(--color-muted))] text-[hsl(var(--color-muted-foreground))]">
                {outputFormat}
              </span>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopy}
              className="text-xs font-medium flex items-center gap-1.5 h-8 px-2.5 text-[hsl(var(--color-primary))]"
            >
              {copied ? <CheckCheck className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? t('ocr.copied') : t('ocr.copyText')}
            </Button>
          </div>

          <pre className="p-4 bg-[hsl(var(--color-muted)/0.35)] border border-[hsl(var(--color-border))] rounded-2xl overflow-auto max-h-80 text-xs font-mono text-[hsl(var(--color-foreground))] whitespace-pre-wrap leading-relaxed select-text">
            {textPreview}
          </pre>
        </Card>
      )}

    </div>
  );
}

export default OCRPDFTool;

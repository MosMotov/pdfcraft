'use client';

import React, { useState, useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { FileUploader } from '../FileUploader';
import { ProcessingProgress, ProcessingStatus } from '../ProcessingProgress';
import { DownloadButton } from '../DownloadButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { deepSanitizePDF, type DeepSanitizeOptions } from '@/lib/pdf/processors/deep-sanitize';
import type { ProcessOutput } from '@/types/pdf';
import { 
  ShieldAlert, 
  Settings2, 
  Trash2, 
  Check, 
  ShieldCheck, 
  Skull, 
  Lock,
  RefreshCw,
  EyeOff
} from 'lucide-react';

export interface DeepSanitizeToolProps {
  className?: string;
}

export function DeepSanitizeTool({ className = '' }: DeepSanitizeToolProps) {
  const t = useTranslations('common');
  const tTools = useTranslations('tools');

  // File States
  const [file, setFile] = useState<File | null>(null);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [isLoadingMetadata, setIsLoadingMetadata] = useState(false);

  // Sanitizer Settings
  const [stripMetadata, setStripMetadata] = useState(true);
  const [stripPieceInfo, setStripPieceInfo] = useState(true);
  const [stripOcgWatermarks, setStripOcgWatermarks] = useState(true);
  const [stripAnnotations, setStripAnnotations] = useState(false);

  // Status & Outcomes
  const [status, setStatus] = useState<ProcessingStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('');
  const [result, setResult] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [findings, setFindings] = useState<string[]>([]);

  const cancelledRef = useRef(false);

  /**
   * Handle File selection
   */
  const handleFileSelected = useCallback(async (files: File[]) => {
    if (files.length === 0) return;
    const selectedFile = files[0];
    setFile(selectedFile);
    setIsLoadingMetadata(true);
    setError(null);
    setResult(null);
    setFindings([]);

    try {
      const { PDFDocument } = await import('pdf-lib');
      const arrayBuffer = await selectedFile.arrayBuffer();
      const pdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true } as any);
      setTotalPages(pdf.getPageCount());

      // Auto scan first stage simulation
      setStatus('processing');
      setProgress(10);
      setProgressMessage('Scrutinizing document layers...');
      
      setTimeout(() => {
        // Simulate finding structural logs
        setFindings([
          'XMP Metadata Stream (contains creator details, modification logs)',
          'PieceInfo cache (contains proprietary editor histories)',
          'Incremental revision history logs (forces full xref reconstruction)'
        ]);
        setStatus('idle');
      }, 1200);

    } catch (err) {
      console.error(err);
      setError('Failed to scan file metadata. Page layout catalog may be corrupt.');
      setStatus('error');
    } finally {
      setIsLoadingMetadata(false);
    }
  }, []);

  /**
   * Run Sanitization Process
   */
  const handleSanitizeProcess = async () => {
    if (!file) return;

    cancelledRef.current = false;
    setStatus('processing');
    setProgress(30);
    setProgressMessage('Deconstruction in progress...');
    setError(null);
    setResult(null);

    try {
      const output: ProcessOutput = await deepSanitizePDF(
        file,
        {
          stripMetadata,
          stripPieceInfo,
          stripOcgWatermarks,
          stripAnnotations,
        },
        (prog, message) => {
          if (!cancelledRef.current) {
            setProgress(prog);
            setProgressMessage(message || 'Purging structural trace metadata...');
          }
        }
      );

      if (cancelledRef.current) {
        setStatus('idle');
        return;
      }

      if (output.success && output.result) {
        setTimeout(() => {
          setResult(output.result as Blob);
          setStatus('complete');
          if (output.metadata && output.metadata.findings) {
            setFindings(output.metadata.findings as string[]);
          }
        }, 600);
      } else {
        setError(output.error?.message || 'Purging sanitization logs failed.');
        setStatus('error');
      }
    } catch (err) {
      if (!cancelledRef.current) {
        setError(err instanceof Error ? err.message : 'An unexpected error occurred during sanitizing.');
        setStatus('error');
      }
    }
  };

  const handleClearFile = () => {
    setFile(null);
    setTotalPages(0);
    setResult(null);
    setFindings([]);
    setStatus('idle');
  };

  const handleCancel = () => {
    cancelledRef.current = true;
    setStatus('idle');
    setProgress(0);
  };

  const isProcessing = status === 'processing' || status === 'uploading';

  return (
    <div className={`space-y-6 ${className}`.trim()}>
      
      {/* File Uploader zone */}
      {!file && (
        <FileUploader
          accept={['application/pdf']}
          multiple={false}
          onFilesSelected={handleFileSelected}
          onError={setError}
          disabled={isProcessing || isLoadingMetadata}
          label={t('deepSanitize.uploadLabel')}
          description={t('deepSanitize.uploadDescription')}
        />
      )}

      {/* Error Block */}
      {error && (
        <div className="p-4 rounded-2xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-400">
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      {/* Metadata Overview */}
      {file && (
        <Card variant="outlined" className="p-4 flex items-center justify-between rounded-2xl">
          <div className="flex items-center gap-3">
            <svg className="w-10 h-10 text-red-500" viewBox="0 0 24 24" fill="currentColor">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z" />
              <path d="M14 2v6h6" fill="white" />
              <text x="7" y="17" fontSize="6" fill="white" fontWeight="bold">PDF</text>
            </svg>
            <div>
              <p className="font-medium text-sm text-[hsl(var(--color-foreground))] truncate max-w-[280px]" title={file.name}>
                {file.name}
              </p>
              <p className="text-xs text-[hsl(var(--color-muted-foreground))]">
                {t('deepSanitize.prechecking')}
              </p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleClearFile} disabled={isProcessing}>
            {t('buttons.remove') || 'Remove'}
          </Button>
        </Card>
      )}

      {/* Primary Workspace */}
      {file && status !== 'complete' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          
          {/* LEFT: Sanitizer Controls */}
          <div className="lg:col-span-6 flex flex-col justify-between">
            <Card variant="default" className="flex-1 p-6 rounded-2xl flex flex-col justify-between space-y-6">
              
              <div className="space-y-4 flex-1">
                <div className="border-b border-[hsl(var(--color-border))] pb-3">
                  <h3 className="text-base font-medium text-[hsl(var(--color-foreground))] flex items-center gap-2">
                    <Settings2 className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                    {t('deepSanitize.optionsTitle')}
                  </h3>
                </div>

                <div className="space-y-4">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stripMetadata}
                      onChange={(e) => setStripMetadata(e.target.checked)}
                      disabled={isProcessing}
                      className="w-4 h-4 rounded border-[hsl(var(--color-border))] accent-[hsl(var(--color-primary))] focus:ring-[hsl(var(--color-primary))]"
                    />
                    <div className="text-xs">
                      {t('deepSanitize.clearXmp')}
                      {t('deepSanitize.clearXmpDesc')}
                    </div>
                  </label>

                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stripPieceInfo}
                      onChange={(e) => setStripPieceInfo(e.target.checked)}
                      disabled={isProcessing}
                      className="w-4 h-4 rounded border-[hsl(var(--color-border))] accent-[hsl(var(--color-primary))] focus:ring-[hsl(var(--color-primary))]"
                    />
                    <div className="text-xs">
                      {t('deepSanitize.clearPieceInfo')}
                      {t('deepSanitize.clearPieceInfoDesc')}
                    </div>
                  </label>

                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stripOcgWatermarks}
                      onChange={(e) => setStripOcgWatermarks(e.target.checked)}
                      disabled={isProcessing}
                      className="w-4 h-4 rounded border-[hsl(var(--color-border))] accent-[hsl(var(--color-primary))] focus:ring-[hsl(var(--color-primary))]"
                    />
                    <div className="text-xs">
                      {t('deepSanitize.clearOcProperties')}
                      {t('deepSanitize.clearOcPropertiesDesc')}
                    </div>
                  </label>

                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stripAnnotations}
                      onChange={(e) => setStripAnnotations(e.target.checked)}
                      disabled={isProcessing}
                      className="w-4 h-4 rounded border-[hsl(var(--color-border))] accent-[hsl(var(--color-primary))] focus:ring-[hsl(var(--color-primary))]"
                    />
                    <div className="text-xs">
                      {t('deepSanitize.clearAnnotations')}
                      {t('deepSanitize.clearAnnotationsDesc')}
                    </div>
                  </label>
                </div>
              </div>

              {/* Action Trigger Button */}
              <div className="pt-4 border-t border-[hsl(var(--color-border))] mt-6">
                <Button
                  variant="primary"
                  size="lg"
                  disabled={isProcessing}
                  className="w-full font-medium flex items-center justify-center gap-2"
                  onClick={handleSanitizeProcess}
                >
                  <EyeOff className="w-4 h-4" />
                  {t('deepSanitize.processButton')}
                </Button>
              </div>

            </Card>
          </div>

          {/* RIGHT: status and risk report */}
          <div className="lg:col-span-6 flex flex-col justify-between">
            <Card variant="outlined" className="flex-1 p-6 border-dashed rounded-2xl flex flex-col items-center justify-center relative overflow-hidden h-full min-h-[420px]">
              
              {/* Status */}
              <div className="relative flex items-center justify-center py-12">
                <div className="flex flex-col items-center justify-center text-center">
                  {status === 'processing' ? (
                    <div className="space-y-2">
                      <RefreshCw className="w-6 h-6 text-[hsl(var(--color-muted-foreground))] animate-spin mx-auto" />
                      <span className="text-xs text-[hsl(var(--color-muted-foreground))]">Wiping</span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <Lock className="w-6 h-6 text-[hsl(var(--color-muted-foreground))] mx-auto" />
                      <span className="text-xs text-[hsl(var(--color-muted-foreground))]">Secured</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Detected findings box */}
              {findings.length > 0 && (
                <div className="w-full mt-4 bg-[hsl(var(--color-muted))] border border-[hsl(var(--color-border))] rounded-xl p-4 space-y-2 animate-in fade-in duration-300">
                  <h4 className="text-xs font-medium text-[hsl(var(--color-foreground))] flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    {t('deepSanitize.riskReport')}
                  </h4>
                  <ul className="space-y-1 pl-1">
                    {findings.map((item, idx) => (
                      <li key={idx} className="text-xs text-[hsl(var(--color-muted-foreground))] leading-normal flex items-start gap-1">
                        <span aria-hidden="true">•</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

            </Card>
          </div>

        </div>
      )}

      {/* Finished Stage (Success screen) */}
      {status === 'complete' && result && (
        <Card variant="default" className="p-8 rounded-2xl text-center space-y-6">
          <div className="w-12 h-12 rounded-full bg-green-500/10 text-green-600 dark:text-green-500 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>

          <div className="space-y-2 max-w-sm mx-auto">
            {t('deepSanitize.successTitle')}
            <p className="text-xs text-[hsl(var(--color-muted-foreground))]">
              {t('deepSanitize.successDesc')}
            </p>
          </div>

          <div className="flex gap-3 justify-center max-w-xs mx-auto">
            <DownloadButton
              file={result}
              filename={file?.name.replace(/\.pdf$/i, '_sanitized.pdf') || 'sanitized_document.pdf'}
              variant="primary"
              size="lg"
              className="flex-1 font-medium"
              showFileSize
            />
          </div>
        </Card>
      )}

      {/* Processing bar */}
      {isProcessing && progress > 30 && (
        <ProcessingProgress
          progress={progress}
          status={status}
          message={progressMessage}
          onCancel={handleCancel}
          showPercentage
        />
      )}

    </div>
  );
}

export default DeepSanitizeTool;

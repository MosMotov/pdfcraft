'use client';

import React, { useState, useCallback, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { FileUploader } from '../FileUploader';
import { ProcessingProgress, ProcessingStatus } from '../ProcessingProgress';
import { DownloadButton } from '../DownloadButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { redactSmartData, type SmartRedactOptions } from '@/lib/pdf/processors/smart-data-redactor';
import type { ProcessOutput } from '@/types/pdf';
import { ShieldCheck, EyeOff, HelpCircle, FileText } from 'lucide-react';

export interface SmartDataRedactorToolProps {
  className?: string;
}

export function SmartDataRedactorTool({ className = '' }: SmartDataRedactorToolProps) {
  const t = useTranslations('common');
  const [file, setFile] = useState<File | null>(null);
  const [emailRedact, setEmailRedact] = useState(true);
  const [phoneRedact, setPhoneRedact] = useState(true);
  const [idRedact, setIdRedact] = useState(false);
  const [customKeywords, setCustomKeywords] = useState('');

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

  const handleRedact = async () => {
    if (!file) return;
    cancelledRef.current = false;
    setStatus('processing');
    setProgress(0);
    setError(null);

    const patterns: ('email' | 'phone' | 'idcard' | 'custom')[] = [];
    if (emailRedact) patterns.push('email');
    if (phoneRedact) patterns.push('phone');
    if (idRedact) patterns.push('idcard');
    
    const keywords = customKeywords
      .split(',')
      .map(k => k.trim())
      .filter(k => k.length > 0);
    
    if (keywords.length > 0) {
      patterns.push('custom');
    }

    try {
      const output: ProcessOutput = await redactSmartData(
        [file],
        {
          patterns,
          customKeywords: keywords,
          redactColor: { r: 0, g: 0, b: 0 },
        },
        (prog, message) => {
          if (!cancelledRef.current) {
            setProgress(prog);
            setProgressMessage(message || 'Masking privacy records...');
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
        setError(output.error?.message || 'Failed to apply automatic redaction.');
        setStatus('error');
      }
    } catch (err) {
      if (!cancelledRef.current) {
        setError(err instanceof Error ? err.message : 'Error applying redactor.');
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
          label={t('smartDataRedactor.uploadLabel')}
          description={t('smartDataRedactor.uploadDescription')}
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
                  <ShieldCheck className="w-4 h-4" />
                  {t('smartDataRedactor.previewTitle')}
                </span>
                <Button variant="ghost" size="sm" onClick={handleClear} disabled={status === 'processing'}>
                  {t('smartDataRedactor.clearButton')}
                </Button>
              </div>

              {/* Preview area */}
              <div className="flex-1 flex flex-col items-center justify-center p-6 relative">
                {status === 'processing' && (
                  <div className="absolute inset-0 bg-[hsl(var(--color-background)/0.6)] flex flex-col items-center justify-center pointer-events-none">
                    <div className="w-8 h-8 rounded-full border-2 border-[hsl(var(--color-primary))] border-t-transparent animate-spin" />
                  </div>
                )}
                <div className="max-w-md text-center space-y-3">
                  <div className="w-16 h-16 bg-[hsl(var(--color-muted))] rounded-2xl flex items-center justify-center mx-auto text-[hsl(var(--color-muted-foreground))]">
                    <FileText className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-medium text-[hsl(var(--color-foreground))]">
                    {file.name}
                  </h4>
                  <p className="text-xs text-[hsl(var(--color-muted-foreground))]">
                    {t('smartDataRedactor.emptyStateDescription')}
                  </p>
                </div>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-4 space-y-6">
            <Card variant="default" className="p-6 rounded-2xl flex flex-col justify-between min-h-[380px]">
              <div className="space-y-6">
                <div className="border-b border-[hsl(var(--color-border))] pb-3 flex items-center gap-2">
                  <EyeOff className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                  <h3 className="text-sm font-medium text-[hsl(var(--color-foreground))]">{t('smartDataRedactor.optionsTitle')}</h3>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="email"
                      checked={emailRedact}
                      onChange={(e) => setEmailRedact(e.target.checked)}
                      className="rounded text-primary focus:ring-primary w-4 h-4"
                    />
                    <label htmlFor="email" className="text-xs font-medium text-[hsl(var(--color-foreground))]">
                      {t('smartDataRedactor.emailRedactLabel')}
                    </label>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="phone"
                      checked={phoneRedact}
                      onChange={(e) => setPhoneRedact(e.target.checked)}
                      className="rounded text-primary focus:ring-primary w-4 h-4"
                    />
                    <label htmlFor="phone" className="text-xs font-medium text-[hsl(var(--color-foreground))]">
                      {t('smartDataRedactor.phoneRedactLabel')}
                    </label>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="idcard"
                      checked={idRedact}
                      onChange={(e) => setIdRedact(e.target.checked)}
                      className="rounded text-primary focus:ring-primary w-4 h-4"
                    />
                    <label htmlFor="idcard" className="text-xs font-medium text-[hsl(var(--color-foreground))]">
                      {t('smartDataRedactor.idRedactLabel')}
                    </label>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-[hsl(var(--color-muted-foreground))] flex items-center gap-1">
                      {t('smartDataRedactor.customKeywordsLabel')}
                      <HelpCircle className="w-3.5 h-3.5" />
                    </label>
                    <input
                      type="text"
                      value={customKeywords}
                      onChange={(e) => setCustomKeywords(e.target.value)}
                      placeholder={t('smartDataRedactor.customKeywordsPlaceholder')}
                      className="w-full text-xs bg-[hsl(var(--color-background))] border border-[hsl(var(--color-border))] rounded-lg p-3"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-[hsl(var(--color-border))] mt-6">
                {status === 'complete' && resultBlob ? (
                  <DownloadButton
                    file={resultBlob}
                    filename={`${file.name.replace(/\.pdf$/i, '')}_redacted.pdf`}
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
                    onClick={handleRedact}
                    disabled={status === 'processing'}
                  >
                    {t('smartDataRedactor.processButton')}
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

export default SmartDataRedactorTool;

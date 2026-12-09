'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { ArrowUpCircle, X, ArrowRight, Clock, Ban } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { UpdateCheckResult } from '@/types/updater';

export interface UpdateNotificationToastProps {
  isOpen: boolean;
  result: UpdateCheckResult | null;
  onOpenModal: () => void;
  onSnooze: () => void;
  onIgnore: () => void;
  onClose: () => void;
}

export const UpdateNotificationToast: React.FC<UpdateNotificationToastProps> = ({
  isOpen,
  result,
  onOpenModal,
  onSnooze,
  onIgnore,
  onClose,
}) => {
  const t = useTranslations('common');

  if (!isOpen || !result || !result.hasUpdate) return null;

  const getMsg = (
    key: string,
    fallback: string,
    values?: Record<string, string | number>
  ): string => {
    try {
      const fullKey = `updater.${key}`;
      const msg = t(fullKey as any, values as any);
      if (
        msg &&
        !msg.startsWith('common.') &&
        !msg.startsWith('updater.') &&
        !msg.includes(`.${key}`) &&
        msg !== fullKey &&
        msg !== key
      ) {
        return msg;
      }
    } catch {
      // fallback
    }
    if (values) {
      let res = fallback;
      for (const [k, v] of Object.entries(values)) {
        res = res.replace(`{${k}}`, String(v));
      }
      return res;
    }
    return fallback;
  };

  return (
    <aside
      aria-label={getMsg('available', 'New Version Available')}
      className="fixed bottom-6 right-6 z-[9999] w-[calc(100vw-3rem)] sm:w-[380px] rounded-xl border border-[hsl(var(--color-border))] bg-[hsl(var(--color-card))] shadow-lg p-4 animate-in slide-in-from-bottom-2 fade-in duration-200"
    >
      {/* Header bar */}
      <div className="flex items-start justify-between gap-3 mb-2">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[hsl(var(--color-muted))] text-[hsl(var(--color-muted-foreground))]">
            <ArrowUpCircle className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-medium text-[hsl(var(--color-foreground))] leading-tight">
                {getMsg('available', '发现新版本')}
              </h4>
              <span className="font-mono text-xs tabular-nums text-[hsl(var(--color-foreground))]">
                {result.latestVersion}
              </span>
            </div>
            <p className="text-[11px] text-[hsl(var(--color-muted-foreground))] mt-0.5">
              {getMsg('currentVersion', '当前版本')}: <span className="font-mono tabular-nums">{result.currentVersion}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))] hover:bg-[hsl(var(--color-muted))] transition-colors"
          aria-label={getMsg('close', '关闭')}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Brief content / prompt */}
      <p className="text-xs text-[hsl(var(--color-muted-foreground))] mb-4 leading-relaxed">
        {getMsg(
          'toastPrompt',
          '新版本已发布，已优化应用稳定性与多项核心功能，推荐立即更新体验。'
        )}
      </p>

      {/* Action buttons */}
      <div className="space-y-2">
        <Button
          variant="primary"
          size="sm"
          onClick={onOpenModal}
          className="w-full justify-center gap-1.5 text-xs font-medium"
        >
          <span>{getMsg('viewDetails', '立即更新 / 查看详情')}</span>
          <ArrowRight className="h-4 w-4" />
        </Button>

        <div className="flex items-center justify-between text-[11px] pt-1 text-[hsl(var(--color-muted-foreground))]">
          <button
            type="button"
            onClick={onSnooze}
            className="inline-flex items-center gap-1.5 h-7 px-2 rounded-md hover:text-[hsl(var(--color-foreground))] hover:bg-[hsl(var(--color-muted))] transition-colors"
          >
            <Clock className="h-4 w-4" />
            <span>{getMsg('remindLater', '稍后提醒')}</span>
          </button>

          <button
            type="button"
            onClick={onIgnore}
            className="inline-flex items-center gap-1.5 h-7 px-2 rounded-md hover:text-[hsl(var(--color-foreground))] hover:bg-[hsl(var(--color-muted))] transition-colors"
          >
            <Ban className="h-4 w-4" />
            <span>{getMsg('skipVersion', '跳过此版本')}</span>
          </button>
        </div>
      </div>
    </aside>
  );
};

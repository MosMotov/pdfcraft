'use client';
import React from 'react';
import Link from 'next/link';
import { Tool } from '@/types/tool';
import { getToolIcon } from '@/config/icons';
import { FavoriteButton } from '@/components/ui/FavoriteButton';

export interface ToolCardProps {
  /** Tool data to display */
  tool: Tool;
  /** Current locale for URL generation */
  locale: string;
  /** Optional additional CSS classes */
  className?: string;
  /** Localized content */
  localizedContent?: { title: string; description: string };
}

/** Mono format line, e.g. "JPG PNG → PDF". */
export function formatLine(tool: Tool): string {
  const inputs = tool.acceptedFormats
    .map((f) => f.replace(/^\./, '').toUpperCase())
    .filter((f, i, all) => all.indexOf(f) === i && !(f === 'JPEG' && all.includes('JPG')) && !(f === 'TIF' && all.includes('TIFF')));
  const shown = inputs.length > 3 ? `${inputs.slice(0, 3).join(' ')} +${inputs.length - 3}` : inputs.join(' ');
  const output = tool.outputFormat && tool.outputFormat !== 'view' ? ` → ${tool.outputFormat.toUpperCase()}` : '';
  return `${shown}${output}`;
}

/**
 * ToolCard: icon, name, description and the tool's format line.
 */
export function ToolCard({ tool, locale, className = '', localizedContent }: ToolCardProps) {
  const toolUrl = `/${locale}/tools/${tool.slug}`;

  const toolName = localizedContent?.title || tool.id
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  const description = localizedContent?.description || tool.features
    .slice(0, 3)
    .map(f => f.replace(/-/g, ' '))
    .join(', ');

  const IconComponent = getToolIcon(tool.icon);

  return (
    <Link
      href={toolUrl}
      className={`block h-full rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[hsl(var(--color-ring))] focus-visible:ring-offset-2 group ${className}`}
      data-testid="tool-card"
    >
      <div
        className="surface-card relative h-full rounded-xl p-5 flex flex-col transition-colors group-hover:border-[hsl(var(--color-muted-foreground)/0.4)]"
        data-testid="tool-card-container"
      >
        <div className="absolute top-3 right-3 z-10">
          <FavoriteButton toolId={tool.id} size="sm" />
        </div>

        <div
          className="mb-4 flex h-9 w-9 items-center justify-center rounded-lg bg-[hsl(var(--color-muted))] text-[hsl(var(--color-muted-foreground))] transition-colors group-hover:text-[hsl(var(--color-primary))]"
          data-testid="tool-card-icon"
          aria-hidden="true"
        >
          <IconComponent className="h-[18px] w-[18px]" strokeWidth={1.5} data-icon={tool.icon} />
        </div>

        <h3
          className="text-[15px] font-medium leading-snug text-[hsl(var(--color-card-foreground))] truncate pr-8 mb-1"
          data-testid="tool-card-name"
        >
          {toolName}
        </h3>
        <p
          className="flex-1 text-sm text-[hsl(var(--color-muted-foreground))] line-clamp-2 leading-relaxed"
          data-testid="tool-card-description"
        >
          {description}
        </p>

        <span className="slug mt-4 truncate">{formatLine(tool)}</span>
      </div>
    </Link>
  );
}

export default ToolCard;

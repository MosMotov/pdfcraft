'use client';

import React, { memo, useState } from 'react';
import { Handle, Position, useReactFlow } from 'reactflow';
import { ToolNodeData } from '@/types/workflow';
import * as LucideIcons from 'lucide-react';
import { X } from 'lucide-react';

interface ToolNodeProps {
    id: string;
    data: ToolNodeData;
    selected?: boolean;
    isConnectable?: boolean;
}

/**
 * Socket color helper inspired by BentoPDF socket types.
 * Muted hues: they only need to tell formats apart at a glance.
 */
function getSocketColor(format?: string | string[]): { bg: string; border: string; label: string } {
    const fmt = Array.isArray(format) ? format[0]?.toLowerCase() : format?.toLowerCase();
    if (!fmt || fmt === '*' || fmt === 'any') {
        return { bg: '#a1a1aa', border: '#71717a', label: 'Any format' };
    }
    if (fmt.includes('pdf')) {
        return { bg: '#6b8fc9', border: '#5676ad', label: 'PDF document' };
    }
    if (fmt.includes('image') || fmt.includes('jpg') || fmt.includes('png') || fmt.includes('webp') || fmt.includes('svg')) {
        return { bg: '#5fa384', border: '#4b866b', label: 'Image' };
    }
    if (fmt.includes('word') || fmt.includes('excel') || fmt.includes('ppt') || fmt.includes('office') || fmt.includes('docx') || fmt.includes('pptx') || fmt.includes('xlsx')) {
        return { bg: '#c49a52', border: '#a68040', label: 'Office document' };
    }
    if (fmt.includes('txt') || fmt.includes('json') || fmt.includes('markdown') || fmt.includes('text') || fmt.includes('csv')) {
        return { bg: '#5e9ea6', border: '#4a838a', label: 'Text / data' };
    }
    if (fmt.includes('zip') || fmt.includes('archive')) {
        return { bg: '#b9879f', border: '#9c6e84', label: 'ZIP archive' };
    }
    return { bg: '#6b8fc9', border: '#5676ad', label: fmt };
}

/**
 * Category coding: a small muted dot next to a plain label
 */
export const CATEGORY_DOT_COLORS: Record<string, string> = {
    'flow-control': '#9b8ec4',
    'organize-manage': '#6b8fc9',
    'edit-annotate': '#b9879f',
    'convert-to-pdf': '#5fa384',
    'convert-from-pdf': '#c49a52',
    'optimize-repair': '#5e9ea6',
    'secure-pdf': '#c27a6e',
    'output': '#a1a1aa',
};

const categoryLabels: Record<string, string> = {
    'flow-control': 'Flow control',
    'organize-manage': 'Organize',
    'edit-annotate': 'Edit',
    'convert-to-pdf': 'Convert to PDF',
    'convert-from-pdf': 'Convert from PDF',
    'optimize-repair': 'Optimize',
    'secure-pdf': 'Security',
    'output': 'Output',
};

/**
 * Extract an intuitive 1-line parameter summary for the node card
 */
function getNodeSettingsSummary(toolId: string, settings?: Record<string, unknown>): string | null {
    if (!settings || Object.keys(settings).length === 0) {
        if (toolId === 'rotate-pdf') return '旋转: 90° 顺时针';
        if (toolId === 'compress-pdf') return '中等质量 (标准算法)';
        if (toolId === 'split-pdf') return '按单页拆分';
        if (toolId === 'download-pdf') return '保存: output.pdf';
        if (toolId === 'download-zip') return '归档: output.zip';
        return null;
    }

    switch (toolId) {
        case 'rotate-pdf': {
            const angle = settings.angle ?? 90;
            return `旋转: ${angle}°`;
        }
        case 'add-watermark': {
            const isImage = settings.watermarkType === 'image';
            const isRepeat = Boolean(settings.repeat);
            if (isImage) {
                return `图片水印${isRepeat ? ' (平铺)' : ''}`;
            }
            const text = String(settings.text || 'CONFIDENTIAL');
            return `${isRepeat ? '平铺水印: ' : '水印: '}"${text}"`;
        }
        case 'compress-pdf': {
            const quality = String(settings.quality || 'medium');
            const qualityMap: Record<string, string> = { low: '低体积', medium: '中等质量', high: '高质量', maximum: '极佳质量' };
            const algo = String(settings.algorithm || 'standard');
            return `${qualityMap[quality] || quality} (${algo})`;
        }
        case 'split-pdf': {
            const mode = String(settings.splitMode || 'every-page');
            if (mode === 'every-n-pages') {
                return `每 ${settings.pagesPerSplit || 1} 页拆分`;
            }
            if (mode === 'ranges' && settings.pageRanges) {
                return `范围: ${settings.pageRanges}`;
            }
            return '单页拆分';
        }
        case 'page-numbers': {
            const pos = String(settings.position || 'bottom-center');
            const posMap: Record<string, string> = {
                'top-left': '左上', 'top-center': '顶部居中', 'top-right': '右上',
                'bottom-left': '左下', 'bottom-center': '底部居中', 'bottom-right': '右下'
            };
            return `页码: ${posMap[pos] || pos} (第${settings.startNumber || 1}页起)`;
        }
        case 'download-pdf': {
            return `保存: ${settings.filename || 'output.pdf'}`;
        }
        case 'download-zip': {
            return `ZIP: ${settings.filename || 'output.zip'}`;
        }
        case 'djvu-to-pdf': {
            const dpi = settings.dpi || 150;
            return `DPI: ${dpi}`;
        }
        case 'condition-gateway': {
            const type = String(settings.conditionType || 'file-count');
            const op = String(settings.operator || 'greater-than');
            const opMap: Record<string, string> = {
                'greater-than': '>', 'less-than': '<', 'equals': '=',
                'not-equals': '!=', 'contains': '包含', 'ends-with': '结尾为'
            };
            const typeMap: Record<string, string> = {
                'file-count': '文件数', 'file-size': '大小', 'file-format': '格式'
            };
            return `${typeMap[type] || type} ${opMap[op] || op} ${settings.value ?? 1}${type === 'file-size' ? (settings.sizeUnit || 'MB') : ''}`;
        }
        case 'n-up-pdf': {
            return `${settings.pagesPerSheet || 4} 拼一版 (${settings.pageSize || 'A4'})`;
        }
        case 'extract-pages':
        case 'delete-pages': {
            return `页码: ${settings.pageRange || '1'}`;
        }
        case 'ocr-pdf': {
            return `OCR: ${settings.language || settings.languages || 'eng'}`;
        }
        case 'encrypt-pdf': {
            return settings.userPassword ? '设置密码保护' : '加密安全';
        }
        case 'flatten-pdf': {
            return '扁平化表单与注释';
        }
        case 'table-of-contents': {
            return `目录: "${settings.title || 'Table of Contents'}"`;
        }
        case 'header-footer': {
            const parts = [];
            if (settings.headerText) parts.push(`眉: "${settings.headerText}"`);
            if (settings.footerText) parts.push(`脚: "${settings.footerText}"`);
            return parts.join(' | ') || '页眉页脚';
        }
        case 'background-color': {
            return `背景色: ${settings.color || '#FFFFFF'}`;
        }
        case 'text-color': {
            return `文字色: ${settings.color || '#000000'}`;
        }
        default: {
            if (settings.filename) return `${settings.filename}`;
            if (settings.quality) return `质量: ${settings.quality}`;
            if (settings.color) return `颜色: ${settings.color}`;
            return null;
        }
    }
}

/**
 * Custom Tool Node for ReactFlow
 * Displays a PDF tool as a draggable node in the workflow
 */
const ToolNode = memo(({ id, data, selected = false, isConnectable = true }: ToolNodeProps) => {
    const [isHovered, setIsHovered] = useState(false);
    const { deleteElements } = useReactFlow();

    // Get the icon component dynamically
    const iconName = toPascalCase(data.icon);
    const IconComponent = (LucideIcons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[iconName]
        || LucideIcons.FileText;

    // Handle delete node
    const handleDelete = (event: React.MouseEvent) => {
        event.stopPropagation(); // Prevent node click from triggering
        deleteElements({ nodes: [{ id }] });
    };

    // Status shows in the border only; the card stays one neutral surface
    const statusColors: Record<ToolNodeData['status'], string> = {
        idle: 'border-[hsl(var(--color-border))]',
        processing: 'border-[hsl(var(--color-primary)/0.6)]',
        complete: 'border-[hsl(var(--color-success)/0.5)]',
        error: 'border-[hsl(var(--color-destructive)/0.6)]',
        skipped: 'border-dashed border-[hsl(var(--color-border))] opacity-60',
    };

    // Status indicator colors
    const statusIndicatorColors: Record<ToolNodeData['status'], string> = {
        idle: 'bg-[hsl(var(--color-muted-foreground)/0.4)]',
        processing: 'bg-[hsl(var(--color-primary))]',
        complete: 'bg-[hsl(var(--color-success))]',
        error: 'bg-[hsl(var(--color-destructive))]',
        skipped: 'bg-[hsl(var(--color-muted-foreground)/0.4)]',
    };

    const badge = {
        dot: CATEGORY_DOT_COLORS[data.category] || '#a1a1aa',
        label: categoryLabels[data.category] || data.category,
    };

    const inputSocket = getSocketColor(data.acceptedFormats);
    const outputSocket = getSocketColor(data.outputFormat);
    const settingsSummary = getNodeSettingsSummary(data.toolId, data.settings);

    return (
        <div
            className={`
        relative p-3 rounded-xl border bg-[hsl(var(--color-card))] shadow-sm transition-colors
        w-[240px]
        ${statusColors[data.status]}
        ${selected ? 'ring-2 ring-[hsl(var(--color-primary))]' : ''}
      `}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Delete Button - shown on hover */}
            {isHovered && (
                <button
                    onClick={handleDelete}
                    className="absolute -top-2 -right-2 w-5 h-5 rounded-md border border-[hsl(var(--color-border))] bg-[hsl(var(--color-card))] text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-destructive))] flex items-center justify-center shadow-sm transition-colors z-10"
                    title="Delete node"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            )}

            {/* Input Handle with format-aware semantic color and tooltip */}
            <Handle
                type="target"
                position={Position.Left}
                isConnectable={isConnectable}
                style={{
                    backgroundColor: inputSocket.bg,
                    borderColor: 'hsl(var(--color-card))',
                }}
                className="!w-3.5 !h-3.5 !border-2"
                title={`输入类型: ${inputSocket.label}`}
            />

            {/* Top Category Badge */}
            <div className="flex items-center justify-between mb-2">
                <span className="flex items-center gap-1.5 text-[11px] text-[hsl(var(--color-muted-foreground))]">
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: badge.dot }} />
                    {badge.label}
                </span>
                <div className="flex items-center gap-1.5">
                    <div className={`w-1.5 h-1.5 rounded-full ${statusIndicatorColors[data.status]}`} />
                    <span className="text-[11px] text-[hsl(var(--color-muted-foreground))] capitalize">
                        {data.status}
                    </span>
                </div>
            </div>

            {/* Main Content */}
            <div className="flex items-center gap-2">
                {/* Icon */}
                <div className="p-2 rounded-lg shrink-0 bg-[hsl(var(--color-muted))]">
                    <IconComponent className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                </div>

                {/* Label */}
                <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[hsl(var(--color-foreground))] truncate leading-tight">
                        {data.label}
                    </p>
                    {data.toolId && (
                        <p className="text-[10px] text-[hsl(var(--color-muted-foreground))] truncate mt-0.5 font-mono">
                            {data.toolId}
                        </p>
                    )}
                </div>
            </div>

            {/* Inline Parameter Summary Badge */}
            {settingsSummary && (
                <div className="mt-2 flex items-center gap-1.5 px-2 py-1 rounded-md bg-[hsl(var(--color-muted))] text-[11px] text-[hsl(var(--color-foreground))] truncate" title={`参数: ${settingsSummary}`}>
                    <LucideIcons.Sliders className="w-4 h-4 text-[hsl(var(--color-muted-foreground))] shrink-0" />
                    <span className="truncate">{settingsSummary}</span>
                </div>
            )}

            {/* Progress bar */}
            {data.status === 'processing' && (
                <div className="mt-3 w-full h-1 bg-[hsl(var(--color-muted))] rounded-full overflow-hidden">
                    <div
                        className="h-full bg-[hsl(var(--color-primary))] rounded-full"
                        style={{ width: `${data.progress}%` }}
                    />
                </div>
            )}

            {/* Error message */}
            {data.status === 'error' && data.error && (
                <p className="mt-2 text-xs text-[hsl(var(--color-destructive))] truncate">
                    {data.error}
                </p>
            )}

            {/* Download Action Area for download-pdf & download-zip nodes */}
            {data.toolId && (data.toolId === 'download-pdf' || data.toolId === 'download-zip') && data.status === 'complete' && data.outputFiles && data.outputFiles.length > 0 && (
                <div className="mt-3">
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            data.outputFiles?.forEach((file, index) => {
                                const blob = file instanceof Blob ? file : file.blob;
                                const originalName = file instanceof Blob ? undefined : file.filename;
                                const fallbackExt = data.toolId === 'download-zip' ? 'zip' : 'pdf';
                                const defaultName = originalName || (data.settings?.filename as string) || `workflow-output-${index + 1}.${fallbackExt}`;
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = defaultName;
                                document.body.appendChild(a);
                                a.click();
                                document.body.removeChild(a);
                                setTimeout(() => URL.revokeObjectURL(url), 5000);
                            });
                        }}
                        className="w-full h-8 flex items-center justify-center gap-1.5 px-3 rounded-lg bg-[hsl(var(--color-primary))] hover:bg-[hsl(var(--color-primary-hover))] active:scale-[0.98] text-[hsl(var(--color-primary-foreground))] text-xs font-medium transition-[background-color,transform]"
                    >
                        <LucideIcons.Download className="w-4 h-4" />
                        <span>立即下载产物</span>
                    </button>
                </div>
            )}

            {/* Output file count indicator & Quick Preview Button */}
            {data.status === 'complete' && data.outputFiles && data.outputFiles.length > 0 && (
                <div className="mt-2 flex items-center justify-between gap-1.5 pt-2 border-t border-[hsl(var(--color-border))]">
                    <div className="flex items-center gap-1.5">
                        <LucideIcons.CheckCircle className="w-4 h-4 text-[hsl(var(--color-success))] shrink-0" />
                        <span className="text-[11px] text-[hsl(var(--color-muted-foreground))]">
                            {data.outputFiles.length} 个生成文件
                        </span>
                    </div>
                    {/* Quick Preview Button */}
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            const first = data.outputFiles?.[0];
                            if (first) {
                                const blob = first instanceof Blob ? first : first.blob;
                                const url = URL.createObjectURL(blob);
                                window.open(url, '_blank');
                                setTimeout(() => URL.revokeObjectURL(url), 60000);
                            }
                        }}
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))] hover:bg-[hsl(var(--color-muted))] transition-colors"
                        title="在新标签页中快速预览当前步骤输出"
                    >
                        <LucideIcons.Eye className="w-4 h-4" />
                        <span>预览步骤</span>
                    </button>
                </div>
            )}

            {/* Format tags with socket color dots */}
            <div className="flex items-center justify-between gap-1 mt-3 pt-2 border-t border-[hsl(var(--color-border))]">
                <div className="flex items-center gap-1 text-[10px] text-[hsl(var(--color-muted-foreground))] truncate max-w-[100px]" title={data.acceptedFormats.join(', ')}>
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: inputSocket.bg }} />
                    <span className="truncate">{data.acceptedFormats.slice(0, 1).join(', ') || '*'}</span>
                </div>
                <LucideIcons.ArrowRight className="w-3 h-3 text-[hsl(var(--color-muted-foreground))] shrink-0" />
                <div className="flex items-center gap-1 text-[10px] text-[hsl(var(--color-muted-foreground))] truncate max-w-[90px]" title={data.outputFormat}>
                    <span className="truncate">{data.outputFormat || '*'}</span>
                    <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: outputSocket.bg }} />
                </div>
            </div>

            {/* Output Handle with format-aware semantic color and tooltip */}
            <Handle
                type="source"
                position={Position.Right}
                isConnectable={isConnectable}
                style={{
                    backgroundColor: outputSocket.bg,
                    borderColor: 'hsl(var(--color-card))',
                }}
                className="!w-3.5 !h-3.5 !border-2"
                title={`输出类型: ${outputSocket.label}`}
            />
        </div>
    );
});

ToolNode.displayName = 'ToolNode';

/**
 * Convert kebab-case to PascalCase for icon lookup
 */
function toPascalCase(str: string): string {
    return str
        .split('-')
        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
        .join('');
}

export default ToolNode;


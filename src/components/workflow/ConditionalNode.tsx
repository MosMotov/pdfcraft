'use client';

import React, { memo, useState } from 'react';
import { Handle, Position, useReactFlow } from 'reactflow';
import { ToolNodeData } from '@/types/workflow';
import { GitFork, X, Check, AlertCircle } from 'lucide-react';
import { CATEGORY_DOT_COLORS } from './ToolNode';

interface ConditionalNodeProps {
    id: string;
    data: ToolNodeData;
    selected?: boolean;
    isConnectable?: boolean;
}

/**
 * Format condition settings into a clean human-readable summary badge
 */
function getConditionSummary(settings?: Record<string, unknown>): string {
    if (!settings) return '文件数量 > 1';

    const condType = (settings.conditionType as string) || 'file-count';
    const op = (settings.operator as string) || 'greater-than';
    const val = settings.value ?? 1;

    const opSymbols: Record<string, string> = {
        'equals': '==',
        'not-equals': '≠',
        'greater-than': '>',
        'less-than': '<',
        'greater-or-equal': '≥',
        'less-or-equal': '≤',
        'contains': '包含',
        'not-contains': '不包含',
        'matches': '正则匹配',
    };

    const symbol = opSymbols[op] || op;

    if (condType === 'file-count') {
        return `文件数量 ${symbol} ${val}`;
    }
    if (condType === 'file-size') {
        const unit = (settings.sizeUnit as string) || 'MB';
        return `文件大小 ${symbol} ${val} ${unit}`;
    }
    if (condType === 'file-format') {
        return `格式 ${symbol} ${String(val).toUpperCase()}`;
    }

    return `条件 ${symbol} ${val}`;
}

/**
 * Custom Condition Gateway Node for ReactFlow
 * Provides 1 input handle and 2 output handles (True / False branches)
 */
export const ConditionalNode = memo(({ id, data, selected = false, isConnectable = true }: ConditionalNodeProps) => {
    const [isHovered, setIsHovered] = useState(false);
    const { deleteElements } = useReactFlow();

    const handleDelete = (event: React.MouseEvent) => {
        event.stopPropagation();
        deleteElements({ nodes: [{ id }] });
    };

    const conditionSummary = getConditionSummary(data.settings);

    // Node boundary status colors; the surface stays neutral
    const statusClasses = {
        idle: 'border-[hsl(var(--color-border))]',
        processing: 'border-[hsl(var(--color-primary)/0.6)]',
        complete: data.activeBranch === 'true'
            ? 'border-[hsl(var(--color-success)/0.5)]'
            : data.activeBranch === 'false'
                ? 'border-[hsl(var(--color-warning)/0.5)]'
                : 'border-[hsl(var(--color-success)/0.5)]',
        error: 'border-[hsl(var(--color-destructive)/0.6)]',
        skipped: 'border-dashed border-[hsl(var(--color-border))] opacity-60',
    };

    return (
        <div
            className={`
                relative p-3 rounded-xl border bg-[hsl(var(--color-card))] shadow-sm transition-colors
                ${statusClasses[data.status]}
                ${selected ? 'ring-2 ring-[hsl(var(--color-primary))]' : ''}
                min-w-[208px] max-w-[240px]
            `}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
        >
            {/* Delete button on hover */}
            {isHovered && (
                <button
                    onClick={handleDelete}
                    className="absolute -top-2 -right-2 w-5 h-5 rounded-md border border-[hsl(var(--color-border))] bg-[hsl(var(--color-card))] text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-destructive))] flex items-center justify-center shadow-sm transition-colors z-20"
                    title="删除节点"
                >
                    <X className="w-3.5 h-3.5" />
                </button>
            )}

            {/* Target input handle (Left) */}
            <Handle
                type="target"
                position={Position.Left}
                isConnectable={isConnectable}
                className="!w-3.5 !h-3.5 !bg-[hsl(var(--color-muted-foreground))] !border-2 !border-[hsl(var(--color-card))]"
                title="输入连线"
            />

            {/* Header: Icon + Title */}
            <div className="flex items-center gap-2 pb-2 border-b border-[hsl(var(--color-border))]">
                <div className="p-2 rounded-lg shrink-0 bg-[hsl(var(--color-muted))] text-[hsl(var(--color-muted-foreground))]">
                    <GitFork className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-[hsl(var(--color-foreground))] truncate">
                        {data.label || '条件分流'}
                    </p>
                    <p className="flex items-center gap-1.5 text-[10px] text-[hsl(var(--color-muted-foreground))]">
                        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: CATEGORY_DOT_COLORS['flow-control'] }} />
                        Condition gateway
                    </p>
                </div>
            </div>

            {/* Condition rule summary */}
            <div className="mt-2 px-2 py-1.5 rounded-md bg-[hsl(var(--color-muted))]">
                <p className="text-[11px] font-mono text-[hsl(var(--color-foreground))] truncate" title={conditionSummary}>
                    {conditionSummary}
                </p>
            </div>

            {/* Execution status indicator */}
            {data.status === 'complete' && data.activeBranch && (
                <div className="mt-2 flex items-center gap-1 text-[11px] font-medium">
                    {data.activeBranch === 'true' ? (
                        <span className="text-[hsl(var(--color-success))] flex items-center gap-1">
                            <Check className="w-4 h-4" /> 已走 True 分支
                        </span>
                    ) : (
                        <span className="text-[hsl(var(--color-warning))] flex items-center gap-1">
                            <Check className="w-4 h-4" /> 已走 False 分支
                        </span>
                    )}
                </div>
            )}

            {data.status === 'skipped' && (
                <div className="mt-2 text-[10px] text-[hsl(var(--color-muted-foreground))]">
                    上游分支未激活 (已跳过)
                </div>
            )}

            {data.status === 'error' && data.error && (
                <div className="mt-2 flex items-center gap-1 text-[10px] text-[hsl(var(--color-destructive))] truncate" title={data.error}>
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="truncate">{data.error}</span>
                </div>
            )}

            {/* Output branch handles (Right) */}
            <div className="mt-3 pt-2 border-t border-[hsl(var(--color-border))] space-y-2">
                {/* True branch handle label */}
                <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground text-[10px]">满足条件:</span>
                    <span className={`font-medium flex items-center gap-1.5 rounded-md px-1.5 ${
                        data.activeBranch === 'true'
                            ? 'bg-[hsl(var(--color-muted))] text-[hsl(var(--color-foreground))]'
                            : 'text-[hsl(var(--color-muted-foreground))]'
                    }`}>
                        <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[hsl(var(--color-success))]" />
                        True
                    </span>
                </div>

                {/* False branch handle label */}
                <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground text-[10px]">不满足/默认:</span>
                    <span className={`font-medium flex items-center gap-1.5 rounded-md px-1.5 ${
                        data.activeBranch === 'false'
                            ? 'bg-[hsl(var(--color-muted))] text-[hsl(var(--color-foreground))]'
                            : 'text-[hsl(var(--color-muted-foreground))]'
                    }`}>
                        <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[hsl(var(--color-warning))]" />
                        False
                    </span>
                </div>
            </div>

            {/* Source Handle: True Branch */}
            <Handle
                type="source"
                id="true"
                position={Position.Right}
                style={{ top: '68%' }}
                isConnectable={isConnectable}
                className="!w-3.5 !h-3.5 !bg-[hsl(var(--color-success))] !border-2 !border-[hsl(var(--color-card))]"
                title="True 分支 (满足条件)"
            />

            {/* Source Handle: False Branch */}
            <Handle
                type="source"
                id="false"
                position={Position.Right}
                style={{ top: '88%' }}
                isConnectable={isConnectable}
                className="!w-3.5 !h-3.5 !bg-[hsl(var(--color-warning))] !border-2 !border-[hsl(var(--color-card))]"
                title="False 分支 (不满足条件)"
            />
        </div>
    );
});

ConditionalNode.displayName = 'ConditionalNode';

export default ConditionalNode;

'use client';

import React, { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { 
    Clock, 
    CheckCircle, 
    XCircle, 
    FileText, 
    Trash2,
    RotateCcw,
    TrendingUp,
    Calendar,
    Timer,
    Layers
} from 'lucide-react';
import { loadExecutionHistory, deleteExecutionRecord, clearExecutionHistory, getExecutionStatistics } from '@/lib/workflow/history';
import type { WorkflowExecutionRecord } from '@/types/workflow-history';
import { logger } from '@/lib/utils/logger';

interface WorkflowHistoryProps {
    onLoadFromHistory?: (record: WorkflowExecutionRecord) => void;
}

/**
 * Workflow Execution History Viewer
 * Displays past workflow executions with details and statistics
 */
export function WorkflowHistory({ onLoadFromHistory }: WorkflowHistoryProps) {
    const tWorkflow = useTranslations('workflow');
    const [records, setRecords] = useState<WorkflowExecutionRecord[]>([]);
    const [selectedRecord, setSelectedRecord] = useState<WorkflowExecutionRecord | null>(null);
    const [statistics, setStatistics] = useState<ReturnType<typeof getExecutionStatistics> | null>(null);

    // Load history on mount
    useEffect(() => {
        refreshHistory();
    }, []);

    const refreshHistory = () => {
        const history = loadExecutionHistory();
        setRecords(history);
        setStatistics(getExecutionStatistics());
    };

    const handleDelete = (id: string) => {
        if (confirm(tWorkflow('confirmDelete') || 'Are you sure you want to delete this history record?')) {
            deleteExecutionRecord(id);
            refreshHistory();
            if (selectedRecord?.id === id) {
                setSelectedRecord(null);
            }
        }
    };

    const handleClearAll = () => {
        if (confirm(tWorkflow('confirmClearAllHistory') || 'Are you sure you want to clear all history? This cannot be undone.')) {
            clearExecutionHistory();
            refreshHistory();
            setSelectedRecord(null);
        }
    };

    const formatDuration = (ms?: number): string => {
        if (!ms) return '-';
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        const hours = Math.floor(minutes / 60);

        if (hours > 0) {
            return `${hours}h ${minutes % 60}m`;
        } else if (minutes > 0) {
            return `${minutes}m ${seconds % 60}s`;
        } else {
            return `${seconds}s`;
        }
    };

    const formatDate = (date: Date): string => {
        return new Intl.DateTimeFormat('default', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        }).format(date);
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'completed':
                return <CheckCircle className="w-4 h-4 mt-0.5 shrink-0 text-[hsl(var(--color-success))]" />;
            case 'failed':
                return <XCircle className="w-4 h-4 mt-0.5 shrink-0 text-[hsl(var(--color-destructive))]" />;
            case 'running':
                return <Clock className="w-4 h-4 mt-0.5 shrink-0 text-[hsl(var(--color-primary))] animate-spin" />;
            default:
                return <Clock className="w-4 h-4 mt-0.5 shrink-0 text-[hsl(var(--color-muted-foreground))]" />;
        }
    };

    const getStatusText = (status: string) => {
        switch (status) {
            case 'completed':
                return tWorkflow('complete') || 'Completed';
            case 'failed':
                return tWorkflow('error') || 'Failed';
            case 'running':
                return tWorkflow('running') || 'Running';
            default:
                return status;
        }
    };

    return (
        <div className="flex flex-col h-full">
            {/* Statistics Panel */}
            {statistics && (
                <div className="p-4 border-b border-[hsl(var(--color-border))]">
                    <div className="grid grid-cols-3 gap-4">
                        <div>
                            <div className="text-xs text-[hsl(var(--color-muted-foreground))]">
                                {tWorkflow('totalExecutions') || 'Total Runs'}
                            </div>
                            <div className="text-xl font-medium tabular-nums text-[hsl(var(--color-foreground))]">
                                {statistics.total}
                            </div>
                        </div>
                        <div>
                            <div className="text-xs text-[hsl(var(--color-muted-foreground))]">
                                {tWorkflow('successRate') || 'Success Rate'}
                            </div>
                            <div className="text-xl font-medium tabular-nums text-[hsl(var(--color-foreground))]">
                                {statistics.successRate.toFixed(0)}%
                            </div>
                        </div>
                        <div>
                            <div className="text-xs text-[hsl(var(--color-muted-foreground))]">
                                {tWorkflow('avgDuration') || 'Avg Duration'}
                            </div>
                            <div className="text-xl font-medium tabular-nums text-[hsl(var(--color-foreground))]">
                                {formatDuration(statistics.avgDuration)}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Header */}
            <div className="p-4 border-b border-[hsl(var(--color-border))] bg-[hsl(var(--color-card))]">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                        <h3 className="font-medium text-[hsl(var(--color-foreground))]">
                            {tWorkflow('executionHistory') || 'Execution History'}
                        </h3>
                        <span className="text-xs font-mono tabular-nums text-[hsl(var(--color-muted-foreground))]">
                            {records.length}
                        </span>
                    </div>
                    {records.length > 0 && (
                        <button
                            onClick={handleClearAll}
                            className="text-xs text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-destructive))] transition-colors flex items-center gap-1"
                        >
                            <Trash2 className="w-4 h-4" />
                            {tWorkflow('clearAll') || 'Clear All'}
                        </button>
                    )}
                </div>
            </div>

            {/* History List */}
            <div className="flex-1 overflow-y-auto">
                {records.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full p-8 text-center">
                        <Clock className="w-8 h-8 text-[hsl(var(--color-muted-foreground))] mb-4" />
                        <p className="text-[hsl(var(--color-foreground))] mb-2">
                            {tWorkflow('noHistory') || 'No execution history yet'}
                        </p>
                        <p className="text-sm text-[hsl(var(--color-muted-foreground))]">
                            {tWorkflow('noHistoryHint') || 'Run a workflow to see history here'}
                        </p>
                    </div>
                ) : (
                    <div className="divide-y divide-[hsl(var(--color-border))]">
                        {records.map((record) => (
                            <div
                                key={record.id}
                                className={`p-4 hover:bg-[hsl(var(--color-muted))] cursor-pointer transition-colors ${
                                    selectedRecord?.id === record.id ? 'bg-[hsl(var(--color-muted))]' : ''
                                }`}
                                onClick={() => setSelectedRecord(selectedRecord?.id === record.id ? null : record)}
                            >
                                {/* Record Header */}
                                <div className="flex items-start justify-between mb-2">
                                    <div className="flex items-start gap-3 flex-1">
                                        {getStatusIcon(record.status)}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-1">
                                                <h4 className="font-medium text-[hsl(var(--color-foreground))] truncate">
                                                    {record.workflowName || tWorkflow('unnamedWorkflow') || 'Unnamed Workflow'}
                                                </h4>
                                                <span className="text-xs text-[hsl(var(--color-muted-foreground))]">
                                                    {getStatusText(record.status)}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-4 text-xs tabular-nums text-[hsl(var(--color-muted-foreground))]">
                                                <span className="flex items-center gap-1">
                                                    <Calendar className="w-4 h-4" />
                                                    {formatDate(record.startTime)}
                                                </span>
                                                <span className="flex items-center gap-1">
                                                    <Timer className="w-4 h-4" />
                                                    {formatDuration(record.duration)}
                                                </span>
                                                <span className="flex items-center gap-1">
                                                    <Layers className="w-4 h-4" />
                                                    {record.nodes?.length || 0} {tWorkflow('nodes') || 'nodes'}
                                                </span>
                                                <span className="flex items-center gap-1">
                                                    <FileText className="w-4 h-4" />
                                                    {record.fileCount || 0} {tWorkflow('filesCount') || 'files'}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <button
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleDelete(record.id);
                                        }}
                                        className="text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-destructive))] transition-colors"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>

                                {/* Expanded Details */}
                                {selectedRecord?.id === record.id && (
                                    <div className="mt-3 pt-3 border-t border-[hsl(var(--color-border))]">
                                        {/* Node Statistics */}
                                        <div className="flex items-center gap-4 text-sm tabular-nums text-[hsl(var(--color-foreground))] mb-3">
                                            <span className="flex items-center gap-1.5">
                                                <CheckCircle className="w-4 h-4 text-[hsl(var(--color-success))]" />
                                                {record.successfulNodes || 0}/{record.totalNodes || 0} {tWorkflow('nodesSuccess') || 'nodes succeeded'}
                                            </span>
                                            {(record.totalNodes || 0) - (record.successfulNodes || 0) > 0 && (
                                                <span className="flex items-center gap-1.5">
                                                    <XCircle className="w-4 h-4 text-[hsl(var(--color-destructive))]" />
                                                    {(record.totalNodes || 0) - (record.successfulNodes || 0)} {tWorkflow('nodesFailed') || 'failed'}
                                                </span>
                                            )}
                                        </div>

                                        {/* Error Message */}
                                        {record.errorMessage && (
                                            <div className="p-2 bg-[hsl(var(--color-destructive)/0.08)] border border-[hsl(var(--color-destructive)/0.3)] rounded-lg text-sm text-[hsl(var(--color-destructive))] mb-3">
                                                <span className="font-medium">{tWorkflow('error') || 'Error'}:</span> {record.errorMessage}
                                            </div>
                                        )}

                                        {/* Actions */}
                                        <div className="flex gap-2">
                                            {onLoadFromHistory && record.nodes && record.edges && (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onLoadFromHistory(record);
                                                    }}
                                                    className="flex-1 h-8 px-3 text-sm bg-[hsl(var(--color-primary))] text-[hsl(var(--color-primary-foreground))] rounded-lg hover:bg-[hsl(var(--color-primary-hover))] transition-colors flex items-center justify-center gap-2"
                                                >
                                                    <RotateCcw className="w-4 h-4" />
                                                    {tWorkflow('loadWorkflow') || 'Load Workflow'}
                                                </button>
                                            )}
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    logger.log('Workflow Details:', {
                                                        nodes: record.nodes || [],
                                                        edges: record.edges || [],
                                                        record,
                                                    });
                                                    alert(tWorkflow('detailsInConsole') || 'Details logged to console (F12)');
                                                }}
                                                className="h-8 px-3 text-sm border border-[hsl(var(--color-border))] text-[hsl(var(--color-foreground))] rounded-lg hover:bg-[hsl(var(--color-muted))] transition-colors flex items-center gap-2"
                                            >
                                                <TrendingUp className="w-4 h-4" />
                                                {tWorkflow('viewDetails') || 'View Details'}
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}

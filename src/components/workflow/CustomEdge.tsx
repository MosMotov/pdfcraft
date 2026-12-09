'use client';

import React from 'react';
import { 
    EdgeProps, 
    getBezierPath, 
    EdgeLabelRenderer,
    BaseEdge,
    useReactFlow
} from 'reactflow';
import { X } from 'lucide-react';

/**
 * Custom Edge with Conditional Branch Badges & Delete Button
 * Displays True/False labels for condition gateways, and a delete button when selected
 */
export function CustomEdge({
    id,
    source,
    target,
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    style = {},
    markerEnd,
    selected,
    animated,
    sourceHandleId,
}: EdgeProps) {
    const { setEdges, getNode } = useReactFlow();
    const [edgePath, labelX, labelY] = getBezierPath({
        sourceX,
        sourceY,
        sourcePosition,
        targetX,
        targetY,
        targetPosition,
    });

    const onEdgeDelete = () => {
        setEdges((edges) => edges.filter((edge) => edge.id !== id));
    };

    const isTrueBranch = sourceHandleId === 'true';
    const isFalseBranch = sourceHandleId === 'false';

    const sourceNode = getNode(source);
    const targetNode = getNode(target);
    const isProcessing = sourceNode?.data?.status === 'processing' || targetNode?.data?.status === 'processing' || animated;

    // Neutral link, the accent when selected or running, quiet green/amber for condition branches
    let strokeColor = selected || isProcessing
        ? 'hsl(var(--color-primary))'
        : 'hsl(var(--color-muted-foreground) / 0.6)';
    if (isTrueBranch) {
        strokeColor = selected ? 'hsl(var(--color-success))' : 'hsl(var(--color-success) / 0.7)';
    } else if (isFalseBranch) {
        strokeColor = selected ? 'hsl(var(--color-warning))' : 'hsl(var(--color-warning) / 0.7)';
    }

    return (
        <>
            <BaseEdge 
                path={edgePath} 
                markerEnd={markerEnd} 
                interactionWidth={20}
                style={{
                    ...style,
                    strokeWidth: selected ? 3 : (isProcessing ? 2.5 : 1.75),
                    stroke: strokeColor,
                    strokeDasharray: isProcessing ? '6 4' : undefined,
                    animation: isProcessing ? 'flowDash 1s linear infinite' : undefined,
                }}
            />
            {isProcessing && (
                <style>{`
                    @keyframes flowDash {
                        from { stroke-dashoffset: 20; }
                        to { stroke-dashoffset: 0; }
                    }
                `}</style>
            )}
            <EdgeLabelRenderer>
                <div
                    style={{
                        position: 'absolute',
                        transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
                        fontSize: 12,
                        pointerEvents: 'all',
                    }}
                    className="nodrag nopan flex items-center gap-1.5"
                >
                    {isTrueBranch && (
                        <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[hsl(var(--color-card))] text-[hsl(var(--color-muted-foreground))] border border-[hsl(var(--color-border))] select-none">
                            <span className="w-1.5 h-1.5 rounded-full bg-[hsl(var(--color-success))]" />
                            True
                        </span>
                    )}

                    {isFalseBranch && (
                        <span className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[hsl(var(--color-card))] text-[hsl(var(--color-muted-foreground))] border border-[hsl(var(--color-border))] select-none">
                            <span className="w-1.5 h-1.5 rounded-full bg-[hsl(var(--color-warning))]" />
                            False
                        </span>
                    )}

                    {selected && (
                        <button
                            onClick={onEdgeDelete}
                            className="w-5 h-5 rounded-md border border-[hsl(var(--color-border))] bg-[hsl(var(--color-card))] text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-destructive))] flex items-center justify-center shadow-sm transition-colors"
                            title="删除连接 (Delete)"
                        >
                            <X className="w-3.5 h-3.5" />
                        </button>
                    )}
                </div>
            </EdgeLabelRenderer>
        </>
    );
}

export default CustomEdge;

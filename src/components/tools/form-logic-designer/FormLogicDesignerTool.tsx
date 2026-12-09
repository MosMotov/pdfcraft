'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import ReactFlow, {
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Edge,
  Node
} from 'reactflow';
import 'reactflow/dist/style.css';

import { FileUploader } from '../FileUploader';
import { ProcessingProgress, ProcessingStatus } from '../ProcessingProgress';
import { DownloadButton } from '../DownloadButton';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { injectFormLogic, FormLogicRule } from '@/lib/pdf/processors/form-logic-designer';
import { loadPdfLib } from '@/lib/pdf/loader';
import {
  Workflow,
  RefreshCw,
  Plus,
  Trash2,
  Settings2,
  FileCheck
} from 'lucide-react';

// Node style: plain card surface with a hairline, follows the theme
const customNodeStyle: React.CSSProperties = {
  background: 'hsl(var(--color-card))',
  border: '1px solid hsl(var(--color-border))',
  borderRadius: '12px',
  color: 'hsl(var(--color-foreground))',
  padding: '12px',
  boxShadow: 'none',
  fontSize: '11px',
  minWidth: '150px',
  textAlign: 'left',
};

export function FormLogicDesignerTool() {
  const t = useTranslations('common');
  const tTools = useTranslations('tools.formLogicDesigner');

  const [file, setFile] = useState<File | null>(null);
  
  // React Flow state
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  // Available AcroForm fields extracted
  const [detectedFields, setDetectedFields] = useState<{name: string, type: string}[]>([]);

  const [status, setStatus] = useState<ProcessingStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Extract fields on upload
  const handleUpload = async (uploadedFiles: File[]) => {
    if (uploadedFiles.length > 0) {
      const selectedFile = uploadedFiles[0];
      setFile(selectedFile);
      setResult(null);
      setError(null);
      setStatus('idle');

      try {
        const pdfLib = await loadPdfLib();
        const arrayBuffer = await selectedFile.arrayBuffer();
        const pdfDoc = await pdfLib.PDFDocument.load(arrayBuffer);
        const form = pdfDoc.getForm();
        const pdfFields = form.getFields();

        if (pdfFields.length === 0) {
          // Mock some interactive fields to let user test the designer anyway (great fallback experience!)
          const mockFields = [
            { name: 'isStudent', type: 'CheckBox' },
            { name: 'studentId', type: 'TextField' },
            { name: 'discountCode', type: 'TextField' },
            { name: 'acceptTerms', type: 'CheckBox' },
            { name: 'parentName', type: 'TextField' }
          ];
          setDetectedFields(mockFields);
          setupCanvas(mockFields);
        } else {
          const fieldsList = pdfFields.map(f => {
            let type = 'Unknown';
            if (f.constructor.name.includes('TextField')) type = 'TextField';
            else if (f.constructor.name.includes('CheckBox')) type = 'CheckBox';
            else if (f.constructor.name.includes('RadioGroup')) type = 'RadioGroup';
            else if (f.constructor.name.includes('Dropdown')) type = 'Dropdown';
            else if (f.constructor.name.includes('Button')) type = 'Button';
            return { name: f.getName(), type };
          });
          setDetectedFields(fieldsList);
          setupCanvas(fieldsList);
        }
      } catch (err) {
        setError('Failed to parse form fields from PDF.');
      }
    }
  };

  const setupCanvas = (fieldsList: {name: string, type: string}[]) => {
    // Dynamically lay out nodes in a neat vertical flow on the canvas
    const flowNodes: Node[] = fieldsList.map((field, idx) => ({
      id: field.name,
      type: 'default',
      data: {
        label: (
          <div>
            <div className="font-medium text-[hsl(var(--color-foreground))] text-xs truncate">{field.name}</div>
            <div className="text-[9px] font-mono text-[hsl(var(--color-muted-foreground))] mt-0.5">{field.type}</div>
          </div>
        )
      },
      position: { x: 50 + (idx % 2) * 200, y: 50 + Math.floor(idx / 2) * 100 },
      style: customNodeStyle,
    }));
    setNodes(flowNodes);
    setEdges([]);
  };

  const onConnect = useCallback(
    (params: Connection | Edge) => setEdges((eds) => addEdge({ 
      ...params, 
      animated: true, 
      style: { stroke: 'hsl(var(--color-primary))', strokeWidth: 2 },
      label: t('formLogicDesigner.triggerLink')
    }, eds)),
    [setEdges, t]
  );

  const handleProcess = async () => {
    if (!file) return;

    setStatus('processing');
    setProgress(20);

    // Convert connections (Edges) back into FormLogicRule arrays
    const rules: FormLogicRule[] = edges.map(edge => {
      // Find source field type
      const srcField = detectedFields.find(f => f.name === edge.source);
      const isCheckbox = srcField?.type === 'CheckBox';

      return {
        source: edge.source,
        trigger: 'change',
        // Auto infer condition/action based on checkbox state
        condition: isCheckbox ? 'checked' : 'equals',
        value: isCheckbox ? 'Yes' : 'Enable',
        target: edge.target,
        action: 'enable',
      };
    });

    try {
      const output = await injectFormLogic(
        file,
        { rules },
        (p) => setProgress(p)
      );

      if (output.success && output.result) {
        setResult(output.result as Blob);
        setStatus('complete');
      } else {
        setError(output.error?.message || 'Failed to inject logic rules.');
        setStatus('error');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred.');
      setStatus('error');
    }
  };

  const handleReset = () => {
    setFile(null);
    setResult(null);
    setError(null);
    setStatus('idle');
    setNodes([]);
    setEdges([]);
    setDetectedFields([]);
  };

  return (
    <Card className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <div className="p-3 rounded-lg bg-[hsl(var(--color-muted))] text-[hsl(var(--color-muted-foreground))]">
          <Workflow className="w-6 h-6" />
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
              <Workflow className="w-4 h-4 shrink-0 text-[hsl(var(--color-muted-foreground))]" />
              <span className="text-sm font-medium truncate max-w-md">{file.name}</span>
              <span className="text-xs font-mono text-[hsl(var(--color-muted-foreground))] shrink-0">
                {t('formLogicDesigner.fieldsReady', { count: detectedFields.length })}
              </span>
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
 
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Control Panel / Instructions */}
            <div className="lg:col-span-1 space-y-6">
              <div className="space-y-3 p-4 rounded-xl bg-[hsl(var(--color-muted))] border border-[hsl(var(--color-border))]">
                <h3 className="text-xs font-medium text-[hsl(var(--color-foreground))] flex items-center gap-2">
                  <Settings2 className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                  {t('formLogicDesigner.logicIntroTitle')}
                </h3>
                <ul className="text-[10px] text-[hsl(var(--color-muted-foreground))] space-y-2 list-disc pl-4 leading-relaxed">
                  <li>{t('formLogicDesigner.logicIntro1')}</li>
                  <li>{t('formLogicDesigner.logicIntro2')}</li>
                  <li>{t('formLogicDesigner.logicIntro3')}</li>
                  <li>{t('formLogicDesigner.logicIntro4')}</li>
                </ul>
              </div>

              {status === 'idle' && (
                <Button
                  onClick={handleProcess}
                  className="w-full font-medium flex items-center justify-center gap-2"
                >
                  <FileCheck className="w-4 h-4" />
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
                    filename={file.name.replace(/\.pdf$/i, '_smart.pdf')}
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

            {/* React Flow editor canvas */}
            <div className="lg:col-span-3 h-[400px] border border-[hsl(var(--color-border))] rounded-xl overflow-hidden relative bg-[hsl(var(--color-muted))]">
              <div className="absolute top-3 left-3 bg-[hsl(var(--color-card))] border border-[hsl(var(--color-border))] text-[10px] text-[hsl(var(--color-muted-foreground))] px-3 py-1 rounded z-15 font-mono">
                {tTools('canvasTitle')}
              </div>
              <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                fitView
              >
                <Controls />
                <MiniMap 
                  nodeStrokeColor={() => '#71717a'}
                  nodeColor={() => '#a1a1aa'}
                  maskColor="rgba(113, 113, 122, 0.25)"
                  style={{ background: 'hsl(var(--color-card))' }}
                />
                <Background color="#a1a1aa" gap={16} size={1} />
              </ReactFlow>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

export default FormLogicDesignerTool;

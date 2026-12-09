'use client';

import React, { useState, useCallback, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Undo2,
  Redo2,
  RotateCcw,
  Download,
  Printer,
  X,
  LayoutGrid,
  CheckCircle2,
  AlertCircle,
  FileText,
  Upload,
  ChevronDown,
  History,
  FileType,
  Image as ImageIcon,
  Clock,
  Loader2,
  Plus,
  Files,
} from 'lucide-react';
import JSZip from 'jszip';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { BrandMark } from '@/components/layout/BrandMark';
import { StudioLeftRail } from './StudioLeftRail';
import { StudioToolDrawer } from './StudioToolDrawer';
import { StudioDirectEditor } from './StudioDirectEditor';
import {
  executeStudioOperation,
  executeStudioExport,
  type StudioToolId,
  STUDIO_TOOLS,
  findStudioToolConfig,
  addStudioRecentTool,
} from './studio-processors';
import { saveBlobFile, isTauri, getSystemPrinters, printPdfFile } from '@/lib/tauri-bridge';
import { withBasePath } from '@/lib/utils/path';
import { getToolContent, type Locale } from '@/config/tool-content';

interface PDFStudioProps {
  locale?: string;
  className?: string;
  initialFile?: File | null;
}

interface HistoryItem {
  blob: Blob;
  name: string;
  action: string;
}

export interface StudioDocument {
  id: string;
  name: string;
  file: File;
  currentBlob: Blob;
  historyStack: HistoryItem[];
  redoStack: HistoryItem[];
}

function checkIsMac(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    Boolean(
      (navigator.platform && navigator.platform.toUpperCase().indexOf('MAC') >= 0) ||
        (navigator.userAgent && navigator.userAgent.toUpperCase().indexOf('MAC') >= 0)
    )
  );
}

export const PDFStudio: React.FC<PDFStudioProps> = ({
  locale = 'en',
  className = '',
  initialFile = null,
}) => {
  const router = useRouter();
  const validLocale = (locale as string) || 'en';
  const isZh = validLocale.toLowerCase().startsWith('zh');
  const isMac = checkIsMac();

  const closeDocTooltip = isTauri()
    ? isMac
      ? isZh
        ? '关闭文档 (Cmd+W)'
        : 'Close document (Cmd+W)'
      : isZh
        ? '关闭文档 (Ctrl+F4 / Ctrl+W)'
        : 'Close document (Ctrl+F4 or Ctrl+W)'
    : isZh
      ? '关闭文档 (Ctrl+F4)'
      : 'Close document (Ctrl+F4)';

  // Multi-document states
  const [documents, setDocuments] = useState<StudioDocument[]>(() => {
    if (initialFile) {
      return [
        {
          id: 'doc-init',
          name: initialFile.name,
          file: initialFile,
          currentBlob: initialFile,
          historyStack: [],
          redoStack: [],
        },
      ];
    }
    return [];
  });
  const [activeDocId, setActiveDocId] = useState<string | null>(() => {
    return initialFile ? 'doc-init' : null;
  });

  const activeDoc = useMemo(() => {
    return documents.find((d) => d.id === activeDocId) || documents[0] || null;
  }, [documents, activeDocId]);

  const file = activeDoc ? activeDoc.file : null;
  const currentBlob = activeDoc ? activeDoc.currentBlob : null;
  const historyStack = activeDoc ? activeDoc.historyStack : [];
  const redoStack = activeDoc ? activeDoc.redoStack : [];

  const availableDocuments = useMemo(() => {
    if (!activeDoc) return [];
    return documents.filter((d) => d.id !== activeDoc.id);
  }, [documents, activeDoc]);

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);

  // Studio UI states
  const [activeToolId, setActiveToolId] = useState<StudioToolId | null>(null);
  const [editSession, setEditSession] = useState<{ id: string; name: string; blob: Blob } | null>(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isApplying, setIsApplying] = useState<boolean>(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState<boolean>(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState<boolean>(false);

  // Feedback notifications
  const [notification, setNotification] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const multiFileInputRef = useRef<HTMLInputElement>(null);
  const tabStripRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const iframeCleanupRef = useRef<(() => void) | null>(null);
  const handleKeyDownRef = useRef<((e: KeyboardEvent) => void) | null>(null);
  const handleAddFilesRef = useRef<((files: FileList | File[]) => void) | null>(null);

  // Synchronized state refs for stable event listeners
  const documentsRef = useRef(documents);
  const activeDocIdRef = useRef(activeDocId);
  const isApplyingRef = useRef(isApplying);
  const handleCloseDocumentRef = useRef<((docId: string, e?: React.MouseEvent) => void) | null>(null);

  // Keep refs synchronized via layout effect (no mutations during render, synchronous before events)
  useLayoutEffect(() => {
    documentsRef.current = documents;
    activeDocIdRef.current = activeDocId;
    isApplyingRef.current = isApplying;
  }, [documents, activeDocId, isApplying]);

  // Restore sidebar collapse state
  useEffect(() => {
    try {
      const saved = localStorage.getItem('pdfcraft_studio_sidebar_collapsed');
      if (saved !== null) {
        setIsSidebarCollapsed(saved === 'true');
      }
    } catch {}
  }, []);

  const toggleSidebarCollapse = useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('pdfcraft_studio_sidebar_collapsed', String(next));
      } catch {}
      return next;
    });
  }, []);

  // Let a vertical mouse wheel scroll the horizontal tab strip (trackpads already scroll it sideways)
  const hasDocuments = documents.length > 0;
  useEffect(() => {
    const strip = tabStripRef.current;
    if (!strip) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      if (strip.scrollWidth <= strip.clientWidth) return;
      // deltaMode 1 = lines (Firefox mouse wheels), 2 = pages
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? strip.clientWidth : 1;
      e.preventDefault();
      strip.scrollLeft += e.deltaY * unit;
    };

    strip.addEventListener('wheel', handleWheel, { passive: false });
    return () => strip.removeEventListener('wheel', handleWheel);
  }, [hasDocuments]);

  // Keep the active tab visible when it changes (keyboard cycling, opening or closing documents)
  const activeDocIdForStrip = activeDoc?.id;
  useEffect(() => {
    const strip = tabStripRef.current;
    if (!strip || !activeDocIdForStrip) return;
    const tab = Array.from(strip.children).find(
      (el) => (el as HTMLElement).dataset.docId === activeDocIdForStrip
    );
    if (!tab) return;

    const stripRect = strip.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    if (tabRect.left < stripRect.left) {
      strip.scrollLeft -= stripRect.left - tabRect.left;
    } else if (tabRect.right > stripRect.right) {
      strip.scrollLeft += tabRect.right - stripRect.right;
    }
  }, [activeDocIdForStrip]);

  // Update object URL when currentBlob changes
  useEffect(() => {
    if (!currentBlob) {
      if (pdfUrl) {
        URL.revokeObjectURL(pdfUrl);
        setPdfUrl(null);
      }
      return;
    }

    const newUrl = URL.createObjectURL(currentBlob);
    setPdfUrl(newUrl);

    return () => {
      URL.revokeObjectURL(newUrl);
    };
  }, [currentBlob]);

  // Show auto-dismiss notifications
  const notify = useCallback((type: 'success' | 'error', message: string) => {
    setNotification({ type, message });
    setTimeout(() => {
      setNotification((curr) => (curr?.message === message ? null : curr));
    }, 3000);
  }, []);

  // Handle loading multiple files (or single file)
  const handleAddFiles = useCallback(
    (incomingFiles: FileList | File[]) => {
      const validPdfs = Array.from(incomingFiles).filter(
        (f) => f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf'
      );

      if (validPdfs.length === 0) {
        notify('error', isZh ? '请选择有效的 PDF 文件' : 'Please select a valid PDF file');
        return;
      }

      const newDocs: StudioDocument[] = validPdfs.map((f, idx) => ({
        id: `doc_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 7)}`,
        name: f.name,
        file: f,
        currentBlob: f,
        historyStack: [],
        redoStack: [],
      }));

      documentsRef.current = [...documentsRef.current, ...newDocs];
      activeDocIdRef.current = newDocs[0].id;
      setDocuments((prev) => [...prev, ...newDocs]);
      setActiveDocId(newDocs[0].id);
      setActiveToolId(null);
      notify(
        'success',
        isZh
          ? `已成功载入 ${newDocs.length} 个 PDF 文档`
          : `Successfully loaded ${newDocs.length} PDF document(s)`
      );
    },
    [notify, isZh]
  );

  const handleLoadFile = useCallback(
    (selectedFile: File) => {
      handleAddFiles([selectedFile]);
    },
    [handleAddFiles]
  );

  const handleSelectDocument = useCallback((docId: string) => {
    activeDocIdRef.current = docId;
    setActiveDocId(docId);
    setActiveToolId(null);
  }, []);

  // Sequentially cycle through open document tabs (wraps circularly, dismisses tool drawer)
  const cycleDocumentTab = useCallback(
    (direction: 'forward' | 'backward') => {
      if (isApplyingRef.current) return;
      const docs = documentsRef.current;
      if (docs.length <= 1) return;

      const currentId = activeDocIdRef.current;
      const currentIndex = docs.findIndex((d) => d.id === currentId);
      const validIndex = currentIndex === -1 ? 0 : currentIndex;

      const nextIndex =
        direction === 'forward'
          ? (validIndex + 1) % docs.length
          : (validIndex - 1 + docs.length) % docs.length;

      const nextDoc = docs[nextIndex];
      if (nextDoc) {
        activeDocIdRef.current = nextDoc.id;
        handleSelectDocument(nextDoc.id);
      }
    },
    [handleSelectDocument]
  );

  const handleCloseDocument = useCallback(
    (docId: string, e?: React.MouseEvent) => {
      if (e) e.stopPropagation();
      if (isApplyingRef.current) return;

      const currentDocs = documentsRef.current;
      const targetDoc = currentDocs.find((d) => d.id === docId);
      if (!targetDoc) return;

      if (targetDoc.historyStack.length > 0) {
        if (
          !window.confirm(
            isZh
              ? `文档「${targetDoc.name}」包含未保存的修改，确定要关闭吗？`
              : `Document "${targetDoc.name}" contains unsaved changes. Are you sure you want to close it?`
          )
        ) {
          return;
        }
      }

      const closedIdx = currentDocs.findIndex((d) => d.id === docId);
      const remaining = currentDocs.filter((d) => d.id !== docId);

      if (activeDocIdRef.current === docId) {
        const next = remaining.length > 0 ? remaining[Math.min(closedIdx, remaining.length - 1)] : null;
        const nextDocId = next ? next.id : null;
        activeDocIdRef.current = nextDocId;
        setActiveDocId(nextDocId);
        setActiveToolId(null);
      }

      documentsRef.current = remaining;
      setDocuments(remaining);
    },
    [isZh]
  );

  useLayoutEffect(() => {
    handleCloseDocumentRef.current = handleCloseDocument;
  }, [handleCloseDocument]);

  useLayoutEffect(() => {
    handleAddFilesRef.current = handleAddFiles;
  }, [handleAddFiles]);

  // Handle Drag & Drop anywhere in the Studio window
  const handleDragOver = useCallback((e: React.DragEvent) => {
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleAddFiles(e.dataTransfer.files);
      }
    },
    [handleAddFiles]
  );

  const selectTool = useCallback((toolId: StudioToolId | null) => {
    if (toolId === 'edit-pdf' && activeDoc) {
      setActiveToolId(null);
      setEditSession({ id: activeDoc.id, name: activeDoc.name, blob: activeDoc.currentBlob });
    } else {
      setActiveToolId(toolId);
    }
  }, [activeDoc]);

  const closeDirectEditor = useCallback(() => setEditSession(null), []);
  const saveDirectEditor = useCallback((blob: Blob | null) => {
    if (blob && editSession) {
      setDocuments((docs) => docs.map((doc) => doc.id === editSession.id ? {
        ...doc,
        currentBlob: blob,
        historyStack: [...doc.historyStack, { blob: doc.currentBlob, name: doc.name, action: 'Edit PDF' }],
        redoStack: [],
      } : doc));
      addStudioRecentTool('edit-pdf');
      notify('success', isZh ? 'PDF 编辑已应用' : 'PDF edits applied to Studio');
    }
    setEditSession(null);
  }, [editSession, isZh, notify]);

  // Apply a tool operation in-place on current active document
  const handleApplyTool = useCallback(
    async (toolId: StudioToolId, options: Record<string, any> = {}) => {
      if (!currentBlob || !file || !activeDoc) return;

      setIsApplying(true);
      try {
        const tempFile = new File([currentBlob], file.name, { type: 'application/pdf' });
        const newBlob = await executeStudioOperation(tempFile, toolId, options);

        const toolConfig = findStudioToolConfig(toolId);
        const localizedContent = getToolContent(validLocale as Locale, toolId);
        const toolName = localizedContent?.title || toolConfig?.name || toolId;

        // Push current state to active document undo history
        setDocuments((prevDocs) =>
          prevDocs.map((doc) => {
            if (doc.id === activeDoc.id) {
              return {
                ...doc,
                currentBlob: newBlob,
                historyStack: [
                  ...doc.historyStack,
                  { blob: doc.currentBlob, name: doc.name, action: toolName },
                ],
                redoStack: [],
              };
            }
            return doc;
          })
        );

        setActiveToolId(null); // Close drawer
        addStudioRecentTool(toolId);
        notify(
          'success',
          isZh
            ? `已就地应用「${toolName}」，可在左侧继续选择下一项操作`
            : `Applied "${toolName}" in-place. Select another action on the left`
        );
      } catch (err: any) {
        notify(
          'error',
          err?.message || (isZh ? '操作应用失败，请检查参数' : 'Failed to apply operation. Please check options')
        );
      } finally {
        setIsApplying(false);
      }
    },
    [currentBlob, file, activeDoc, notify, validLocale, isZh]
  );

  // Handle export/convert operation without altering central PDF viewer
  const handleExportTool = useCallback(
    async (toolId: StudioToolId, options: Record<string, any> = {}) => {
      if (!currentBlob || !file) return;

      setIsApplying(true);
      try {
        const tempFile = new File([currentBlob], file.name, { type: 'application/pdf' });
        const { blob, filename } = await executeStudioExport(tempFile, toolId, options);

        await saveBlobFile(blob, filename);
        setActiveToolId(null);
        addStudioRecentTool(toolId);
        notify(
          'success',
          isZh
            ? `转换导出完成，已触发下载「${filename}」`
            : `Export completed, downloading "${filename}"`
        );
      } catch (err: any) {
        notify('error', err?.message || (isZh ? '导出转换失败' : 'Export conversion failed'));
      } finally {
        setIsApplying(false);
      }
    },
    [currentBlob, file, notify, isZh]
  );

  // Undo last operation on active document
  const handleUndo = useCallback(() => {
    if (!activeDoc || activeDoc.historyStack.length === 0) return;

    const previousItem = activeDoc.historyStack[activeDoc.historyStack.length - 1];
    const newHistory = activeDoc.historyStack.slice(0, -1);

    setDocuments((prev) =>
      prev.map((doc) => {
        if (doc.id === activeDoc.id) {
          return {
            ...doc,
            currentBlob: previousItem.blob,
            historyStack: newHistory,
            redoStack: [
              ...doc.redoStack,
              { blob: doc.currentBlob, name: doc.name, action: previousItem.action },
            ],
          };
        }
        return doc;
      })
    );
    notify('success', isZh ? `已撤销「${previousItem.action}」` : `Undone "${previousItem.action}"`);
  }, [activeDoc, notify, isZh]);

  // Redo operation on active document
  const handleRedo = useCallback(() => {
    if (!activeDoc || activeDoc.redoStack.length === 0) return;

    const nextItem = activeDoc.redoStack[activeDoc.redoStack.length - 1];
    const newRedo = activeDoc.redoStack.slice(0, -1);

    setDocuments((prev) =>
      prev.map((doc) => {
        if (doc.id === activeDoc.id) {
          return {
            ...doc,
            currentBlob: nextItem.blob,
            historyStack: [
              ...doc.historyStack,
              { blob: doc.currentBlob, name: doc.name, action: nextItem.action },
            ],
            redoStack: newRedo,
          };
        }
        return doc;
      })
    );
    notify('success', isZh ? `已重做「${nextItem.action}」` : `Redone "${nextItem.action}"`);
  }, [activeDoc, notify, isZh]);

  // Revert all changes on active document back to initial version
  const handleRevert = useCallback(() => {
    if (!activeDoc || activeDoc.historyStack.length === 0) return;
    if (
      window.confirm(
        isZh
          ? `确定要放弃文档「${activeDoc.name}」的所有更改，还原到最初上传的版本吗？`
          : `Discard all changes to "${activeDoc.name}" and revert to the original version?`
      )
    ) {
      setDocuments((prev) =>
        prev.map((doc) => {
          if (doc.id === activeDoc.id) {
            return {
              ...doc,
              currentBlob: doc.file,
              historyStack: [],
              redoStack: [],
            };
          }
          return doc;
        })
      );
      setActiveToolId(null);
      setIsHistoryOpen(false);
      notify(
        'success',
        isZh ? `已还原「${activeDoc.name}」至最初版本` : `Reverted "${activeDoc.name}" to original version`
      );
    }
  }, [activeDoc, notify, isZh]);

  // Batch Export all opened documents as a single ZIP archive
  const handleExportAllZip = useCallback(async () => {
    if (documents.length === 0) return;
    setIsApplying(true);
    try {
      const zip = new JSZip();
      for (let i = 0; i < documents.length; i++) {
        const doc = documents[i];
        const cleanName = doc.name.replace(/\.pdf$/i, '');
        const filename = `${cleanName}_crafted.pdf`;
        zip.file(filename, doc.currentBlob);
      }
      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const zipName = `pdfcraft_studio_batch_${Date.now()}.zip`;
      await saveBlobFile(zipBlob, zipName);
      notify(
        'success',
        isZh
          ? `成功打包并导出全部 ${documents.length} 个文档`
          : `Packaged and exported all ${documents.length} documents`
      );
    } catch (err: any) {
      notify('error', err?.message || (isZh ? '打包导出失败' : 'Failed to package export'));
    } finally {
      setIsApplying(false);
      setIsExportMenuOpen(false);
    }
  }, [documents, notify, isZh]);

  // Export / Save final document
  const handleExport = useCallback(async () => {
    if (!currentBlob || !file) return;

    try {
      const fileName = file.name.replace(/\.pdf$/i, '_crafted.pdf');
      const isDownloaded = await saveBlobFile(currentBlob, fileName);
      if (isDownloaded) {
        notify(
          'success',
          isZh ? `文档已保存并导出「${fileName}」` : `Document saved and exported as "${fileName}"`
        );
      }
    } catch (err: any) {
      notify('error', err?.message || (isZh ? '保存导出失败' : 'Failed to save and export document'));
    }
  }, [currentBlob, file, notify, isZh]);

  // Print current in-memory document
  const handlePrint = useCallback(async () => {
    if (!currentBlob) return;

    try {
      if (isTauri()) {
        const printers = await getSystemPrinters();
        if (printers.length > 0) {
          await printPdfFile(currentBlob, printers[0].name);
          notify('success', isZh ? '已发送打印任务' : 'Print job sent');
          return;
        }
      }

      // Web fallback: trigger iframe print
      if (iframeRef.current?.contentWindow) {
        iframeRef.current.contentWindow.print();
      } else {
        window.print();
      }
    } catch (err: any) {
      notify('error', err?.message || (isZh ? '打印触发失败' : 'Failed to trigger print'));
    }
  }, [currentBlob, notify, isZh]);

  // Keyboard shortcuts (Ctrl+Z, Ctrl+Y, Ctrl+S, Ctrl+P, Escape, /, and tab cycling shortcuts)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isMac = checkIsMac();
      const modKey = isMac ? e.metaKey : e.ctrlKey;

      const isStandalone =
        typeof window !== 'undefined' &&
        Boolean(
          window.matchMedia?.('(display-mode: standalone)').matches ||
            (window.navigator as any)?.standalone
        );
      const isDesktopOrStandalone = isTauri() || isStandalone;

      // Document Tab Cycling Shortcuts
      const isForwardTabShortcut =
        (isDesktopOrStandalone && e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey && e.key === 'Tab') ||
        (e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey && (e.key === 'PageDown' || e.code === 'PageDown')) ||
        (e.altKey && !e.ctrlKey && !e.metaKey && e.key === ']') ||
        (isMac && e.metaKey && e.shiftKey && !e.ctrlKey && !e.altKey && (e.key === ']' || e.key === '}' || e.code === 'BracketRight'));

      const isBackwardTabShortcut =
        (isDesktopOrStandalone && e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey && e.key === 'Tab') ||
        (e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey && (e.key === 'PageUp' || e.code === 'PageUp')) ||
        (e.altKey && !e.ctrlKey && !e.metaKey && e.key === '[') ||
        (isMac && e.metaKey && e.shiftKey && !e.ctrlKey && !e.altKey && (e.key === '[' || e.key === '{' || e.code === 'BracketLeft'));

      // Document Tab Closing Shortcuts
      const isF4Close =
        (e.ctrlKey || (isMac && e.metaKey)) && !e.altKey && !e.shiftKey && (e.key === 'F4' || e.code === 'F4');

      const isTauriWClose =
        isTauri() &&
        modKey &&
        !e.altKey &&
        !e.shiftKey &&
        !(isMac ? e.ctrlKey : e.metaKey) &&
        (e.key.toLowerCase() === 'w' || e.code === 'KeyW');

      const isTabCloseShortcut = isF4Close || isTauriWClose;

      if (isForwardTabShortcut) {
        e.preventDefault();
        e.stopPropagation();
        cycleDocumentTab('forward');
        return;
      }

      if (isBackwardTabShortcut) {
        e.preventDefault();
        e.stopPropagation();
        cycleDocumentTab('backward');
        return;
      }

      if (isTabCloseShortcut) {
        e.preventDefault();
        e.stopPropagation();
        if (isApplyingRef.current) return;
        const currentDocId = activeDocIdRef.current;
        if (currentDocId && handleCloseDocumentRef.current) {
          handleCloseDocumentRef.current(currentDocId);
        }
        return;
      }

      if (modKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if (modKey && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (modKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleExport();
      } else if (modKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        handlePrint();
      } else if (e.key === 'Escape') {
        setActiveToolId(null);
        setIsHistoryOpen(false);
        setIsExportMenuOpen(false);
      } else if (
        (modKey && e.key.toLowerCase() === 'k') ||
        (e.key === '/' &&
          document.activeElement?.tagName !== 'INPUT' &&
          document.activeElement?.tagName !== 'TEXTAREA' &&
          (e.target as HTMLElement)?.tagName !== 'INPUT' &&
          (e.target as HTMLElement)?.tagName !== 'TEXTAREA')
      ) {
        e.preventDefault();
        const searchInput = document.querySelector<HTMLInputElement>('input[data-testid="studio-tool-search"]');
        searchInput?.focus();
        searchInput?.select();
      }
    };

    handleKeyDownRef.current = handleKeyDown;
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (handleKeyDownRef.current === handleKeyDown) {
        handleKeyDownRef.current = null;
      }
    };
  }, [handleUndo, handleRedo, handleExport, handlePrint, cycleDocumentTab]);

  // PDF Viewer Iframe Keystroke Relay Bridge
  const attachIframeListener = useCallback(() => {
    // Clean up any previously attached listener first
    if (iframeCleanupRef.current) {
      iframeCleanupRef.current();
      iframeCleanupRef.current = null;
    }

    const iframeWin = iframeRef.current?.contentWindow;
    if (!iframeWin) return;

    const handleIframeKeyDown = (e: KeyboardEvent) => {
      handleKeyDownRef.current?.(e);
    };

    // Route PDF drops on the viewer to Studio so they open as a new tab instead of
    // replacing the viewer's document behind Studio's back. Non-PDF drops (e.g. images
    // for the viewer's signature dialog) are left to the viewer.
    const hasPdfItem = (dt: DataTransfer | null) =>
      !!dt && Array.from(dt.items || []).some((item) => item.kind === 'file' && item.type === 'application/pdf');

    const handleIframeDragOver = (e: DragEvent) => {
      if (!hasPdfItem(e.dataTransfer)) return;
      e.preventDefault();
      e.stopPropagation();
    };

    const handleIframeDrop = (e: DragEvent) => {
      const files = Array.from(e.dataTransfer?.files || []);
      const hasPdf = files.some(
        (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
      );
      if (!hasPdf) return;
      e.preventDefault();
      e.stopPropagation();
      handleAddFilesRef.current?.(files);
    };

    try {
      iframeWin.addEventListener('keydown', handleIframeKeyDown);
      iframeWin.addEventListener('dragover', handleIframeDragOver, true);
      iframeWin.addEventListener('drop', handleIframeDrop, true);
      iframeCleanupRef.current = () => {
        try {
          iframeWin.removeEventListener('keydown', handleIframeKeyDown);
          iframeWin.removeEventListener('dragover', handleIframeDragOver, true);
          iframeWin.removeEventListener('drop', handleIframeDrop, true);
        } catch {}
      };
    } catch {}
  }, []);

  // Sync iframe listener when active document or pdfUrl changes, and clean up on unmount
  useEffect(() => {
    attachIframeListener();
    return () => {
      if (iframeCleanupRef.current) {
        iframeCleanupRef.current();
        iframeCleanupRef.current = null;
      }
    };
  }, [activeDocId, pdfUrl, attachIframeListener]);

  return (
    <div
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className={`h-screen flex flex-col bg-[hsl(var(--color-background))] select-none ${className}`.trim()}
    >
      {editSession && <StudioDirectEditor file={editSession.blob} name={editSession.name} locale={validLocale} onSave={saveDirectEditor} onClose={closeDirectEditor} />}
      {/* Studio Header (Compact Toolbar - 52px) */}
      <header className="h-[52px] flex-shrink-0 border-b border-[hsl(var(--color-border))] bg-[hsl(var(--color-card))] px-4 flex items-center justify-between z-30 relative">
        {/* Left: Brand & File Info */}
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={`/${locale}`}
            className="flex items-center gap-2 hover:opacity-80 transition-opacity shrink-0"
            title={isZh ? '返回首页' : 'Home'}
          >
            <BrandMark className="h-7 w-7" />
            <span className="font-medium text-sm hidden sm:inline text-[hsl(var(--color-foreground))]">
              PDFCraft <span className="text-[hsl(var(--color-muted-foreground))] font-normal">Studio</span>
            </span>
          </Link>

          {file && (
            <>
              <span className="text-[hsl(var(--color-border))] shrink-0">|</span>
              <div className="flex items-center gap-2">
                {/* History Badge button */}
                <button
                  type="button"
                  onClick={() => setIsHistoryOpen((prev) => !prev)}
                  className={`h-7 px-2 rounded-lg text-xs font-mono tabular-nums flex-shrink-0 flex items-center gap-1.5 transition-colors hover:bg-[hsl(var(--color-muted))] ${
                    historyStack.length > 0
                      ? 'text-[hsl(var(--color-foreground))]'
                      : 'text-[hsl(var(--color-muted-foreground))]'
                  }`}
                  title={isZh ? '查看操作历史记录' : 'View action history'}
                >
                  <History className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                  <span>+{historyStack.length} {isZh ? '操作' : 'action(s)'}</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* Center: Undo / Redo & Revert Controls */}
        {file && (
          <div className="flex items-center gap-1 bg-[hsl(var(--color-muted))] p-1 rounded-xl border border-[hsl(var(--color-border))]">
            <button
              onClick={handleUndo}
              disabled={historyStack.length === 0}
              className="p-1.5 rounded-lg text-[hsl(var(--color-foreground))] hover:bg-[hsl(var(--color-background))] disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
              title={isZh ? '撤销 (Ctrl+Z)' : 'Undo (Ctrl+Z)'}
              aria-label="Undo"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              className="p-1.5 rounded-lg text-[hsl(var(--color-foreground))] hover:bg-[hsl(var(--color-background))] disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
              title={isZh ? '重做 (Ctrl+Y)' : 'Redo (Ctrl+Y)'}
              aria-label="Redo"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            {historyStack.length > 0 && (
              <>
                <div className="w-px h-4 bg-[hsl(var(--color-border))] mx-1" />
                <button
                  onClick={handleRevert}
                  className="h-7 px-2 text-xs font-medium text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-destructive))] rounded-lg hover:bg-[hsl(var(--color-background))] transition-colors flex items-center gap-1"
                  title={isZh ? '恢复至初始未编辑版本' : 'Revert to initial version'}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span className="hidden md:inline">{isZh ? '还原初始' : 'Revert'}</span>
                </button>
              </>
            )}
          </div>
        )}

        {/* Right: Actions & Mode Switch */}
        <div className="flex items-center gap-2 shrink-0">
          {file ? (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={handlePrint}
                title={isZh ? '打印文档 (Ctrl+P)' : 'Print Document (Ctrl+P)'}
                className="h-8 px-2.5 text-xs gap-1.5"
              >
                <Printer className="w-4 h-4" />
                <span className="hidden sm:inline">{isZh ? '打印' : 'Print'}</span>
              </Button>

              {/* Split Export Button */}
              <div className="relative inline-flex items-center rounded-lg">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleExport}
                  title={isZh ? '导出并保存最终 PDF (Ctrl+S)' : 'Save & Export Final PDF (Ctrl+S)'}
                  className="h-8 px-3 text-xs gap-1.5 rounded-r-none border-r border-[hsl(var(--color-primary-foreground)/0.2)]"
                >
                  <Download className="w-4 h-4" />
                  <span>{isZh ? '保存导出' : 'Save & Export'}</span>
                </Button>
                <button
                  type="button"
                  onClick={() => setIsExportMenuOpen((prev) => !prev)}
                  className="h-8 px-1.5 rounded-r-lg bg-[hsl(var(--color-primary))] text-[hsl(var(--color-primary-foreground))] hover:bg-[hsl(var(--color-primary-hover))] transition-colors flex items-center justify-center border-l border-[hsl(var(--color-primary-foreground)/0.2)]"
                  title={isZh ? '更多导出格式' : 'More export formats'}
                  aria-label="More export formats"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>

                {/* Export Dropdown Popover */}
                {isExportMenuOpen && (
                  <div className="absolute right-0 top-10 w-56 bg-[hsl(var(--color-card))] border border-[hsl(var(--color-border))] rounded-xl shadow-lg p-1 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <button
                      onClick={() => {
                        setIsExportMenuOpen(false);
                        handleExport();
                      }}
                      className="w-full h-8 flex items-center gap-2 px-2 text-xs text-left rounded-lg hover:bg-[hsl(var(--color-muted))] text-[hsl(var(--color-foreground))] transition-colors"
                    >
                      <Download className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                      <span>{isZh ? '保存修改后 PDF (Ctrl+S)' : 'Save Edited PDF (Ctrl+S)'}</span>
                    </button>
                    <button
                      onClick={() => {
                        setIsExportMenuOpen(false);
                        handleExportTool('pdf-to-docx', {});
                      }}
                      className="w-full h-8 flex items-center gap-2 px-2 text-xs text-left rounded-lg hover:bg-[hsl(var(--color-muted))] text-[hsl(var(--color-foreground))] transition-colors"
                    >
                      <FileType className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                      <span>{isZh ? '导出为 Word (.docx)' : 'Export as Word (.docx)'}</span>
                    </button>
                    <button
                      onClick={() => {
                        setIsExportMenuOpen(false);
                        handleExportTool('pdf-to-image', { quality: 90 });
                      }}
                      className="w-full h-8 flex items-center gap-2 px-2 text-xs text-left rounded-lg hover:bg-[hsl(var(--color-muted))] text-[hsl(var(--color-foreground))] transition-colors"
                    >
                      <ImageIcon className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                      <span>{isZh ? '导出为图片包 (.zip)' : 'Export as Images (.zip)'}</span>
                    </button>
                    {documents.length > 1 && (
                      <>
                        <div className="my-1 border-t border-[hsl(var(--color-border)/0.5)]" />
                        <button
                          onClick={handleExportAllZip}
                          className="w-full h-8 flex items-center gap-2 px-2 text-xs text-left rounded-lg hover:bg-[hsl(var(--color-muted))] text-[hsl(var(--color-foreground))] transition-colors"
                        >
                          <Download className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                          <span>
                            {isZh
                              ? `打包导出全部文档 (${documents.length}篇 .zip)`
                              : `Export All Documents (${documents.length} files .zip)`}
                          </span>
                        </button>
                      </>
                    )}
                    <div className="my-1 border-t border-[hsl(var(--color-border)/0.5)]" />
                    <button
                      onClick={() => {
                        setIsExportMenuOpen(false);
                        handlePrint();
                      }}
                      className="w-full h-8 flex items-center gap-2 px-2 text-xs text-left rounded-lg hover:bg-[hsl(var(--color-muted))] text-[hsl(var(--color-foreground))] transition-colors"
                    >
                      <Printer className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                      <span>{isZh ? '原生打印 (Ctrl+P)' : 'Native Print (Ctrl+P)'}</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                onClick={() => {
                  if (activeDoc) {
                    handleCloseDocument(activeDoc.id);
                  }
                }}
                className="p-1.5 rounded-lg text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))] hover:bg-[hsl(var(--color-muted))] transition-colors ml-1"
                title={closeDocTooltip}
                aria-label="Close file"
              >
                <X className="w-4 h-4" />
              </button>
            </>
          ) : (
            <Link
              href={`/${locale}`}
              className="h-8 flex items-center gap-1.5 px-3 rounded-lg border border-[hsl(var(--color-border))] text-xs font-medium text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))] hover:bg-[hsl(var(--color-muted))] transition-colors"
              title={isZh ? '切换到经典工具网格模式' : 'Classic Tool Grid View'}
            >
              <LayoutGrid className="w-4 h-4" />
              <span>{isZh ? '经典网格视图' : 'Tool grid'}</span>
            </Link>
          )}
        </div>

        {/* History Timeline Popover */}
        {isHistoryOpen && file && (
          <div className="absolute top-14 left-1/2 -translate-x-1/2 w-80 bg-[hsl(var(--color-card))] border border-[hsl(var(--color-border))] rounded-xl shadow-lg p-3 z-50 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-[hsl(var(--color-border))]">
              <div className="flex items-center gap-2 text-xs font-medium text-[hsl(var(--color-foreground))]">
                <History className="w-4 h-4 text-[hsl(var(--color-muted-foreground))]" />
                <span>{isZh ? '操作历史时间线' : 'Operation Timeline'}</span>
              </div>
              <button
                onClick={() => setIsHistoryOpen(false)}
                className="p-1 rounded-md text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))] hover:bg-[hsl(var(--color-muted))] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1 max-h-64 overflow-y-auto">
              <div className="flex items-center justify-between h-8 px-2 rounded-lg text-xs">
                <div className="flex items-center gap-2 truncate">
                  <FileText className="w-4 h-4 text-[hsl(var(--color-muted-foreground))] shrink-0" />
                  <span className="truncate font-medium">{file.name} ({isZh ? '初始' : 'Original'})</span>
                </div>
                {historyStack.length > 0 && (
                  <button
                    onClick={handleRevert}
                    className="text-xs text-[hsl(var(--color-primary))] font-medium hover:underline"
                  >
                    {isZh ? '还原' : 'Revert'}
                  </button>
                )}
              </div>
              {historyStack.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between h-8 px-2 rounded-lg text-xs bg-[hsl(var(--color-muted))]"
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className="w-4 text-right text-xs font-mono tabular-nums text-[hsl(var(--color-muted-foreground))] shrink-0">
                      {idx + 1}
                    </span>
                    <span className="truncate font-medium text-[hsl(var(--color-foreground))]">
                      {item.action}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Multi-Document Tabs Bar */}
      {documents.length > 0 && (
        <div className="h-10 flex-shrink-0 border-b border-[hsl(var(--color-border))] bg-[hsl(var(--color-muted))] px-3 flex items-center justify-between z-20">
          {/* Scrollable Document Tabs */}
          <div
            ref={tabStripRef}
            className="flex items-center gap-1 overflow-x-auto scrollbar-none py-1 flex-1 min-w-0 mr-2"
          >
            {documents.map((doc) => {
              const isActive = doc.id === activeDoc?.id;
              const isModified = doc.historyStack.length > 0;
              return (
                <div
                  key={doc.id}
                  data-doc-id={doc.id}
                  onClick={() => handleSelectDocument(doc.id)}
                  className={`group flex items-center gap-2 h-8 px-3 rounded-lg text-xs font-medium cursor-pointer transition-colors border shrink-0 max-w-[220px] select-none ${
                    isActive
                      ? 'bg-[hsl(var(--color-card))] text-[hsl(var(--color-foreground))] border-[hsl(var(--color-border))]'
                      : 'bg-transparent text-[hsl(var(--color-muted-foreground))] border-transparent hover:text-[hsl(var(--color-foreground))]'
                  }`}
                  title={isZh ? `文档: ${doc.name}${isModified ? ' (已修改)' : ''}` : `Document: ${doc.name}${isModified ? ' (Modified)' : ''}`}
                >
                  <FileText
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[hsl(var(--color-primary))]' : 'text-[hsl(var(--color-muted-foreground))]'
                    }`}
                  />
                  <span className="truncate">{doc.name}</span>
                  {isModified && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[hsl(var(--color-primary))] shrink-0"
                      title={isZh ? '有尚未保存的修改' : 'Unsaved changes'}
                    />
                  )}
                  <button
                    type="button"
                    onClick={(e) => handleCloseDocument(doc.id, e)}
                    className="p-0.5 rounded-md hover:bg-[hsl(var(--color-muted))] text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))] opacity-60 group-hover:opacity-100 transition ml-0.5"
                    title={closeDocTooltip}
                    aria-label={`Close ${doc.name}`}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Right Action: Import More Documents */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => multiFileInputRef.current?.click()}
              className="h-8 flex items-center gap-1.5 px-2.5 rounded-lg border border-dashed border-[hsl(var(--color-border))] hover:bg-[hsl(var(--color-card))] text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))] text-xs font-medium transition-colors"
              title={isZh ? '打开或导入更多 PDF (支持多选)' : 'Open or import more PDFs (multi-select)'}
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">{isZh ? '导入更多 PDF' : 'Import More PDFs'}</span>
            </button>
            <input
              ref={multiFileInputRef}
              type="file"
              multiple
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleAddFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            {documents.length > 1 && (
              <span className="text-xs font-mono tabular-nums text-[hsl(var(--color-muted-foreground))]">
                {isZh ? `共 ${documents.length} 个文档` : `${documents.length} Documents`}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Main Workspace Body */}
      <div className="flex-1 flex overflow-hidden relative">
        {file && pdfUrl ? (
          <>
            {/* Left Rail Toolbar */}
            <StudioLeftRail
              activeToolId={activeToolId}
              onSelectTool={selectTool}
              isCollapsed={isSidebarCollapsed}
              onToggleCollapse={toggleSidebarCollapse}
              disabled={isApplying}
              locale={validLocale}
              onQuickApply={(toolId) => handleApplyTool(toolId, {})}
            />

            {/* Center: Single Seamless PDF Viewer */}
            <main className="flex-1 relative bg-[hsl(var(--color-muted))] overflow-hidden">
              <iframe
                ref={iframeRef}
                onLoad={attachIframeListener}
                src={withBasePath(`/pdfjs-viewer/viewer.html?file=${encodeURIComponent(pdfUrl)}`)}
                className="w-full h-full border-0 absolute inset-0"
                title={file.name}
              />

              {/* Processing Overlay Feedback */}
              {isApplying && (
                <div className="absolute inset-0 bg-background/50 backdrop-blur-xs z-30 flex flex-col items-center justify-center animate-in fade-in duration-200">
                  <div className="flex flex-col items-center gap-3 p-6 rounded-xl bg-[hsl(var(--color-card))] border border-[hsl(var(--color-border))] shadow-lg">
                    <Loader2 className="w-8 h-8 text-[hsl(var(--color-primary))] animate-spin" />
                    <div className="text-center">
                      <p className="text-xs font-medium text-[hsl(var(--color-foreground))]">{isZh ? '正在就地处理文档...' : 'Processing document in-place...'}</p>
                      <p className="text-[11px] text-[hsl(var(--color-muted-foreground))] mt-1">{isZh ? '100% 浏览器内存安全运行，零网络上传' : 'Runs in your browser, nothing is uploaded'}</p>
                    </div>
                  </div>
                </div>
              )}
            </main>

            {/* Right: Context Tool Parameter Drawer */}
            <StudioToolDrawer
              toolId={activeToolId}
              onClose={() => setActiveToolId(null)}
              onApply={(tid: StudioToolId, opts: Record<string, any>) => handleApplyTool(tid, opts)}
              onExport={(tid: StudioToolId, opts: Record<string, any>) => handleExportTool(tid, opts)}
              isApplying={isApplying}
              locale={validLocale}
              availableDocuments={availableDocuments}
            />
          </>
        ) : (
          /* Empty Workspace Welcome & Import Screen */
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleAddFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />

            <div className="max-w-md w-full p-8 rounded-2xl border-2 border-dashed border-[hsl(var(--color-border))] bg-[hsl(var(--color-card))] flex flex-col items-center hover:border-[hsl(var(--color-primary))] transition-colors group">
              <div className="w-12 h-12 rounded-xl bg-[hsl(var(--color-muted))] text-[hsl(var(--color-muted-foreground))] flex items-center justify-center mb-6">
                <Upload className="w-6 h-6" />
              </div>

              <h2 className="text-xl font-medium text-[hsl(var(--color-foreground))] mb-2">
                {isZh ? '导入 PDF 开启 Studio 工作台' : 'Open PDFs in Studio'}
              </h2>
              <p className="text-xs text-[hsl(var(--color-muted-foreground))] mb-6 leading-relaxed">
                {isZh
                  ? '在同一视图中旋转、加水印、压缩、签名和整理页面。每个文档在独立标签页中打开。'
                  : 'Rotate, watermark, compress, sign and organize pages in one view. Each document opens in its own tab.'}
              </p>

              <div className="flex flex-col sm:flex-row gap-3 w-full">
                <Button
                  variant="primary"
                  size="md"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 gap-2 text-xs font-medium"
                >
                  <FileText className="w-4 h-4" />
                  <span>{isZh ? '选择 PDF 文件 (支持多选)' : 'Select PDF files'}</span>
                </Button>

                <Link
                  href={`/${locale}`}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[hsl(var(--color-border))] text-xs font-medium text-[hsl(var(--color-muted-foreground))] hover:text-[hsl(var(--color-foreground))] hover:bg-[hsl(var(--color-muted))] transition-colors"
                >
                  <LayoutGrid className="w-4 h-4" />
                  <span>{isZh ? '返回所有工具' : 'All tools'}</span>
                </Link>
              </div>

              <div className="mt-6 flex items-center gap-4 text-[11px] text-[hsl(var(--color-muted-foreground))]">
                <span>{isZh ? '支持拖拽多个 PDF 至此' : 'Or drop PDFs here'}</span>
                <span>•</span>
                <span>{isZh ? '全本地纯离线处理' : 'Works offline'}</span>
                <span>•</span>
                <span>{isZh ? '多标签快速切换' : 'One tab per document'}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Toast Notification */}
      {notification && (
        <div
          role="status"
          className="fixed bottom-6 right-6 px-4 py-3 rounded-xl border border-[hsl(var(--color-border))] bg-[hsl(var(--color-card))] text-[hsl(var(--color-foreground))] shadow-lg flex items-center gap-2 text-xs font-medium z-50 animate-in fade-in slide-in-from-bottom-2 duration-200"
        >
          {notification.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-[hsl(var(--color-success))]" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-[hsl(var(--color-destructive))]" />
          )}
          <span>{notification.message}</span>
        </div>
      )}
    </div>
  );
};

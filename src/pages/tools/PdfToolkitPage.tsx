import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Download, FileText, Image, RotateCw, Scissors, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import {
  buildPdfFromPages,
  imagesToPdf,
  inspectPdfFile,
  splitPdfIntoRanges,
  type PdfPageItem,
} from '@/utils/pdfService';
import { downloadPdfBytes } from '@/utils/backup';
import { ToolMini3D } from '@/components/three/ToolMini3D';

export const PdfToolkitPage: React.FC = () => {
  const { recordToolVisit, pushToast } = useApp();
  const [sourceBuffers, setSourceBuffers] = useState<Uint8Array[]>([]);
  const [pages, setPages] = useState<PdfPageItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [outputName, setOutputName] = useState('studentkit-merged.pdf');
  const [splitRangeText, setSplitRangeText] = useState('1-2, 3-4');
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    void recordToolVisit('pdf', 'Editing PDFs Locally');
  }, [recordToolVisit]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setProcessing(true);
    setErrorMsg(null);
    try {
      const files = Array.from(fileList);
      const imageFiles = files.filter((f) => /\.(png|jpe?g)$/i.test(f.name) || f.type.startsWith('image/'));
      const pdfFiles = files.filter((f) => f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf');
      const otherFiles = files.filter((f) => !imageFiles.includes(f) && !pdfFiles.includes(f));

      if (otherFiles.length > 0) {
        throw new Error(`Unsupported file type: ${otherFiles[0].name}. Upload PDF, JPG, or PNG files.`);
      }

      const nextBuffers = [...sourceBuffers];
      const nextPages = [...pages];

      if (imageFiles.length > 0) {
        const convertedBytes = await imagesToPdf(imageFiles);
        const srcIdx = nextBuffers.length;
        nextBuffers.push(convertedBytes);
        for (let p = 0; p < imageFiles.length; p += 1) {
          nextPages.push({
            id: crypto.randomUUID(),
            sourceFileIndex: srcIdx,
            sourceFileName: imageFiles[p].name,
            pageIndex: p,
            rotation: 0,
          });
        }
      }

      for (const file of pdfFiles) {
        const inspected = await inspectPdfFile(file);
        const srcIdx = nextBuffers.length;
        nextBuffers.push(inspected.bytes);
        for (let p = 0; p < inspected.pageCount; p += 1) {
          nextPages.push({
            id: crypto.randomUUID(),
            sourceFileIndex: srcIdx,
            sourceFileName: file.name,
            pageIndex: p,
            rotation: 0,
            previewDataUrl: inspected.previews[p],
          });
        }
      }

      setSourceBuffers(nextBuffers);
      setPages(nextPages);
      pushToast({ title: `Loaded ${nextPages.length} total pages locally`, variant: 'success' });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not process selected file';
      setErrorMsg(msg);
      pushToast({ title: msg, variant: 'error' });
    } finally {
      setProcessing(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const rotatePage = (id: string) => {
    setPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, rotation: ((p.rotation + 90) % 360) as PdfPageItem['rotation'] } : p)),
    );
  };

  const movePage = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= pages.length) return;
    setPages((prev) => {
      const copy = prev.slice();
      const [item] = copy.splice(index, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const deleteSelected = () => {
    if (selectedIds.size === 0) return;
    setPages((prev) => prev.filter((p) => !selectedIds.has(p.id)));
    setSelectedIds(new Set());
  };

  const exportPages = async (subsetOnly: boolean) => {
    const target = subsetOnly ? pages.filter((p) => selectedIds.has(p.id)) : pages;
    if (target.length === 0) return;
    setProcessing(true);
    try {
      const bytes = await buildPdfFromPages(sourceBuffers, target);
      const fname = outputName.trim().endsWith('.pdf') ? outputName.trim() : `${outputName.trim() || 'output'}.pdf`;
      downloadPdfBytes(fname, bytes);
      pushToast({ title: `Downloaded ${fname}`, variant: 'success' });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'PDF generation failed');
    } finally {
      setProcessing(false);
    }
  };

  const handleSplit = async () => {
    if (sourceBuffers.length === 0) return;
    setProcessing(true);
    try {
      // Build a unified intermediate PDF first so split works on current page order
      const merged = await buildPdfFromPages(sourceBuffers, pages);
      const groups = splitRangeText
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => {
          if (part.includes('-')) {
            const [a, b] = part.split('-').map((n) => Number(n.trim()));
            const out: number[] = [];
            for (let i = Math.max(1, a); i <= Math.min(pages.length, b); i += 1) out.push(i - 1);
            return out;
          }
          const single = Number(part);
          return Number.isFinite(single) ? [single - 1] : [];
        })
        .filter((g) => g.length > 0);

      const outputs = await splitPdfIntoRanges(merged, groups);
      outputs.forEach((bytes, i) => {
        downloadPdfBytes(`studentkit-split-${i + 1}.pdf`, bytes);
      });
      pushToast({ title: `Exported ${outputs.length} split PDF file(s)`, variant: 'success' });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Split failed');
    } finally {
      setProcessing(false);
    }
  };

  const clearAll = () => {
    setSourceBuffers([]);
    setPages([]);
    setSelectedIds(new Set());
    setErrorMsg(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="font-display text-2xl font-extrabold sm:text-3xl">PDF Toolkit</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Merge, split, extract, delete, rotate, reorder pages, and convert JPG/PNG images to PDF locally.
          </p>
        </div>
        <ToolMini3D
          toolId="pdf"
          metricLabel="Active Workspace"
          metricValue={`${pages.length} page${pages.length === 1 ? '' : 's'} queued`}
        />
      </div>

      <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-medium text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
        <ShieldCheck className="h-4 w-4 shrink-0" />
        100% Client-Side Processing: Your PDFs and images never leave this browser.
      </div>

      {/* Dropzone */}
      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void handleFiles(e.dataTransfer.files);
        }}
        className="sk-card flex cursor-pointer flex-col items-center justify-center border-2 border-dashed border-amber-400/60 p-8 text-center transition hover:bg-amber-50/30 dark:hover:bg-amber-950/20"
      >
        <div className="flex items-center gap-2 text-amber-600">
          <Upload className="h-7 w-7" />
          <Image className="h-6 w-6" />
        </div>
        <p className="mt-3 text-sm font-bold">Drop PDFs or JPG/PNG images here, or click to select</p>
        <p className="mt-1 text-xs text-slate-500">Supports multi-file merge, page previews, and image-to-PDF</p>
        <input
          type="file"
          multiple
          accept=".pdf,image/png,image/jpeg"
          onChange={(e) => void handleFiles(e.target.files)}
          className="hidden"
        />
      </label>

      {errorMsg && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {processing && (
        <p className="text-center text-sm font-semibold text-amber-600">Processing PDF locally...</p>
      )}

      {pages.length > 0 && (
        <>
          <div className="sk-card flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                aria-label="Output PDF filename"
                className="min-h-10 rounded-xl border border-slate-300 bg-transparent px-3 text-xs font-semibold dark:border-slate-700"
              />
              <button
                type="button"
                onClick={() => void exportPages(false)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-600 px-4 text-xs font-bold text-white hover:bg-amber-700"
              >
                <Download className="h-4 w-4" /> Save Merged PDF ({pages.length}p)
              </button>
              {selectedIds.size > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => void exportPages(true)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-bold text-white"
                  >
                    Extract Selected ({selectedIds.size})
                  </button>
                  <button
                    type="button"
                    onClick={deleteSelected}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete Selected
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                value={splitRangeText}
                onChange={(e) => setSplitRangeText(e.target.value)}
                placeholder="1-2, 3-4"
                aria-label="Split page ranges"
                className="min-h-10 w-28 rounded-xl border border-slate-300 bg-transparent px-3 text-xs dark:border-slate-700"
              />
              <button
                type="button"
                onClick={() => void handleSplit()}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-300 px-3 text-xs font-semibold dark:border-slate-700"
              >
                <Scissors className="h-3.5 w-3.5" /> Split Ranges
              </button>
              <button
                type="button"
                onClick={clearAll}
                className="min-h-10 rounded-xl border border-slate-300 px-3 text-xs font-semibold text-red-600 dark:border-slate-700"
              >
                Clear All
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {pages.map((p, idx) => {
              const selected = selectedIds.has(p.id);
              return (
                <div
                  key={p.id}
                  className={`sk-card flex flex-col justify-between p-3 transition ${
                    selected ? 'ring-2 ring-amber-500' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSelect(p.id)}
                    className="flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-900"
                  >
                    {p.previewDataUrl ? (
                      <img
                        src={p.previewDataUrl}
                        alt={`Page ${idx + 1} of ${p.sourceFileName}`}
                        style={{ transform: `rotate(${p.rotation}deg)` }}
                        className="max-h-full max-w-full object-contain transition-transform"
                      />
                    ) : (
                      <FileText className="h-10 w-10 text-amber-500" />
                    )}
                  </button>
                  <div className="mt-2">
                    <p className="truncate text-[11px] font-bold">
                      #{idx + 1} · {p.sourceFileName} (p.{p.pageIndex + 1})
                    </p>
                    <div className="mt-1.5 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => rotatePage(p.id)}
                        aria-label="Rotate page 90 degrees"
                        className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePage(idx, -1)}
                        disabled={idx === 0}
                        aria-label="Move page earlier"
                        className="rounded-lg p-1.5 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePage(idx, 1)}
                        disabled={idx === pages.length - 1}
                        aria-label="Move page later"
                        className="rounded-lg p-1.5 hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-slate-800"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};

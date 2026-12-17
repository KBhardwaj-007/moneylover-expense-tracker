import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, Sparkles, Upload, X } from 'lucide-react';
import * as XLSX from 'xlsx';
import { ColumnMapping, LoadedWorkbookMeta } from '../types/expense';
import {
  autoDetectColumnMapping,
  parseWorkbookFile,
  readSheetRows,
} from '../utils/excelParser';

interface UploadModalProps {
  isOpen: boolean;
  workbookMeta: LoadedWorkbookMeta | null;
  rawWorkbook: XLSX.WorkBook | null;
  onClose: () => void;
  onLoadedWorkbook: (workbook: XLSX.WorkBook | null, meta: LoadedWorkbookMeta) => void;
  onLoadSample: () => void;
}

const MAPPING_FIELDS: Array<{ key: keyof ColumnMapping; label: string }> = [
  { key: 'serialNo', label: 'Serial No.' },
  { key: 'note', label: 'Note / Description' },
  { key: 'amountInr', label: 'Amount in INR' },
  { key: 'category', label: 'Category' },
  { key: 'account', label: 'Account' },
  { key: 'currency', label: 'Currency' },
  { key: 'date', label: 'Date' },
  { key: 'event', label: 'Event' },
  { key: 'excludeReport', label: 'Exclude Report' },
];

export const UploadModal: React.FC<UploadModalProps> = ({
  isOpen,
  workbookMeta,
  rawWorkbook,
  onClose,
  onLoadedWorkbook,
  onLoadSample,
}) => {
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isOpen]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);

  if (!isOpen) return null;

  const processFile = async (file: File) => {
    setErrorMsg(null);
    setParsing(true);
    try {
      const { workbook, meta } = await parseWorkbookFile(file);
      if (meta.rawSheetRows.length === 0) {
        setErrorMsg(`Sheet "${meta.activeSheet}" has no data rows.`);
        setParsing(false);
        return;
      }
      onLoadedWorkbook(workbook, meta);
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to parse file. Please check it is a valid .xlsx, .xls, or .csv workbook.'
      );
    } finally {
      setParsing(false);
    }
  };

  const handleSheetChange = (sheetName: string) => {
    if (!rawWorkbook || !workbookMeta) return;
    const { headers, rows } = readSheetRows(rawWorkbook, sheetName);
    const columnMapping = autoDetectColumnMapping(headers);
    onLoadedWorkbook(rawWorkbook, {
      ...workbookMeta,
      activeSheet: sheetName,
      headers,
      columnMapping,
      rawSheetRows: rows,
    });
  };

  const handleMappingChange = (field: keyof ColumnMapping, headerName: string) => {
    if (!workbookMeta) return;
    onLoadedWorkbook(rawWorkbook, {
      ...workbookMeta,
      columnMapping: {
        ...workbookMeta.columnMapping,
        [field]: headerName,
      },
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label="Upload MoneyLover Workbook"
    >
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-700 rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto overscroll-contain shadow-xl">
        <div className="sticky top-0 z-10 bg-white dark:bg-[#111827] px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Load MoneyLover Excel or CSV Workbook
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              100% browser-only processing — your financial file never leaves your device
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Dropzone */}
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void processFile(f);
            }}
            className={`block border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${
              dragActive
                ? 'border-sky-500 dark:border-sky-400 bg-sky-50 dark:bg-sky-500/10'
                : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1120] hover:border-slate-400 dark:hover:border-slate-500'
            }`}
          >
            <Upload className="w-8 h-8 text-sky-600 dark:text-sky-400 mx-auto mb-3" />
            <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {parsing ? 'Parsing workbook...' : 'Drop your .xlsx, .xls, or .csv file here'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Auto-detects sheet &ldquo;MoneyLover-17Dec26&rdquo; or &ldquo;Expense tracker&rdquo;
            </div>
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void processFile(f);
              }}
              className="hidden"
            />
          </label>

          {errorMsg && (
            <div className="p-3 text-xs text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded">
              {errorMsg}
            </div>
          )}

          {/* Sheet Selector & Column Mapping if workbook is loaded */}
          {workbookMeta && (
            <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                  <FileSpreadsheet className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span className="font-medium">{workbookMeta.fileName}</span>
                  <span className="text-slate-500">
                    ({workbookMeta.rawSheetRows.length.toLocaleString()} rows)
                  </span>
                </div>

                {workbookMeta.sheetNames.length > 1 && rawWorkbook && (
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500 dark:text-slate-400">Sheet:</span>
                    <select
                      value={workbookMeta.activeSheet}
                      onChange={(e) => handleSheetChange(e.target.value)}
                      className="px-2.5 py-1 bg-slate-50 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100"
                    >
                      {workbookMeta.sheetNames.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                  Column Mapping Verification
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {MAPPING_FIELDS.map((field) => (
                    <div key={field.key}>
                      <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                        {field.label}
                      </label>
                      <select
                        value={workbookMeta.columnMapping[field.key]}
                        onChange={(e) => handleMappingChange(field.key, e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
                      >
                        <option value="">(Not mapped)</option>
                        {workbookMeta.headers.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Sample Data Option */}
          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Want to preview all analytics before uploading your personal file?
            </div>
            <button
              type="button"
              onClick={() => {
                onLoadSample();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 rounded-md hover:bg-sky-100 dark:hover:bg-sky-500/20 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Load Sample MoneyLover-17Dec26
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

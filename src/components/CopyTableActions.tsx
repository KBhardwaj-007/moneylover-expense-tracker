import React, { useState } from 'react';
import { Check, Copy, FileSpreadsheet } from 'lucide-react';
import { toCsvString, toMarkdownTable } from '../utils/formatters';

interface CopyTableActionsProps {
  headers: string[];
  rows: Array<Array<string | number>>;
  label?: string;
}

export const CopyTableActions: React.FC<CopyTableActionsProps> = ({
  headers,
  rows,
  label,
}) => {
  const [copiedType, setCopiedType] = useState<'csv' | 'md' | null>(null);

  const handleCopy = async (type: 'csv' | 'md') => {
    const content =
      type === 'csv' ? toCsvString(headers, rows) : toMarkdownTable(headers, rows);
    try {
      await navigator.clipboard.writeText(content);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1800);
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = content;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 1800);
    }
  };

  return (
    <div className="flex items-center gap-2 shrink-0">
      {label && (
        <span className="text-xs text-slate-500 dark:text-slate-400 mr-1 hidden sm:inline">
          {label}
        </span>
      )}
      <button
        type="button"
        onClick={() => handleCopy('csv')}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-md hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {copiedType === 'csv' ? (
          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <FileSpreadsheet className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
        )}
        {copiedType === 'csv' ? 'Copied CSV' : 'Copy CSV'}
      </button>
      <button
        type="button"
        onClick={() => handleCopy('md')}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-md hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        {copiedType === 'md' ? (
          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        ) : (
          <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
        )}
        {copiedType === 'md' ? 'Copied MD' : 'Copy Markdown'}
      </button>
    </div>
  );
};

import React from 'react';
import { Download, Menu, Moon, Sun, Upload } from 'lucide-react';
import { ActiveView, LoadedWorkbookMeta, ProcessedReport, RuleConfig } from '../types/expense';

interface TopBarProps {
  activeView: ActiveView;
  workbookMeta: LoadedWorkbookMeta | null;
  report: ProcessedReport | null;
  rules: RuleConfig;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onToggleIndianFormat: () => void;
  onOpenUpload: () => void;
  onExportXlsx: () => void;
  onToggleMobileNav: () => void;
}

const VIEW_TITLES: Record<ActiveView, string> = {
  overview: 'Overview & Executive Insights',
  categories: 'Category Analysis',
  vendors: 'Food & Grocery Vendor Breakdown',
  'year-matrix': 'Year-Wise Category & Vendor Matrix',
  'month-matrix': 'Month-Wise Breakdown Matrix',
  'rule-studio': 'Live Rule Studio',
  'audit-ledger': 'Data Hygiene Audit & Transaction Ledger',
  'excel-formulas': 'Excel SUMIFS & Pivot Table Guide',
};

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  workbookMeta,
  report,
  rules,
  theme,
  onToggleTheme,
  onToggleIndianFormat,
  onOpenUpload,
  onExportXlsx,
  onToggleMobileNav,
}) => {
  return (
    <header className="sticky top-0 z-20 bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-6 py-3.5 flex items-center justify-between gap-6">
      {/* Zone 1: Breadcrumb & View Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileNav}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-md border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:border-slate-400 dark:hover:border-slate-500 cursor-pointer"
        >
          <Menu className="w-4 h-4" />
        </button>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
            <span>Workspace</span>
            <span aria-hidden="true">/</span>
            <span className="text-slate-700 dark:text-slate-300 truncate">
              {workbookMeta ? workbookMeta.activeSheet : 'Onboarding'}
            </span>
            {workbookMeta?.isSample && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-sky-600 dark:text-sky-400">Sample Dataset</span>
              </>
            )}
          </div>
          <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
            {VIEW_TITLES[activeView]}
          </h1>
        </div>
      </div>

      {/* Zone 2 & 3: Theme Toggle, Format Toggle & Primary Actions */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded-md hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />
              <span className="hidden md:inline">Light</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-sky-600" />
              <span className="hidden md:inline">Dark</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleIndianFormat}
          title="Switch between International (12,345.50) and Indian (1,23,456.50) comma grouping"
          className="hidden sm:inline-flex items-center px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded-md hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {rules.useIndianNumberFormat ? 'INR: 1,23,456.00' : 'INR: 123,456.00'}
        </button>

        <button
          type="button"
          onClick={onOpenUpload}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-md hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
          <span>Upload Excel</span>
        </button>

        {report && (
          <button
            type="button"
            onClick={onExportXlsx}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 dark:bg-sky-400 rounded-md hover:bg-sky-700 dark:hover:bg-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export .xlsx</span>
          </button>
        )}
      </div>
    </header>
  );
};

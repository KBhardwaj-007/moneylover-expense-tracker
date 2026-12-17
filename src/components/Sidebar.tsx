import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  Calculator,
  Grid3X3,
  LayoutDashboard,
  ShieldAlert,
  SlidersHorizontal,
  Store,
  Upload,
} from 'lucide-react';
import { ActiveView, LoadedWorkbookMeta, ProcessedReport } from '../types/expense';

interface SidebarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  workbookMeta: LoadedWorkbookMeta | null;
  report: ProcessedReport | null;
  onOpenUpload: () => void;
}

const NAV_ITEMS: Array<{
  id: ActiveView;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview & Insights', icon: LayoutDashboard },
  { id: 'categories', label: 'Category Analysis', icon: BarChart3 },
  { id: 'vendors', label: 'Food & Grocery Vendors', icon: Store },
  { id: 'year-matrix', label: 'Year-Wise Matrix', icon: Grid3X3 },
  { id: 'month-matrix', label: 'Month-Wise Matrix', icon: CalendarDays },
  { id: 'rule-studio', label: 'Live Rule Studio', icon: SlidersHorizontal },
  { id: 'audit-ledger', label: 'Audit & Ledger', icon: ShieldAlert },
  { id: 'excel-formulas', label: 'Excel Formula Guide', icon: Calculator },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  workbookMeta,
  report,
  onOpenUpload,
}) => {
  return (
    <aside className="w-64 shrink-0 bg-white dark:bg-[#111827] border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between min-h-screen sticky top-0 h-screen">
      <div>
        {/* Brand Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            MoneyLover Terminal
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {workbookMeta ? workbookMeta.activeSheet : 'No workbook loaded'}
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="p-3 space-y-1" aria-label="Primary analytics navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeView === item.id;
            const alertCount =
              item.id === 'audit-ledger' && report
                ? report.flaggedDates.length + report.nonInrCurrency.count
                : item.id === 'overview' && report
                  ? report.anomalies2x.length
                  : 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400 dark:text-slate-400'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {alertCount > 0 && (
                  <span
                    className={`text-xs font-mono-tabular shrink-0 ${
                      item.id === 'audit-ledger'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {alertCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Workbook Context & Quick Upload */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
        {report && workbookMeta ? (
          <div className="text-xs space-y-1.5 text-slate-500 dark:text-slate-400">
            <div
              className="text-slate-800 dark:text-slate-200 font-medium truncate"
              title={workbookMeta.fileName}
            >
              {workbookMeta.fileName}
            </div>
            <div className="flex items-center justify-between">
              <span>Coverage</span>
              <span className="font-mono-tabular text-slate-800 dark:text-slate-200">
                {report.years.length > 0
                  ? `${report.years[0]}–${report.years[report.years.length - 1]}`
                  : 'N/A'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Included Rows</span>
              <span className="font-mono-tabular text-slate-800 dark:text-slate-200">
                {report.includedTransactions.length.toLocaleString()}
              </span>
            </div>
            {report.anomalies2x.length > 0 && (
              <div className="flex items-center justify-between text-amber-600 dark:text-amber-400">
                <span className="inline-flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  2x Spikes
                </span>
                <span className="font-mono-tabular">{report.anomalies2x.length}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Import an Excel or CSV sheet to run category and vendor analytics.
          </div>
        )}

        <button
          type="button"
          onClick={onOpenUpload}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-md hover:border-sky-500/50 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
          Load Workbook / Sheet
        </button>
      </div>
    </aside>
  );
};

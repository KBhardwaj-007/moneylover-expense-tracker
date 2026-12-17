import React from 'react';
import { AlertCircle, ArrowLeftRight, CalendarCheck, EyeOff } from 'lucide-react';
import { ActiveView, ProcessedReport, RuleConfig } from '../types/expense';
import { formatInr } from '../utils/formatters';

interface AuditBannerProps {
  report: ProcessedReport;
  rules: RuleConfig;
  onToggleIncludeUpcoming: () => void;
  onNavigateAudit: () => void;
  onNavigateView: (view: ActiveView) => void;
}

export const AuditBanner: React.FC<AuditBannerProps> = ({
  report,
  rules,
  onToggleIncludeUpcoming,
  onNavigateAudit,
}) => {
  const upcomingDisplayCount = rules.includeUpcoming
    ? report.upcomingCount
    : report.upcomingExcludedCount;

  return (
    <section
      aria-label="Data cleaning and audit summary"
      className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg px-5 py-3.5 flex flex-wrap items-center justify-between gap-4"
    >
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
        <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
          <span className="text-slate-500 dark:text-slate-400">Cleaned Rows:</span>
          <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
            {report.includedTransactions.length.toLocaleString()}
          </span>
          <span className="text-slate-400 dark:text-slate-500" aria-hidden="true">
            /
          </span>
          <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
            {report.totalRawNonBlankRows.toLocaleString()} non-blank
          </span>
        </div>

        <button
          type="button"
          onClick={onNavigateAudit}
          className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-amber-700 dark:hover:text-amber-300 transition-colors cursor-pointer"
        >
          <EyeOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
          <span className="text-slate-500 dark:text-slate-400">Exclude Report:</span>
          <span className="font-mono-tabular font-medium text-amber-700 dark:text-amber-300">
            {report.excludedReport.count} rows ({formatInr(report.excludedReport.netAmount, rules.useIndianNumberFormat, true)})
          </span>
        </button>

        <button
          type="button"
          onClick={onNavigateAudit}
          className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-sky-700 dark:hover:text-sky-300 transition-colors cursor-pointer"
        >
          <ArrowLeftRight className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
          <span className="text-slate-500 dark:text-slate-400">Internal Transfers Excluded:</span>
          <span className="font-mono-tabular font-medium text-slate-800 dark:text-slate-200">
            {report.internalTransfers.count} rows ({formatInr(report.internalTransfers.totalOutflow, rules.useIndianNumberFormat, true)})
          </span>
        </button>

        {(report.flaggedDates.length > 0 || report.nonInrCurrency.count > 0) && (
          <button
            type="button"
            onClick={onNavigateAudit}
            className="inline-flex items-center gap-1.5 text-rose-700 dark:text-rose-300 hover:text-rose-800 dark:hover:text-rose-200 transition-colors cursor-pointer"
          >
            <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>
              Review Needed: {report.flaggedDates.length} flagged date/amt
              {report.nonInrCurrency.count > 0 ? ` · ${report.nonInrCurrency.count} non-INR` : ''}
            </span>
          </button>
        )}
      </div>

      {/* Upcoming entries toggle (Rule #5) */}
      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onToggleIncludeUpcoming}
          className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
            rules.includeUpcoming
              ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-300 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/20'
              : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500'
          }`}
        >
          <CalendarCheck className="w-3.5 h-3.5 shrink-0" />
          <span>
            Upcoming Entries ({upcomingDisplayCount}):{' '}
            {rules.includeUpcoming ? 'Included' : 'Excluded'}
          </span>
        </button>
      </div>
    </section>
  );
};

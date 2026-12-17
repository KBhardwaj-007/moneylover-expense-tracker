import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { DrillDownFilter, ProcessedReport, RuleConfig } from '../types/expense';
import { getIncomeCategoryLabel, isIncomeTransaction } from '../utils/expenseEngine';
import { formatInr, MONTH_LABELS } from '../utils/formatters';
import { CopyTableActions } from './CopyTableActions';

interface MonthMatrixViewProps {
  report: ProcessedReport;
  rules: RuleConfig;
  onDrillDown: (filter: DrillDownFilter) => void;
}

export const MonthMatrixView: React.FC<MonthMatrixViewProps> = ({
  report,
  rules,
  onDrillDown,
}) => {
  const defaultYear = report.years[report.years.length - 1] ?? 2026;
  const [selectedYear, setSelectedYear] = useState<number>(defaultYear);
  const [expandedParents, setExpandedParents] = useState<Record<string, boolean>>({
    FOOD: true,
    GROCERY: true,
    INCOME: true,
  });

  const activeYear = report.years.includes(selectedYear) ? selectedYear : defaultYear;
  const indian = rules.useIndianNumberFormat;
  const rawRows = report.monthMatricesByYear[activeYear] ?? [];

  const visibleRows = useMemo(
    () =>
      rawRows.filter(
        (r) =>
          (r.rowType !== 'vendor' && r.rowType !== 'income-item') ||
          (r.parentCategory && expandedParents[r.parentCategory])
      ),
    [rawRows, expandedParents]
  );

  const toggleParent = (key: string) => {
    setExpandedParents((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const monthlyTotalsRow = rawRows.find((r) => r.rowType === 'total');
  const monthlyIncomeRow = rawRows.find((r) => r.rowType === 'income');
  const maxMonthSpend = Math.max(...(monthlyTotalsRow?.months ?? [1]), 1);

  const exportHeaders = [
    'Category / Source',
    ...MONTH_LABELS,
    'Year Total (INR)',
    'Monthly Avg',
  ];
  const exportRows = useMemo(
    () =>
      visibleRows.map((r) => [
        r.rowType === 'vendor' || r.rowType === 'income-item' ? `  ${r.label}` : r.label,
        ...r.months.map((v) => (v !== 0 ? formatInr(v, indian) : '-')),
        formatInr(r.yearTotal, indian),
        formatInr(r.monthlyAverage, indian),
      ]),
    [visibleRows, indian]
  );

  return (
    <div className="space-y-6">
      {/* Year Tabs + Monthly Bar Visual */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-lg">
            {report.years.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setSelectedYear(y)}
                className={`px-3.5 py-1.5 text-xs font-mono-tabular font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  activeYear === y
                    ? 'bg-white dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-slate-200 dark:border-sky-500/30 shadow-xs dark:shadow-none'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
                }`}
              >
                {y}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
            {monthlyIncomeRow && (
              <span className="font-mono-tabular text-emerald-600 dark:text-emerald-400">
                {activeYear} Income: {formatInr(monthlyIncomeRow.yearTotal, indian, true)}
              </span>
            )}
            <span>
              Amber cells denote months exceeding{' '}
              <span className="text-amber-600 dark:text-amber-400 font-medium">2x</span> category monthly average
            </span>
          </div>
        </div>

        {/* 12-Month Spend Spark Bar Strip */}
        <div className="grid grid-cols-6 sm:grid-cols-12 gap-2 pt-2">
          {MONTH_LABELS.map((mLabel, mIdx) => {
            const val = monthlyTotalsRow?.months[mIdx] ?? 0;
            const incVal = monthlyIncomeRow?.months[mIdx] ?? 0;
            const pct = val > 0 ? Math.max(6, Math.round((val / maxMonthSpend) * 100)) : 0;
            return (
              <button
                key={mLabel}
                type="button"
                onClick={() =>
                  onDrillDown({
                    title: `${mLabel} ${activeYear} — All Categories`,
                    subtitle: `Expenses: ${formatInr(val, indian, true)}${
                      incVal > 0 ? ` · Income: ${formatInr(incVal, indian, true)}` : ''
                    }`,
                    transactions: report.includedTransactions.filter(
                      (t) => t.year === activeYear && t.monthIndex === mIdx
                    ),
                  })
                }
                className="group flex flex-col items-center bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 hover:border-sky-500/40 rounded p-2 transition-colors cursor-pointer"
              >
                <div className="w-full h-16 flex items-end justify-center">
                  <div
                    className="w-full bg-sky-500/80 dark:bg-sky-500/75 group-hover:bg-sky-600 dark:group-hover:bg-sky-400 rounded-sm transition-colors"
                    style={{ height: `${pct}%` }}
                  />
                </div>
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-1.5">
                  {mLabel}
                </div>
                <div className="text-[10px] font-mono-tabular text-slate-700 dark:text-slate-300 truncate max-w-full">
                  {val > 0 ? formatInr(val, indian).replace(/\.00$/, '') : '-'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Month-Wise Matrix Table */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {activeYear} Month-by-Month Net Expense &amp; Income (INR)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              All 12 months shown · Expand FOOD, GROCERY, or Income · Click any non-zero cell to inspect transactions
            </p>
          </div>
          <CopyTableActions headers={exportHeaders} rows={exportRows} />
        </div>

        <div className="overflow-auto max-h-[70vh] overscroll-contain">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-[#0B1120] shadow-[0_1px_0_0_rgba(226,232,240,1)] dark:shadow-[0_1px_0_0_rgba(30,41,59,1)]">
              <tr className="bg-slate-50 dark:bg-[#0B1120] text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3 sticky left-0 bg-slate-50 dark:bg-[#0B1120] z-30 min-w-[220px]">
                  Category / Source
                </th>
                {MONTH_LABELS.map((m) => (
                  <th key={m} className="px-3 py-3 text-right whitespace-nowrap">
                    {m}
                  </th>
                ))}
                <th className="px-4 py-3 text-right whitespace-nowrap text-slate-800 dark:text-slate-200">
                  Year Total
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70 text-xs sm:text-sm">
              {visibleRows.map((row) => {
                const isVendor = row.rowType === 'vendor';
                const isTotal = row.rowType === 'total';
                const isIncome = row.rowType === 'income';
                const isIncomeItem = row.rowType === 'income-item';
                const isNetCashflow = row.rowType === 'net-cashflow';
                const isSubRow = isVendor || isIncomeItem;
                const isExpandable =
                  (row.rowType === 'category' &&
                    (row.label === 'FOOD' || row.label === 'GROCERY')) ||
                  isIncome;
                const toggleKey = isIncome ? 'INCOME' : row.label;

                const rowBgClass = isTotal
                  ? 'bg-slate-100 dark:bg-[#0B1120] font-semibold border-t border-slate-300 dark:border-slate-700'
                  : isIncome
                    ? 'bg-emerald-50 dark:bg-[#071D1A] font-semibold border-t border-emerald-200 dark:border-emerald-500/30 hover:bg-emerald-100/70 dark:hover:bg-[#0A2622]'
                    : isIncomeItem
                      ? 'bg-[#F3FCF7] dark:bg-[#081717] hover:bg-emerald-50 dark:hover:bg-[#0C2221]'
                      : isNetCashflow
                        ? 'bg-slate-100 dark:bg-[#0B1120] font-semibold border-t border-slate-300 dark:border-slate-700'
                        : isVendor
                          ? 'bg-slate-50 dark:bg-[#0F172A]/60 hover:bg-slate-100 dark:hover:bg-slate-800/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50';

                const stickyCellBg = isTotal || isNetCashflow
                  ? 'bg-slate-100 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100'
                  : isIncome
                    ? 'bg-[#ECFDF5] dark:bg-[#071D1A] text-emerald-700 dark:text-emerald-300'
                    : isIncomeItem
                      ? 'bg-[#F3FCF7] dark:bg-[#081717] text-emerald-800 dark:text-emerald-200/90 pl-9 text-xs'
                      : isVendor
                        ? 'bg-slate-50 dark:bg-[#0F172A] text-slate-700 dark:text-slate-300 pl-9 text-xs'
                        : 'bg-white dark:bg-[#111827] text-slate-900 dark:text-slate-100 font-medium';

                return (
                  <tr key={row.id} className={`${rowBgClass} transition-colors`}>
                    <td
                      className={`px-4 py-2.5 sticky left-0 z-10 whitespace-nowrap ${stickyCellBg}`}
                    >
                      {isExpandable ? (
                        <button
                          type="button"
                          onClick={() => toggleParent(toggleKey)}
                          className={`inline-flex items-center gap-1.5 cursor-pointer ${
                            isIncome
                              ? 'text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 dark:hover:text-emerald-200'
                              : 'text-slate-900 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-300'
                          }`}
                        >
                          {expandedParents[toggleKey] ? (
                            <ChevronDown
                              className={`w-3.5 h-3.5 ${
                                isIncome
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-sky-600 dark:text-sky-400'
                              }`}
                            />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                          )}
                          <span>{row.label}</span>
                        </button>
                      ) : (
                        <span>{row.label}</span>
                      )}
                    </td>

                    {row.months.map((val, mIdx) => {
                      const isAnom = row.anomalyMonths[mIdx];
                      const clickable = val !== 0 && !isNetCashflow;
                      return (
                        <td
                          key={mIdx}
                          onClick={() => {
                            if (!clickable) return;
                            onDrillDown({
                              title: `${row.label} — ${MONTH_LABELS[mIdx]} ${activeYear}`,
                              subtitle: `${isIncome || isIncomeItem ? 'Income' : 'Net spend'}: ${formatInr(val, indian, true)}${
                                isAnom ? ' · Flagged >2x monthly average' : ''
                              }`,
                              transactions: report.includedTransactions.filter((t) => {
                                if (t.year !== activeYear || t.monthIndex !== mIdx) return false;
                                if (isTotal) return !isIncomeTransaction(t);
                                if (isIncome) return isIncomeTransaction(t);
                                if (isIncomeItem) {
                                  return (
                                    isIncomeTransaction(t) &&
                                    getIncomeCategoryLabel(t.category, t.categoryRaw) === row.label
                                  );
                                }
                                if (isVendor) {
                                  return (
                                    !isIncomeTransaction(t) &&
                                    t.category === row.parentCategory &&
                                    t.vendor === row.label
                                  );
                                }
                                return !isIncomeTransaction(t) && t.category === row.label;
                              }),
                            });
                          }}
                          className={`px-3 py-2.5 text-right font-mono-tabular whitespace-nowrap ${
                            clickable
                              ? isIncome || isIncomeItem
                                ? 'cursor-pointer hover:text-emerald-900 dark:hover:text-emerald-100'
                                : 'cursor-pointer hover:text-sky-600 dark:hover:text-sky-300'
                              : ''
                          } ${
                            val === 0
                              ? 'text-slate-300 dark:text-slate-600'
                              : isIncome
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : isIncomeItem
                                  ? 'text-emerald-700/90 dark:text-emerald-200/90'
                                  : isNetCashflow
                                    ? val >= 0
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-rose-600 dark:text-rose-400'
                                    : isAnom
                                      ? 'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 font-semibold'
                                      : 'text-slate-800 dark:text-slate-200'
                          } ${isSubRow ? 'text-xs' : ''}`}
                        >
                          {val !== 0
                            ? isNetCashflow && val > 0
                              ? `+${formatInr(val, indian)}`
                              : formatInr(val, indian)
                            : '-'}
                        </td>
                      );
                    })}

                    <td
                      className={`px-4 py-2.5 text-right font-mono-tabular whitespace-nowrap font-semibold ${
                        isIncome
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : isIncomeItem
                            ? 'text-emerald-700 dark:text-emerald-200'
                            : isNetCashflow
                              ? row.yearTotal >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                              : isTotal
                                ? 'text-sky-700 dark:text-sky-300'
                                : 'text-slate-900 dark:text-slate-100'
                      } ${isSubRow ? 'text-xs' : ''}`}
                    >
                      {isNetCashflow && row.yearTotal > 0 ? '+' : ''}
                      {formatInr(row.yearTotal, indian)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

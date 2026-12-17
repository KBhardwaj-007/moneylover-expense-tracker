import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { DrillDownFilter, ProcessedReport, RuleConfig } from '../types/expense';
import { getIncomeCategoryLabel, isIncomeTransaction } from '../utils/expenseEngine';
import { formatInr, formatPercent } from '../utils/formatters';
import { CopyTableActions } from './CopyTableActions';

interface YearMatrixViewProps {
  report: ProcessedReport;
  rules: RuleConfig;
  onDrillDown: (filter: DrillDownFilter) => void;
}

export const YearMatrixView: React.FC<YearMatrixViewProps> = ({
  report,
  rules,
  onDrillDown,
}) => {
  const [expandedParents, setExpandedParents] = useState<Record<string, boolean>>({
    FOOD: true,
    GROCERY: true,
    INCOME: true,
  });
  const indian = rules.useIndianNumberFormat;

  const toggleParent = (key: string) => {
    setExpandedParents((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const visibleRows = useMemo(
    () =>
      report.yearMatrixRows.filter(
        (r) =>
          (r.rowType !== 'vendor' && r.rowType !== 'income-item') ||
          (r.parentCategory && expandedParents[r.parentCategory])
      ),
    [report.yearMatrixRows, expandedParents]
  );

  const deltaPairs = useMemo(() => {
    const pairs: Array<{ fromYear: number; toYear: number }> = [];
    for (let i = 1; i < report.years.length; i++) {
      pairs.push({ fromYear: report.years[i - 1], toYear: report.years[i] });
    }
    return pairs;
  }, [report.years]);

  const exportHeaders = useMemo(() => {
    const h = ['Category / Vendor / Income', ...report.years.map(String), 'Total (INR)'];
    deltaPairs.forEach((p) => {
      h.push(`YoY ${p.fromYear}-${p.toYear} (INR)`);
      h.push(`YoY ${p.fromYear}-${p.toYear} (%)`);
    });
    return h;
  }, [report.years, deltaPairs]);

  const exportRows = useMemo(
    () =>
      visibleRows.map((r) => {
        const label =
          r.rowType === 'vendor' || r.rowType === 'income-item' ? `  ${r.label}` : r.label;
        const row: Array<string | number> = [
          label,
          ...report.years.map((y) => formatInr(r.valuesByYear[y] ?? 0, indian)),
          formatInr(r.total, indian),
        ];
        r.yoyDeltas.forEach((d) => {
          row.push(formatInr(d.diffInr, indian));
          row.push(formatPercent(d.diffPercent));
        });
        return row;
      }),
    [visibleRows, report.years, indian]
  );

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Year-Wise Net Expense &amp; Income Matrix (INR)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Expand FOOD, GROCERY, or Income for sub-rows · Includes Net Cashflow summary · Click any cell to inspect transactions
          </p>
        </div>
        <CopyTableActions headers={exportHeaders} rows={exportRows} />
      </div>

      <div className="overflow-auto max-h-[70vh] overscroll-contain">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-[#0B1120] shadow-[0_1px_0_0_rgba(226,232,240,1)] dark:shadow-[0_1px_0_0_rgba(30,41,59,1)]">
            <tr className="bg-slate-50 dark:bg-[#0B1120] text-xs font-medium text-slate-500 dark:text-slate-400">
              <th className="px-4 py-3 sticky left-0 bg-slate-50 dark:bg-[#0B1120] z-30 min-w-[240px]">
                Category / Source
              </th>
              {report.years.map((y) => (
                <th key={y} className="px-4 py-3 text-right font-mono-tabular whitespace-nowrap">
                  {y}
                </th>
              ))}
              <th className="px-4 py-3 text-right whitespace-nowrap">Total (INR)</th>
              {deltaPairs.map((p) => (
                <React.Fragment key={`${p.fromYear}-${p.toYear}`}>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    YoY {String(p.fromYear).slice(-2)}→{String(p.toYear).slice(-2)} (INR)
                  </th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">
                    YoY {String(p.fromYear).slice(-2)}→{String(p.toYear).slice(-2)} (%)
                  </th>
                </React.Fragment>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70 text-sm">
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
              const isPositiveGood = isIncome || isIncomeItem || isNetCashflow;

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
                  <td className={`px-4 py-2.5 sticky left-0 z-10 whitespace-nowrap ${stickyCellBg}`}>
                    {isExpandable ? (
                      <button
                        type="button"
                        onClick={() => toggleParent(toggleKey)}
                        className={`inline-flex items-center gap-1.5 cursor-pointer ${
                          isIncome
                            ? 'text-emerald-700 dark:text-emerald-300 hover:text-emerald-800 dark:hover:text-emerald-200'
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

                  {report.years.map((y) => {
                    const val = row.valuesByYear[y] ?? 0;
                    const clickable = !isTotal && !isNetCashflow;
                    return (
                      <td
                        key={y}
                        onClick={() => {
                          if (!clickable) return;
                          onDrillDown({
                            title: `${row.label} (${y})`,
                            subtitle: `${isIncome || isIncomeItem ? 'Income' : 'Net spend'}: ${formatInr(val, indian, true)}`,
                            transactions: report.includedTransactions.filter((t) => {
                              if (t.year !== y) return false;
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
                        className={`px-4 py-2.5 text-right font-mono-tabular whitespace-nowrap ${
                          isIncome
                            ? 'text-emerald-700 dark:text-emerald-300 cursor-pointer hover:text-emerald-900 dark:hover:text-emerald-200'
                            : isIncomeItem
                              ? 'text-emerald-700/90 dark:text-emerald-200/90 cursor-pointer hover:text-emerald-900 dark:hover:text-emerald-100'
                              : isNetCashflow
                                ? val >= 0
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                                : isTotal
                                  ? 'text-slate-900 dark:text-slate-100'
                                  : 'text-slate-700 dark:text-slate-300 cursor-pointer hover:text-sky-600 dark:hover:text-sky-300'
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
                            ? row.total >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                            : isTotal
                              ? 'text-sky-700 dark:text-sky-300'
                              : 'text-slate-900 dark:text-slate-100'
                    } ${isSubRow ? 'text-xs' : ''}`}
                  >
                    {isNetCashflow && row.total > 0 ? '+' : ''}
                    {formatInr(row.total, indian)}
                  </td>

                  {row.yoyDeltas.map((d) => {
                    const goodDelta = isPositiveGood ? d.diffInr > 0 : d.diffInr < 0;
                    const badDelta = isPositiveGood ? d.diffInr < 0 : d.diffInr > 0;
                    const deltaColor = goodDelta
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : badDelta
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-400 dark:text-slate-500';
                    return (
                      <React.Fragment key={`${d.fromYear}-${d.toYear}`}>
                        <td
                          className={`px-4 py-2.5 text-right font-mono-tabular whitespace-nowrap ${
                            isSubRow ? 'text-xs' : ''
                          } ${deltaColor}`}
                        >
                          {d.diffInr > 0 ? '+' : ''}
                          {formatInr(d.diffInr, indian)}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono-tabular whitespace-nowrap ${
                            isSubRow ? 'text-xs' : ''
                          } ${deltaColor}`}
                        >
                          {formatPercent(d.diffPercent)}
                        </td>
                      </React.Fragment>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

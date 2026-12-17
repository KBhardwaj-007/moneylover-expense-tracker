import React, { useMemo, useState } from 'react';
import { ArrowUpDown } from 'lucide-react';
import { CategorySummary, DrillDownFilter, ProcessedReport, RuleConfig } from '../types/expense';
import { formatInr, formatShare } from '../utils/formatters';
import { InteractivePieChart } from './charts/InteractivePieChart';
import { CopyTableActions } from './CopyTableActions';

interface CategoryAnalysisViewProps {
  report: ProcessedReport;
  rules: RuleConfig;
  onDrillDown: (filter: DrillDownFilter) => void;
}

type SortKey =
  | 'category'
  | 'grossExpense'
  | 'refundsCredits'
  | 'netExpense'
  | 'transactionCount'
  | 'avgTransactionValue'
  | 'sharePercent';

export const CategoryAnalysisView: React.FC<CategoryAnalysisViewProps> = ({
  report,
  rules,
  onDrillDown,
}) => {
  const [sortKey, setSortKey] = useState<SortKey>('netExpense');
  const [sortAsc, setSortAsc] = useState(false);
  const indian = rules.useIndianNumberFormat;

  const sortedCategories = useMemo(() => {
    const copy = [...report.categorySummaries];
    copy.sort((a, b) => {
      const valA = a[sortKey];
      const valB = b[sortKey];
      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortAsc ? Number(valA) - Number(valB) : Number(valB) - Number(valA);
    });
    return copy;
  }, [report.categorySummaries, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else {
      setSortKey(key);
      setSortAsc(key === 'category');
    }
  };

  const exportHeaders = [
    'Category',
    'Gross Expense (INR)',
    'Refunds / Credits (INR)',
    'Net Expense (INR)',
    'Transactions',
    'Avg Txn Value (INR)',
    'Share (%)',
  ];

  const exportRows = useMemo(() => {
    const rows: Array<Array<string | number>> = sortedCategories.map((c) => [
      c.category,
      formatInr(c.grossExpense, indian),
      formatInr(c.refundsCredits, indian),
      formatInr(c.netExpense, indian),
      c.transactionCount,
      formatInr(c.avgTransactionValue, indian),
      formatShare(c.sharePercent),
    ]);
    rows.push([
      'Total',
      formatInr(report.totals.grossExpense, indian),
      formatInr(report.totals.refundsCredits, indian),
      formatInr(report.totals.netExpense, indian),
      report.totals.transactionCount,
      formatInr(
        report.totals.transactionCount > 0
          ? report.totals.netExpense / report.totals.transactionCount
          : 0,
        indian
      ),
      '100.0%',
    ]);
    return rows;
  }, [sortedCategories, report.totals, indian]);

  const handleRowClick = (c: CategorySummary) => {
    onDrillDown({
      title: `Category: ${c.category}`,
      subtitle: `${c.transactionCount} transactions · Net ${formatInr(c.netExpense, indian, true)}`,
      transactions: report.includedTransactions.filter((t) => t.category === c.category),
    });
  };

  const maxNet = Math.max(...report.categorySummaries.map((c) => c.netExpense), 1);

  return (
    <div className="space-y-6">
      {/* Visual Charts Row: Category Donut/Pie + Avg Transaction & Net Spend Bars */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 flex flex-col">
          <InteractivePieChart
            title="Category Share Distribution"
            subtitle="Hover or click any category slice to view transactions"
            items={report.categorySummaries.map((c) => ({
              id: c.category,
              label: c.category,
              value: c.netExpense,
              count: c.transactionCount,
            }))}
            indianFormat={indian}
            centerLabel="Total Net Spend"
            onSelectSlice={(slice) =>
              onDrillDown({
                title: `Category: ${slice.label}`,
                subtitle: `${slice.count ?? 0} transactions · ${formatInr(slice.value, indian, true)}`,
                transactions: report.includedTransactions.filter((t) => t.category === slice.label),
              })
            }
          />
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Spend Intensity & Avg Ticket Size
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
              Net spend scale alongside per-transaction average across top categories
            </p>
            <div className="space-y-3">
              {report.categorySummaries.slice(0, 7).map((c) => {
                const widthPct = Math.max(3, (c.netExpense / maxNet) * 100);
                return (
                  <button
                    key={c.category}
                    type="button"
                    onClick={() => handleRowClick(c)}
                    className="w-full text-left group cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-800 dark:text-slate-200 group-hover:text-sky-600 dark:group-hover:text-sky-300">
                        {c.category}
                      </span>
                      <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                        Avg {formatInr(c.avgTransactionValue, indian, true)} ·{' '}
                        <span className="text-slate-900 dark:text-slate-200 font-semibold">
                          {formatInr(c.netExpense, indian, true)}
                        </span>
                      </span>
                    </div>
                    <div className="h-2 bg-slate-200 dark:bg-slate-800 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-sky-500/85 dark:bg-sky-500/80 group-hover:bg-sky-600 dark:group-hover:bg-sky-400 transition-colors"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Category-Wise Gross, Refunds & Net Spend
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any column header to sort, or click a category row to inspect transactions
            </p>
          </div>
          <CopyTableActions headers={exportHeaders} rows={exportRows} />
        </div>

        <div className="overflow-auto max-h-[68vh] overscroll-contain">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-[#0B1120] shadow-[0_1px_0_0_rgba(226,232,240,1)] dark:shadow-[0_1px_0_0_rgba(30,41,59,1)]">
              <tr className="bg-slate-50 dark:bg-[#0B1120] text-xs font-medium text-slate-500 dark:text-slate-400">
                {(
                  [
                    ['category', 'Category', false],
                    ['grossExpense', 'Gross Expense (INR)', true],
                    ['refundsCredits', 'Refunds / Credits (INR)', true],
                    ['netExpense', 'Net Expense (INR)', true],
                    ['transactionCount', 'Txns', true],
                    ['avgTransactionValue', 'Avg Txn (INR)', true],
                    ['sharePercent', 'Share (%)', true],
                  ] as Array<[SortKey, string, boolean]>
                ).map(([key, label, right]) => (
                  <th
                    key={key}
                    className={`px-4 py-3 whitespace-nowrap ${right ? 'text-right' : 'text-left'}`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(key)}
                      className={`inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-slate-200 transition-colors cursor-pointer ${
                        right ? 'flex-row-reverse' : ''
                      }`}
                    >
                      <span>{label}</span>
                      <ArrowUpDown
                        className={`w-3 h-3 ${
                          sortKey === key
                            ? 'text-sky-600 dark:text-sky-400'
                            : 'text-slate-400 dark:text-slate-600'
                        }`}
                      />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70 text-sm">
              {sortedCategories.map((c) => (
                <tr
                  key={c.category}
                  onClick={() => handleRowClick(c)}
                  className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                >
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {c.category}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                    {formatInr(c.grossExpense, indian)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-emerald-600 dark:text-emerald-400">
                    {c.refundsCredits > 0 ? formatInr(c.refundsCredits, indian) : '0.00'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                    {formatInr(c.netExpense, indian)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                    {c.transactionCount.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                    {formatInr(c.avgTransactionValue, indian)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono-tabular text-sky-600 dark:text-sky-400">
                    {formatShare(c.sharePercent)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="sticky bottom-0 z-20 bg-slate-50 dark:bg-[#0B1120] shadow-[0_-1px_0_0_rgba(203,213,225,1)] dark:shadow-[0_-1px_0_0_rgba(51,65,85,1)]">
              <tr className="bg-slate-50 dark:bg-[#0B1120] text-sm font-semibold">
                <td className="px-4 py-3 text-slate-900 dark:text-slate-100">Total</td>
                <td className="px-4 py-3 text-right font-mono-tabular text-slate-800 dark:text-slate-200">
                  {formatInr(report.totals.grossExpense, indian)}
                </td>
                <td className="px-4 py-3 text-right font-mono-tabular text-emerald-600 dark:text-emerald-400">
                  {formatInr(report.totals.refundsCredits, indian)}
                </td>
                <td className="px-4 py-3 text-right font-mono-tabular text-sky-700 dark:text-sky-300">
                  {formatInr(report.totals.netExpense, indian)}
                </td>
                <td className="px-4 py-3 text-right font-mono-tabular text-slate-800 dark:text-slate-200">
                  {report.totals.transactionCount.toLocaleString()}
                </td>
                <td className="px-4 py-3 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                  {formatInr(
                    report.totals.transactionCount > 0
                      ? report.totals.netExpense / report.totals.transactionCount
                      : 0,
                    indian
                  )}
                </td>
                <td className="px-4 py-3 text-right font-mono-tabular text-slate-800 dark:text-slate-200">
                  100.0%
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};

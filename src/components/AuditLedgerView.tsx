import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { ProcessedReport, RuleConfig } from '../types/expense';
import { formatInr } from '../utils/formatters';
import { CopyTableActions } from './CopyTableActions';

interface AuditLedgerViewProps {
  report: ProcessedReport;
  rules: RuleConfig;
}

type AuditTab = 'ledger' | 'excluded' | 'transfers' | 'flagged' | 'currency';

export const AuditLedgerView: React.FC<AuditLedgerViewProps> = ({ report, rules }) => {
  const [tab, setTab] = useState<AuditTab>('ledger');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [yearFilter, setYearFilter] = useState('ALL');
  const indian = rules.useIndianNumberFormat;

  const filteredLedger = useMemo(() => {
    const q = search.trim().toLowerCase();
    return report.includedTransactions.filter((t) => {
      if (categoryFilter !== 'ALL' && t.category !== categoryFilter) return false;
      if (yearFilter !== 'ALL' && String(t.year) !== yearFilter) return false;
      if (!q) return true;
      return (
        t.note.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        (t.vendor ?? '').toLowerCase().includes(q) ||
        t.account.toLowerCase().includes(q) ||
        t.event.toLowerCase().includes(q)
      );
    });
  }, [report.includedTransactions, search, categoryFilter, yearFilter]);

  const auditRowsToRender = useMemo(() => {
    if (tab === 'excluded') return report.excludedReport.rows;
    if (tab === 'transfers') return report.internalTransfers.rows;
    if (tab === 'flagged') return report.flaggedDates;
    if (tab === 'currency') return report.nonInrCurrency.rows;
    return [];
  }, [tab, report]);

  return (
    <div className="space-y-4">
      {/* Segmented Audit Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-1.5">
        {(
          [
            ['ledger', `Cleaned Ledger (${report.includedTransactions.length})`],
            ['excluded', `Exclude Report (${report.excludedReport.count})`],
            ['transfers', `Internal Transfers (${report.internalTransfers.count})`],
            ['flagged', `Flagged Dates (${report.flaggedDates.length})`],
            ['currency', `Non-INR (${report.nonInrCurrency.count})`],
          ] as Array<[AuditTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === id
                ? 'bg-sky-50 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'ledger' ? (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search note, vendor, account, event..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
              >
                <option value="ALL">All Categories</option>
                {report.uniqueCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono-tabular bg-slate-50 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
              >
                <option value="ALL">All Years</option>
                {report.years.map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <CopyTableActions
              headers={['Serial No.', 'Date', 'Category', 'Vendor', 'Note', 'Account', 'Net Spend (INR)', 'Event']}
              rows={filteredLedger.slice(0, 500).map((t) => [
                t.serialNo,
                t.dateIso,
                t.category,
                t.vendor ?? '',
                t.note,
                t.account,
                formatInr(t.grossExpense - t.creditRefund, indian),
                t.event,
              ])}
            />
          </div>

          <div className="overflow-auto max-h-[540px] overscroll-contain">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 dark:bg-[#0B1120] z-20 shadow-[0_1px_0_0_rgba(226,232,240,1)] dark:shadow-[0_1px_0_0_rgba(30,41,59,1)]">
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Vendor</th>
                  <th className="px-4 py-3">Note</th>
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3 text-right">Amount (INR)</th>
                  <th className="px-4 py-3">Event</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70 text-xs">
                {filteredLedger.slice(0, 300).map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-2.5 font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {t.dateIso}
                      {t.isUpcoming && (
                        <span className="ml-1.5 text-sky-600 dark:text-sky-400">(Upcoming)</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {t.category}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {t.vendor ?? '-'}
                    </td>
                    <td
                      className="px-4 py-2.5 text-slate-800 dark:text-slate-200 max-w-xs truncate"
                      title={t.note}
                    >
                      {t.note || '-'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {t.account}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-mono-tabular font-semibold whitespace-nowrap ${
                        t.creditRefund > 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {t.creditRefund > 0
                        ? `+${formatInr(t.creditRefund, indian)}`
                        : formatInr(t.grossExpense, indian)}
                    </td>
                    <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {t.event || '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredLedger.length > 300 && (
            <div className="px-5 py-2.5 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              Showing first 300 of {filteredLedger.length.toLocaleString()} matching rows. Export `.xlsx` for the complete cleaned ledger.
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-slate-700 dark:text-slate-300">
              {tab === 'excluded' &&
                `Exclude Report = TRUE: ${report.excludedReport.count} rows · Gross Debits ${formatInr(report.excludedReport.grossDebits, indian, true)} · Credits ${formatInr(report.excludedReport.credits, indian, true)} · Net ${formatInr(report.excludedReport.netAmount, indian, true)}`}
              {tab === 'transfers' &&
                `Internal Account Transfers Excluded: ${report.internalTransfers.count} rows · Total Outflow ${formatInr(report.internalTransfers.totalOutflow, indian, true)}`}
              {tab === 'flagged' &&
                `Rows with missing/invalid dates or amounts (${report.flaggedDates.length} rows) — listed separately without guessing`}
              {tab === 'currency' &&
                (report.nonInrCurrency.count === 0
                  ? 'All rows are in INR.'
                  : `${report.nonInrCurrency.count} non-INR rows detected (${report.nonInrCurrency.currencies.map((c) => `${c.currency}: ${c.count}`).join(', ')}) — not converted`)}
            </div>

            <CopyTableActions
              headers={['Row #', 'Serial No.', 'Date', 'Category', 'Account', 'Note', 'Amount', 'Reason']}
              rows={auditRowsToRender.map((r) => [
                r.rowIndex,
                r.serialNo,
                r.dateDisplay,
                r.categoryRaw,
                r.account,
                r.note,
                formatInr(r.amountSigned, indian),
                r.reason,
              ])}
            />
          </div>

          <div className="overflow-auto max-h-[520px] overscroll-contain">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 dark:bg-[#0B1120] z-20 shadow-[0_1px_0_0_rgba(226,232,240,1)] dark:shadow-[0_1px_0_0_rgba(30,41,59,1)]">
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-3">Row</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Account</th>
                  <th className="px-4 py-3">Note</th>
                  <th className="px-4 py-3 text-right">Signed Amount</th>
                  <th className="px-4 py-3">Audit Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70 text-xs">
                {auditRowsToRender.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                      No rows in this audit bucket.
                    </td>
                  </tr>
                ) : (
                  auditRowsToRender.map((r, i) => (
                    <tr key={`${r.rowIndex}-${i}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono-tabular text-slate-500 dark:text-slate-400">
                        #{r.rowIndex}
                      </td>
                      <td className="px-4 py-2.5 font-mono-tabular text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {r.dateDisplay}
                      </td>
                      <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200">
                        {r.categoryRaw || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-slate-500 dark:text-slate-400">
                        {r.account || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200 max-w-xs truncate">
                        {r.note || '-'}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono-tabular text-slate-800 dark:text-slate-200">
                        {formatInr(r.amountSigned, indian)} {r.currency}
                      </td>
                      <td className="px-4 py-2.5 text-amber-700 dark:text-amber-300">{r.reason}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

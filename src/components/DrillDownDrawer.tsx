import React, { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { DrillDownFilter, RuleConfig } from '../types/expense';
import { formatInr } from '../utils/formatters';
import { CopyTableActions } from './CopyTableActions';

interface DrillDownDrawerProps {
  filter: DrillDownFilter | null;
  rules: RuleConfig;
  onClose: () => void;
}

export const DrillDownDrawer: React.FC<DrillDownDrawerProps> = ({
  filter,
  rules,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const indian = rules.useIndianNumberFormat;

  useEffect(() => {
    if (!filter) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [filter]);

  const filteredTxns = useMemo(() => {
    if (!filter) return [];
    const q = query.trim().toLowerCase();
    if (!q) return filter.transactions;
    return filter.transactions.filter(
      (t) =>
        t.note.toLowerCase().includes(q) ||
        t.account.toLowerCase().includes(q) ||
        (t.vendor ?? '').toLowerCase().includes(q) ||
        t.event.toLowerCase().includes(q)
    );
  }, [filter, query]);

  const netSum = useMemo(
    () => filteredTxns.reduce((sum, t) => sum + (t.grossExpense - t.creditRefund), 0),
    [filteredTxns]
  );

  if (!filter) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/40 dark:bg-black/60 backdrop-blur-xs flex justify-end overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-label={filter.title}
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#111827] border-l border-slate-200 dark:border-slate-800 h-full flex flex-col shadow-xl">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {filter.title}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{filter.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction drawer"
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1120] flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter matching transactions..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
            />
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono-tabular text-slate-700 dark:text-slate-300">
              {filteredTxns.length} txns · {formatInr(netSum, indian, true)}
            </span>
            <CopyTableActions
              headers={['Date', 'Category', 'Vendor', 'Note', 'Account', 'Net (INR)', 'Event']}
              rows={filteredTxns.map((t) => [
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
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain divide-y divide-slate-200/80 dark:divide-slate-800/70">
          {filteredTxns.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No transactions match this filter.
            </div>
          ) : (
            filteredTxns.map((t) => (
              <div
                key={t.id}
                className="px-6 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 flex items-center justify-between gap-4 text-xs"
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                    {t.note || '(No Note)'}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular">{t.dateIso}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t.category}</span>
                    {t.vendor && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-sky-600 dark:text-sky-400">{t.vendor}</span>
                      </>
                    )}
                    {t.account && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{t.account}</span>
                      </>
                    )}
                    {t.event && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-600 dark:text-amber-300">{t.event}</span>
                      </>
                    )}
                  </div>
                </div>
                <div
                  className={`font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${
                    t.creditRefund > 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {t.creditRefund > 0
                    ? `+${formatInr(t.creditRefund, indian, true)}`
                    : formatInr(t.grossExpense, indian, true)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

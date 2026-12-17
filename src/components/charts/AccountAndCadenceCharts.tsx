import React, { useState } from 'react';
import { CreditCard, Repeat } from 'lucide-react';
import {
  AccountSummary,
  RecurringItem,
  WeekdayCadence,
} from '../../types/expense';
import { formatInr, formatShare } from '../../utils/formatters';

interface AccountAndCadenceChartsProps {
  accounts: AccountSummary[];
  cadence: WeekdayCadence[];
  recurring: RecurringItem[];
  indianFormat: boolean;
  onSelectAccount?: (account: string) => void;
  onSelectRecurring?: (item: RecurringItem) => void;
}

const ACCOUNT_COLORS = ['#0EA5E9', '#10B981', '#8B5CF6', '#F59E0B', '#F43F5E', '#64748B'];

export const AccountAndCadenceCharts: React.FC<AccountAndCadenceChartsProps> = ({
  accounts,
  cadence,
  recurring,
  indianFormat,
  onSelectAccount,
  onSelectRecurring,
}) => {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);
  const maxDaySpend = Math.max(...cadence.map((d) => d.netExpense), 1);
  const peakDay = cadence.reduce(
    (best, cur) => (cur.netExpense > best.netExpense ? cur : best),
    cadence[0] ?? { dayLabel: '-', netExpense: 0, transactionCount: 0, avgSpend: 0, dayIndex: 0 }
  );
  const activeDay = hoveredDay !== null ? cadence.find((d) => d.dayIndex === hoveredDay) : peakDay;

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Payment Account Breakdown */}
      <div className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-6 flex flex-col">
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-200 dark:border-slate-800/80 mb-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            Payment Accounts
          </h3>
          <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            {accounts.length} active
          </span>
        </div>

        {accounts.length > 0 && (
          <div className="h-2.5 w-full rounded-sm overflow-hidden flex bg-slate-200 dark:bg-slate-800 mb-4">
            {accounts.map((acc, idx) => (
              <div
                key={acc.account}
                title={`${acc.account}: ${formatShare(acc.sharePercent)}`}
                style={{
                  width: `${Math.max(1.5, acc.sharePercent)}%`,
                  backgroundColor: ACCOUNT_COLORS[idx % ACCOUNT_COLORS.length],
                }}
              />
            ))}
          </div>
        )}

        <div className="divide-y divide-slate-200/80 dark:divide-slate-800/60 max-h-56 overflow-y-auto overscroll-contain pr-1">
          {accounts.map((acc, idx) => (
            <button
              key={acc.account}
              type="button"
              onClick={() => onSelectAccount?.(acc.account)}
              className="w-full text-left flex items-center justify-between text-xs py-2.5 px-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                  style={{ backgroundColor: ACCOUNT_COLORS[idx % ACCOUNT_COLORS.length] }}
                />
                <span className="truncate text-slate-800 dark:text-slate-200 font-medium">
                  {acc.account}
                </span>
                <span className="text-slate-500 font-mono-tabular">{acc.transactionCount}</span>
              </span>
              <span className="font-mono-tabular text-slate-800 dark:text-slate-200 shrink-0 ml-3">
                {formatInr(acc.netExpense, indianFormat, true)}{' '}
                <span className="text-slate-500">{formatShare(acc.sharePercent)}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Day-of-Week Spending Cadence */}
      <div className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between pb-3.5 border-b border-slate-200 dark:border-slate-800/80 mb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Day-of-Week Cadence
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Outflow distribution Mon–Sun
              </p>
            </div>
            <div className="text-right font-mono-tabular">
              <div className="text-xs font-semibold text-sky-600 dark:text-sky-400">
                {activeDay?.dayLabel}: {formatInr(activeDay?.netExpense ?? 0, indianFormat, true)}
              </div>
              <div className="text-[11px] text-slate-500">
                {activeDay?.transactionCount ?? 0} txns
              </div>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2.5 items-end h-44 pt-3">
            {cadence.map((d) => {
              const barPct = Math.max(8, Math.round((d.netExpense / maxDaySpend) * 100));
              const isPeak = d.dayLabel === peakDay.dayLabel;
              const isHovered = hoveredDay === d.dayIndex;
              return (
                <div
                  key={d.dayIndex}
                  onMouseEnter={() => setHoveredDay(d.dayIndex)}
                  onMouseLeave={() => setHoveredDay(null)}
                  className="flex flex-col items-center h-full justify-end cursor-default"
                >
                  <div className="text-[10px] font-mono-tabular text-slate-500 dark:text-slate-400 mb-1.5">
                    {d.transactionCount}
                  </div>
                  <div className="w-full flex-1 flex items-end bg-slate-100 dark:bg-[#0B1120] rounded-sm overflow-hidden">
                    <div
                      className={`w-full transition-colors ${
                        isHovered
                          ? 'bg-sky-500 dark:bg-sky-300'
                          : isPeak
                            ? 'bg-sky-600 dark:bg-sky-400'
                            : 'bg-sky-500/60 dark:bg-sky-500/55'
                      }`}
                      style={{ height: `${barPct}%` }}
                    />
                  </div>
                  <div
                    className={`text-xs font-medium mt-2 ${
                      isPeak || isHovered
                        ? 'text-sky-600 dark:text-sky-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {d.dayLabel}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recurring & High-Frequency Expenses */}
      <div className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-6 flex flex-col">
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-200 dark:border-slate-800/80 mb-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
            <Repeat className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Recurring Spend
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">3+ active months</span>
        </div>

        {recurring.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
            No recurring merchants detected across 3+ months in this slice.
          </p>
        ) : (
          <div className="divide-y divide-slate-200/80 dark:divide-slate-800/60 max-h-56 overflow-y-auto overscroll-contain pr-1">
            {recurring.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onSelectRecurring?.(item)}
                className="w-full text-left flex items-center justify-between gap-3 px-1.5 py-2.5 hover:bg-slate-100 dark:hover:bg-slate-800/50 text-xs transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                    {item.label}
                  </div>
                  <div className="text-[11px] text-slate-500 font-mono-tabular mt-0.5">
                    {item.monthsActive} mos · {item.occurrenceCount}x · Avg{' '}
                    {formatInr(item.avgAmount, indianFormat, true)}
                  </div>
                </div>
                <div className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 shrink-0">
                  {formatInr(item.totalSpend, indianFormat, true)}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

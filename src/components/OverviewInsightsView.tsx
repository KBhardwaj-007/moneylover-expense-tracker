import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  ChevronRight,
  Sliders,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  DrillDownFilter,
  MonthlyTimelinePoint,
  ProcessedReport,
  RuleConfig,
} from '../types/expense';
import {
  getIncomeCategoryLabel,
  INCOME_CATEGORIES_ORDER,
  isIncomeTransaction,
} from '../utils/expenseEngine';
import { formatInr, formatPercent, formatShare, MONTH_LABELS } from '../utils/formatters';
import { AccountAndCadenceCharts } from './charts/AccountAndCadenceCharts';
import { InteractivePieChart, PieSliceItem } from './charts/InteractivePieChart';
import { SpendTrendChart } from './charts/SpendTrendChart';

interface OverviewInsightsViewProps {
  report: ProcessedReport;
  rules: RuleConfig;
  onUpdateMonthlyBudget: (budgetInr: number) => void;
  onDrillDown: (filter: DrillDownFilter) => void;
}

export const OverviewInsightsView: React.FC<OverviewInsightsViewProps> = ({
  report,
  rules,
  onUpdateMonthlyBudget,
  onDrillDown,
}) => {
  const [filterYear, setFilterYear] = useState<number | 'all'>('all');
  const [filterAccount, setFilterAccount] = useState<string>('ALL');
  const [selectedTopYear, setSelectedTopYear] = useState<number | 'all'>('all');
  const [budgetDraft, setBudgetDraft] = useState<string>(String(rules.monthlyBudgetInr));
  const [editingBudget, setEditingBudget] = useState(false);

  const indian = rules.useIndianNumberFormat;

  const scopedTransactions = useMemo(
    () =>
      report.includedTransactions.filter((t) => {
        if (filterYear !== 'all' && t.year !== filterYear) return false;
        if (filterAccount !== 'ALL' && (t.account || 'Unspecified Account') !== filterAccount) {
          return false;
        }
        return true;
      }),
    [report.includedTransactions, filterYear, filterAccount]
  );

  const scopedExpenseTxns = useMemo(
    () => scopedTransactions.filter((t) => !isIncomeTransaction(t)),
    [scopedTransactions]
  );

  const scopedIncomeAnalytics = useMemo(() => {
    const incomeTxns = scopedTransactions.filter((t) => isIncomeTransaction(t));
    const catMap = new Map<string, { amount: number; count: number }>();
    INCOME_CATEGORIES_ORDER.forEach((label) => {
      catMap.set(label, { amount: 0, count: 0 });
    });

    let totalIncome = 0;
    incomeTxns.forEach((t) => {
      const label = getIncomeCategoryLabel(t.category, t.categoryRaw);
      if (!label) return;
      totalIncome += t.creditRefund;
      const cur = catMap.get(label) ?? { amount: 0, count: 0 };
      cur.amount += t.creditRefund;
      cur.count += 1;
      catMap.set(label, cur);
    });

    const categories = Array.from(catMap.entries())
      .map(([category, stats]) => ({
        category,
        amount: stats.amount,
        count: stats.count,
      }))
      .sort((a, b) => b.amount - a.amount);

    const activeCategories = categories.filter((c) => c.amount > 0);

    return {
      totalIncome,
      count: incomeTxns.length,
      categories,
      activeCategories,
      activeSources: activeCategories.length,
      transactions: incomeTxns,
    };
  }, [scopedTransactions]);

  const scopedAnalytics = useMemo(() => {
    let gross = 0;
    let credits = 0;
    const catMap = new Map<
      string,
      { gross: number; credits: number; net: number; count: number }
    >();
    const timelineMap = new Map<
      string,
      {
        year: number;
        monthIndex: number;
        gross: number;
        allCredits: number;
        expenseCredits: number;
        count: number;
      }
    >();
    const accMap = new Map<
      string,
      { gross: number; credits: number; count: number }
    >();
    const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayBuckets = Array.from({ length: 7 }, (_, dayIndex) => ({
      dayIndex,
      dayLabel: DAY_NAMES[dayIndex],
      netExpense: 0,
      transactionCount: 0,
    }));

    scopedTransactions.forEach((t) => {
      const ym = `${t.year}-${String(t.monthIndex + 1).padStart(2, '0')}`;
      const tCur = timelineMap.get(ym) ?? {
        year: t.year,
        monthIndex: t.monthIndex,
        gross: 0,
        allCredits: 0,
        expenseCredits: 0,
        count: 0,
      };
      tCur.gross += t.grossExpense;
      tCur.allCredits += t.creditRefund;
      if (!isIncomeTransaction(t)) {
        tCur.expenseCredits += t.creditRefund;
      }
      tCur.count += 1;
      timelineMap.set(ym, tCur);
    });

    scopedExpenseTxns.forEach((t) => {
      gross += t.grossExpense;
      credits += t.creditRefund;
      const net = t.grossExpense - t.creditRefund;

      const cCur = catMap.get(t.category) ?? { gross: 0, credits: 0, net: 0, count: 0 };
      cCur.gross += t.grossExpense;
      cCur.credits += t.creditRefund;
      cCur.net += net;
      cCur.count += 1;
      catMap.set(t.category, cCur);

      const accName = t.account || 'Unspecified Account';
      const aCur = accMap.get(accName) ?? { gross: 0, credits: 0, count: 0 };
      aCur.gross += t.grossExpense;
      aCur.credits += t.creditRefund;
      aCur.count += 1;
      accMap.set(accName, aCur);

      const dIdx = t.date.getDay();
      dayBuckets[dIdx].netExpense += net;
      dayBuckets[dIdx].transactionCount += 1;
    });

    const netTotal = gross - credits;

    const pieItems: PieSliceItem[] = Array.from(catMap.entries())
      .map(([cat, v]) => ({
        id: cat,
        label: cat,
        value: v.net,
        count: v.count,
      }))
      .sort((a, b) => b.value - a.value);

    const sortedKeys = Array.from(timelineMap.keys()).sort();
    const timeline: MonthlyTimelinePoint[] = sortedKeys.map((key, idx) => {
      const item = timelineMap.get(key)!;
      const ptNet = item.gross - item.expenseCredits;
      let momDeltaPercent: number | null = null;
      if (idx > 0) {
        const prev = timelineMap.get(sortedKeys[idx - 1])!;
        const prevNet = prev.gross - prev.expenseCredits;
        if (prevNet !== 0) {
          momDeltaPercent = ((ptNet - prevNet) / Math.abs(prevNet)) * 100;
        }
      }
      return {
        key,
        year: item.year,
        monthIndex: item.monthIndex,
        monthLabel: MONTH_LABELS[item.monthIndex],
        label: `${MONTH_LABELS[item.monthIndex]} '${String(item.year).slice(-2)}`,
        grossExpense: item.gross,
        refundsCredits: item.allCredits,
        netExpense: ptNet,
        transactionCount: item.count,
        momDeltaPercent,
      };
    });

    const accountSummaries = Array.from(accMap.entries())
      .map(([account, a]) => {
        const net = a.gross - a.credits;
        return {
          account,
          grossExpense: a.gross,
          refundsCredits: a.credits,
          netExpense: net,
          transactionCount: a.count,
          sharePercent: netTotal > 0 ? (net / netTotal) * 100 : 0,
        };
      })
      .sort((a, b) => b.netExpense - a.netExpense);

    const weekdayCadence = [1, 2, 3, 4, 5, 6, 0].map((idx) => {
      const b = dayBuckets[idx];
      return {
        ...b,
        avgSpend: b.transactionCount > 0 ? b.netExpense / b.transactionCount : 0,
      };
    });

    const activeMonthsCount = Math.max(timeline.length, 1);
    const avgMonthlySpend = netTotal / activeMonthsCount;
    const budgetUtilization =
      rules.monthlyBudgetInr > 0 ? (avgMonthlySpend / rules.monthlyBudgetInr) * 100 : 0;
    const monthsOverBudget =
      rules.monthlyBudgetInr > 0
        ? timeline.filter((m) => m.netExpense > rules.monthlyBudgetInr).length
        : 0;

    const foodSpend = catMap.get('FOOD')?.net ?? 0;
    const grocerySpend = catMap.get('GROCERY')?.net ?? 0;
    const foodGroceryTotal = foodSpend + grocerySpend;

    return {
      gross,
      credits,
      netTotal,
      catMap,
      pieItems,
      timeline,
      accountSummaries,
      weekdayCadence,
      avgMonthlySpend,
      budgetUtilization,
      monthsOverBudget,
      activeCategoriesCount: catMap.size,
      foodSpend,
      grocerySpend,
      foodGroceryTotal,
      foodSharePct: foodGroceryTotal > 0 ? (foodSpend / foodGroceryTotal) * 100 : 50,
      refundRatePct: gross > 0 ? (credits / gross) * 100 : 0,
    };
  }, [scopedTransactions, scopedExpenseTxns, rules.monthlyBudgetInr]);

  const yearMaxTotal = useMemo(() => {
    const totals = report.years.map((y) => report.yearInsights[y]?.totalNetSpend ?? 0);
    return Math.max(...totals, 1);
  }, [report]);

  const topCategoriesDisplay = useMemo(() => {
    if (selectedTopYear === 'all') {
      return report.top5CategoriesOverall.map((c) => ({
        category: c.category,
        netExpense: c.netExpense,
        sharePercent: c.sharePercent,
      }));
    }
    return report.yearInsights[selectedTopYear]?.top5Categories ?? [];
  }, [report, selectedTopYear]);

  const saveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(budgetDraft);
    if (Number.isFinite(parsed) && parsed >= 0) {
      onUpdateMonthlyBudget(parsed);
    }
    setEditingBudget(false);
  };

  const openCategoryDetails = (categoryName: string) => {
    const stats = scopedAnalytics.catMap.get(categoryName);
    const net = stats?.net ?? 0;
    const gross = stats?.gross ?? 0;
    const credits = stats?.credits ?? 0;
    const count = stats?.count ?? 0;
    const avg = count > 0 ? net / count : 0;
    const share = scopedAnalytics.netTotal > 0 ? (net / scopedAnalytics.netTotal) * 100 : 0;

    onDrillDown({
      title: `Category Details: ${categoryName}`,
      subtitle: `${count} txns · Net ${formatInr(net, indian, true)} (Gross ${formatInr(gross, indian, true)} − Credits ${formatInr(credits, indian, true)}) · Avg ${formatInr(avg, indian, true)} · ${formatShare(share)} share`,
      transactions: scopedExpenseTxns.filter((t) => t.category === categoryName),
    });
  };

  const openIncomeDetails = () => {
    const summaryParts = scopedIncomeAnalytics.activeCategories.map(
      (c) => `${c.category}: ${formatInr(c.amount, indian, true)}`
    );
    const sliceLabel = `${filterYear === 'all' ? 'All Years' : filterYear} · ${
      filterAccount === 'ALL' ? 'All Accounts' : filterAccount
    }`;
    onDrillDown({
      title: `Total Income (${sliceLabel})`,
      subtitle:
        summaryParts.length > 0
          ? summaryParts.join(' · ')
          : 'No income credits found in Award, Cashback, Refund, Gifts, Interest Money, Other Income, Salary, or Selling',
      transactions: scopedIncomeAnalytics.transactions,
    });
  };

  return (
    <div className="space-y-8">
      {/* Global Period, Account & Monthly Target Control Bar */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Scope:</span>
          <div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-md">
            <button
              type="button"
              onClick={() => setFilterYear('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                filterYear === 'all'
                  ? 'bg-white dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 shadow-xs dark:shadow-none'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              All Years
            </button>
            {report.years.map((y) => (
              <button
                key={y}
                type="button"
                onClick={() => setFilterYear(y)}
                className={`px-3 py-1.5 text-xs font-mono-tabular font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  filterYear === y
                    ? 'bg-white dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 shadow-xs dark:shadow-none'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {y}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by payment account"
            value={filterAccount}
            onChange={(e) => setFilterAccount(e.target.value)}
            className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-200 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
          >
            <option value="ALL">All Payment Accounts</option>
            {report.uniqueAccounts.map((acc) => (
              <option key={acc} value={acc}>
                {acc}
              </option>
            ))}
          </select>
        </div>

        {/* Monthly Budget Target Control */}
        <div className="flex items-center gap-3 shrink-0">
          {editingBudget ? (
            <form onSubmit={saveBudget} className="flex items-center gap-2">
              <label htmlFor="budget-input" className="text-xs text-slate-500 dark:text-slate-400">
                Monthly Target (INR):
              </label>
              <input
                id="budget-input"
                type="number"
                min={0}
                step={500}
                value={budgetDraft}
                onChange={(e) => setBudgetDraft(e.target.value)}
                className="w-28 px-2.5 py-1 text-xs font-mono-tabular bg-slate-50 dark:bg-[#0B1120] border border-sky-500/50 rounded text-slate-900 dark:text-slate-100 focus:outline-none"
                autoFocus
              />
              <button
                type="submit"
                className="px-2.5 py-1 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 dark:bg-sky-400 rounded hover:bg-sky-700 dark:hover:bg-sky-300 cursor-pointer"
              >
                Save
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setBudgetDraft(String(rules.monthlyBudgetInr));
                setEditingBudget(true);
              }}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded-md hover:border-sky-500/50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Sliders className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Monthly Target:</span>
              <span className="font-mono-tabular font-semibold text-amber-700 dark:text-amber-300">
                {formatInr(rules.monthlyBudgetInr, indian, true)}
              </span>
            </button>
          )}
        </div>
      </section>

      {/* Tier 1: Primary Financial Flow Cards (Net Expense vs Total Income) */}
      <section className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Card 1: Net Expense */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-6 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Net Expense ({filterYear === 'all' ? 'All Years' : filterYear})
                </div>
                <div className="mt-2 text-3xl font-semibold font-mono-tabular text-slate-900 dark:text-slate-100 tracking-tight">
                  {formatInr(scopedAnalytics.netTotal, indian, true)}
                </div>
              </div>
              <div className="text-right text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                <div>{scopedExpenseTxns.length.toLocaleString()} transactions</div>
                <div className="mt-0.5 text-slate-500">
                  {scopedAnalytics.activeCategoriesCount} active categories
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800/80 grid grid-cols-2 gap-4 text-xs">
              <div>
                <div className="text-slate-500 dark:text-slate-400">Gross Debits</div>
                <div className="mt-1 font-mono-tabular font-semibold text-rose-600 dark:text-rose-400 text-sm">
                  {formatInr(scopedAnalytics.gross, indian, true)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">Expense Refunds Recovered</div>
                <div className="mt-1 font-mono-tabular font-semibold text-emerald-600 dark:text-emerald-400 text-sm">
                  −{formatInr(scopedAnalytics.credits, indian, true)}{' '}
                  <span className="text-xs text-slate-500 font-normal">
                    ({scopedAnalytics.refundRatePct.toFixed(1)}%)
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Total Income (8 Categories) */}
          <button
            type="button"
            onClick={openIncomeDetails}
            className="text-left bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-emerald-500/50 rounded-lg p-6 flex flex-col justify-between transition-colors cursor-pointer group"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Income (Award, Cashback, Refund, Gifts, Interest, Other, Salary, Selling)
                </div>
                <div className="mt-2 text-3xl font-semibold font-mono-tabular text-emerald-600 dark:text-emerald-400 tracking-tight">
                  {formatInr(scopedIncomeAnalytics.totalIncome, indian, true)}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400 group-hover:translate-x-0.5 transition-transform">
                  <span>All 8 sources</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
                <div className="mt-0.5 text-xs font-mono-tabular text-slate-500">
                  {scopedIncomeAnalytics.count.toLocaleString()} credits ·{' '}
                  {scopedIncomeAnalytics.activeSources}/8 active
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              {scopedIncomeAnalytics.categories.slice(0, 4).map((item) => (
                <div key={item.category} className="min-w-0">
                  <div className="text-slate-500 dark:text-slate-400 truncate">{item.category}</div>
                  <div className="mt-1 font-mono-tabular font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {formatInr(item.amount, indian, true)}
                  </div>
                </div>
              ))}
            </div>
          </button>
        </div>

        {/* Tier 2: Supporting Operational Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Monthly Pace vs Target */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-500 dark:text-slate-400">
                Monthly Avg vs Target
              </span>
              <span
                className={`font-mono-tabular font-semibold ${
                  scopedAnalytics.budgetUtilization > 100
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {scopedAnalytics.budgetUtilization.toFixed(0)}% of target
              </span>
            </div>
            <div className="mt-2 text-2xl font-semibold font-mono-tabular text-sky-600 dark:text-sky-400">
              {formatInr(scopedAnalytics.avgMonthlySpend, indian, true)}
            </div>
            <div className="mt-3 h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-sm overflow-hidden">
              <div
                className={`h-full transition-all ${
                  scopedAnalytics.budgetUtilization > 100
                    ? 'bg-amber-500 dark:bg-amber-400'
                    : 'bg-sky-500 dark:bg-sky-400'
                }`}
                style={{ width: `${Math.min(100, Math.max(3, scopedAnalytics.budgetUtilization))}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
              <span>
                {scopedAnalytics.monthsOverBudget} of {scopedAnalytics.timeline.length} mos over
              </span>
              <span>Target {formatInr(rules.monthlyBudgetInr, indian, true)}</span>
            </div>
          </div>

          {/* Savings & Cashflow Ratio */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-500 dark:text-slate-400">
                Net Cashflow Surplus
              </span>
              <span className="text-slate-500 font-mono-tabular">Income − Net Expense</span>
            </div>
            <div
              className={`mt-2 text-2xl font-semibold font-mono-tabular ${
                scopedIncomeAnalytics.totalIncome - scopedAnalytics.netTotal >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {scopedIncomeAnalytics.totalIncome - scopedAnalytics.netTotal >= 0 ? '+' : '−'}
              {formatInr(
                Math.abs(scopedIncomeAnalytics.totalIncome - scopedAnalytics.netTotal),
                indian,
                true
              )}
            </div>
            <div className="mt-3 h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-sm overflow-hidden">
              <div
                className="h-full bg-emerald-500 dark:bg-emerald-400"
                style={{
                  width: `${
                    scopedIncomeAnalytics.totalIncome > 0
                      ? Math.min(
                          100,
                          Math.max(
                            0,
                            ((scopedIncomeAnalytics.totalIncome - scopedAnalytics.netTotal) /
                              scopedIncomeAnalytics.totalIncome) *
                              100
                          )
                        )
                      : 0
                  }%`,
                }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
              <span>
                Savings rate:{' '}
                {scopedIncomeAnalytics.totalIncome > 0
                  ? `${(((scopedIncomeAnalytics.totalIncome - scopedAnalytics.netTotal) / scopedIncomeAnalytics.totalIncome) * 100).toFixed(1)}%`
                  : '—'}
              </span>
              <span>Active {scopedAnalytics.timeline.length} mos</span>
            </div>
          </div>

          {/* FOOD vs GROCERY Split */}
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-500 dark:text-slate-400">
                FOOD &amp; GROCERY Split
              </span>
              <span className="text-slate-500 font-mono-tabular">
                {scopedAnalytics.netTotal > 0
                  ? `${((scopedAnalytics.foodGroceryTotal / scopedAnalytics.netTotal) * 100).toFixed(1)}% of spend`
                  : '—'}
              </span>
            </div>
            <div className="mt-2 text-2xl font-semibold font-mono-tabular text-slate-900 dark:text-slate-100">
              {formatInr(scopedAnalytics.foodGroceryTotal, indian, true)}
            </div>
            <div className="mt-3 h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-sm overflow-hidden flex">
              <div
                className="h-full bg-sky-500 dark:bg-sky-400"
                style={{ width: `${scopedAnalytics.foodSharePct}%` }}
              />
              <div
                className="h-full bg-emerald-500 dark:bg-emerald-400"
                style={{ width: `${100 - scopedAnalytics.foodSharePct}%` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs font-mono-tabular">
              <span className="text-sky-600 dark:text-sky-400">
                FOOD {formatInr(scopedAnalytics.foodSpend, indian, true)}
              </span>
              <span className="text-emerald-600 dark:text-emerald-400">
                GROCERY {formatInr(scopedAnalytics.grocerySpend, indian, true)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Full-Width Section: Monthly Spend, Credits & Net Expense Trends */}
      <SpendTrendChart
        report={report}
        timeline={scopedAnalytics.timeline}
        monthlyBudgetInr={rules.monthlyBudgetInr}
        indianFormat={indian}
        onSelectMonthPoint={(year, monthIndex) =>
          onDrillDown({
            title: `${MONTH_LABELS[monthIndex]} ${year} Transactions`,
            subtitle: `${filterAccount === 'ALL' ? 'All Accounts' : filterAccount} (Spends, Income & Refunds)`,
            transactions: scopedTransactions.filter(
              (t) => t.year === year && t.monthIndex === monthIndex
            ),
          })
        }
      />

      {/* Category Distribution & Top Spenders */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7 flex flex-col">
          <InteractivePieChart
            title="Category Expense Share"
            subtitle={`All ${scopedAnalytics.pieItems.length} categories listed · Click any slice or row for details`}
            items={scopedAnalytics.pieItems}
            indianFormat={indian}
            centerLabel={filterYear === 'all' ? 'All Years Net' : `${filterYear} Net`}
            showAllCategories={true}
            onSelectSlice={(slice) => openCategoryDetails(slice.label)}
          />
        </div>

        <div className="xl:col-span-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-800/80 mb-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Top 5 Categories &amp; Vendors
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Highest net spend drivers by period
                </p>
              </div>
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-md p-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedTopYear('all')}
                  className={`px-2 py-1 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                    selectedTopYear === 'all'
                      ? 'bg-white dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 font-medium shadow-xs dark:shadow-none'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  All
                </button>
                {report.years.map((y) => (
                  <button
                    key={y}
                    type="button"
                    onClick={() => setSelectedTopYear(y)}
                    className={`px-2 py-1 text-xs font-mono-tabular rounded transition-colors cursor-pointer whitespace-nowrap ${
                      selectedTopYear === y
                        ? 'bg-white dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 font-medium shadow-xs dark:shadow-none'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {y}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3.5">
              {topCategoriesDisplay.map((cat, idx) => (
                <button
                  key={cat.category}
                  type="button"
                  onClick={() =>
                    onDrillDown({
                      title: `${cat.category} (${selectedTopYear === 'all' ? 'All Years' : selectedTopYear})`,
                      subtitle: `${formatInr(cat.netExpense, indian, true)} · ${formatShare(cat.sharePercent)} share`,
                      transactions: report.includedTransactions.filter(
                        (t) =>
                          !isIncomeTransaction(t) &&
                          t.category === cat.category &&
                          (selectedTopYear === 'all' || t.year === selectedTopYear)
                      ),
                    })
                  }
                  className="w-full text-left group cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-800 dark:text-slate-200 group-hover:text-sky-600 dark:group-hover:text-sky-300 transition-colors font-medium">
                      {idx + 1}. {cat.category}
                    </span>
                    <span className="font-mono-tabular text-slate-800 dark:text-slate-200">
                      {formatInr(cat.netExpense, indian, true)}{' '}
                      <span className="text-slate-500">({formatShare(cat.sharePercent)})</span>
                    </span>
                  </div>
                  <div className="h-2 bg-slate-200 dark:bg-slate-800 rounded-sm overflow-hidden">
                    <div
                      className="h-full bg-sky-500/85 dark:bg-sky-500/80 group-hover:bg-sky-600 dark:group-hover:bg-sky-400 transition-colors"
                      style={{ width: `${Math.min(100, Math.max(2, cat.sharePercent))}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-200 dark:border-slate-800 pt-4 mt-6">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
              Top 5 Named Vendors (FOOD &amp; GROCERY)
            </div>
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800/50">
              {report.top5VendorsOverall.map((v) => (
                <button
                  key={`${v.category}-${v.vendor}`}
                  type="button"
                  onClick={() =>
                    onDrillDown({
                      title: `Vendor: ${v.vendor} (${v.category})`,
                      subtitle: `${v.orderCount} orders · Avg ${formatInr(v.avgOrderValue, indian, true)}`,
                      transactions: report.includedTransactions.filter(
                        (t) => t.category === v.category && t.vendor === v.vendor
                      ),
                    })
                  }
                  className="w-full flex items-center justify-between text-xs py-2 px-1.5 hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
                >
                  <span className="text-slate-800 dark:text-slate-200">
                    {v.vendor} <span className="text-slate-500">· {v.category}</span>
                  </span>
                  <span className="font-mono-tabular text-slate-800 dark:text-slate-200">
                    {formatInr(v.netExpense, indian, true)}{' '}
                    <span className="text-slate-500">({v.orderCount})</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Channels, Weekday Cadence & Recurring Spend */}
      <AccountAndCadenceCharts
        accounts={scopedAnalytics.accountSummaries}
        cadence={scopedAnalytics.weekdayCadence}
        recurring={report.recurringItems}
        indianFormat={indian}
        onSelectAccount={(account) =>
          onDrillDown({
            title: `Account: ${account}`,
            subtitle: `${filterYear === 'all' ? 'All Years' : filterYear}`,
            transactions: scopedExpenseTxns.filter(
              (t) => (t.account || 'Unspecified Account') === account
            ),
          })
        }
        onSelectRecurring={(item) =>
          onDrillDown({
            title: `Recurring: ${item.label}`,
            subtitle: `${item.monthsActive} active months · ${item.occurrenceCount} occurrences`,
            transactions: report.includedTransactions.filter((t) => {
              const baseLabel =
                t.vendor && !t.vendor.startsWith('Other ')
                  ? `${t.vendor} (${t.category})`
                  : t.note.trim();
              return `${t.category}::${baseLabel.toLowerCase()}` === item.key;
            }),
          })
        }
      />

      {/* Full-Width Section: Annual Net Spend & Extremes */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-6">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800/80 mb-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Annual Net Spend &amp; Monthly Extremes
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Year-over-year progression with peak and lowest spending months per year · Click any year to inspect
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            {report.years.length} {report.years.length === 1 ? 'Year' : 'Years'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {report.years.map((year, idx) => {
            const insight = report.yearInsights[year];
            const total = insight?.totalNetSpend ?? 0;
            const prevTotal =
              idx > 0 ? report.yearInsights[report.years[idx - 1]]?.totalNetSpend ?? 0 : null;
            const yoyPct =
              prevTotal && prevTotal !== 0
                ? ((total - prevTotal) / Math.abs(prevTotal)) * 100
                : null;
            const barHeightPct = Math.max(10, Math.round((total / yearMaxTotal) * 100));

            return (
              <button
                key={year}
                type="button"
                onClick={() =>
                  onDrillDown({
                    title: `Year ${year} Expense Transactions`,
                    subtitle: `${formatInr(total, indian, true)} total net spend`,
                    transactions: report.includedTransactions.filter(
                      (t) => t.year === year && !isIncomeTransaction(t)
                    ),
                  })
                }
                className="group text-left bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800/90 hover:border-sky-500/50 rounded-md p-4 transition-colors cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono-tabular font-semibold text-sm text-slate-900 dark:text-slate-100">
                      {year}
                    </span>
                    {yoyPct !== null && (
                      <span
                        className={`font-mono-tabular inline-flex items-center gap-0.5 font-medium ${
                          yoyPct > 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {yoyPct > 0 ? (
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        ) : (
                          <ArrowDownRight className="w-3.5 h-3.5" />
                        )}
                        {formatPercent(yoyPct)}
                      </span>
                    )}
                  </div>

                  <div className="h-20 flex items-end mt-3 mb-3">
                    <div className="w-full bg-slate-200/80 dark:bg-slate-800/60 rounded-sm h-full flex items-end overflow-hidden">
                      <div
                        className="w-full bg-sky-500/85 dark:bg-sky-500/80 group-hover:bg-sky-600 dark:group-hover:bg-sky-400 transition-colors rounded-sm"
                        style={{ height: `${barHeightPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="text-lg font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                    {formatInr(total, indian, true)}
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-200 dark:border-slate-800/80 space-y-1 text-xs font-mono-tabular">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Peak</span>
                    <span className="text-rose-600 dark:text-rose-400">
                      {insight?.highestMonth
                        ? `${insight.highestMonth.monthLabel} · ${formatInr(insight.highestMonth.amount, indian, true)}`
                        : '—'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500 dark:text-slate-400">Lowest</span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {insight?.lowestMonth
                        ? `${insight.lowestMonth.monthLabel} · ${formatInr(insight.lowestMonth.amount, indian, true)}`
                        : '—'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Actionable Signals & Events */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 2x Monthly Anomalies */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-6">
          <div className="flex items-center justify-between pb-3.5 border-b border-slate-200 dark:border-slate-800/80 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                Unusual Months (&gt;2x Avg)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Category spikes above 2x average
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-amber-600 dark:text-amber-400">
              {report.anomalies2x.length} flagged
            </span>
          </div>

          {report.anomalies2x.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              No monthly category spends exceeded 2x their active monthly average.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800/60 max-h-80 overflow-y-auto overscroll-contain pr-1">
              {report.anomalies2x.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() =>
                    onDrillDown({
                      title: `${a.category} — ${a.monthLabel} ${a.year}`,
                      subtitle: `${a.ratio.toFixed(2)}x monthly average (${formatInr(a.monthlyAverage, indian, true)})`,
                      transactions: report.includedTransactions.filter(
                        (t) =>
                          t.year === a.year &&
                          t.monthIndex === a.monthIndex &&
                          t.category === a.category
                      ),
                    })
                  }
                  className="w-full text-left py-3 px-1.5 hover:bg-slate-100 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {a.category} · {a.monthLabel} {a.year}
                    </span>
                    <span className="font-mono-tabular font-semibold text-amber-600 dark:text-amber-400">
                      {a.ratio.toFixed(1)}x
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                    <span>Spend: {formatInr(a.monthSpend, indian, true)}</span>
                    <span>Avg: {formatInr(a.monthlyAverage, indian, true)}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Category YoY Trends */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-6">
          <div className="pb-3.5 border-b border-slate-200 dark:border-slate-800/80 mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              Category YoY Shifts
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Comparing earliest vs latest year spend
            </p>
          </div>

          {report.categoryTrends.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              Upload at least 2 years of data to analyze multi-year category trends.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800/60 max-h-80 overflow-y-auto overscroll-contain pr-1">
              {report.categoryTrends.map((t) => (
                <div
                  key={t.category}
                  className="flex items-center justify-between py-3 px-1.5 text-xs"
                >
                  <div className="min-w-0 pr-3">
                    <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                      {t.category}
                    </div>
                    <div className="text-slate-500 dark:text-slate-400 font-mono-tabular mt-0.5">
                      {t.firstYear}: {formatInr(t.firstYearSpend, indian)} → {t.lastYear}:{' '}
                      {formatInr(t.lastYearSpend, indian)}
                    </div>
                  </div>
                  <div
                    className={`font-mono-tabular text-right shrink-0 ${
                      t.direction === 'rising'
                        ? 'text-rose-600 dark:text-rose-400'
                        : t.direction === 'falling'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <div className="inline-flex items-center gap-1 font-semibold">
                      {t.direction === 'rising' ? (
                        <TrendingUp className="w-3 h-3" />
                      ) : t.direction === 'falling' ? (
                        <TrendingDown className="w-3 h-3" />
                      ) : null}
                      {formatPercent(t.changePercent)}
                    </div>
                    <div>
                      {t.changeInr >= 0 ? '+' : ''}
                      {formatInr(t.changeInr, indian)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Event-Wise Totals (Expenses Only) */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-6">
          <div className="flex items-center justify-between pb-3.5 border-b border-slate-200 dark:border-slate-800/80 mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-2">
                <Calendar className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                Event-Wise Totals
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Expenses only · Credits excluded
              </p>
            </div>
            <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
              {report.eventTotals.length} events
            </span>
          </div>

          {report.eventTotals.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              No expense rows have values in the Event column.
            </p>
          ) : (
            <div className="divide-y divide-slate-200/80 dark:divide-slate-800/60 max-h-80 overflow-y-auto overscroll-contain pr-1">
              {report.eventTotals.map((ev) => (
                <button
                  key={ev.event}
                  type="button"
                  onClick={() =>
                    onDrillDown({
                      title: `Event: ${ev.event} (Expenses Only)`,
                      subtitle: `${ev.transactionCount} expense transactions · Top category: ${ev.topCategory} · Credits excluded`,
                      transactions: report.includedTransactions.filter(
                        (t) => t.event.trim() === ev.event && t.grossExpense > 0
                      ),
                    })
                  }
                  className="w-full text-left py-3 px-1.5 hover:bg-slate-100 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                      {ev.event}
                    </span>
                    <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                      {formatInr(ev.grossExpense, indian, true)}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {ev.transactionCount} expenses · Top: {ev.topCategory}
                    </span>
                    <span className="font-mono-tabular">{ev.years.join(', ')}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { Plus, Tag } from 'lucide-react';
import {
  DrillDownFilter,
  ProcessedReport,
  RuleConfig,
  UnmatchedNoteGroup,
} from '../types/expense';
import { formatInr, formatShare } from '../utils/formatters';
import { InteractivePieChart } from './charts/InteractivePieChart';
import { CopyTableActions } from './CopyTableActions';

interface VendorBreakdownViewProps {
  report: ProcessedReport;
  rules: RuleConfig;
  onAssignNoteToVendor: (
    noteKeyword: string,
    vendorName: string,
    targetCategory: 'FOOD' | 'GROCERY'
  ) => void;
  onDrillDown: (filter: DrillDownFilter) => void;
}

export const VendorBreakdownView: React.FC<VendorBreakdownViewProps> = ({
  report,
  rules,
  onAssignNoteToVendor,
  onDrillDown,
}) => {
  const [activeTab, setActiveTab] = useState<'FOOD' | 'GROCERY'>('FOOD');
  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [keywordInput, setKeywordInput] = useState('');
  const [selectedVendor, setSelectedVendor] = useState('');
  const [newVendorName, setNewVendorName] = useState('');

  const indian = rules.useIndianNumberFormat;
  const vendors = activeTab === 'FOOD' ? report.foodVendors : report.groceryVendors;
  const unmatchedNotes =
    activeTab === 'FOOD' ? report.unmatchedFoodNotes : report.unmatchedGroceryNotes;

  const existingVendorNames = useMemo(
    () =>
      Array.from(
        new Set(
          rules.vendorRules
            .filter((r) => r.targetCategory === activeTab)
            .map((r) => r.vendorName)
        )
      ),
    [rules.vendorRules, activeTab]
  );

  const exportHeaders = [
    'Category',
    'Vendor',
    'Gross Expense (INR)',
    'Refunds / Credits (INR)',
    'Net Spend (INR)',
    'Orders',
    'Avg Order Value (INR)',
    'Category Share (%)',
  ];

  const exportRows = useMemo(
    () =>
      vendors.map((v) => [
        v.category,
        v.vendor,
        formatInr(v.grossExpense, indian),
        formatInr(v.refundsCredits, indian),
        formatInr(v.netExpense, indian),
        v.orderCount,
        formatInr(v.avgOrderValue, indian),
        formatShare(v.shareOfCategoryPercent),
      ]),
    [vendors, indian]
  );

  const openTagEditor = (u: UnmatchedNoteGroup) => {
    setEditingNoteKey(u.noteKey);
    setKeywordInput(u.displayNote);
    setSelectedVendor(existingVendorNames[0] ?? '__new__');
    setNewVendorName('');
  };

  const submitTag = (e: React.FormEvent) => {
    e.preventDefault();
    const targetVendor =
      selectedVendor === '__new__' ? newVendorName.trim() : selectedVendor.trim();
    const cleanKeyword = keywordInput.trim();
    if (!targetVendor || !cleanKeyword) return;
    onAssignNoteToVendor(cleanKeyword, targetVendor, activeTab);
    setEditingNoteKey(null);
  };

  return (
    <div className="space-y-6">
      {/* Category Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setActiveTab('FOOD');
              setEditingNoteKey(null);
            }}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'FOOD'
                ? 'bg-sky-50 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
            }`}
          >
            FOOD Vendors ({report.foodVendors.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('GROCERY');
              setEditingNoteKey(null);
            }}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'GROCERY'
                ? 'bg-sky-50 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-500/30'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 border border-transparent'
            }`}
          >
            GROCERY Vendors ({report.groceryVendors.length})
          </button>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          {activeTab === 'FOOD'
            ? 'EatClub groups LeanCrust Pizza, Box8, and Mojo Pizza · Brands matched case-insensitively'
            : 'Grocery brands (Blinkit, Zepto, Instamart, BigBasket, DMart) auto-placed under GROCERY'}
        </div>
      </div>

      {/* Vendor Share Pie Chart & Order Value Comparison */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-6 flex flex-col">
          <InteractivePieChart
            title={`${activeTab} Vendor Spend Share`}
            subtitle="Hover any slice or click to inspect vendor orders"
            items={vendors.map((v) => ({
              id: v.vendor,
              label: v.vendor,
              value: v.netExpense,
              count: v.orderCount,
            }))}
            indianFormat={indian}
            centerLabel={`${activeTab} Net`}
            onSelectSlice={(slice) =>
              onDrillDown({
                title: `${activeTab} Vendor: ${slice.label}`,
                subtitle: `${slice.count ?? 0} orders · ${formatInr(slice.value, indian, true)}`,
                transactions: report.includedTransactions.filter(
                  (t) => t.category === activeTab && t.vendor === slice.label
                ),
              })
            }
          />
        </div>

        <div className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Order Volume & Average Order Value ({activeTab})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-4">
              Compare total spend against order frequency per brand
            </p>
            <div className="space-y-3">
              {vendors.slice(0, 7).map((v) => {
                const maxV = Math.max(...vendors.map((x) => x.netExpense), 1);
                const wPct = Math.max(3, (v.netExpense / maxV) * 100);
                return (
                  <button
                    key={v.vendor}
                    type="button"
                    onClick={() =>
                      onDrillDown({
                        title: `${activeTab} Vendor: ${v.vendor}`,
                        subtitle: `${v.orderCount} orders · Avg ${formatInr(v.avgOrderValue, indian, true)}`,
                        transactions: report.includedTransactions.filter(
                          (t) => t.category === activeTab && t.vendor === v.vendor
                        ),
                      })
                    }
                    className="w-full text-left group cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium text-slate-800 dark:text-slate-200 group-hover:text-sky-600 dark:group-hover:text-sky-300">
                        {v.vendor}
                      </span>
                      <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                        {v.orderCount} orders · AOV {formatInr(v.avgOrderValue, indian, true)}
                      </span>
                    </div>
                    <div className="h-2 bg-slate-200 dark:bg-slate-800 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-emerald-500/85 dark:bg-emerald-500/80 group-hover:bg-emerald-600 dark:group-hover:bg-emerald-400 transition-colors"
                        style={{ width: `${wPct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Vendor Summary Table */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {activeTab} Vendor Spend Summary
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any vendor row to view all matching orders
            </p>
          </div>
          <CopyTableActions headers={exportHeaders} rows={exportRows} />
        </div>

        <div className="overflow-auto max-h-[62vh] overscroll-contain">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-[#0B1120] shadow-[0_1px_0_0_rgba(226,232,240,1)] dark:shadow-[0_1px_0_0_rgba(30,41,59,1)]">
              <tr className="bg-slate-50 dark:bg-[#0B1120] text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3 text-right">Gross (INR)</th>
                <th className="px-4 py-3 text-right">Credits (INR)</th>
                <th className="px-4 py-3 text-right">Net Spend (INR)</th>
                <th className="px-4 py-3 text-right">Orders</th>
                <th className="px-4 py-3 text-right">Avg Order Value</th>
                <th className="px-4 py-3 text-right">Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70 text-sm">
              {vendors.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                    No transactions found under {activeTab}.
                  </td>
                </tr>
              ) : (
                vendors.map((v) => (
                  <tr
                    key={v.vendor}
                    onClick={() =>
                      onDrillDown({
                        title: `${activeTab} Vendor: ${v.vendor}`,
                        subtitle: `${v.orderCount} orders · Avg ${formatInr(v.avgOrderValue, indian, true)}`,
                        transactions: report.includedTransactions.filter(
                          (t) => t.category === activeTab && t.vendor === v.vendor
                        ),
                      })
                    }
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                      <div className="flex items-center gap-2">
                        <span>{v.vendor}</span>
                        {v.vendor === 'EatClub' && (
                          <span className="text-xs text-slate-500 dark:text-slate-400">
                            (LeanCrust / Box8 / Mojo)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                      {formatInr(v.grossExpense, indian)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-emerald-600 dark:text-emerald-400">
                      {v.refundsCredits > 0 ? formatInr(v.refundsCredits, indian) : '0.00'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                      {formatInr(v.netExpense, indian)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                      {v.orderCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                      {formatInr(v.avgOrderValue, indian)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-tabular text-sky-600 dark:text-sky-400">
                      {formatShare(v.shareOfCategoryPercent)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Unmatched Notes Review ("Other Food Vendors" / "Other Grocery Vendors") */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Unmatched Notes in &ldquo;Other {activeTab === 'FOOD' ? 'Food' : 'Grocery'} Vendors&rdquo;
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Review unique unmatched notes and assign a keyword rule in one click to recalculate
            </p>
          </div>
          <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            {unmatchedNotes.length} unique notes
          </span>
        </div>

        {unmatchedNotes.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-emerald-600 dark:text-emerald-400">
            All {activeTab} transactions matched named vendor rules. Zero unmatched notes remaining.
          </div>
        ) : (
          <div className="divide-y divide-slate-200/80 dark:divide-slate-800/70 max-h-[420px] overflow-y-auto overscroll-contain">
            {unmatchedNotes.map((u) => {
              const isEditing = editingNoteKey === u.noteKey;
              return (
                <div key={u.noteKey} className="px-5 py-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                        {u.displayNote}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular mt-0.5">
                        {u.orderCount} {u.orderCount === 1 ? 'order' : 'orders'} ·{' '}
                        {formatInr(u.totalNetSpend, indian, true)}
                        {u.sampleAccounts.length > 0
                          ? ` · ${u.sampleAccounts.join(', ')}`
                          : ''}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => (isEditing ? setEditingNoteKey(null) : openTagEditor(u))}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 rounded-md hover:bg-sky-100 dark:hover:bg-sky-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Tag className="w-3.5 h-3.5" />
                      {isEditing ? 'Cancel' : 'Assign Vendor'}
                    </button>
                  </div>

                  {isEditing && (
                    <form
                      onSubmit={submitTag}
                      className="bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-md p-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                    >
                      <div className="sm:col-span-4">
                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                          Keyword to match (case-insensitive)
                        </label>
                        <input
                          type="text"
                          value={keywordInput}
                          onChange={(e) => setKeywordInput(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
                          required
                        />
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                          Target Vendor
                        </label>
                        <select
                          value={selectedVendor}
                          onChange={(e) => setSelectedVendor(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
                        >
                          {existingVendorNames.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                          <option value="__new__">+ New Vendor Name</option>
                        </select>
                      </div>

                      {selectedVendor === '__new__' && (
                        <div className="sm:col-span-3">
                          <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                            New Vendor Name
                          </label>
                          <input
                            type="text"
                            value={newVendorName}
                            onChange={(e) => setNewVendorName(e.target.value)}
                            placeholder="e.g. Haldiram"
                            className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
                            required
                          />
                        </div>
                      )}

                      <div
                        className={
                          selectedVendor === '__new__'
                            ? 'sm:col-span-2'
                            : 'sm:col-span-5 flex justify-end'
                        }
                      >
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 dark:bg-sky-400 rounded hover:bg-sky-700 dark:hover:bg-sky-300 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Save & Apply
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

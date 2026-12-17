import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface FormulaItem {
  title: string;
  description: string;
  formula: string;
}

const FORMULAS: FormulaItem[] = [
  {
    title: 'Helper Column: Year & Month',
    description: 'Add two helper columns alongside your MoneyLover-17Dec26 sheet (assuming Date is in Column G):',
    formula: 'Year:  =YEAR(G2)\nMonth: =TEXT(G2,"mmm")',
  },
  {
    title: 'Gross Expense by Category (Negative Amounts as Positive)',
    description: 'Sums only debits (<0), excluding Exclude Report = TRUE and internal transfers:',
    formula:
      '=ABS(SUMIFS(\'MoneyLover-17Dec26\'!$C:$C, \'MoneyLover-17Dec26\'!$D:$D, $A2, \'MoneyLover-17Dec26\'!$C:$C, "<0", \'MoneyLover-17Dec26\'!$I:$I, FALSE))',
  },
  {
    title: 'Refunds / Credits by Category',
    description: 'Sums only positive credit/refund entries (>0) for the category in $A2:',
    formula:
      '=SUMIFS(\'MoneyLover-17Dec26\'!$C:$C, \'MoneyLover-17Dec26\'!$D:$D, $A2, \'MoneyLover-17Dec26\'!$C:$C, ">0", \'MoneyLover-17Dec26\'!$I:$I, FALSE)',
  },
  {
    title: 'Net Spend for Category & Year (Year-Wise Matrix Cell)',
    description: 'Uses helper Year column ($J:$J) and multiplies by -1 so debits become positive net spend:',
    formula:
      '=-SUMIFS(\'MoneyLover-17Dec26\'!$C:$C, \'MoneyLover-17Dec26\'!$D:$D, $A2, \'MoneyLover-17Dec26\'!$J:$J, B$1, \'MoneyLover-17Dec26\'!$I:$I, FALSE)',
  },
  {
    title: 'Month-Wise Net Spend Cell (Category + Year + Month)',
    description: 'Uses helper Year ($J:$J) and Month ($K:$K) columns for a specific year in cell $B$1 and month header in B$2:',
    formula:
      '=-SUMIFS(\'MoneyLover-17Dec26\'!$C:$C, \'MoneyLover-17Dec26\'!$D:$D, $A3, \'MoneyLover-17Dec26\'!$J:$J, $B$1, \'MoneyLover-17Dec26\'!$K:$K, B$2, \'MoneyLover-17Dec26\'!$I:$I, FALSE)',
  },
  {
    title: 'EatClub Sub-Vendor Wildcard Spend (LeanCrust + Box8 + Mojo Pizza)',
    description: 'Matches multiple brand keywords in the Note column ($B:$B) using SUMPRODUCT/SUMIFS:',
    formula:
      '=-SUM(SUMIFS(\'MoneyLover-17Dec26\'!$C:$C, \'MoneyLover-17Dec26\'!$B:$B, {"*leancrust*","*box8*","*mojo pizza*","*eatclub*"}, \'MoneyLover-17Dec26\'!$I:$I, FALSE))',
  },
];

export const ExcelFormulasView: React.FC = () => {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const handleCopy = async (idx: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          SUMIFS Formula Reference for Excel
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Assumes sheet{' '}
          <span className="font-mono-tabular text-slate-800 dark:text-slate-200">
            MoneyLover-17Dec26
          </span>{' '}
          with Note (B), Amount in INR (C), Category (D), Date (G), Exclude Report (I), plus helper
          columns Year (J) and Month (K). Or click{' '}
          <span className="text-sky-600 dark:text-sky-400">Export .xlsx</span> above to download the
          pre-cleaned workbook with helper columns already added.
        </p>

        <div className="mt-5 space-y-4">
          {FORMULAS.map((item, idx) => (
            <div
              key={item.title}
              className="bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-md p-4 space-y-2"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {item.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {item.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(idx, item.formula)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded hover:border-slate-400 dark:hover:border-slate-500 cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {copiedIdx === idx ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  )}
                  {copiedIdx === idx ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="text-xs font-mono-tabular text-sky-700 dark:text-sky-300 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800/80 rounded p-3 overflow-x-auto">
                {item.formula}
              </pre>
            </div>
          ))}
        </div>
      </div>

      {/* Pivot Table Blueprint */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Excel Pivot Table Setup (Using Cleaned Ledger Sheet)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded p-3.5">
            <div className="font-semibold text-sky-700 dark:text-sky-300 mb-1.5">Filters</div>
            <div className="text-slate-700 dark:text-slate-300 space-y-1">
              <div>• Upcoming (Optional)</div>
              <div>• Account</div>
              <div>• Event</div>
            </div>
          </div>
          <div className="bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded p-3.5">
            <div className="font-semibold text-sky-700 dark:text-sky-300 mb-1.5">Rows</div>
            <div className="text-slate-700 dark:text-slate-300 space-y-1">
              <div>1. Category</div>
              <div>2. Vendor (for FOOD / GROCERY)</div>
            </div>
          </div>
          <div className="bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded p-3.5">
            <div className="font-semibold text-sky-700 dark:text-sky-300 mb-1.5">Columns</div>
            <div className="text-slate-700 dark:text-slate-300 space-y-1">
              <div>• Year (for Year-Wise Matrix)</div>
              <div>• Month (for Month-Wise Matrix)</div>
            </div>
          </div>
          <div className="bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded p-3.5">
            <div className="font-semibold text-sky-700 dark:text-sky-300 mb-1.5">Values</div>
            <div className="text-slate-700 dark:text-slate-300 space-y-1">
              <div>• Sum of Net Spend (INR)</div>
              <div>• Sum of Gross Expense (INR)</div>
              <div>• Count of Serial No.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

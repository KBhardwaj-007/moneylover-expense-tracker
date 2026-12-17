import {
  AccountSummary,
  Anomaly2x,
  CategorySummary,
  CategoryTrend,
  CleanedTransaction,
  ColumnMapping,
  EventTotal,
  ExcludedOrAuditRow,
  IncomeCategoryItem,
  IncomeSummary,
  MonthMatrixRow,
  MonthlyTimelinePoint,
  ProcessedReport,
  RecurringItem,
  RuleConfig,
  UnmatchedNoteGroup,
  VendorSummary,
  WeekdayCadence,
  YearInsight,
  YearMatrixRow,
} from '../types/expense';
import {
  isExcludeFlagTrue,
  parseAmountNumber,
  parseFlexibleDate,
} from './excelParser';
import { MONTH_LABELS } from './formatters';

export const INCOME_CATEGORIES_ORDER = [
  'Salary',
  'Interest Money',
  'Cashback',
  'Award',
  'Refund',
  'Gifts',
  'Other Income',
  'Selling',
] as const;

const INCOME_CATEGORY_MAP: Record<string, string> = {
  award: 'Award',
  cashback: 'Cashback',
  refund: 'Refund',
  gifts: 'Gifts',
  'interest money': 'Interest Money',
  'other income': 'Other Income',
  salary: 'Salary',
  selling: 'Selling',
};

export function getIncomeCategoryLabel(category: string, categoryRaw?: string): string | null {
  const norm = category.trim().replace(/\s+/g, ' ').toLowerCase();
  if (INCOME_CATEGORY_MAP[norm]) return INCOME_CATEGORY_MAP[norm];
  if (categoryRaw) {
    const rawNorm = categoryRaw.trim().replace(/\s+/g, ' ').toLowerCase();
    if (INCOME_CATEGORY_MAP[rawNorm]) return INCOME_CATEGORY_MAP[rawNorm];
  }
  return null;
}

export function isIncomeTransaction(t: Pick<CleanedTransaction, 'category' | 'categoryRaw' | 'creditRefund'>): boolean {
  return t.creditRefund > 0 && getIncomeCategoryLabel(t.category, t.categoryRaw) !== null;
}

function toTitleCase(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : ''))
    .join(' ');
}

function formatDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeCategory(rawCategory: string, rules: RuleConfig): string {
  const trimmed = rawCategory.trim().replace(/\s+/g, ' ');
  if (!trimmed) return 'Uncategorized';
  const lower = trimmed.toLowerCase();

  for (const rename of rules.categoryRenames) {
    if (!rename.enabled) continue;
    if (rename.from.trim().toLowerCase() === lower) {
      return rename.to.trim();
    }
  }

  return toTitleCase(trimmed);
}

function matchVendorRule(
  note: string,
  normalizedCategory: string,
  rules: RuleConfig
): { category: string; vendor: string | null } {
  const lowerNote = note.toLowerCase();
  const isFoodOrGrocery = normalizedCategory === 'FOOD' || normalizedCategory === 'GROCERY';

  if (isFoodOrGrocery) {
    for (const rule of rules.vendorRules) {
      if (!rule.enabled) continue;
      for (const kw of rule.keywords) {
        const cleanKw = kw.trim().toLowerCase();
        if (cleanKw && lowerNote.includes(cleanKw)) {
          // Place brand under its designated FOOD or GROCERY category
          return {
            category: rule.targetCategory,
            vendor: rule.vendorName,
          };
        }
      }
    }

    return {
      category: normalizedCategory,
      vendor: normalizedCategory === 'FOOD' ? 'Other Food Vendors' : 'Other Grocery Vendors',
    };
  }

  return {
    category: normalizedCategory,
    vendor: null,
  };
}

function isInternalTransfer(
  account: string,
  categoryRaw: string,
  note: string,
  rules: RuleConfig
): string | null {
  const catLower = categoryRaw.trim().toLowerCase();
  // Never exclude rows explicitly categorized under Expenses / Expense (e.g. credit card payments counted as expenses)
  if (catLower === 'expenses' || catLower === 'expense') {
    return null;
  }

  const haystacks = [
    { label: 'Account', val: account.toLowerCase() },
    { label: 'Category', val: catLower },
    { label: 'Note', val: note.toLowerCase() },
  ];

  for (const kw of rules.transferKeywords) {
    const clean = kw.trim().toLowerCase();
    if (!clean) continue;
    for (const h of haystacks) {
      if (h.val.includes(clean)) {
        return `Matched "${kw}" in ${h.label}`;
      }
    }
  }
  return null;
}

export function processExpenseDataset(
  rawRows: Record<string, unknown>[],
  mapping: ColumnMapping,
  rules: RuleConfig
): ProcessedReport {
  const includedTransactions: CleanedTransaction[] = [];
  const excludedRows: ExcludedOrAuditRow[] = [];
  const transferRows: ExcludedOrAuditRow[] = [];
  const flaggedDates: ExcludedOrAuditRow[] = [];
  const nonInrRows: ExcludedOrAuditRow[] = [];

  let totalRawNonBlankRows = 0;
  let upcomingCount = 0;
  let upcomingNetTotal = 0;
  let upcomingExcludedCount = 0;

  let excludedGrossDebits = 0;
  let excludedCredits = 0;

  let transferOutflow = 0;
  let transferInflow = 0;

  const refDate = parseFlexibleDate(rules.referenceDateIso) ?? new Date(2026, 11, 17);

  rawRows.forEach((raw, idx) => {
    const serialNo = String(raw[mapping.serialNo] ?? idx + 1).trim();
    const note = String(raw[mapping.note] ?? '').trim();
    const amountSigned = parseAmountNumber(raw[mapping.amountInr]);
    const categoryRaw = String(raw[mapping.category] ?? '').trim();
    const account = String(raw[mapping.account] ?? '').trim();
    const currencyRaw = String(raw[mapping.currency] ?? 'INR').trim().toUpperCase() || 'INR';
    const dateRaw = raw[mapping.date];
    const event = String(raw[mapping.event] ?? '').trim();
    const excludeRaw = raw[mapping.excludeReport];

    // Ignore completely blank rows
    if (!note && amountSigned === null && !categoryRaw && !dateRaw) {
      return;
    }
    totalRawNonBlankRows++;

    const parsedDate = parseFlexibleDate(dateRaw);
    const amountVal = amountSigned ?? 0;

    // Step 1.2: Date validation
    if (!parsedDate) {
      flaggedDates.push({
        rowIndex: idx + 1,
        serialNo,
        note,
        amountSigned: amountVal,
        categoryRaw,
        account,
        currency: currencyRaw,
        dateDisplay: String(dateRaw ?? '(missing)'),
        event,
        reason: 'Missing or invalid date',
      });
      return;
    }

    const dateIso = formatDateIso(parsedDate);

    // Step 1.3: Exclude Report flag
    if (isExcludeFlagTrue(excludeRaw)) {
      excludedRows.push({
        rowIndex: idx + 1,
        serialNo,
        note,
        amountSigned: amountVal,
        categoryRaw,
        account,
        currency: currencyRaw,
        dateDisplay: dateIso,
        event,
        reason: 'Exclude Report = TRUE',
      });
      if (amountVal < 0) excludedGrossDebits += Math.abs(amountVal);
      else excludedCredits += amountVal;
      return;
    }

    // Assumption #2: Internal Transfers & Credit Card Bills
    const transferMatch = isInternalTransfer(account, categoryRaw, note, rules);
    if (transferMatch) {
      transferRows.push({
        rowIndex: idx + 1,
        serialNo,
        note,
        amountSigned: amountVal,
        categoryRaw,
        account,
        currency: currencyRaw,
        dateDisplay: dateIso,
        event,
        reason: transferMatch,
      });
      if (amountVal < 0) transferOutflow += Math.abs(amountVal);
      else transferInflow += amountVal;
      return;
    }

    // Step 1.4: Currency check
    if (currencyRaw !== 'INR') {
      nonInrRows.push({
        rowIndex: idx + 1,
        serialNo,
        note,
        amountSigned: amountVal,
        categoryRaw,
        account,
        currency: currencyRaw,
        dateDisplay: dateIso,
        event,
        reason: `Non-INR currency (${currencyRaw})`,
      });
      return;
    }

    if (amountSigned === null) {
      flaggedDates.push({
        rowIndex: idx + 1,
        serialNo,
        note,
        amountSigned: 0,
        categoryRaw,
        account,
        currency: currencyRaw,
        dateDisplay: dateIso,
        event,
        reason: 'Missing or non-numeric amount',
      });
      return;
    }

    // Upcoming check (Rule #5: include upcoming entries by default, toggleable)
    const isUpcoming = parsedDate.getTime() > refDate.getTime();
    if (isUpcoming && !rules.includeUpcoming) {
      upcomingExcludedCount++;
      return;
    }

    const grossExpense = amountSigned < 0 ? Math.abs(amountSigned) : 0;
    const creditRefund = amountSigned > 0 ? amountSigned : 0;

    if (isUpcoming) {
      upcomingCount++;
      upcomingNetTotal += grossExpense - creditRefund;
    }

    const baseCategory = normalizeCategory(categoryRaw, rules);
    const { category, vendor } = matchVendorRule(note, baseCategory, rules);

    includedTransactions.push({
      id: `txn-${idx + 1}-${serialNo}`,
      rowIndex: idx + 1,
      serialNo,
      note,
      amountSigned,
      grossExpense,
      creditRefund,
      categoryRaw,
      category,
      vendor,
      account,
      currency: currencyRaw,
      date: parsedDate,
      dateIso,
      year: parsedDate.getFullYear(),
      monthIndex: parsedDate.getMonth(),
      monthLabel: MONTH_LABELS[parsedDate.getMonth()],
      event,
      isUpcoming,
    });
  });

  // Sort transactions chronologically descending
  includedTransactions.sort((a, b) => b.date.getTime() - a.date.getTime());

  // Separate pure Income credits (8 specified Income categories) from Expense transactions
  const incomeTransactions: CleanedTransaction[] = [];
  const expenseTransactions: CleanedTransaction[] = [];

  includedTransactions.forEach((t) => {
    if (isIncomeTransaction(t)) {
      incomeTransactions.push(t);
    } else {
      expenseTransactions.push(t);
    }
  });

  // Compute Income Summary across the 8 specified categories
  const incomeMap = new Map<string, { amount: number; count: number }>();
  INCOME_CATEGORIES_ORDER.forEach((label) => {
    incomeMap.set(label, { amount: 0, count: 0 });
  });

  let totalIncome = 0;
  incomeTransactions.forEach((t) => {
    const label = getIncomeCategoryLabel(t.category, t.categoryRaw);
    if (!label) return;
    totalIncome += t.creditRefund;
    const cur = incomeMap.get(label) ?? { amount: 0, count: 0 };
    cur.amount += t.creditRefund;
    cur.count += 1;
    incomeMap.set(label, cur);
  });

  const incomeCategories: IncomeCategoryItem[] = Array.from(incomeMap.entries())
    .map(([category, stats]) => ({
      category,
      amount: stats.amount,
      transactionCount: stats.count,
      sharePercent: totalIncome > 0 ? (stats.amount / totalIncome) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const incomeSummary: IncomeSummary = {
    totalIncome,
    transactionCount: incomeTransactions.length,
    categories: incomeCategories,
    transactions: incomeTransactions,
  };

  // Currency summary
  const currCountMap = new Map<string, number>();
  nonInrRows.forEach((r) => {
    currCountMap.set(r.currency, (currCountMap.get(r.currency) ?? 0) + 1);
  });

  // Totals & Years & Categories (Expenses & expense refunds)
  let totalGross = 0;
  let totalCredits = 0;
  const yearSet = new Set<number>();
  const categoryMap = new Map<
    string,
    { gross: number; credits: number; count: number }
  >();

  includedTransactions.forEach((t) => {
    yearSet.add(t.year);
  });

  expenseTransactions.forEach((t) => {
    totalGross += t.grossExpense;
    totalCredits += t.creditRefund;

    const existing = categoryMap.get(t.category) ?? { gross: 0, credits: 0, count: 0 };
    existing.gross += t.grossExpense;
    existing.credits += t.creditRefund;
    existing.count += 1;
    categoryMap.set(t.category, existing);
  });

  const totalNet = totalGross - totalCredits;
  const years = Array.from(yearSet).sort((a, b) => a - b);

  // Step 2: Category Summaries
  const categorySummaries: CategorySummary[] = Array.from(categoryMap.entries())
    .map(([category, stats]) => {
      const net = stats.gross - stats.credits;
      return {
        category,
        grossExpense: stats.gross,
        refundsCredits: stats.credits,
        netExpense: net,
        transactionCount: stats.count,
        avgTransactionValue: stats.count > 0 ? net / stats.count : 0,
        sharePercent: totalNet > 0 ? (net / totalNet) * 100 : 0,
      };
    })
    .sort((a, b) => b.netExpense - a.netExpense);

  const uniqueCategories = categorySummaries.map((c) => c.category);

  // Step 3: Vendor Breakdown for FOOD & GROCERY
  const buildVendorSummaries = (targetCat: 'FOOD' | 'GROCERY'): {
    vendors: VendorSummary[];
    unmatched: UnmatchedNoteGroup[];
  } => {
    const txns = expenseTransactions.filter((t) => t.category === targetCat);
    const vMap = new Map<string, { gross: number; credits: number; count: number }>();
    const unmatchedMap = new Map<
      string,
      { displayNote: string; net: number; count: number; accounts: Set<string>; ids: string[] }
    >();

    let catNet = 0;
    txns.forEach((t) => {
      const vName =
        t.vendor ?? (targetCat === 'FOOD' ? 'Other Food Vendors' : 'Other Grocery Vendors');
      const net = t.grossExpense - t.creditRefund;
      catNet += net;

      const cur = vMap.get(vName) ?? { gross: 0, credits: 0, count: 0 };
      cur.gross += t.grossExpense;
      cur.credits += t.creditRefund;
      cur.count += 1;
      vMap.set(vName, cur);

      if (vName === 'Other Food Vendors' || vName === 'Other Grocery Vendors') {
        const key = (t.note || '(Empty Note)').trim().toLowerCase();
        const u = unmatchedMap.get(key) ?? {
          displayNote: t.note || '(Empty Note)',
          net: 0,
          count: 0,
          accounts: new Set<string>(),
          ids: [],
        };
        u.net += net;
        u.count += 1;
        if (t.account) u.accounts.add(t.account);
        u.ids.push(t.id);
        unmatchedMap.set(key, u);
      }
    });

    const vendors: VendorSummary[] = Array.from(vMap.entries())
      .map(([vendor, stats]) => {
        const net = stats.gross - stats.credits;
        return {
          vendor,
          category: targetCat,
          grossExpense: stats.gross,
          refundsCredits: stats.credits,
          netExpense: net,
          orderCount: stats.count,
          avgOrderValue: stats.count > 0 ? net / stats.count : 0,
          shareOfCategoryPercent: catNet > 0 ? (net / catNet) * 100 : 0,
        };
      })
      .sort((a, b) => b.netExpense - a.netExpense);

    const unmatched: UnmatchedNoteGroup[] = Array.from(unmatchedMap.entries())
      .map(([noteKey, u]) => ({
        noteKey,
        displayNote: u.displayNote,
        category: targetCat,
        totalNetSpend: u.net,
        orderCount: u.count,
        sampleAccounts: Array.from(u.accounts),
        transactionIds: u.ids,
      }))
      .sort((a, b) => b.totalNetSpend - a.totalNetSpend);

    return { vendors, unmatched };
  };

  const foodRes = buildVendorSummaries('FOOD');
  const groceryRes = buildVendorSummaries('GROCERY');

  // Step 4: Year-Wise Matrix (Categories + expandable FOOD/GROCERY Vendor sub-rows)
  const buildYoyDeltas = (valuesByYear: Record<number, number>) => {
    const deltas: YearMatrixRow['yoyDeltas'] = [];
    for (let i = 1; i < years.length; i++) {
      const prevY = years[i - 1];
      const currY = years[i];
      const prevVal = valuesByYear[prevY] ?? 0;
      const currVal = valuesByYear[currY] ?? 0;
      const diffInr = currVal - prevVal;
      const diffPercent = prevVal !== 0 ? (diffInr / Math.abs(prevVal)) * 100 : null;
      deltas.push({ fromYear: prevY, toYear: currY, diffInr, diffPercent });
    }
    return deltas;
  };

  const yearMatrixRows: YearMatrixRow[] = [];
  const totalByYear: Record<number, number> = {};
  years.forEach((y) => (totalByYear[y] = 0));

  categorySummaries.forEach((catSummary) => {
    const cat = catSummary.category;
    const valuesByYear: Record<number, number> = {};
    years.forEach((y) => (valuesByYear[y] = 0));

    expenseTransactions
      .filter((t) => t.category === cat)
      .forEach((t) => {
        const net = t.grossExpense - t.creditRefund;
        valuesByYear[t.year] = (valuesByYear[t.year] ?? 0) + net;
        totalByYear[t.year] = (totalByYear[t.year] ?? 0) + net;
      });

    const catTotal = Object.values(valuesByYear).reduce((s, v) => s + v, 0);
    yearMatrixRows.push({
      id: `ym-cat-${cat}`,
      label: cat,
      rowType: 'category',
      valuesByYear,
      total: catTotal,
      yoyDeltas: buildYoyDeltas(valuesByYear),
    });

    if (cat === 'FOOD' || cat === 'GROCERY') {
      const vendorList = cat === 'FOOD' ? foodRes.vendors : groceryRes.vendors;
      vendorList.forEach((v) => {
        const vByYear: Record<number, number> = {};
        years.forEach((y) => (vByYear[y] = 0));
        expenseTransactions
          .filter((t) => t.category === cat && t.vendor === v.vendor)
          .forEach((t) => {
            vByYear[t.year] = (vByYear[t.year] ?? 0) + (t.grossExpense - t.creditRefund);
          });
        const vTotal = Object.values(vByYear).reduce((s, val) => s + val, 0);
        yearMatrixRows.push({
          id: `ym-ven-${cat}-${v.vendor}`,
          label: v.vendor,
          rowType: 'vendor',
          parentCategory: cat,
          valuesByYear: vByYear,
          total: vTotal,
          yoyDeltas: buildYoyDeltas(vByYear),
        });
      });
    }
  });

  const grandTotal = Object.values(totalByYear).reduce((s, v) => s + v, 0);
  yearMatrixRows.push({
    id: 'ym-total',
    label: 'Total Net Expense',
    rowType: 'total',
    valuesByYear: totalByYear,
    total: grandTotal,
    yoyDeltas: buildYoyDeltas(totalByYear),
  });

  // Income Year-Wise row + expandable sub-rows for the 8 Income categories
  const incomeByYear: Record<number, number> = {};
  years.forEach((y) => (incomeByYear[y] = 0));

  const incomeSubRows: YearMatrixRow[] = [];
  incomeCategories.forEach((incCat) => {
    const incValuesByYear: Record<number, number> = {};
    years.forEach((y) => (incValuesByYear[y] = 0));

    incomeTransactions
      .filter((t) => getIncomeCategoryLabel(t.category, t.categoryRaw) === incCat.category)
      .forEach((t) => {
        incValuesByYear[t.year] = (incValuesByYear[t.year] ?? 0) + t.creditRefund;
        incomeByYear[t.year] = (incomeByYear[t.year] ?? 0) + t.creditRefund;
      });

    const rowTotal = Object.values(incValuesByYear).reduce((s, v) => s + v, 0);
    if (rowTotal > 0) {
      incomeSubRows.push({
        id: `ym-inc-${incCat.category}`,
        label: incCat.category,
        rowType: 'income-item',
        parentCategory: 'INCOME',
        valuesByYear: incValuesByYear,
        total: rowTotal,
        yoyDeltas: buildYoyDeltas(incValuesByYear),
      });
    }
  });

  const incomeGrandTotal = Object.values(incomeByYear).reduce((s, v) => s + v, 0);
  if (incomeGrandTotal > 0 || incomeTransactions.length > 0) {
    yearMatrixRows.push({
      id: 'ym-income-total',
      label: 'Income',
      rowType: 'income',
      valuesByYear: incomeByYear,
      total: incomeGrandTotal,
      yoyDeltas: buildYoyDeltas(incomeByYear),
    });
    yearMatrixRows.push(...incomeSubRows);

    const netCashflowByYear: Record<number, number> = {};
    years.forEach((y) => {
      netCashflowByYear[y] = (incomeByYear[y] ?? 0) - (totalByYear[y] ?? 0);
    });
    yearMatrixRows.push({
      id: 'ym-net-cashflow',
      label: 'Net Cashflow (Income − Expenses)',
      rowType: 'net-cashflow',
      valuesByYear: netCashflowByYear,
      total: incomeGrandTotal - grandTotal,
      yoyDeltas: buildYoyDeltas(netCashflowByYear),
    });
  }

  // Step 5 & Step 6: Month-Wise Matrix per Year + 2x Anomalies + Year Insights
  const monthMatricesByYear: Record<number, MonthMatrixRow[]> = {};
  const anomalies2x: Anomaly2x[] = [];
  const yearInsights: Record<number, YearInsight> = {};

  years.forEach((year) => {
    const yearTxns = expenseTransactions.filter((t) => t.year === year);
    const rows: MonthMatrixRow[] = [];
    const monthTotals = new Array<number>(12).fill(0);

    // Determine category order for this year by overall category order
    const catTotalsInYear = new Map<string, number>();

    categorySummaries.forEach((catSummary) => {
      const cat = catSummary.category;
      const catTxns = yearTxns.filter((t) => t.category === cat);
      if (catTxns.length === 0) return;

      const months = new Array<number>(12).fill(0);
      const monthCounts = new Array<number>(12).fill(0);

      catTxns.forEach((t) => {
        const net = t.grossExpense - t.creditRefund;
        months[t.monthIndex] += net;
        monthCounts[t.monthIndex] += 1;
        monthTotals[t.monthIndex] += net;
      });

      const yearTotal = months.reduce((s, v) => s + v, 0);
      catTotalsInYear.set(cat, yearTotal);

      const activeMonths = months.filter((v) => v > 0);
      const monthlyAverage = activeMonths.length > 0 ? yearTotal / activeMonths.length : 0;

      // Flag any month where category spend > 2x its average monthly spend (when >= 2 active months)
      const anomalyMonths = months.map((val, mIdx) => {
        const isAnomaly = activeMonths.length >= 2 && monthlyAverage > 0 && val > 2 * monthlyAverage;
        if (isAnomaly) {
          anomalies2x.push({
            id: `anom-${year}-${mIdx}-${cat}`,
            year,
            monthIndex: mIdx,
            monthLabel: MONTH_LABELS[mIdx],
            category: cat,
            monthSpend: val,
            monthlyAverage,
            ratio: val / monthlyAverage,
            transactionCount: monthCounts[mIdx],
          });
        }
        return isAnomaly;
      });

      rows.push({
        id: `mm-${year}-cat-${cat}`,
        label: cat,
        rowType: 'category',
        months,
        yearTotal,
        monthlyAverage,
        anomalyMonths,
      });

      if (cat === 'FOOD' || cat === 'GROCERY') {
        const vendorList = cat === 'FOOD' ? foodRes.vendors : groceryRes.vendors;
        vendorList.forEach((v) => {
          const vTxns = catTxns.filter((t) => t.vendor === v.vendor);
          if (vTxns.length === 0) return;
          const vMonths = new Array<number>(12).fill(0);
          vTxns.forEach((t) => {
            vMonths[t.monthIndex] += t.grossExpense - t.creditRefund;
          });
          const vTotal = vMonths.reduce((s, val) => s + val, 0);
          const vActive = vMonths.filter((val) => val > 0);
          const vAvg = vActive.length > 0 ? vTotal / vActive.length : 0;
          rows.push({
            id: `mm-${year}-ven-${cat}-${v.vendor}`,
            label: v.vendor,
            rowType: 'vendor',
            parentCategory: cat,
            months: vMonths,
            yearTotal: vTotal,
            monthlyAverage: vAvg,
            anomalyMonths: new Array<boolean>(12).fill(false),
          });
        });
      }
    });

    const yearGrandTotal = monthTotals.reduce((s, v) => s + v, 0);
    const activeTotalMonths = monthTotals.filter((v) => v > 0);
    const totalMonthAvg = activeTotalMonths.length > 0 ? yearGrandTotal / activeTotalMonths.length : 0;

    rows.push({
      id: `mm-${year}-total`,
      label: 'Monthly Total (Expenses)',
      rowType: 'total',
      months: monthTotals,
      yearTotal: yearGrandTotal,
      monthlyAverage: totalMonthAvg,
      anomalyMonths: new Array<boolean>(12).fill(false),
    });

    // Income Month-Wise row + expandable sub-rows for active Income categories in this year
    const yearIncomeTxns = incomeTransactions.filter((t) => t.year === year);
    if (yearIncomeTxns.length > 0) {
      const incMonthTotals = new Array<number>(12).fill(0);
      const incSubRows: MonthMatrixRow[] = [];

      incomeCategories.forEach((incCat) => {
        const catIncTxns = yearIncomeTxns.filter(
          (t) => getIncomeCategoryLabel(t.category, t.categoryRaw) === incCat.category
        );
        if (catIncTxns.length === 0) return;

        const mVals = new Array<number>(12).fill(0);
        catIncTxns.forEach((t) => {
          mVals[t.monthIndex] += t.creditRefund;
          incMonthTotals[t.monthIndex] += t.creditRefund;
        });
        const yTotal = mVals.reduce((s, v) => s + v, 0);
        const activeMos = mVals.filter((v) => v > 0);
        const avg = activeMos.length > 0 ? yTotal / activeMos.length : 0;

        incSubRows.push({
          id: `mm-${year}-inc-${incCat.category}`,
          label: incCat.category,
          rowType: 'income-item',
          parentCategory: 'INCOME',
          months: mVals,
          yearTotal: yTotal,
          monthlyAverage: avg,
          anomalyMonths: new Array<boolean>(12).fill(false),
        });
      });

      const incYearTotal = incMonthTotals.reduce((s, v) => s + v, 0);
      const incActiveMos = incMonthTotals.filter((v) => v > 0);
      const incAvg = incActiveMos.length > 0 ? incYearTotal / incActiveMos.length : 0;

      rows.push({
        id: `mm-${year}-income`,
        label: 'Income',
        rowType: 'income',
        months: incMonthTotals,
        yearTotal: incYearTotal,
        monthlyAverage: incAvg,
        anomalyMonths: new Array<boolean>(12).fill(false),
      });
      rows.push(...incSubRows);

      const netCashflowMonths = monthTotals.map(
        (expVal, mIdx) => (incMonthTotals[mIdx] ?? 0) - expVal
      );
      const netCashflowYearTotal = incYearTotal - yearGrandTotal;
      rows.push({
        id: `mm-${year}-net-cashflow`,
        label: 'Net Cashflow (Income − Expenses)',
        rowType: 'net-cashflow',
        months: netCashflowMonths,
        yearTotal: netCashflowYearTotal,
        monthlyAverage:
          incActiveMos.length > 0 || activeTotalMonths.length > 0
            ? netCashflowYearTotal / Math.max(incActiveMos.length, activeTotalMonths.length, 1)
            : 0,
        anomalyMonths: new Array<boolean>(12).fill(false),
      });
    }

    monthMatricesByYear[year] = rows;

    // Year insights: highest & lowest active spending months + top 5 categories
    const nonZeroMonths = monthTotals
      .map((amount, monthIndex) => ({ monthIndex, monthLabel: MONTH_LABELS[monthIndex], amount }))
      .filter((m) => m.amount > 0);

    const highestMonth =
      nonZeroMonths.length > 0
        ? nonZeroMonths.reduce((best, cur) => (cur.amount > best.amount ? cur : best))
        : null;
    const lowestMonth =
      nonZeroMonths.length > 0
        ? nonZeroMonths.reduce((best, cur) => (cur.amount < best.amount ? cur : best))
        : null;

    const top5Categories = Array.from(catTotalsInYear.entries())
      .map(([category, netExpense]) => ({
        category,
        netExpense,
        sharePercent: yearGrandTotal > 0 ? (netExpense / yearGrandTotal) * 100 : 0,
      }))
      .sort((a, b) => b.netExpense - a.netExpense)
      .slice(0, 5);

    yearInsights[year] = {
      year,
      totalNetSpend: yearGrandTotal,
      highestMonth,
      lowestMonth,
      top5Categories,
    };
  });

  anomalies2x.sort((a, b) => b.ratio - a.ratio);

  // Event-wise totals (expenses only, excluding credits)
  const eventMap = new Map<
    string,
    { gross: number; count: number; years: Set<number>; catSpend: Map<string, number> }
  >();

  includedTransactions.forEach((t) => {
    const cleanEvent = t.event.trim();
    if (!cleanEvent || cleanEvent === '-' || cleanEvent.toLowerCase() === 'none') return;
    if (t.grossExpense <= 0) return; // Only include expenses, not credits

    const cur = eventMap.get(cleanEvent) ?? {
      gross: 0,
      count: 0,
      years: new Set<number>(),
      catSpend: new Map<string, number>(),
    };
    cur.gross += t.grossExpense;
    cur.count += 1;
    cur.years.add(t.year);
    cur.catSpend.set(t.category, (cur.catSpend.get(t.category) ?? 0) + t.grossExpense);
    eventMap.set(cleanEvent, cur);
  });

  const eventTotals: EventTotal[] = Array.from(eventMap.entries())
    .map(([event, e]) => {
      let topCategory = '-';
      let maxCatVal = -Infinity;
      e.catSpend.forEach((val, cat) => {
        if (val > maxCatVal) {
          maxCatVal = val;
          topCategory = cat;
        }
      });
      return {
        event,
        grossExpense: e.gross,
        refundsCredits: 0,
        netExpense: e.gross,
        transactionCount: e.count,
        years: Array.from(e.years).sort((a, b) => a - b),
        topCategory,
      };
    })
    .sort((a, b) => b.grossExpense - a.grossExpense);

  // Top 5 Categories & Top 5 Vendors Overall
  const top5CategoriesOverall = categorySummaries.slice(0, 5);
  const top5VendorsOverall = [...foodRes.vendors, ...groceryRes.vendors]
    .filter((v) => !v.vendor.startsWith('Other '))
    .sort((a, b) => b.netExpense - a.netExpense)
    .slice(0, 5);

  // Category YoY Trends (earliest vs latest year)
  const categoryTrends: CategoryTrend[] =
    years.length >= 2
      ? yearMatrixRows
          .filter((r) => r.rowType === 'category')
          .map((r) => {
            const firstYear = years[0];
            const lastYear = years[years.length - 1];
            const firstYearSpend = r.valuesByYear[firstYear] ?? 0;
            const lastYearSpend = r.valuesByYear[lastYear] ?? 0;
            const changeInr = lastYearSpend - firstYearSpend;
            const changePercent =
              firstYearSpend !== 0 ? (changeInr / Math.abs(firstYearSpend)) * 100 : null;
            const direction: CategoryTrend['direction'] =
              Math.abs(changeInr) < 1 ? 'flat' : changeInr > 0 ? 'rising' : 'falling';
            return {
              category: r.label,
              firstYear,
              lastYear,
              firstYearSpend,
              lastYearSpend,
              changeInr,
              changePercent,
              direction,
            };
          })
          .sort((a, b) => Math.abs(b.changeInr) - Math.abs(a.changeInr))
      : [];

  // Monthly Timeline (chronological YYYY-MM series; Monthly Credits includes Income + Expense Refunds)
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
  includedTransactions.forEach((t) => {
    const key = `${t.year}-${String(t.monthIndex + 1).padStart(2, '0')}`;
    const cur = timelineMap.get(key) ?? {
      year: t.year,
      monthIndex: t.monthIndex,
      gross: 0,
      allCredits: 0,
      expenseCredits: 0,
      count: 0,
    };
    cur.gross += t.grossExpense;
    cur.allCredits += t.creditRefund;
    if (!isIncomeTransaction(t)) {
      cur.expenseCredits += t.creditRefund;
    }
    cur.count += 1;
    timelineMap.set(key, cur);
  });

  const sortedTimelineKeys = Array.from(timelineMap.keys()).sort();
  const monthlyTimeline: MonthlyTimelinePoint[] = sortedTimelineKeys.map((key, idx) => {
    const item = timelineMap.get(key)!;
    const netExpense = item.gross - item.expenseCredits;
    let momDeltaPercent: number | null = null;
    if (idx > 0) {
      const prevItem = timelineMap.get(sortedTimelineKeys[idx - 1])!;
      const prevNet = prevItem.gross - prevItem.expenseCredits;
      if (prevNet !== 0) {
        momDeltaPercent = ((netExpense - prevNet) / Math.abs(prevNet)) * 100;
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
      netExpense,
      transactionCount: item.count,
      momDeltaPercent,
    };
  });

  // Payment Account Summaries
  const accountMap = new Map<string, { gross: number; credits: number; count: number }>();
  expenseTransactions.forEach((t) => {
    const accName = t.account || 'Unspecified Account';
    const cur = accountMap.get(accName) ?? { gross: 0, credits: 0, count: 0 };
    cur.gross += t.grossExpense;
    cur.credits += t.creditRefund;
    cur.count += 1;
    accountMap.set(accName, cur);
  });

  const accountSummaries: AccountSummary[] = Array.from(accountMap.entries())
    .map(([account, a]) => {
      const net = a.gross - a.credits;
      return {
        account,
        grossExpense: a.gross,
        refundsCredits: a.credits,
        netExpense: net,
        transactionCount: a.count,
        sharePercent: totalNet > 0 ? (net / totalNet) * 100 : 0,
      };
    })
    .sort((a, b) => b.netExpense - a.netExpense);

  const uniqueAccounts = accountSummaries.map((a) => a.account);

  // Day-of-Week Cadence (Mon..Sun ordered for financial analytics)
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayBuckets = Array.from({ length: 7 }, (_, dayIndex) => ({
    dayIndex,
    dayLabel: DAY_NAMES[dayIndex],
    netExpense: 0,
    transactionCount: 0,
  }));
  expenseTransactions.forEach((t) => {
    const dIdx = t.date.getDay();
    dayBuckets[dIdx].netExpense += t.grossExpense - t.creditRefund;
    dayBuckets[dIdx].transactionCount += 1;
  });
  const orderedDayIndices = [1, 2, 3, 4, 5, 6, 0];
  const weekdayCadence: WeekdayCadence[] = orderedDayIndices.map((idx) => {
    const b = dayBuckets[idx];
    return {
      ...b,
      avgSpend: b.transactionCount > 0 ? b.netExpense / b.transactionCount : 0,
    };
  });

  // Recurring & High-Frequency Expense Detector (appears across >= 3 distinct months)
  const recurringMap = new Map<
    string,
    {
      label: string;
      category: string;
      months: Set<string>;
      count: number;
      totalSpend: number;
      lastDateIso: string;
    }
  >();
  includedTransactions.forEach((t) => {
    if (t.grossExpense <= 0) return;
    const baseLabel = t.vendor && !t.vendor.startsWith('Other ')
      ? `${t.vendor} (${t.category})`
      : t.note.trim();
    if (!baseLabel) return;
    const normKey = `${t.category}::${baseLabel.toLowerCase()}`;
    const ym = `${t.year}-${String(t.monthIndex + 1).padStart(2, '0')}`;
    const cur = recurringMap.get(normKey) ?? {
      label: baseLabel,
      category: t.category,
      months: new Set<string>(),
      count: 0,
      totalSpend: 0,
      lastDateIso: t.dateIso,
    };
    cur.months.add(ym);
    cur.count += 1;
    cur.totalSpend += t.grossExpense - t.creditRefund;
    if (t.dateIso > cur.lastDateIso) cur.lastDateIso = t.dateIso;
    recurringMap.set(normKey, cur);
  });

  const recurringItems: RecurringItem[] = Array.from(recurringMap.entries())
    .filter(([, item]) => item.months.size >= 3)
    .map(([key, item]) => ({
      key,
      label: item.label,
      category: item.category,
      monthsActive: item.months.size,
      occurrenceCount: item.count,
      avgAmount: item.count > 0 ? item.totalSpend / item.count : 0,
      totalSpend: item.totalSpend,
      lastDateIso: item.lastDateIso,
    }))
    .sort((a, b) => b.totalSpend - a.totalSpend)
    .slice(0, 10);

  return {
    totalRawNonBlankRows,
    includedTransactions,
    upcomingCount,
    upcomingNetTotal,
    upcomingExcludedCount,
    excludedReport: {
      count: excludedRows.length,
      grossDebits: excludedGrossDebits,
      credits: excludedCredits,
      netAmount: excludedGrossDebits - excludedCredits,
      rows: excludedRows,
    },
    internalTransfers: {
      count: transferRows.length,
      totalOutflow: transferOutflow,
      totalInflow: transferInflow,
      netAmount: transferOutflow - transferInflow,
      rows: transferRows,
    },
    flaggedDates,
    nonInrCurrency: {
      count: nonInrRows.length,
      currencies: Array.from(currCountMap.entries()).map(([currency, count]) => ({
        currency,
        count,
      })),
      rows: nonInrRows,
    },
    uniqueCategories,
    uniqueAccounts,
    years,
    totals: {
      grossExpense: totalGross,
      refundsCredits: totalCredits,
      netExpense: totalNet,
      transactionCount: expenseTransactions.length,
    },
    incomeSummary,
    categorySummaries,
    foodVendors: foodRes.vendors,
    groceryVendors: groceryRes.vendors,
    unmatchedFoodNotes: foodRes.unmatched,
    unmatchedGroceryNotes: groceryRes.unmatched,
    yearMatrixRows,
    monthMatricesByYear,
    anomalies2x,
    eventTotals,
    yearInsights,
    top5CategoriesOverall,
    top5VendorsOverall,
    categoryTrends,
    monthlyTimeline,
    accountSummaries,
    weekdayCadence,
    recurringItems,
  };
}

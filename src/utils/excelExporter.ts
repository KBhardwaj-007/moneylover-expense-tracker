import * as XLSX from 'xlsx';
import { ProcessedReport } from '../types/expense';
import { MONTH_LABELS } from './formatters';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function exportMultiSheetWorkbook(report: ProcessedReport, sourceFileName: string): void {
  const wb = XLSX.utils.book_new();

  // 1. Category Summary
  const catRows = report.categorySummaries.map((c) => ({
    Category: c.category,
    'Gross Expense (INR)': round2(c.grossExpense),
    'Refunds / Credits (INR)': round2(c.refundsCredits),
    'Net Expense (INR)': round2(c.netExpense),
    Transactions: c.transactionCount,
    'Avg Transaction (INR)': round2(c.avgTransactionValue),
    'Share (%)': round2(c.sharePercent),
  }));
  catRows.push({
    Category: 'TOTAL',
    'Gross Expense (INR)': round2(report.totals.grossExpense),
    'Refunds / Credits (INR)': round2(report.totals.refundsCredits),
    'Net Expense (INR)': round2(report.totals.netExpense),
    Transactions: report.totals.transactionCount,
    'Avg Transaction (INR)': round2(
      report.totals.transactionCount > 0 ? report.totals.netExpense / report.totals.transactionCount : 0
    ),
    'Share (%)': 100,
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(catRows), 'Category Summary');

  // 1b. Income Summary (8 Categories)
  const incomeRows = report.incomeSummary.categories.map((c) => ({
    'Income Category': c.category,
    'Amount (INR)': round2(c.amount),
    Transactions: c.transactionCount,
    'Share (%)': round2(c.sharePercent),
  }));
  incomeRows.push({
    'Income Category': 'TOTAL INCOME',
    'Amount (INR)': round2(report.incomeSummary.totalIncome),
    Transactions: report.incomeSummary.transactionCount,
    'Share (%)': 100,
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(incomeRows), 'Income Summary');

  // 2. Food & Grocery Vendors
  const vendorRows = [...report.foodVendors, ...report.groceryVendors].map((v) => ({
    Category: v.category,
    Vendor: v.vendor,
    'Gross Expense (INR)': round2(v.grossExpense),
    'Refunds / Credits (INR)': round2(v.refundsCredits),
    'Net Expense (INR)': round2(v.netExpense),
    Orders: v.orderCount,
    'Avg Order Value (INR)': round2(v.avgOrderValue),
    'Share of Category (%)': round2(v.shareOfCategoryPercent),
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(vendorRows), 'Food & Grocery Vendors');

  // 3. Year-Wise Matrix
  const yearMatrixExport = report.yearMatrixRows.map((row) => {
    const typeLabel =
      row.rowType === 'vendor'
        ? `Sub-Vendor (${row.parentCategory})`
        : row.rowType === 'income-item'
          ? 'Income Source'
          : row.rowType.toUpperCase();
    const displayLabel =
      row.rowType === 'vendor' || row.rowType === 'income-item' ? `  ${row.label}` : row.label;
    const obj: Record<string, string | number> = {
      Type: typeLabel,
      'Category / Vendor': displayLabel,
    };
    report.years.forEach((y) => {
      obj[String(y)] = round2(row.valuesByYear[y] ?? 0);
    });
    obj['Total (INR)'] = round2(row.total);
    row.yoyDeltas.forEach((d) => {
      obj[`YoY ${d.fromYear}-${d.toYear} (INR)`] = round2(d.diffInr);
      obj[`YoY ${d.fromYear}-${d.toYear} (%)`] = d.diffPercent !== null ? `${round2(d.diffPercent)}%` : '-';
    });
    return obj;
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(yearMatrixExport), 'Year-Wise Matrix');

  // 4. Month-Wise Matrices (Combined & Per Year)
  report.years.forEach((year) => {
    const mRows = report.monthMatricesByYear[year] ?? [];
    const sheetRows = mRows.map((row) => {
      const displayLabel =
        row.rowType === 'vendor' || row.rowType === 'income-item' ? `  ${row.label}` : row.label;
      const obj: Record<string, string | number> = {
        'Category / Vendor': displayLabel,
      };
      MONTH_LABELS.forEach((mLabel, mIdx) => {
        obj[mLabel] = round2(row.months[mIdx] ?? 0);
      });
      obj['Year Total'] = round2(row.yearTotal);
      obj['Monthly Avg'] = round2(row.monthlyAverage);
      return obj;
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sheetRows), `Month-Wise ${year}`);
  });

  // 5. Insights, Anomalies & Events
  const anomalyRows = report.anomalies2x.map((a) => ({
    Year: a.year,
    Month: a.monthLabel,
    Category: a.category,
    'Month Spend (INR)': round2(a.monthSpend),
    'Monthly Average (INR)': round2(a.monthlyAverage),
    'Multiple (x)': round2(a.ratio),
    Transactions: a.transactionCount,
  }));
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(anomalyRows.length > 0 ? anomalyRows : [{ Status: 'No 2x anomalies detected' }]),
    '2x Anomalies'
  );

  if (report.eventTotals.length > 0) {
    const eventRows = report.eventTotals.map((e) => ({
      Event: e.event,
      'Total Expenses (INR)': round2(e.grossExpense),
      'Expense Transactions': e.transactionCount,
      'Top Category': e.topCategory,
      Years: e.years.join(', '),
    }));
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(eventRows), 'Event Totals');
  }

  // 6. Audit: Excluded Report & Internal Transfers & Flagged
  const auditRows = [
    ...report.excludedReport.rows.map((r) => ({
      Bucket: 'Exclude Report = TRUE',
      'Serial No.': r.serialNo,
      Date: r.dateDisplay,
      Category: r.categoryRaw,
      Account: r.account,
      Note: r.note,
      'Amount (INR)': round2(r.amountSigned),
      Reason: r.reason,
    })),
    ...report.internalTransfers.rows.map((r) => ({
      Bucket: 'Internal Transfer',
      'Serial No.': r.serialNo,
      Date: r.dateDisplay,
      Category: r.categoryRaw,
      Account: r.account,
      Note: r.note,
      'Amount (INR)': round2(r.amountSigned),
      Reason: r.reason,
    })),
    ...report.flaggedDates.map((r) => ({
      Bucket: 'Flagged Date / Amount',
      'Serial No.': r.serialNo,
      Date: r.dateDisplay,
      Category: r.categoryRaw,
      Account: r.account,
      Note: r.note,
      'Amount (INR)': round2(r.amountSigned),
      Reason: r.reason,
    })),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(auditRows.length > 0 ? auditRows : [{ Status: 'No excluded or flagged rows' }]),
    'Audit & Excluded'
  );

  // 7. Cleaned Ledger with helper Year and Month columns
  const ledgerRows = report.includedTransactions.map((t) => ({
    'Serial No.': t.serialNo,
    Date: t.dateIso,
    Year: t.year,
    Month: t.monthLabel,
    Category: t.category,
    Vendor: t.vendor ?? '',
    Note: t.note,
    Account: t.account,
    'Gross Expense (INR)': round2(t.grossExpense),
    'Credit / Refund (INR)': round2(t.creditRefund),
    'Net Spend (INR)': round2(t.grossExpense - t.creditRefund),
    Event: t.event,
    Upcoming: t.isUpcoming ? 'Yes' : 'No',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ledgerRows), 'Cleaned Ledger');

  const baseName = sourceFileName.replace(/\.(xlsx|xls|csv)$/i, '') || 'MoneyLover';
  XLSX.writeFile(wb, `${baseName}_Expense_Report.xlsx`);
}

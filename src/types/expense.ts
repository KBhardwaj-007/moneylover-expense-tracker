export type ActiveView =
  | 'overview'
  | 'categories'
  | 'vendors'
  | 'year-matrix'
  | 'month-matrix'
  | 'rule-studio'
  | 'audit-ledger'
  | 'excel-formulas';

export interface ColumnMapping {
  serialNo: string;
  note: string;
  amountInr: string;
  category: string;
  account: string;
  currency: string;
  date: string;
  event: string;
  excludeReport: string;
}

export interface RawExpenseRow {
  rowIndex: number;
  serialNo: string;
  note: string;
  amountRaw: unknown;
  amountInr: number | null;
  categoryRaw: string;
  account: string;
  currency: string;
  dateRaw: unknown;
  event: string;
  excludeReportRaw: unknown;
}

export interface VendorRule {
  id: string;
  vendorName: string;
  targetCategory: 'FOOD' | 'GROCERY';
  keywords: string[];
  enabled: boolean;
}

export interface CategoryRenameRule {
  id: string;
  from: string;
  to: string;
  enabled: boolean;
}

export interface RuleConfig {
  vendorRules: VendorRule[];
  categoryRenames: CategoryRenameRule[];
  transferKeywords: string[];
  includeUpcoming: boolean;
  referenceDateIso: string; // e.g. '2026-12-17' matching sheet snapshot date
  useIndianNumberFormat: boolean;
  monthlyBudgetInr: number;
}

export interface MonthlyTimelinePoint {
  key: string; // YYYY-MM
  year: number;
  monthIndex: number;
  monthLabel: string;
  label: string; // e.g. "Jan 25"
  grossExpense: number;
  refundsCredits: number;
  netExpense: number;
  transactionCount: number;
  momDeltaPercent: number | null;
}

export interface AccountSummary {
  account: string;
  grossExpense: number;
  refundsCredits: number;
  netExpense: number;
  transactionCount: number;
  sharePercent: number;
}

export interface WeekdayCadence {
  dayIndex: number; // 0 = Sun .. 6 = Sat
  dayLabel: string;
  netExpense: number;
  transactionCount: number;
  avgSpend: number;
}

export interface RecurringItem {
  key: string;
  label: string;
  category: string;
  monthsActive: number;
  occurrenceCount: number;
  avgAmount: number;
  totalSpend: number;
  lastDateIso: string;
}

export interface CleanedTransaction {
  id: string;
  rowIndex: number;
  serialNo: string;
  note: string;
  amountSigned: number;
  grossExpense: number; // >= 0 when debit
  creditRefund: number; // >= 0 when credit
  categoryRaw: string;
  category: string;
  vendor: string | null; // populated for FOOD / GROCERY
  account: string;
  currency: string;
  date: Date;
  dateIso: string;
  year: number;
  monthIndex: number; // 0..11
  monthLabel: string; // Jan..Dec
  event: string;
  isUpcoming: boolean;
}

export interface ExcludedOrAuditRow {
  rowIndex: number;
  serialNo: string;
  note: string;
  amountSigned: number;
  categoryRaw: string;
  account: string;
  currency: string;
  dateDisplay: string;
  event: string;
  reason: string;
}

export interface CategorySummary {
  category: string;
  grossExpense: number;
  refundsCredits: number;
  netExpense: number;
  transactionCount: number;
  avgTransactionValue: number;
  sharePercent: number;
}

export interface VendorSummary {
  vendor: string;
  category: 'FOOD' | 'GROCERY';
  grossExpense: number;
  refundsCredits: number;
  netExpense: number;
  orderCount: number;
  avgOrderValue: number;
  shareOfCategoryPercent: number;
}

export interface UnmatchedNoteGroup {
  noteKey: string;
  displayNote: string;
  category: 'FOOD' | 'GROCERY';
  totalNetSpend: number;
  orderCount: number;
  sampleAccounts: string[];
  transactionIds: string[];
}

export interface YearMatrixRow {
  id: string;
  label: string;
  rowType: 'category' | 'vendor' | 'total' | 'income' | 'income-item' | 'net-cashflow';
  parentCategory?: string;
  valuesByYear: Record<number, number>;
  total: number;
  yoyDeltas: Array<{
    fromYear: number;
    toYear: number;
    diffInr: number;
    diffPercent: number | null;
  }>;
}

export interface MonthMatrixRow {
  id: string;
  label: string;
  rowType: 'category' | 'vendor' | 'total' | 'income' | 'income-item' | 'net-cashflow';
  parentCategory?: string;
  months: number[]; // length 12 (Jan..Dec)
  yearTotal: number;
  monthlyAverage: number;
  anomalyMonths: boolean[]; // length 12 (true if > 2x avg)
}

export interface Anomaly2x {
  id: string;
  year: number;
  monthIndex: number;
  monthLabel: string;
  category: string;
  monthSpend: number;
  monthlyAverage: number;
  ratio: number;
  transactionCount: number;
}

export interface EventTotal {
  event: string;
  grossExpense: number;
  refundsCredits: number;
  netExpense: number;
  transactionCount: number;
  years: number[];
  topCategory: string;
}

export interface YearInsight {
  year: number;
  totalNetSpend: number;
  highestMonth: { monthLabel: string; monthIndex: number; amount: number } | null;
  lowestMonth: { monthLabel: string; monthIndex: number; amount: number } | null;
  top5Categories: Array<{ category: string; netExpense: number; sharePercent: number }>;
}

export interface CategoryTrend {
  category: string;
  firstYear: number;
  lastYear: number;
  firstYearSpend: number;
  lastYearSpend: number;
  changeInr: number;
  changePercent: number | null;
  direction: 'rising' | 'falling' | 'flat';
}

export interface IncomeCategoryItem {
  category: string;
  amount: number;
  transactionCount: number;
  sharePercent: number;
}

export interface IncomeSummary {
  totalIncome: number;
  transactionCount: number;
  categories: IncomeCategoryItem[];
  transactions: CleanedTransaction[];
}

export interface ProcessedReport {
  totalRawNonBlankRows: number;
  includedTransactions: CleanedTransaction[];
  upcomingCount: number;
  upcomingNetTotal: number;
  upcomingExcludedCount: number;
  excludedReport: {
    count: number;
    grossDebits: number;
    credits: number;
    netAmount: number;
    rows: ExcludedOrAuditRow[];
  };
  internalTransfers: {
    count: number;
    totalOutflow: number;
    totalInflow: number;
    netAmount: number;
    rows: ExcludedOrAuditRow[];
  };
  flaggedDates: ExcludedOrAuditRow[];
  nonInrCurrency: {
    count: number;
    currencies: Array<{ currency: string; count: number }>;
    rows: ExcludedOrAuditRow[];
  };
  uniqueCategories: string[];
  uniqueAccounts: string[];
  years: number[];
  totals: {
    grossExpense: number;
    refundsCredits: number;
    netExpense: number;
    transactionCount: number;
  };
  incomeSummary: IncomeSummary;
  categorySummaries: CategorySummary[];
  foodVendors: VendorSummary[];
  groceryVendors: VendorSummary[];
  unmatchedFoodNotes: UnmatchedNoteGroup[];
  unmatchedGroceryNotes: UnmatchedNoteGroup[];
  yearMatrixRows: YearMatrixRow[];
  monthMatricesByYear: Record<number, MonthMatrixRow[]>;
  anomalies2x: Anomaly2x[];
  eventTotals: EventTotal[];
  yearInsights: Record<number, YearInsight>;
  top5CategoriesOverall: CategorySummary[];
  top5VendorsOverall: VendorSummary[];
  categoryTrends: CategoryTrend[];
  monthlyTimeline: MonthlyTimelinePoint[];
  accountSummaries: AccountSummary[];
  weekdayCadence: WeekdayCadence[];
  recurringItems: RecurringItem[];
}

export interface DrillDownFilter {
  title: string;
  subtitle: string;
  transactions: CleanedTransaction[];
}

export interface LoadedWorkbookMeta {
  fileName: string;
  sheetNames: string[];
  activeSheet: string;
  headers: string[];
  columnMapping: ColumnMapping;
  rawSheetRows: Record<string, unknown>[];
  isSample: boolean;
}

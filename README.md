# MoneyLover Expense Analytics Terminal
<a href="[https://your-link.com](https://stackblitz.com/edit/moneylover-terminal)">
  <img src="https://img.shields.io/badge/Open%20Project-Click%20Here-blue?style=for-the-badge" alt="Open Project">
</a>

A privacy-first, browser-only financial analytics terminal built with React, TypeScript, Tailwind CSS, and SheetJS (`xlsx`) for cleaning, categorizing, visualizing, and exporting multi-year **MoneyLover** Excel (`.xlsx` / `.xls`) and `.csv` workbooks.

All parsing, normalization, rule evaluation, and workbook exports run **100% locally in your browser**—no backend server, API keys, or external data uploads are required.

---

## Key Features

- **Overview & Executive Insights**
  - **Net Expense & Gross/Refund Breakdown**: Tracks gross debits, expense refunds recovered, and net spend across customizable year and payment-account scopes.
  - **Total Income & Cashflow Surplus**: Aggregates income across 8 canonical sources (`Award`, `Cashback`, `Refund`, `Gifts`, `Interest Money`, `Other Income`, `Salary`, and `Selling`) alongside savings rate and net cashflow surplus (`Income − Net Expense`).
  - **Monthly Cashflow & Spend Trends**: Synchronized 3-graph view (**Monthly Spends**, **Monthly Credits**, **Monthly Net Expense** with configurable monthly budget target) plus a **Year-over-Year Monthly Overlay**.
  - **Interactive Category Expense Share**: Full-category Donut/Pie visualization with clickable slices and legend rows to inspect underlying transactions.
  - **Account, Cadence & Recurring Intelligence**: Payment account distribution, Mon–Sun spending cadence, recurring merchant detection (3+ active months), `>2x` monthly category spike detection, YoY category shifts, and **Event-Wise Totals** (expenses only, credits excluded).
- **Category Analysis**: Sortable category ledger with gross debits, credits/refunds, net spend, transaction counts, average ticket size, share percentage, and one-click drill-down.
- **Food & Grocery Vendor Breakdown**: Automatic keyword classification for food & grocery brands (e.g., EatClub grouping LeanCrust/Box8/Mojo Pizza, Zomato, Swiggy, Blinkit, Zepto, Instamart, BigBasket, DMart) with an interactive reviewer to assign unmatched notes in one click.
- **Year-Wise & Month-Wise Expandable Matrices**:
  - Expandable sub-rows for `FOOD`, `GROCERY`, and `Income` (all 8 sources), plus `Total Net Expense` and `Net Cashflow (Income − Expenses)` summary rows.
  - Sticky headers and pinned left category columns for smooth multi-year and 12-month horizontal/vertical scrolling, with amber highlights on `>2x` monthly anomalies.
- **Live Rule Studio**: Customize category merges/renames, `FOOD`/`GROCERY` vendor keyword rules, internal transfer exclusion keywords, and snapshot date (`localStorage` persisted, with JSON import/export). Credit card payments recorded under the `Expenses`/`Expense` category are always preserved in spend totals.
- **Data Hygiene Audit & Transaction Ledger**:
  - Automatically normalizes `DD/MM/YYYY`, `DD-MM-YYYY`, Excel serial dates, and mixed date formats strictly to `YYYY-MM-DD`.
  - Separates `Exclude Report = TRUE` rows, internal account transfers, non-INR rows, missing/invalid date or amount rows, and toggleable upcoming entries.
- **Multi-Sheet Excel Export & Formula Reference**:
  - Generates `<Workbook>_Expense_Report.xlsx` containing `Category Summary`, `Income Summary`, `Food & Grocery Vendors`, `Year-Wise Matrix`, per-year `Month-Wise <Year>` sheets, `2x Anomalies`, `Event Totals`, `Audit & Excluded`, and `Cleaned Ledger` (with `Year` and `Month` helper columns).
  - Includes copy-ready CSV/Markdown table actions and Excel `SUMIFS` & Pivot Table blueprints.
- **Light & Dark Theme + Number Formatting**: Top-bar Light/Dark theme toggle (`localStorage` persisted) and International (`123,456.00`) vs Indian (`1,23,456.00`) INR comma grouping toggle.

---

## Supported Workbook Format

The workbook parser auto-detects sheets named `MoneyLover-17Dec26` or `Expense tracker` (or lets you pick any sheet and verify column mappings in the upload modal). Expected columns include:

| Column | Description |
| :--- | :--- |
| `Serial No.` | Transaction identifier |
| `Note` | Merchant / description used for vendor & transfer matching |
| `Amount in INR` | Signed transaction amount (negative for debits/expenses, positive for credits/refunds/income) |
| `Category` | Expense or Income category |
| `Account` | Payment method / wallet / bank account |
| `Currency` | Currency code (non-INR rows are flagged separately in the Audit Ledger) |
| `Date` | Supports Excel serial numbers, `DD/MM/YYYY`, `DD-MM-YYYY`, and `YYYY-MM-DD` |
| `Event` | Optional trip/event label (e.g., `Udaipur Trip`, `Jaipur Wedding`) |
| `Exclude Report` | Boolean flag (`TRUE`/`FALSE`) separating excluded entries into the audit bucket |

A realistic sample dataset (`MoneyLover-17Dec26`) is bundled out of the box so you can explore every view immediately before loading your own workbook.

---

## Tech Stack

- **UI & State**: React 19, TypeScript, Vite 8
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite` + custom light/dark CSS variables)
- **Icons**: `lucide-react`
- **Spreadsheet Parsing & Export**: SheetJS (`xlsx`)

---

## Getting Started

### Prerequisites

- Node.js 18+ (or Bun)

### Installation & Development

```bash
# Install dependencies
npm install

# Start the development server on http://localhost:3000
npm run dev
```

### Other Commands

```bash
# Type-check with TypeScript
npm run lint

# Build production bundle to dist/
npm run build

# Preview production build locally
npm run preview
```

---

## Project Structure

```text
├── index.html                          # Entry HTML with early theme hydration
├── src/
│   ├── App.tsx                         # Main application shell, state & routing
│   ├── index.css                       # Tailwind v4 setup & Light/Dark theme tokens
│   ├── main.tsx                        # React mount point
│   ├── components/
│   │   ├── AuditBanner.tsx             # Top data hygiene & upcoming entries bar
│   │   ├── AuditLedgerView.tsx         # Searchable ledger & audit buckets
│   │   ├── CategoryAnalysisView.tsx    # Category distribution & sortable table
│   │   ├── CopyTableActions.tsx        # Clipboard CSV / Markdown exporters
│   │   ├── DrillDownDrawer.tsx         # Slide-over transaction inspector
│   │   ├── ExcelFormulasView.tsx       # SUMIFS formulas & Pivot Table blueprint
│   │   ├── MonthMatrixView.tsx         # Monthly breakdown & 12-month bar strip
│   │   ├── OverviewInsightsView.tsx    # Executive dashboard & cashflow KPIs
│   │   ├── RuleStudioView.tsx          # Live vendor, category & transfer rules
│   │   ├── Sidebar.tsx                 # Primary navigation & workbook summary
│   │   ├── TopBar.tsx                  # Header controls, theme toggle & export CTA
│   │   ├── UploadModal.tsx             # Drag-and-drop loader & column mapper
│   │   ├── VendorBreakdownView.tsx     # FOOD / GROCERY vendors & unmatched tagger
│   │   ├── YearMatrixView.tsx          # Multi-year YoY comparison matrix
│   │   └── charts/
│   │       ├── AccountAndCadenceCharts.tsx
│   │       ├── InteractivePieChart.tsx
│   │       └── SpendTrendChart.tsx
│   ├── data/
│   │   ├── defaultRules.ts             # Default vendor, merge & transfer rules
│   │   └── sampleWorkbook.ts           # Built-in sample MoneyLover dataset
│   ├── types/
│   │   └── expense.ts                  # Shared TypeScript interfaces
│   └── utils/
│       ├── excelExporter.ts            # Multi-sheet .xlsx report generator
│       ├── excelParser.ts              # SheetJS parser & DD/MM/YYYY normalizer
│       ├── expenseEngine.ts            # Core cleaning, income & matrix engine
│       └── formatters.ts               # INR / Indian grouping & CSV formatters
└── package.json
```

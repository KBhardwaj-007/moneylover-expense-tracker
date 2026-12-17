# MoneyLover Expense Analytics Terminal

An interactive, browser-only dark-mode financial analytics platform for cleaning, auditing, categorizing, and visualizing personal expense workbooks (`MoneyLover-17Dec26` and compatible Excel/CSV files) with live vendor rule editing, year-by-year and month-by-month pivot matrices, anomaly detection, and multi-sheet `.xlsx` export.

## User Review & Critical Decisions

> [!IMPORTANT]
> All four architectural and aesthetic preferences from Phase 1 are locked in below. Review the confirmed cleaning rules and defaults before approving execution.

- **Confirmed Decision 1 — Browser-Only Processing & Local Rule Memory**: All Excel/CSV parsing and analytics run 100% client-side in your browser so private financial records never leave your device. Vendor keyword rules, category normalization maps, and exclusion filters persist automatically in browser `localStorage` with JSON import/export and one-click reset.
- **Confirmed Decision 2 — Dark Mode Analytics Terminal**: Deep slate terminal aesthetic (`#0B1120` canvas, `#111827` / `#1E293B` flat 1px-bordered surfaces) paired with `Plus Jakarta Sans` UI typography and `JetBrains Mono` tabular numerals for strict decimal alignment across every financial grid.
- **Confirmed Decision 3 — Live Rule Editor with Instant Recalculation**: Interactive Rule Studio lets you edit Food vs. Grocery vendor keywords, category merges, and internal transfer patterns on the fly, plus assign unmatched `"Other Food Vendors"` / `"Other Grocery Vendors"` notes with a single click that recalculates every chart and report instantaneously.
- **Confirmed Decision 4 — Multi-Sheet `.xlsx` Export + Excel Formula Guide**: Generates a clean multi-sheet Excel workbook (Category Summary, Vendor Breakdown, Year-Wise Matrix, Month-Wise Matrices, Insights & Anomalies, Audit & Excluded Rows, Cleaned Ledger) alongside copy-ready CSV/Markdown tables and copyable `SUMIFS` / Pivot Table recipes.
- **Confirmed Cleaning Rules (From Original Brief)**:
  - `Exclude Report = TRUE` rows are excluded from expense totals and reported separately with exact row count and INR total.
  - Internal account transfers and credit card bill payments are automatically detected and excluded from double-counting, listed separately in the Audit view.
  - Distinct top-level `FOOD` and `GROCERY` categories are enforced; `LeanCrust Pizza`, `Box8`, and `Mojo Pizza` map automatically to `EatClub` under `FOOD`.
  - `Stationary` and `Stationery` merge into `Stationery`; `Caf` renames to `Cafe`; case and extra whitespace are normalized.
  - The 3 upcoming/future-dated entries are included in the active report by default (with an interactive toggle to inspect or exclude them if needed).

---

## 1. Overview & Core Concept

- **What It Does**: Transforms raw MoneyLover Excel exports (`MoneyLover-17Dec26` or any compatible `.xlsx`/`.xls`/`.csv` sheet) into an interactive financial analytics workspace—automating data hygiene, debit/credit separation, Food & Grocery merchant extraction, multi-year YoY comparisons, 12-month pivot grids, 2x monthly spend anomaly alerts, Event breakdowns, and multi-sheet Excel exports.
- **Target Audience**: Personal finance power users managing multi-year INR expense ledgers in MoneyLover who want faster, auditable vendor insights and clean Excel-ready outputs without manual formula debugging.
- **Key Value**: Eliminates brittle manual spreadsheet cleanup while preserving full audit transparency—every number in a summary matrix or anomaly alert drills down directly to the underlying cleaned transactions.

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Zero-State & Instant Onboarding**: On initial load, users see a crisp dark terminal workspace offering two immediate actions: drag-and-drop / browse to load their `.xlsx`/`.xls`/`.csv` file (auto-selecting the `MoneyLover-17Dec26` or `Expense tracker` sheet, with a sheet selector if multiple tabs exist), or click **"Load Sample Workbook"** to immediately explore a realistic multi-year MoneyLover dataset containing EatClub/Swiggy/Zomato/Blinkit orders, `Caf`/`Stationary` typos, `Exclude Report` rows, internal CC transfers, 3 upcoming entries, and Events.
2. **Data Hygiene & Confirmation Gate**: A compact **Data Audit Banner** surfaces confirmed cleaning stats immediately after parsing: total valid transactions, `Exclude Report` rows & INR total, internal transfers & CC bill payments excluded, non-INR currency count (if any), invalid/missing date rows flagged for review, and the 3 upcoming entries toggle.
3. **Interactive Analytics Views (Sidebar Navigation)**:
   - **Overview & Insights**: 4-column KPI strip (Gross Spend, Refunds/Credits, Net Spend, Excluded/Transfers), stacked YoY category trends chart, Top 5 Categories (overall & per-year), Top 5 Vendors, Highest/Lowest months per year, 2x Monthly Anomaly alerts, and Event-wise totals.
   - **Category Analysis**: Sortable ledger table showing Gross Expense, Refunds/Credits, Net Expense, Transaction Count, Avg Transaction Value, and Share (%) alongside an interactive category distribution visual.
   - **Food & Grocery Vendors**: Dedicated split tabs for `FOOD` and `GROCERY` vendor summaries (`EatClub`, `Zomato`, `Swiggy`, `Blinkit`, `Zepto`, etc.) showing Total Spend, Orders, and Avg Order Value—plus an interactive **"Unmatched Notes Review"** list where any `"Other Food/Grocery Vendors"` note can be tagged to an existing or new vendor keyword in one click.
   - **Year-Wise Matrix**: Cross-year category matrix with expandable `FOOD` and `GROCERY` vendor sub-rows, Total column, and YoY `INR` + `%` variance columns.
   - **Month-Wise Matrix**: Year selector showing `Jan`–`Dec` + `Year Total` for every category (with expandable vendor sub-rows), displaying `0` or `-` for empty months and highlighting any cell exceeding `2x` its monthly average.
   - **Live Rule Studio**: Real-time editor for Vendor Keyword Rules (keyword -> vendor name -> `FOOD`/`GROCERY`/custom category), Category Merge/Rename rules, and Internal Transfer / CC Bill patterns, with instant recalculation and `localStorage` persistence.
   - **Audit, Flagged & Ledger**: Inspect `Exclude Report` rows, excluded Internal Transfers/CC Bills, invalid/missing date rows, non-INR rows, and a searchable/filterable Cleaned Transaction Ledger—plus an **Excel `SUMIFS` & Pivot Guide** drawer.
4. **Transaction Drill-Down Drawer**: Clicking any category row, vendor row, month cell, event card, or 2x anomaly alert opens a slide-over drawer listing the exact matching transactions for verification.

### Visual Identity & Theme

- **Aesthetic Direction**: High-precision dark mode analytics terminal—restrained, dense, legible, and engineered for financial scrutiny with zero ornamental clutter.
- **Color Palette & Mood (60-30-10 Discipline)**:
  - `--bg-canvas`: `#0B1120` (60% deep midnight slate background)
  - `--bg-surface`: `#111827` and `--bg-elevated`: `#1E293B` (30% structural panels with crisp `1px solid #1F2937` / `#334155` hairline dividers; single-elevation depth with zero nested card boxes)
  - `--accent-primary`: `#38BDF8` (10% crisp sky-cyan for active navigation, primary CTA buttons, and focus rings)
  - Semantic Data States (always paired with explicit text/icon labels): Emerald `#10B981` (Refunds/Credits & YoY decreases), Amber `#F59E0B` (2x Anomalies, Flagged dates, Excluded reviews), Crimson `#F43F5E` (Gross Debits & YoY surges).
- **Typography & Hierarchy**:
  - *Display & UI*: `Plus Jakarta Sans` (Regular 400, SemiBold 600) with dark-mode optical tracking compensation and `text-wrap: balance` on headings.
  - *Financial Figures & Matrices*: `JetBrains Mono` with `font-variant-numeric: tabular-nums` on every INR amount, percentage, count, and date column so decimal points align vertically.
- **Component & Layout Discipline**:
  - `256px` left workspace sidebar + streamlined top header bar (`whitespace-nowrap shrink-0` action buttons: Upload Workbook, Rule Studio shortcut, Export `.xlsx`).
  - Zero static pill badges (metadata rendered as clean text separated by `·` or `/`), no decorative pulsing status dots, no `//` code-comment headers, no thick left accent borders, and high-density `38px`–`42px` table rows with right-aligned numeric columns.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Client-Side SheetJS (`xlsx`) Parsing & Multi-Sheet Export**:
  - *Chosen Approach*: Bundle SheetJS (`xlsx`) in the browser to parse `.xlsx`/`.xls`/`.csv` workbooks and generate downloadable multi-sheet `.xlsx` reports locally.
  - *Why*: Guarantees zero server upload of sensitive bank/expense records, works offline after load, and delivers genuine multi-tab Excel files with separate sheets for every requested report view.
  - *Alternatives Considered*: Server-side Express upload endpoint (rejected because browser-only privacy was selected and eliminates round-trip latency).
- **Decision 2 — Deterministic Normalization & Priority Rule Engine**:
  - *Chosen Approach*: Execute a pure, deterministic transformation pipeline (`Raw Rows -> Cleaning & Hygiene -> Category Normalization -> Transfer/Exclusion Split -> Vendor Keyword Matching -> Aggregations & 2x Anomaly Detection`) triggered synchronously via React memoization whenever the workbook or Rule Studio config changes.
  - *Why*: Guarantees 100% reproducible INR totals down to the paise (`0.01`), instant recalculation when the user edits a keyword rule or tags an `"Other"` note, and full traceability from any aggregate cell back to source `Serial No.` rows.
  - *Alternatives Considered*: Heuristic/AI classification (rejected because exact keyword rules ensure deterministic auditability and offline speed).
- **Decision 3 — Dual-Layer Charting (Interactive SVG/Canvas Charts + Native Pivot Grids)**:
  - *Chosen Approach*: Build crisp, responsive custom SVG visualizations (YoY category comparison bars, monthly spend trend sparklines/bars with 2x threshold markers, Food/Grocery vendor share bars) paired with copyable/exportable financial matrices.
  - *Why*: Keeps bundle size lean, avoids chart library hydration mismatches with React 19, and provides exact dark-terminal styling and hover tooltips.

---

## 4. Technical Architecture & Data Strategy

### Architecture & Component Diagram

```
┌───────────────────────────────────────────────────────────────────────────┐
│                          Browser Storage (localStorage)                   │
│   Vendor Keyword Rules · Category Merge Map · Transfer/CC Patterns        │
└───────────────────────────────┬───────────────────────────────────────────┘
                                │ hydrate / save
                                ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                     In-Browser Workbook & Rule Engine                     │
│  ┌──────────────────┐   ┌───────────────────────┐   ┌──────────────────┐  │
│  │ SheetJS Parser   │──▶│ Hygiene & Audit Split │──▶│ Aggregation Core │  │
│  │ (.xlsx/.xls/.csv)│   │ (Dates, Exclude, CC,  │   │ (Category, Food/ │  │
│  │                  │   │  Currency, Upcoming)  │   │  Grocery, YoY,   │  │
│  └──────────────────┘   └───────────────────────┘   │  Monthly, 2x,    │  │
│                                                     │  Events)         │  │
│                                                     └────────┬─────────┘  │
└──────────────────────────────────────────────────────────────┼────────────┘
                                                               │
         ┌────────────────────────┬────────────────────────────┴────────────┐
         ▼                        ▼                                         ▼
┌──────────────────┐   ┌─────────────────────────┐             ┌────────────────────┐
│ Interactive UI   │   │ Live Rule Studio        │             │ Multi-Format       │
│ Terminal         │   │ - Keyword -> Vendor     │             │ Exporter           │
│ - Overview/KPIs  │◀──│ - Category Merge/Rename │             │ - Multi-sheet .xlsx│
│ - Category Table │   │ - One-click "Other" tag │             │ - Copy CSV / MD    │
│ - Food & Grocery │   │ - Transfer/CC keywords  │             │ - SUMIFS Formula   │
│ - Year/Month Grid│   └─────────────────────────┘             │   Guide Drawer     │
│ - Drill-Down     │                                           └────────────────────┘
└──────────────────┘
```

### Data Model & State

- **`RawExpenseRow`**: Parsed row retaining `rowIndex`, `serialNo`, `note`, `amountInr`, `categoryRaw`, `account`, `currency`, `dateRaw`, `event`, and `excludeReportRaw`.
- **`RuleConfig` (Persisted in `localStorage`)**:
  - `categoryRenames`: Map of normalized lowercase source categories to canonical names (defaults: `stationary` -> `Stationery`, `stationery` -> `Stationery`, `caf` -> `Cafe`, `food` variants -> `FOOD`, `grocery`/`groceries` variants -> `GROCERY`).
  - `vendorRules`: Ordered array of `{ id, vendorName, targetCategory: 'FOOD' | 'GROCERY' | string, keywords: string[], enabled: boolean }` (pre-seeded with `EatClub` [`leancrust`, `leancrust pizza`, `box8`, `mojo pizza`, `eatclub`], `Zomato`, `Swiggy`, `Dominos`, `McDonald`, `Starbucks`, `Cafe`, `Restaurant`, `Dhaba` under `FOOD`; `Blinkit`, `Zepto`, `Instamart`, `BigBasket`, `DMart`, `Reliance Fresh` under `GROCERY`).
  - `transferKeywords`: Case-insensitive patterns checked against `Account`, `Category`, and `Note` (`credit card bill`, `cc payment`, `cc bill`, `transfer to savings`, `internal transfer`, `self transfer`, `account transfer`).
  - `includeUpcoming`: Boolean (defaults to `true` per requirement #5 to include the 3 upcoming entries).
- **`ProcessedDataset` (Derived)**:
  - `includedTransactions`: Validated, non-excluded, non-transfer INR transactions with normalized `category`, `vendor` (for `FOOD` / `GROCERY`), `year`, `monthIndex` (`0`–`11`), `isUpcoming`, `absExpense`, `creditRefund`.
  - `excludedReportRows`: Rows where `Exclude Report` is truthy (`count`, `totalDebits`, `totalCredits`, `netAmount`, `rows`).
  - `internalTransferRows`: Detected internal transfers / CC bill payments (`count`, `totalAmount`, `rows`).
  - `flaggedInvalidDateRows`: Missing or unparseable dates (`rows`).
  - `nonInrRows`: Rows where `Currency !== 'INR'` (`count`, `currencies`, `rows`).
  - `aggregations`: Pre-computed `categoryStats`, `foodVendorStats`, `groceryVendorStats`, `unmatchedNotes` (`FOOD` & `GROCERY`), `yearMatrix`, `monthMatricesByYear`, `anomalies2x`, `eventTotals`, and `insights` (Top 5 categories overall & per year, Top 5 vendors, highest/lowest months, YoY rising/falling trends).

### Interactive Component & State Mapping

- **Workbook Loader & Sheet Picker**: Drag-and-drop or file picker reads workbook via `XLSX.read`, auto-matches `"MoneyLover-17Dec26"` (or `"Expense tracker"`), allows switching sheets and verifying column mappings, and includes a **"Load Sample Workbook"** button for instant demo exploration.
- **Upcoming & Audit Controls**: Toggling `includeUpcoming` or editing any rule in **Live Rule Studio** updates `RuleConfig` in state + `localStorage`, triggering synchronous recalculation of `ProcessedDataset` across all active views.
- **One-Click Unmatched Vendor Tagging**: Inside the **Food & Grocery Vendors** view, each unique note under `"Other Food Vendors"` or `"Other Grocery Vendors"` provides an inline **"Assign Vendor"** popover to either map the keyword to an existing vendor (e.g., `EatClub`, `Zomato`, `Blinkit`) or create a new vendor rule, immediately moving matching rows out of `"Other"` and updating totals.
- **Table Copy & Workbook Export**: Every report section includes **Copy CSV** / **Copy Markdown** buttons (writing formatted INR strings like `12,345.50` to clipboard with toast confirmation), while the top bar **Export `.xlsx`** button builds and downloads a multi-sheet Excel workbook with all cleaned reports and helper `Year` / `Month` columns.
- **Transaction Drill-Down Drawer**: Clicking any summary row, matrix cell, anomaly item, or event opens a side drawer pre-filtered to that slice's exact transactions, with live search and sort.

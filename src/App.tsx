import { useCallback, useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { AuditBanner } from './components/AuditBanner';
import { AuditLedgerView } from './components/AuditLedgerView';
import { CategoryAnalysisView } from './components/CategoryAnalysisView';
import { DrillDownDrawer } from './components/DrillDownDrawer';
import { ExcelFormulasView } from './components/ExcelFormulasView';
import { MonthMatrixView } from './components/MonthMatrixView';
import { OverviewInsightsView } from './components/OverviewInsightsView';
import { RuleStudioView } from './components/RuleStudioView';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { UploadModal } from './components/UploadModal';
import { VendorBreakdownView } from './components/VendorBreakdownView';
import { YearMatrixView } from './components/YearMatrixView';
import { loadSavedRules, saveRules } from './data/defaultRules';
import { buildSampleWorkbook } from './data/sampleWorkbook';
import {
  ActiveView,
  DrillDownFilter,
  LoadedWorkbookMeta,
  RuleConfig,
} from './types/expense';
import { exportMultiSheetWorkbook } from './utils/excelExporter';
import { processExpenseDataset } from './utils/expenseEngine';

const THEME_STORAGE_KEY = 'moneylover_theme_v1';

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });
  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [rules, setRules] = useState<RuleConfig>(() => loadSavedRules());
  const [rawWorkbook, setRawWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [workbookMeta, setWorkbookMeta] = useState<LoadedWorkbookMeta>(() =>
    buildSampleWorkbook()
  );
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [drillDown, setDrillDown] = useState<DrillDownFilter | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    saveRules(rules);
  }, [rules]);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2600);
  }, []);

  const report = useMemo(
    () =>
      processExpenseDataset(
        workbookMeta.rawSheetRows,
        workbookMeta.columnMapping,
        rules
      ),
    [workbookMeta, rules]
  );

  const handleAssignNoteToVendor = useCallback(
    (noteKeyword: string, vendorName: string, targetCategory: 'FOOD' | 'GROCERY') => {
      const cleanKw = noteKeyword.trim().toLowerCase();
      if (!cleanKw || !vendorName.trim()) return;

      setRules((prev) => {
        const existingIdx = prev.vendorRules.findIndex(
          (r) =>
            r.vendorName.toLowerCase() === vendorName.trim().toLowerCase() &&
            r.targetCategory === targetCategory
        );

        if (existingIdx >= 0) {
          const updated = prev.vendorRules.map((r, idx) =>
            idx === existingIdx && !r.keywords.includes(cleanKw)
              ? { ...r, enabled: true, keywords: [...r.keywords, cleanKw] }
              : r
          );
          return { ...prev, vendorRules: updated };
        }

        return {
          ...prev,
          vendorRules: [
            {
              id: `v-${Date.now()}`,
              vendorName: vendorName.trim(),
              targetCategory,
              keywords: [cleanKw],
              enabled: true,
            },
            ...prev.vendorRules,
          ],
        };
      });

      showToast(`Assigned "${noteKeyword}" to ${vendorName} (${targetCategory})`);
    },
    [showToast]
  );

  const handleExportXlsx = useCallback(() => {
    exportMultiSheetWorkbook(report, workbookMeta.fileName);
    showToast('Multi-sheet Excel report downloaded.');
  }, [report, workbookMeta.fileName, showToast]);

  const handleLoadedWorkbook = useCallback(
    (wb: XLSX.WorkBook | null, meta: LoadedWorkbookMeta) => {
      setRawWorkbook(wb);
      setWorkbookMeta(meta);
      showToast(`Loaded "${meta.fileName}" (${meta.activeSheet})`);
    },
    [showToast]
  );

  const handleLoadSample = useCallback(() => {
    setRawWorkbook(null);
    setWorkbookMeta(buildSampleWorkbook());
    showToast('Loaded sample MoneyLover-17Dec26 workbook.');
  }, [showToast]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <Sidebar
          activeView={activeView}
          onSelectView={setActiveView}
          workbookMeta={workbookMeta}
          report={report}
          onOpenUpload={() => setUploadModalOpen(true)}
        />
      </div>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 dark:bg-black/60"
            onClick={() => setMobileNavOpen(false)}
          />
          <div className="relative z-10">
            <Sidebar
              activeView={activeView}
              onSelectView={(v) => {
                setActiveView(v);
                setMobileNavOpen(false);
              }}
              workbookMeta={workbookMeta}
              report={report}
              onOpenUpload={() => {
                setMobileNavOpen(false);
                setUploadModalOpen(true);
              }}
            />
          </div>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeView={activeView}
          workbookMeta={workbookMeta}
          report={report}
          rules={rules}
          theme={theme}
          onToggleTheme={toggleTheme}
          onToggleIndianFormat={() =>
            setRules((prev) => ({
              ...prev,
              useIndianNumberFormat: !prev.useIndianNumberFormat,
            }))
          }
          onOpenUpload={() => setUploadModalOpen(true)}
          onExportXlsx={handleExportXlsx}
          onToggleMobileNav={() => setMobileNavOpen((v) => !v)}
        />

        <main className="flex-1 p-5 sm:p-6 space-y-6 max-w-[1600px] w-full mx-auto">
          <AuditBanner
            report={report}
            rules={rules}
            onToggleIncludeUpcoming={() =>
              setRules((prev) => ({ ...prev, includeUpcoming: !prev.includeUpcoming }))
            }
            onNavigateAudit={() => setActiveView('audit-ledger')}
            onNavigateView={setActiveView}
          />

          {activeView === 'overview' && (
            <OverviewInsightsView
              report={report}
              rules={rules}
              onUpdateMonthlyBudget={(budgetInr) =>
                setRules((prev) => ({ ...prev, monthlyBudgetInr: budgetInr }))
              }
              onDrillDown={setDrillDown}
            />
          )}

          {activeView === 'categories' && (
            <CategoryAnalysisView
              report={report}
              rules={rules}
              onDrillDown={setDrillDown}
            />
          )}

          {activeView === 'vendors' && (
            <VendorBreakdownView
              report={report}
              rules={rules}
              onAssignNoteToVendor={handleAssignNoteToVendor}
              onDrillDown={setDrillDown}
            />
          )}

          {activeView === 'year-matrix' && (
            <YearMatrixView
              report={report}
              rules={rules}
              onDrillDown={setDrillDown}
            />
          )}

          {activeView === 'month-matrix' && (
            <MonthMatrixView
              report={report}
              rules={rules}
              onDrillDown={setDrillDown}
            />
          )}

          {activeView === 'rule-studio' && (
            <RuleStudioView rules={rules} onUpdateRules={setRules} />
          )}

          {activeView === 'audit-ledger' && (
            <AuditLedgerView report={report} rules={rules} />
          )}

          {activeView === 'excel-formulas' && <ExcelFormulasView />}
        </main>
      </div>

      <UploadModal
        isOpen={uploadModalOpen}
        workbookMeta={workbookMeta}
        rawWorkbook={rawWorkbook}
        onClose={() => setUploadModalOpen(false)}
        onLoadedWorkbook={handleLoadedWorkbook}
        onLoadSample={handleLoadSample}
      />

      <DrillDownDrawer
        filter={drillDown}
        rules={rules}
        onClose={() => setDrillDown(null)}
      />

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 text-xs font-medium text-slate-900 dark:text-slate-100 bg-white dark:bg-[#1E293B] border border-sky-500/40 rounded-md shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

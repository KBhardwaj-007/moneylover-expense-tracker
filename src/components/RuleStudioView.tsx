import React, { useState } from 'react';
import { Download, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import { DEFAULT_RULE_CONFIG } from '../data/defaultRules';
import { CategoryRenameRule, RuleConfig, VendorRule } from '../types/expense';

interface RuleStudioViewProps {
  rules: RuleConfig;
  onUpdateRules: (next: RuleConfig) => void;
}

export const RuleStudioView: React.FC<RuleStudioViewProps> = ({ rules, onUpdateRules }) => {
  const [newVendorName, setNewVendorName] = useState('');
  const [newVendorCat, setNewVendorCat] = useState<'FOOD' | 'GROCERY'>('FOOD');
  const [newVendorKeywords, setNewVendorKeywords] = useState('');

  const [newCatFrom, setNewCatFrom] = useState('');
  const [newCatTo, setNewCatTo] = useState('');
  const [newTransferKw, setNewTransferKw] = useState('');
  const [keywordDrafts, setKeywordDrafts] = useState<Record<string, string>>({});

  const handleAddVendorRule = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newVendorName.trim();
    const kws = newVendorKeywords
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (!name || kws.length === 0) return;

    const nextRule: VendorRule = {
      id: `v-${Date.now()}`,
      vendorName: name,
      targetCategory: newVendorCat,
      keywords: kws,
      enabled: true,
    };
    onUpdateRules({ ...rules, vendorRules: [nextRule, ...rules.vendorRules] });
    setNewVendorName('');
    setNewVendorKeywords('');
  };

  const handleAddKeywordToRule = (ruleId: string) => {
    const kw = (keywordDrafts[ruleId] ?? '').trim().toLowerCase();
    if (!kw) return;
    onUpdateRules({
      ...rules,
      vendorRules: rules.vendorRules.map((r) =>
        r.id === ruleId && !r.keywords.includes(kw)
          ? { ...r, keywords: [...r.keywords, kw] }
          : r
      ),
    });
    setKeywordDrafts((prev) => ({ ...prev, [ruleId]: '' }));
  };

  const handleRemoveKeyword = (ruleId: string, kw: string) => {
    onUpdateRules({
      ...rules,
      vendorRules: rules.vendorRules.map((r) =>
        r.id === ruleId ? { ...r, keywords: r.keywords.filter((k) => k !== kw) } : r
      ),
    });
  };

  const handleToggleVendorRule = (ruleId: string) => {
    onUpdateRules({
      ...rules,
      vendorRules: rules.vendorRules.map((r) =>
        r.id === ruleId ? { ...r, enabled: !r.enabled } : r
      ),
    });
  };

  const handleDeleteVendorRule = (ruleId: string) => {
    onUpdateRules({
      ...rules,
      vendorRules: rules.vendorRules.filter((r) => r.id !== ruleId),
    });
  };

  const handleAddCategoryRename = (e: React.FormEvent) => {
    e.preventDefault();
    const from = newCatFrom.trim().toLowerCase();
    const to = newCatTo.trim();
    if (!from || !to) return;
    const item: CategoryRenameRule = {
      id: `cat-${Date.now()}`,
      from,
      to,
      enabled: true,
    };
    onUpdateRules({ ...rules, categoryRenames: [item, ...rules.categoryRenames] });
    setNewCatFrom('');
    setNewCatTo('');
  };

  const handleAddTransferKw = (e: React.FormEvent) => {
    e.preventDefault();
    const kw = newTransferKw.trim().toLowerCase();
    const blockedCc = new Set([
      'credit card bill',
      'credit card payment',
      'cc bill',
      'cc payment',
    ]);
    if (!kw || blockedCc.has(kw) || rules.transferKeywords.includes(kw)) {
      setNewTransferKw('');
      return;
    }
    onUpdateRules({ ...rules, transferKeywords: [...rules.transferKeywords, kw] });
    setNewTransferKw('');
  };

  const handleExportRulesJson = () => {
    const blob = new Blob([JSON.stringify(rules, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'moneylover_rules_config.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportRulesJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<RuleConfig>;
      onUpdateRules({
        ...DEFAULT_RULE_CONFIG,
        ...parsed,
      });
    } catch {
      // Ignore malformed JSON
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Global Controls & JSON Persistence */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Live Rule Engine & Persistence
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Every edit recalculates all reports immediately and saves to browser localStorage
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="ref-date" className="text-slate-500 dark:text-slate-400 whitespace-nowrap">
              Snapshot Date:
            </label>
            <input
              id="ref-date"
              type="date"
              value={rules.referenceDateIso}
              onChange={(e) => onUpdateRules({ ...rules, referenceDateIso: e.target.value })}
              className="px-2.5 py-1.5 text-xs font-mono-tabular bg-slate-50 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
            />
          </div>

          <button
            type="button"
            onClick={handleExportRulesJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-md hover:border-slate-400 dark:hover:border-slate-500 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            Export Rules JSON
          </button>

          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-[#1E293B] border border-slate-300 dark:border-slate-700 rounded-md hover:border-slate-400 dark:hover:border-slate-500 cursor-pointer whitespace-nowrap">
            <Upload className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            Import Rules
            <input
              type="file"
              accept=".json"
              onChange={handleImportRulesJson}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => onUpdateRules(DEFAULT_RULE_CONFIG)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/10 border border-amber-300 dark:border-amber-500/30 rounded-md hover:bg-amber-100 dark:hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
        </div>
      </div>

      {/* Vendor Keyword Rules */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            FOOD & GROCERY Vendor Keyword Rules
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            First matching keyword assigns the vendor and places the transaction in FOOD or GROCERY
          </p>
        </div>

        <form
          onSubmit={handleAddVendorRule}
          className="px-5 py-4 bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-3">
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              Vendor Name
            </label>
            <input
              type="text"
              value={newVendorName}
              onChange={(e) => setNewVendorName(e.target.value)}
              placeholder="e.g. EatClub or Zepto"
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              Category
            </label>
            <select
              value={newVendorCat}
              onChange={(e) => setNewVendorCat(e.target.value as 'FOOD' | 'GROCERY')}
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
            >
              <option value="FOOD">FOOD</option>
              <option value="GROCERY">GROCERY</option>
            </select>
          </div>
          <div className="sm:col-span-5">
            <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
              Keywords (comma-separated)
            </label>
            <input
              type="text"
              value={newVendorKeywords}
              onChange={(e) => setNewVendorKeywords(e.target.value)}
              placeholder="e.g. leancrust, box8, mojo pizza"
              className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
              required
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 dark:bg-sky-400 rounded hover:bg-sky-700 dark:hover:bg-sky-300 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Vendor
            </button>
          </div>
        </form>

        <div className="divide-y divide-slate-200/80 dark:divide-slate-800/70">
          {rules.vendorRules.map((rule) => (
            <div
              key={rule.id}
              className="px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
            >
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={() => handleToggleVendorRule(rule.id)}
                    aria-label={`Toggle ${rule.vendorName}`}
                    className="rounded border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-sky-600 dark:text-sky-400 cursor-pointer"
                  />
                  <span
                    className={`font-semibold ${
                      rule.enabled
                        ? 'text-slate-900 dark:text-slate-100'
                        : 'text-slate-400 dark:text-slate-500 line-through'
                    }`}
                  >
                    {rule.vendorName}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    → {rule.targetCategory}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pl-6 text-xs">
                  {rule.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded text-slate-700 dark:text-slate-300 font-mono-tabular"
                    >
                      {kw}
                      <button
                        type="button"
                        onClick={() => handleRemoveKeyword(rule.id, kw)}
                        aria-label={`Remove keyword ${kw}`}
                        className="text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer ml-0.5"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 pl-6 lg:pl-0 shrink-0">
                <input
                  type="text"
                  value={keywordDrafts[rule.id] ?? ''}
                  onChange={(e) =>
                    setKeywordDrafts((prev) => ({ ...prev, [rule.id]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddKeywordToRule(rule.id);
                    }
                  }}
                  placeholder="+ keyword"
                  className="w-32 px-2.5 py-1 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
                />
                <button
                  type="button"
                  onClick={() => handleAddKeywordToRule(rule.id)}
                  className="px-2.5 py-1 text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 rounded hover:bg-sky-100 dark:hover:bg-sky-500/20 cursor-pointer"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteVendorRule(rule.id)}
                  aria-label={`Delete ${rule.vendorName}`}
                  className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Category Normalization & Transfer Exclusions Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Merge / Rename Rules */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Category Normalization & Merges
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Merges Stationary/Stationery, renames Caf → Cafe, and enforces FOOD / GROCERY
            </p>
          </div>

          <form
            onSubmit={handleAddCategoryRename}
            className="px-5 py-3 bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 flex gap-2"
          >
            <input
              type="text"
              value={newCatFrom}
              onChange={(e) => setNewCatFrom(e.target.value)}
              placeholder="Raw category (e.g. caf)"
              className="flex-1 px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
              required
            />
            <input
              type="text"
              value={newCatTo}
              onChange={(e) => setNewCatTo(e.target.value)}
              placeholder="Normalized (e.g. Cafe)"
              className="flex-1 px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
              required
            />
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 dark:bg-sky-400 rounded hover:bg-sky-700 dark:hover:bg-sky-300 cursor-pointer whitespace-nowrap"
            >
              Add
            </button>
          </form>

          <div className="divide-y divide-slate-200/80 dark:divide-slate-800/70 max-h-72 overflow-y-auto overscroll-contain">
            {rules.categoryRenames.map((c) => (
              <div
                key={c.id}
                className="px-5 py-2.5 flex items-center justify-between text-xs"
              >
                <div className="flex items-center gap-2 font-mono-tabular">
                  <span className="text-slate-500 dark:text-slate-400">&ldquo;{c.from}&rdquo;</span>
                  <span className="text-slate-400 dark:text-slate-600">→</span>
                  <span className="text-slate-900 dark:text-slate-100 font-semibold">{c.to}</span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateRules({
                      ...rules,
                      categoryRenames: rules.categoryRenames.filter((x) => x.id !== c.id),
                    })
                  }
                  className="text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                  aria-label={`Remove rename ${c.from}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Internal Transfers */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Internal Account Transfer Filters
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Excludes matching self-transfers from totals (rows in &ldquo;Expenses&rdquo; category are always counted)
            </p>
          </div>

          <form
            onSubmit={handleAddTransferKw}
            className="px-5 py-3 bg-slate-50 dark:bg-[#0B1120] border-b border-slate-200 dark:border-slate-800 flex gap-2"
          >
            <input
              type="text"
              value={newTransferKw}
              onChange={(e) => setNewTransferKw(e.target.value)}
              placeholder="Keyword (e.g. transfer to savings)"
              className="flex-1 px-2.5 py-1.5 text-xs bg-white dark:bg-[#111827] border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 dark:focus:border-sky-400"
              required
            />
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 dark:bg-sky-400 rounded hover:bg-sky-700 dark:hover:bg-sky-300 cursor-pointer whitespace-nowrap"
            >
              Add Filter
            </button>
          </form>

          <div className="p-5 flex flex-wrap gap-2">
            {rules.transferKeywords.map((kw) => (
              <span
                key={kw}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded text-xs font-mono-tabular text-slate-700 dark:text-slate-300"
              >
                {kw}
                <button
                  type="button"
                  onClick={() =>
                    onUpdateRules({
                      ...rules,
                      transferKeywords: rules.transferKeywords.filter((k) => k !== kw),
                    })
                  }
                  className="text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                  aria-label={`Remove ${kw}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

import { RuleConfig } from '../types/expense';

export const RULES_STORAGE_KEY = 'moneylover_terminal_rules_v3';

export const DEFAULT_RULE_CONFIG: RuleConfig = {
  includeUpcoming: true,
  referenceDateIso: '2026-12-17',
  useIndianNumberFormat: false,
  monthlyBudgetInr: 50000,
  categoryRenames: [
    { id: 'cat-food-1', from: 'food', to: 'FOOD', enabled: true },
    { id: 'cat-food-2', from: 'food & beverage', to: 'FOOD', enabled: true },
    { id: 'cat-food-3', from: 'food & dining', to: 'FOOD', enabled: true },
    { id: 'cat-food-4', from: 'dining', to: 'FOOD', enabled: true },
    { id: 'cat-food-5', from: 'restaurants', to: 'FOOD', enabled: true },
    { id: 'cat-groc-1', from: 'grocery', to: 'GROCERY', enabled: true },
    { id: 'cat-groc-2', from: 'groceries', to: 'GROCERY', enabled: true },
    { id: 'cat-groc-3', from: 'supermarket', to: 'GROCERY', enabled: true },
    { id: 'cat-stat-1', from: 'stationary', to: 'Stationery', enabled: true },
    { id: 'cat-stat-2', from: 'stationery', to: 'Stationery', enabled: true },
    { id: 'cat-cafe-1', from: 'caf', to: 'Cafe', enabled: true },
    { id: 'cat-cafe-2', from: 'cafe', to: 'Cafe', enabled: true },
  ],
  vendorRules: [
    {
      id: 'v-eatclub',
      vendorName: 'EatClub',
      targetCategory: 'FOOD',
      keywords: ['leancrust pizza', 'leancrust', 'box8', 'mojo pizza', 'eatclub'],
      enabled: true,
    },
    {
      id: 'v-zomato',
      vendorName: 'Zomato',
      targetCategory: 'FOOD',
      keywords: ['zomato', 'zomato*', 'zomato ltd'],
      enabled: true,
    },
    {
      id: 'v-swiggy',
      vendorName: 'Swiggy',
      targetCategory: 'FOOD',
      keywords: ['swiggy'],
      enabled: true,
    },
    {
      id: 'v-dominos',
      vendorName: 'Dominos',
      targetCategory: 'FOOD',
      keywords: ['dominos', "domino's", 'jubilant food'],
      enabled: true,
    },
    {
      id: 'v-mcd',
      vendorName: "McDonald's",
      targetCategory: 'FOOD',
      keywords: ['mcdonald', 'mcdonalds', 'mcd'],
      enabled: true,
    },
    {
      id: 'v-starbucks',
      vendorName: 'Starbucks',
      targetCategory: 'FOOD',
      keywords: ['starbucks', 'tata starbucks'],
      enabled: true,
    },
    {
      id: 'v-cafe',
      vendorName: 'Cafe',
      targetCategory: 'FOOD',
      keywords: ['cafe', 'coffee', 'chaayos', 'third wave', 'blue tokai', 'barista'],
      enabled: true,
    },
    {
      id: 'v-restaurant',
      vendorName: 'Restaurant & Dhaba',
      targetCategory: 'FOOD',
      keywords: ['restaurant', 'dhaba', 'biryani', 'bistro', 'kitchen', 'haldiram', 'kfc', 'burger king', 'subway'],
      enabled: true,
    },
    {
      id: 'v-blinkit',
      vendorName: 'Blinkit',
      targetCategory: 'GROCERY',
      keywords: ['blinkit', 'grofers'],
      enabled: true,
    },
    {
      id: 'v-zepto',
      vendorName: 'Zepto',
      targetCategory: 'GROCERY',
      keywords: ['zepto'],
      enabled: true,
    },
    {
      id: 'v-instamart',
      vendorName: 'Swiggy Instamart',
      targetCategory: 'GROCERY',
      keywords: ['instamart', 'swiggy instamart'],
      enabled: true,
    },
    {
      id: 'v-bigbasket',
      vendorName: 'BigBasket',
      targetCategory: 'GROCERY',
      keywords: ['bigbasket', 'big basket', 'bbdaily', 'bb now'],
      enabled: true,
    },
    {
      id: 'v-dmart',
      vendorName: 'DMart',
      targetCategory: 'GROCERY',
      keywords: ['dmart', 'd-mart', 'avenue supermarts'],
      enabled: true,
    },
    {
      id: 'v-supermarket',
      vendorName: 'Local Grocery & Dairy',
      targetCategory: 'GROCERY',
      keywords: ['reliance fresh', 'more supermarket', 'mother dairy', 'kirana', 'dairy', 'vegetable', 'fruits', 'supermarket'],
      enabled: true,
    },
  ],
  transferKeywords: [
    'transfer to savings',
    'transfer from savings',
    'internal transfer',
    'self transfer',
    'account transfer',
    'wallet topup',
  ],
};

const EXCLUDED_LEGACY_CC_KEYWORDS = new Set([
  'credit card bill',
  'cc bill',
  'cc payment',
  'credit card payment',
  'hdfc cc autopay',
]);

function stripCcKeywords(list: unknown): string[] {
  if (!Array.isArray(list)) return DEFAULT_RULE_CONFIG.transferKeywords;
  return list
    .map((x) => String(x))
    .filter((kw) => !EXCLUDED_LEGACY_CC_KEYWORDS.has(kw.trim().toLowerCase()));
}

export function loadSavedRules(): RuleConfig {
  try {
    const rawV3 = localStorage.getItem(RULES_STORAGE_KEY);
    if (rawV3) {
      const parsed = JSON.parse(rawV3) as Partial<RuleConfig>;
      return {
        ...DEFAULT_RULE_CONFIG,
        ...parsed,
        vendorRules: Array.isArray(parsed.vendorRules) ? parsed.vendorRules : DEFAULT_RULE_CONFIG.vendorRules,
        categoryRenames: Array.isArray(parsed.categoryRenames)
          ? parsed.categoryRenames
          : DEFAULT_RULE_CONFIG.categoryRenames,
        transferKeywords: stripCcKeywords(parsed.transferKeywords),
      };
    }

    const legacyRaw =
      localStorage.getItem('moneylover_terminal_rules_v2') ??
      localStorage.getItem('moneylover_terminal_rules_v1');
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as Partial<RuleConfig>;
      const migrated: RuleConfig = {
        ...DEFAULT_RULE_CONFIG,
        ...parsed,
        vendorRules: Array.isArray(parsed.vendorRules) ? parsed.vendorRules : DEFAULT_RULE_CONFIG.vendorRules,
        categoryRenames: Array.isArray(parsed.categoryRenames)
          ? parsed.categoryRenames
          : DEFAULT_RULE_CONFIG.categoryRenames,
        transferKeywords: stripCcKeywords(parsed.transferKeywords),
      };
      saveRules(migrated);
      return migrated;
    }

    return DEFAULT_RULE_CONFIG;
  } catch {
    return DEFAULT_RULE_CONFIG;
  }
}

export function saveRules(rules: RuleConfig): void {
  try {
    localStorage.setItem(RULES_STORAGE_KEY, JSON.stringify(rules));
  } catch {
    // Ignore storage quota errors silently
  }
}

import * as XLSX from 'xlsx';
import { ColumnMapping, LoadedWorkbookMeta } from '../types/expense';

const PREFERRED_SHEET_NAMES = ['moneylover-17dec26', 'expense tracker', 'expenses', 'transactions'];

export function autoDetectSheet(sheetNames: string[]): string {
  for (const preferred of PREFERRED_SHEET_NAMES) {
    const found = sheetNames.find((s) => s.trim().toLowerCase() === preferred);
    if (found) return found;
  }
  const partial = sheetNames.find(
    (s) => s.toLowerCase().includes('moneylover') || s.toLowerCase().includes('expense')
  );
  return partial ?? sheetNames[0] ?? '';
}

export function autoDetectColumnMapping(headers: string[]): ColumnMapping {
  const findHeader = (candidates: string[], fallback = ''): string => {
    const lowerHeaders = headers.map((h) => ({ raw: h, norm: h.trim().toLowerCase() }));
    for (const candidate of candidates) {
      const exact = lowerHeaders.find((h) => h.norm === candidate);
      if (exact) return exact.raw;
    }
    for (const candidate of candidates) {
      const partial = lowerHeaders.find((h) => h.norm.includes(candidate));
      if (partial) return partial.raw;
    }
    return fallback;
  };

  return {
    serialNo: findHeader(['serial no.', 'serial no', 'serial', 'sr no', 's.no', 'id']),
    note: findHeader(['note', 'notes', 'description', 'memo', 'narration', 'details']),
    amountInr: findHeader(['amount in inr', 'amount (inr)', 'amount', 'inr', 'value']),
    category: findHeader(['category', 'cat']),
    account: findHeader(['account', 'wallet', 'payment mode', 'bank']),
    currency: findHeader(['currency', 'curr']),
    date: findHeader(['date', 'txn date', 'transaction date']),
    event: findHeader(['event', 'trip', 'tag', 'project']),
    excludeReport: findHeader(['exclude report', 'exclude', 'excluded']),
  };
}

function formatIsoParts(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function isMonthFirstFormat(fmt: string): boolean {
  const lower = fmt.toLowerCase().replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '');
  const mPos = lower.search(/m+/);
  const dPos = lower.search(/d+/);
  if (mPos === -1 || dPos === -1) return false;
  return mPos < dPos;
}

export function readSheetRows(workbook: XLSX.WorkBook, sheetName: string): {
  headers: string[];
  rows: Record<string, unknown>[];
} {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet || !sheet['!ref']) return { headers: [], rows: [] };

  const range = XLSX.utils.decode_range(sheet['!ref']);

  const readRawCell = (r: number, c: number): unknown => {
    const addr = XLSX.utils.encode_cell({ r, c });
    const cell = sheet[addr];
    if (!cell) return '';
    if (cell.t === 'd' && cell.v instanceof Date) {
      return formatIsoParts(cell.v.getFullYear(), cell.v.getMonth() + 1, cell.v.getDate());
    }
    return cell.v ?? '';
  };

  // Find header row (first row with at least 3 non-empty cells)
  let headerRowIdx = range.s.r;
  for (let r = range.s.r; r <= Math.min(range.e.r, range.s.r + 15); r++) {
    let nonEmpty = 0;
    for (let c = range.s.c; c <= range.e.c; c++) {
      if (String(readRawCell(r, c)).trim() !== '') nonEmpty++;
    }
    if (nonEmpty >= 3) {
      headerRowIdx = r;
      break;
    }
  }

  const rawHeaders: string[] = [];
  for (let c = range.s.c; c <= range.e.c; c++) {
    const text = String(readRawCell(headerRowIdx, c)).trim();
    rawHeaders.push(text || `Column_${c - range.s.c + 1}`);
  }

  // Detect columns containing date serials or text dates so mixed US-corrupted CSVs can be healed accurately
  const dateColIndices = new Set<number>();
  const colHasDmyTextOver12 = new Map<number, boolean>();
  const colNumWithDayOver12 = new Map<number, number>();
  const colRowAnchorMonth = new Map<number, Map<number, number>>();

  for (let c = range.s.c; c <= range.e.c; c++) {
    const headerLower = (rawHeaders[c - range.s.c] ?? '').toLowerCase();
    let dateCellCount = 0;
    let hasDmyOver12 = false;
    let numDayOver12Count = 0;
    const anchorMonths = new Map<number, number>();

    for (let r = headerRowIdx + 1; r <= range.e.r; r++) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = sheet[addr];
      if (!cell) continue;

      if (cell.t === 'n' && cell.z && XLSX.SSF.is_date(cell.z)) {
        dateCellCount++;
        const parsed = XLSX.SSF.parse_date_code(cell.v);
        if (parsed && parsed.d > 12) {
          numDayOver12Count++;
        }
      } else if (cell.t === 's' && typeof cell.v === 'string') {
        const s = cell.v.trim();
        const m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:[\sT].*)?$/);
        if (m) {
          dateCellCount++;
          const p1 = Number(m[1]);
          const p2 = Number(m[2]);
          if (p1 > 12 && p2 >= 1 && p2 <= 12) {
            hasDmyOver12 = true;
            anchorMonths.set(r, p2);
          }
        }
      }
    }

    if (headerLower.includes('date') || dateCellCount > 0) {
      dateColIndices.add(c);
      colHasDmyTextOver12.set(c, hasDmyOver12);
      colNumWithDayOver12.set(c, numDayOver12Count);
      colRowAnchorMonth.set(c, anchorMonths);
    }
  }

  const readCellValue = (r: number, c: number): unknown => {
    const addr = XLSX.utils.encode_cell({ r, c });
    const cell = sheet[addr];
    if (!cell) return '';

    if (cell.t === 'd' && cell.v instanceof Date) {
      return formatIsoParts(cell.v.getFullYear(), cell.v.getMonth() + 1, cell.v.getDate());
    }

    if (cell.t === 'n' && cell.z && XLSX.SSF.is_date(cell.z)) {
      const parsed = XLSX.SSF.parse_date_code(cell.v);
      if (parsed && parsed.y && parsed.m && parsed.d) {
        let month = parsed.m;
        let day = parsed.d;

        // Heal US-Excel-corrupted DD/MM/YYYY CSVs: text rows with day > 12 exist alongside
        // numeric serials whose format is month-first and whose day <= 12.
        if (
          dateColIndices.has(c) &&
          colHasDmyTextOver12.get(c) &&
          isMonthFirstFormat(String(cell.z)) &&
          day <= 12 &&
          month <= 12 &&
          day !== month
        ) {
          if ((colNumWithDayOver12.get(c) ?? 0) === 0) {
            month = parsed.d;
            day = parsed.m;
          } else {
            const anchors = colRowAnchorMonth.get(c);
            if (anchors && anchors.size > 0) {
              let matchMonth = 0;
              let matchSwapped = 0;
              for (let offset = -8; offset <= 8; offset++) {
                const neighborM = anchors.get(r + offset);
                if (neighborM === month) matchMonth++;
                if (neighborM === day) matchSwapped++;
              }
              if (matchSwapped > matchMonth) {
                month = parsed.d;
                day = parsed.m;
              }
            }
          }
        }

        return formatIsoParts(parsed.y, month, day);
      }
    }

    return cell.v ?? '';
  };

  const rows: Record<string, unknown>[] = [];
  for (let r = headerRowIdx + 1; r <= range.e.r; r++) {
    const obj: Record<string, unknown> = {};
    let hasValue = false;
    for (let c = range.s.c; c <= range.e.c; c++) {
      const val = readCellValue(r, c);
      if (String(val ?? '').trim() !== '') hasValue = true;
      obj[rawHeaders[c - range.s.c]] = val;
    }
    if (hasValue) {
      rows.push(obj);
    }
  }

  return { headers: rawHeaders, rows };
}

export async function parseWorkbookFile(file: File): Promise<{
  workbook: XLSX.WorkBook;
  meta: LoadedWorkbookMeta;
}> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false, cellNF: true });
  const activeSheet = autoDetectSheet(workbook.SheetNames);
  const { headers, rows } = readSheetRows(workbook, activeSheet);
  const columnMapping = autoDetectColumnMapping(headers);

  return {
    workbook,
    meta: {
      fileName: file.name,
      sheetNames: workbook.SheetNames,
      activeSheet,
      headers,
      columnMapping,
      rawSheetRows: rows,
      isSample: false,
    },
  };
}

const MONTH_NAME_MAP: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function makeValidDate(year: number, monthIndex: number, day: number): Date | null {
  if (year < 1990 || year > 2100 || monthIndex < 0 || monthIndex > 11 || day < 1 || day > 31) {
    return null;
  }
  const d = new Date(year, monthIndex, day);
  if (d.getFullYear() !== year || d.getMonth() !== monthIndex || d.getDate() !== day) {
    return null;
  }
  return d;
}

export function parseFlexibleDate(value: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }

  if (typeof value === 'number' && Number.isFinite(value) && value > 20000 && value < 90000) {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      return makeValidDate(parsed.y, parsed.m - 1, parsed.d);
    }
  }

  const raw = String(value).trim();
  if (!raw) return null;

  // ISO YYYY-MM-DD (optionally with timestamp)
  const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/);
  if (isoMatch) {
    return makeValidDate(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
  }

  // DD-MMM-YY or DD-MMM-YYYY or DD MMM YYYY
  const dmyTextMatch = raw.match(/^(\d{1,2})[-\s/]([A-Za-z]+)[-\s/](\d{2,4})(?:[,\s].*)?$/);
  if (dmyTextMatch) {
    const day = Number(dmyTextMatch[1]);
    const mIdx = MONTH_NAME_MAP[dmyTextMatch[2].toLowerCase()];
    let year = Number(dmyTextMatch[3]);
    if (year < 100) year += year >= 70 ? 1900 : 2000;
    if (mIdx !== undefined) return makeValidDate(year, mIdx, day);
  }

  // DD/MM/YYYY, DD-MM-YYYY, or DD.MM.YYYY (with optional time)
  const dmyNumMatch = raw.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:[\sT].*)?$/);
  if (dmyNumMatch) {
    const day = Number(dmyNumMatch[1]);
    const month = Number(dmyNumMatch[2]);
    let year = Number(dmyNumMatch[3]);
    if (year < 100) year += year >= 70 ? 1900 : 2000;

    return makeValidDate(year, month - 1, day);
  }

  // Only allow native Date fallback when alphabetic month names are present (e.g. "June 5, 2026")
  if (/[a-zA-Z]{3}/.test(raw)) {
    const fallback = new Date(raw);
    if (!Number.isNaN(fallback.getTime()) && fallback.getFullYear() >= 2000 && fallback.getFullYear() <= 2050) {
      return new Date(fallback.getFullYear(), fallback.getMonth(), fallback.getDate());
    }
  }

  return null;
}

export function parseAmountNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const str = String(value ?? '').trim();
  if (!str) return null;
  const isParenNegative = /^\(.*\)$/.test(str);
  const cleaned = str.replace(/[₹$,\s()]/g, '');
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return isParenNegative ? -Math.abs(num) : num;
}

export function isExcludeFlagTrue(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  const s = String(value ?? '').trim().toLowerCase();
  return s === 'true' || s === 'yes' || s === '1' || s === 'exclude' || s === 'y';
}

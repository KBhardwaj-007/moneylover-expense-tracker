import React, { useMemo, useState } from 'react';
import { formatInr, formatShare } from '../../utils/formatters';

export interface PieSliceItem {
  id: string;
  label: string;
  value: number;
  count?: number;
  color?: string;
}

interface InteractivePieChartProps {
  title: string;
  subtitle?: string;
  items: PieSliceItem[];
  indianFormat: boolean;
  centerLabel?: string;
  showAllCategories?: boolean;
  maxSlices?: number;
  onSelectSlice?: (item: PieSliceItem) => void;
}

const SLICE_PALETTE = [
  '#0EA5E9', // Sky
  '#10B981', // Emerald
  '#F59E0B', // Amber
  '#8B5CF6', // Violet
  '#F43F5E', // Rose
  '#14B8A6', // Teal
  '#6366F1', // Indigo
  '#F97316', // Orange
  '#EC4899', // Pink
  '#84CC16', // Lime
  '#06B6D4', // Cyan
  '#EAB308', // Yellow
  '#3B82F6', // Blue
  '#64748B', // Slate
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArcSlice(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const startOuter = polarToCartesian(cx, cy, outerR, endAngle);
  const endOuter = polarToCartesian(cx, cy, outerR, startAngle);
  const startInner = polarToCartesian(cx, cy, innerR, endAngle);
  const endInner = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';

  return [
    'M',
    startOuter.x,
    startOuter.y,
    'A',
    outerR,
    outerR,
    0,
    largeArcFlag,
    0,
    endOuter.x,
    endOuter.y,
    'L',
    endInner.x,
    endInner.y,
    'A',
    innerR,
    innerR,
    0,
    largeArcFlag,
    1,
    startInner.x,
    startInner.y,
    'Z',
  ].join(' ');
}

export const InteractivePieChart: React.FC<InteractivePieChartProps> = ({
  title,
  subtitle,
  items,
  indianFormat,
  centerLabel = 'Total Net',
  showAllCategories = true,
  maxSlices = 100,
  onSelectSlice,
}) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [mode, setMode] = useState<'donut' | 'pie'>('donut');

  const { slices, totalValue } = useMemo(() => {
    const positive = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
    const total = positive.reduce((s, i) => s + i.value, 0);

    let consolidated = positive;
    if (!showAllCategories && positive.length > maxSlices) {
      const head = positive.slice(0, maxSlices - 1);
      const tail = positive.slice(maxSlices - 1);
      const tailSum = tail.reduce((s, i) => s + i.value, 0);
      const tailCount = tail.reduce((s, i) => s + (i.count ?? 0), 0);
      consolidated = [
        ...head,
        {
          id: '__other_grouped__',
          label: `Other (${tail.length})`,
          value: tailSum,
          count: tailCount,
          color: '#64748B',
        },
      ];
    }

    let currentAngle = 0;
    const computed = consolidated.map((item, idx) => {
      const share = total > 0 ? (item.value / total) * 100 : 0;
      const sweep = total > 0 ? (item.value / total) * 360 : 0;
      const startAngle = currentAngle;
      const endAngle = currentAngle + sweep;
      currentAngle = endAngle;
      return {
        ...item,
        share,
        startAngle,
        endAngle,
        color: item.color ?? SLICE_PALETTE[idx % SLICE_PALETTE.length],
      };
    });

    return { slices: computed, totalValue: total };
  }, [items, showAllCategories, maxSlices]);

  const activeSlice = slices.find((s) => s.id === hoveredId) ?? null;
  const innerRadius = mode === 'donut' ? 56 : 0;

  return (
    <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-6 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800/80 mb-5">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
          {subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-md shrink-0">
          <button
            type="button"
            onClick={() => setMode('donut')}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
              mode === 'donut'
                ? 'bg-white dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 shadow-xs dark:shadow-none'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Donut
          </button>
          <button
            type="button"
            onClick={() => setMode('pie')}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
              mode === 'pie'
                ? 'bg-white dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 shadow-xs dark:shadow-none'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Pie
          </button>
        </div>
      </div>

      {slices.length === 0 || totalValue <= 0 ? (
        <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
          No positive expense values to plot.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center flex-1">
          {/* SVG Donut / Pie */}
          <div className="md:col-span-5 flex items-center justify-center">
            <div className="relative w-52 h-52 sm:w-56 sm:h-56">
              <svg viewBox="0 0 200 200" className="w-full h-full overflow-visible">
                {slices.length === 1 ? (
                  <g
                    onMouseEnter={() => setHoveredId(slices[0].id)}
                    onMouseLeave={() => setHoveredId(null)}
                    onClick={() => onSelectSlice?.(slices[0])}
                    className={onSelectSlice ? 'cursor-pointer' : ''}
                  >
                    <circle
                      cx={100}
                      cy={100}
                      r={88}
                      fill={slices[0].color}
                      stroke="var(--bg-surface)"
                      strokeWidth={2}
                    />
                    {innerRadius > 0 && (
                      <circle cx={100} cy={100} r={innerRadius} fill="var(--bg-surface)" />
                    )}
                  </g>
                ) : (
                  slices.map((slice) => {
                    const isHovered = hoveredId === slice.id;
                    const outerR = isHovered ? 92 : 86;
                    const safeEnd =
                      slice.endAngle - slice.startAngle >= 359.99
                        ? slice.startAngle + 359.99
                        : slice.endAngle;
                    const d = describeArcSlice(
                      100,
                      100,
                      outerR,
                      innerRadius,
                      slice.startAngle,
                      safeEnd
                    );
                    const clickable = Boolean(onSelectSlice);
                    return (
                      <path
                        key={slice.id}
                        d={d}
                        fill={slice.color}
                        stroke="var(--bg-surface)"
                        strokeWidth={1.5}
                        opacity={hoveredId && !isHovered ? 0.45 : 1}
                        onMouseEnter={() => setHoveredId(slice.id)}
                        onMouseLeave={() => setHoveredId(null)}
                        onClick={() => clickable && onSelectSlice?.(slice)}
                        className={`transition-opacity duration-150 ${
                          clickable ? 'cursor-pointer' : ''
                        }`}
                      />
                    );
                  })
                )}
              </svg>

              {mode === 'donut' && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-6">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-full">
                    {activeSlice ? activeSlice.label : centerLabel}
                  </div>
                  <div className="text-base font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                    {formatInr(activeSlice ? activeSlice.value : totalValue, indianFormat, true)}
                  </div>
                  {activeSlice && (
                    <div className="text-xs font-mono-tabular text-sky-600 dark:text-sky-400 mt-0.5">
                      {formatShare(activeSlice.share)}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Synchronized Scrollable Interactive Legend listing ALL categories */}
          <div className="md:col-span-7 divide-y divide-slate-200/80 dark:divide-slate-800/50 max-h-80 overflow-y-auto overscroll-contain pr-1.5">
            {slices.map((slice) => {
              const isHovered = hoveredId === slice.id;
              const clickable = Boolean(onSelectSlice);
              return (
                <button
                  key={slice.id}
                  type="button"
                  onMouseEnter={() => setHoveredId(slice.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => clickable && onSelectSlice?.(slice)}
                  className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 text-xs transition-colors ${
                    clickable ? 'cursor-pointer' : 'cursor-default'
                  } ${
                    isHovered
                      ? 'bg-slate-100 dark:bg-slate-800/80 text-slate-950 dark:text-white'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="truncate text-slate-800 dark:text-slate-200 font-medium">
                      {slice.label}
                    </span>
                    {slice.count !== undefined && (
                      <span className="text-[11px] text-slate-500 font-mono-tabular shrink-0">
                        {slice.count}
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-3 font-mono-tabular shrink-0">
                    <span className="text-slate-800 dark:text-slate-200">
                      {formatInr(slice.value, indianFormat, true)}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 w-12 text-right">
                      {formatShare(slice.share)}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

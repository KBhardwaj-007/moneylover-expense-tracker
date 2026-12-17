import React, { useMemo, useState } from 'react';
import { MonthlyTimelinePoint, ProcessedReport } from '../../types/expense';
import { formatInr, formatPercent, MONTH_LABELS } from '../../utils/formatters';

interface SpendTrendChartProps {
  report: ProcessedReport;
  timeline: MonthlyTimelinePoint[];
  monthlyBudgetInr: number;
  indianFormat: boolean;
  onSelectMonthPoint?: (year: number, monthIndex: number) => void;
}

const YEAR_COLORS = ['#64748B', '#8B5CF6', '#10B981', '#0284C7', '#D97706', '#E11D48'];

type SeriesKey = 'grossExpense' | 'refundsCredits' | 'netExpense';

interface SeriesGraphSpec {
  key: SeriesKey;
  title: string;
  subtitle: string;
  stroke: string;
  textColor: string;
  gradId: string;
  dotColor: string;
  showBudget?: boolean;
}

const THREE_GRAPHS: SeriesGraphSpec[] = [
  {
    key: 'grossExpense',
    title: 'Monthly Spends',
    subtitle: 'Gross debit outflows',
    stroke: '#F43F5E',
    textColor: 'text-rose-600 dark:text-rose-400',
    gradId: 'gradSpends',
    dotColor: '#F43F5E',
  },
  {
    key: 'refundsCredits',
    title: 'Monthly Credits',
    subtitle: 'Income & expense refunds',
    stroke: '#10B981',
    textColor: 'text-emerald-600 dark:text-emerald-400',
    gradId: 'gradCredits',
    dotColor: '#10B981',
  },
  {
    key: 'netExpense',
    title: 'Monthly Net Expense',
    subtitle: 'Spends minus expense refunds',
    stroke: '#0EA5E9',
    textColor: 'text-sky-600 dark:text-sky-400',
    gradId: 'gradNet',
    dotColor: '#0EA5E9',
    showBudget: true,
  },
];

export const SpendTrendChart: React.FC<SpendTrendChartProps> = ({
  report,
  timeline,
  monthlyBudgetInr,
  indianFormat,
  onSelectMonthPoint,
}) => {
  const [chartMode, setChartMode] = useState<'three-graphs' | 'yoy-overlay'>('three-graphs');
  const [showBudgetLine, setShowBudgetLine] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  const width = 460;
  const height = 185;
  const pad = { top: 16, right: 12, bottom: 28, left: 50 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const formatAxisTick = (val: number) => {
    if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
    if (val >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
    return `₹${Math.round(val)}`;
  };

  const threeGraphGeoms = useMemo(() => {
    return THREE_GRAPHS.map((spec) => {
      const vals = timeline.map((p) => p[spec.key]);
      const budgetTarget =
        spec.showBudget && showBudgetLine && monthlyBudgetInr > 0 ? monthlyBudgetInr : 0;
      const maxVal = Math.max(...vals, budgetTarget, 100);
      const yMax = Math.ceil((maxVal * 1.15) / 500) * 500 || maxVal * 1.15;

      const points = timeline.map((p, i) => {
        const x =
          timeline.length <= 1
            ? pad.left + plotW / 2
            : pad.left + (i / (timeline.length - 1)) * plotW;
        const val = p[spec.key];
        const y = pad.top + plotH - Math.max(0, val / yMax) * plotH;
        return { x, y, val, data: p };
      });

      const linePath = points
        .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
        .join(' ');

      const areaPath =
        points.length > 0
          ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(pad.top + plotH).toFixed(1)} Z`
          : '';

      const budgetY = pad.top + plotH - Math.min(1, monthlyBudgetInr / yMax) * plotH;
      const yTicks = [0, 0.5, 1].map((t) => ({
        val: yMax * t,
        y: pad.top + plotH - t * plotH,
      }));

      const totalSeries = vals.reduce((s, v) => s + v, 0);
      const avgSeries = vals.length > 0 ? totalSeries / vals.length : 0;
      let peakPoint = points[0] ?? null;
      for (const pt of points) {
        if (peakPoint && pt.val > peakPoint.val) peakPoint = pt;
      }

      return {
        spec,
        points,
        linePath,
        areaPath,
        yMax,
        budgetY,
        yTicks,
        totalSeries,
        avgSeries,
        peakPoint,
      };
    });
  }, [timeline, monthlyBudgetInr, showBudgetLine, plotW, plotH, pad.left, pad.top]);

  const yoyGeom = useMemo(() => {
    const yoyW = 920;
    const yoyH = 280;
    const yoyPad = { top: 20, right: 20, bottom: 34, left: 64 };
    const yPlotW = yoyW - yoyPad.left - yoyPad.right;
    const yPlotH = yoyH - yoyPad.top - yoyPad.bottom;

    const series = report.years.map((year, yIdx) => {
      const totalRow = (report.monthMatricesByYear[year] ?? []).find(
        (r) => r.rowType === 'total'
      );
      const months = totalRow?.months ?? new Array<number>(12).fill(0);
      return {
        year,
        color: YEAR_COLORS[yIdx % YEAR_COLORS.length],
        months,
      };
    });

    const maxVal = Math.max(
      ...series.flatMap((s) => s.months),
      showBudgetLine ? monthlyBudgetInr : 0,
      100
    );
    const yMax = Math.ceil((maxVal * 1.12) / 1000) * 1000 || maxVal * 1.12;

    const lines = series.map((s) => {
      const pts = s.months.map((val, mIdx) => {
        const x = yoyPad.left + (mIdx / 11) * yPlotW;
        const y = yoyPad.top + yPlotH - Math.max(0, val / yMax) * yPlotH;
        return { x, y, val, monthIndex: mIdx };
      });
      const path = pts
        .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
        .join(' ');
      return { ...s, pts, path };
    });

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
      val: yMax * t,
      y: yoyPad.top + yPlotH - t * yPlotH,
    }));

    return { yoyW, yoyH, yoyPad, yPlotW, yPlotH, lines, yMax, yTicks };
  }, [report.years, report.monthMatricesByYear, monthlyBudgetInr, showBudgetLine]);

  const activePoint = hoveredIdx !== null ? timeline[hoveredIdx] : null;

  return (
    <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-lg p-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800/80">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {chartMode === 'three-graphs'
              ? 'Monthly Cashflow & Spend Trends'
              : 'Year-over-Year Monthly Net Comparison'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {chartMode === 'three-graphs'
              ? 'Synchronized across Spends, Credits (Income & Refunds), and Net Expense · Hover to compare or click any point'
              : 'Seasonal net expense trajectories from January to December'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowBudgetLine((v) => !v)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              showBudgetLine
                ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-300 dark:border-amber-500/30 text-amber-700 dark:text-amber-300'
                : 'bg-slate-100 dark:bg-[#0B1120] border-slate-300 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Budget Target
          </button>

          <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 rounded-md">
            <button
              type="button"
              onClick={() => setChartMode('three-graphs')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                chartMode === 'three-graphs'
                  ? 'bg-white dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 shadow-xs dark:shadow-none'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Spends / Credits / Net
            </button>
            <button
              type="button"
              onClick={() => setChartMode('yoy-overlay')}
              className={`px-3 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                chartMode === 'yoy-overlay'
                  ? 'bg-white dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 shadow-xs dark:shadow-none'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              YoY Overlay
            </button>
          </div>
        </div>
      </div>

      {timeline.length === 0 ? (
        <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
          No dated transactions available to plot spend trend.
        </div>
      ) : chartMode === 'three-graphs' ? (
        <div className="pt-4 space-y-5">
          {/* Synchronized Hover Readout Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs py-2 px-3.5 rounded-md bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800/80">
            {activePoint ? (
              <>
                <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                  {activePoint.monthLabel} {activePoint.year} · {activePoint.transactionCount} txns
                </span>
                <div className="flex flex-wrap items-center gap-5 font-mono-tabular">
                  <span className="text-rose-600 dark:text-rose-400">
                    Spends: {formatInr(activePoint.grossExpense, indianFormat, true)}
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400">
                    Credits: {formatInr(activePoint.refundsCredits, indianFormat, true)}
                  </span>
                  <span className="text-sky-700 dark:text-sky-300 font-semibold">
                    Net: {formatInr(activePoint.netExpense, indianFormat, true)}
                  </span>
                  {activePoint.momDeltaPercent !== null && (
                    <span
                      className={
                        activePoint.momDeltaPercent > 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }
                    >
                      MoM: {formatPercent(activePoint.momDeltaPercent)}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <>
                <span className="text-slate-500 dark:text-slate-400">
                  Showing {timeline.length} months ({timeline[0]?.label} –{' '}
                  {timeline[timeline.length - 1]?.label})
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  Hover any chart point to synchronize values across all 3 graphs
                </span>
              </>
            )}
          </div>

          {/* 3 Side-by-Side Synchronized Trend Graphs */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 xl:divide-x xl:divide-slate-200 dark:xl:divide-slate-800/80">
            {threeGraphGeoms.map((g, gIdx) => {
              const hoveredPt = hoveredIdx !== null ? g.points[hoveredIdx] : null;
              return (
                <div key={g.spec.key} className={gIdx > 0 ? 'xl:pl-6' : ''}>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-xs shrink-0"
                          style={{ backgroundColor: g.spec.stroke }}
                        />
                        {g.spec.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {g.spec.subtitle}
                      </div>
                    </div>
                    <div className="text-right font-mono-tabular shrink-0">
                      <div className={`text-sm font-semibold ${g.spec.textColor}`}>
                        {hoveredPt
                          ? formatInr(hoveredPt.val, indianFormat, true)
                          : formatInr(g.avgSeries, indianFormat, true)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {hoveredPt
                          ? hoveredPt.data.label
                          : `Avg/mo · Total ${formatAxisTick(g.totalSeries)}`}
                      </div>
                    </div>
                  </div>

                  <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 overflow-visible">
                    <defs>
                      <linearGradient id={g.spec.gradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={g.spec.stroke} stopOpacity="0.24" />
                        <stop offset="100%" stopColor={g.spec.stroke} stopOpacity="0.01" />
                      </linearGradient>
                    </defs>

                    {g.yTicks.map((tick, idx) => (
                      <g key={idx}>
                        <line
                          x1={pad.left}
                          y1={tick.y}
                          x2={width - pad.right}
                          y2={tick.y}
                          stroke="var(--chart-grid)"
                          strokeWidth={1}
                        />
                        <text
                          x={pad.left - 8}
                          y={tick.y + 3}
                          textAnchor="end"
                          className="fill-slate-500 text-[10px] font-mono-tabular"
                        >
                          {formatAxisTick(tick.val)}
                        </text>
                      </g>
                    ))}

                    {g.spec.showBudget &&
                      showBudgetLine &&
                      monthlyBudgetInr > 0 &&
                      monthlyBudgetInr <= g.yMax && (
                        <g>
                          <line
                            x1={pad.left}
                            y1={g.budgetY}
                            x2={width - pad.right}
                            y2={g.budgetY}
                            stroke="#F59E0B"
                            strokeDasharray="4 4"
                            strokeWidth={1.2}
                          />
                          <text
                            x={width - pad.right}
                            y={g.budgetY - 5}
                            textAnchor="end"
                            className="fill-amber-600 dark:fill-amber-400 text-[10px] font-mono-tabular"
                          >
                            Target {formatAxisTick(monthlyBudgetInr)}
                          </text>
                        </g>
                      )}

                    {g.areaPath && <path d={g.areaPath} fill={`url(#${g.spec.gradId})`} />}
                    {g.linePath && (
                      <path
                        d={g.linePath}
                        fill="none"
                        stroke={g.spec.stroke}
                        strokeWidth={2.2}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    )}

                    {hoveredPt && (
                      <line
                        x1={hoveredPt.x}
                        y1={pad.top}
                        x2={hoveredPt.x}
                        y2={pad.top + plotH}
                        stroke="var(--chart-crosshair)"
                        strokeDasharray="3 3"
                        strokeWidth={1}
                      />
                    )}

                    {g.points.map((pt, i) => {
                      const step = Math.max(1, Math.ceil(g.points.length / 5));
                      if (i % step !== 0 && i !== g.points.length - 1) return null;
                      return (
                        <text
                          key={pt.data.key}
                          x={pt.x}
                          y={height - 6}
                          textAnchor="middle"
                          className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono-tabular"
                        >
                          {pt.data.label}
                        </text>
                      );
                    })}

                    {g.points.map((pt, i) => {
                      const isActive = hoveredIdx === i;
                      return (
                        <g key={pt.data.key}>
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r={isActive ? 5 : 2.5}
                            fill={g.spec.dotColor}
                            stroke="var(--bg-surface)"
                            strokeWidth={1.3}
                          />
                          <rect
                            x={pt.x - Math.max(6, plotW / Math.max(timeline.length, 1) / 2)}
                            y={pad.top}
                            width={Math.max(12, plotW / Math.max(timeline.length, 1))}
                            height={plotH}
                            fill="transparent"
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredIdx(i)}
                            onMouseLeave={() => setHoveredIdx(null)}
                            onClick={() => onSelectMonthPoint?.(pt.data.year, pt.data.monthIndex)}
                          />
                        </g>
                      );
                    })}
                  </svg>

                  {g.peakPoint && (
                    <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500 font-mono-tabular">
                      <span>
                        Peak: {g.peakPoint.data.label} ({formatInr(g.peakPoint.val, indianFormat, true)})
                      </span>
                      <span>Total: {formatInr(g.totalSeries, indianFormat, true)}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="pt-4">
          {/* YoY Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              {yoyGeom.lines.map((line) => (
                <span key={line.year} className="inline-flex items-center gap-1.5 font-mono-tabular">
                  <span
                    className="w-2.5 h-2.5 rounded-xs"
                    style={{ backgroundColor: line.color }}
                  />
                  <span className="text-slate-800 dark:text-slate-200 font-medium">{line.year}</span>
                </span>
              ))}
            </div>

            {hoveredMonthIdx !== null && (
              <div className="font-mono-tabular text-slate-700 dark:text-slate-300 flex flex-wrap items-center gap-3">
                <span className="font-semibold text-slate-900 dark:text-white">
                  {MONTH_LABELS[hoveredMonthIdx]}:
                </span>
                {yoyGeom.lines.map((l) => (
                  <span key={l.year} style={{ color: l.color }}>
                    {l.year}: {formatInr(l.months[hoveredMonthIdx] ?? 0, indianFormat, true)}
                  </span>
                ))}
              </div>
            )}
          </div>

          <svg
            viewBox={`0 0 ${yoyGeom.yoyW} ${yoyGeom.yoyH}`}
            className="w-full h-72 overflow-visible"
          >
            {yoyGeom.yTicks.map((tick, idx) => (
              <g key={idx}>
                <line
                  x1={yoyGeom.yoyPad.left}
                  y1={tick.y}
                  x2={yoyGeom.yoyW - yoyGeom.yoyPad.right}
                  y2={tick.y}
                  stroke="var(--chart-grid)"
                  strokeWidth={1}
                />
                <text
                  x={yoyGeom.yoyPad.left - 10}
                  y={tick.y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[11px] font-mono-tabular"
                >
                  {formatAxisTick(tick.val)}
                </text>
              </g>
            ))}

            {showBudgetLine && monthlyBudgetInr > 0 && monthlyBudgetInr <= yoyGeom.yMax && (
              <line
                x1={yoyGeom.yoyPad.left}
                y1={
                  yoyGeom.yoyPad.top +
                  yoyGeom.yPlotH -
                  (monthlyBudgetInr / yoyGeom.yMax) * yoyGeom.yPlotH
                }
                x2={yoyGeom.yoyW - yoyGeom.yoyPad.right}
                y2={
                  yoyGeom.yoyPad.top +
                  yoyGeom.yPlotH -
                  (monthlyBudgetInr / yoyGeom.yMax) * yoyGeom.yPlotH
                }
                stroke="#F59E0B"
                strokeDasharray="5 5"
                strokeWidth={1.2}
              />
            )}

            {yoyGeom.lines.map((line) => (
              <g key={line.year}>
                <path
                  d={line.path}
                  fill="none"
                  stroke={line.color}
                  strokeWidth={2.2}
                  strokeLinejoin="round"
                />
                {line.pts.map((pt) => (
                  <circle
                    key={pt.monthIndex}
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredMonthIdx === pt.monthIndex ? 5 : 3}
                    fill={line.color}
                    stroke="var(--bg-surface)"
                    strokeWidth={1.2}
                  />
                ))}
              </g>
            ))}

            {MONTH_LABELS.map((mLabel, mIdx) => {
              const x = yoyGeom.yoyPad.left + (mIdx / 11) * yoyGeom.yPlotW;
              return (
                <g key={mLabel}>
                  <text
                    x={x}
                    y={yoyGeom.yoyH - 8}
                    textAnchor="middle"
                    className={`text-[11px] font-mono-tabular ${
                      hoveredMonthIdx === mIdx
                        ? 'fill-sky-600 dark:fill-sky-300 font-semibold'
                        : 'fill-slate-500 dark:fill-slate-400'
                    }`}
                  >
                    {mLabel}
                  </text>
                  <rect
                    x={x - yoyGeom.yPlotW / 24}
                    y={yoyGeom.yoyPad.top}
                    width={yoyGeom.yPlotW / 12}
                    height={yoyGeom.yPlotH}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredMonthIdx(mIdx)}
                    onMouseLeave={() => setHoveredMonthIdx(null)}
                  />
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
};

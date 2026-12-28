"use client";

import { useMemo } from "react";
import type { ActivityDay, ComputedMember } from "@/lib/types";

interface ActivitySparklineProps {
  calendar: ActivityDay[];
  accent?: string;
  width?: number;
  height?: number;
}

/**
 * Compact 14-day 2D SVG momentum sparkline for leaderboard rows & podium cards.
 */
export function ActivitySparkline({
  calendar,
  accent = "#1E40AF",
  width = 88,
  height = 24,
}: ActivitySparklineProps) {
  const { linePath, areaPath, hasActivity } = useMemo(() => {
    const slice = calendar.slice(-14);
    if (slice.length === 0) {
      return { linePath: "", areaPath: "", hasActivity: false };
    }
    const maxVal = Math.max(1, ...slice.map((d) => d.xp));
    const active = slice.some((d) => d.xp > 0);
    const padX = 2;
    const padY = 3;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;
    const step = slice.length > 1 ? innerW / (slice.length - 1) : innerW;

    const points = slice.map((d, idx) => {
      const x = padX + idx * step;
      const y = padY + innerH - (d.xp / maxVal) * innerH;
      return { x, y };
    });

    const line = points
      .map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");
    const area = `${line} L${points[points.length - 1].x.toFixed(1)},${height} L${points[0].x.toFixed(1)},${height} Z`;

    return { linePath: line, areaPath: area, hasActivity: active };
  }, [calendar, width, height]);

  const gradId = useMemo(
    () => `spark-${accent.replace(/[^a-z0-9]/gi, "")}-${width}`,
    [accent, width]
  );

  if (!hasActivity) {
    return (
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        <line
          x1="2"
          y1={height - 4}
          x2={width - 2}
          y2={height - 4}
          stroke="rgba(15,23,42,0.14)"
          strokeDasharray="2 3"
          strokeWidth="1.2"
        />
      </svg>
    );
  }

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.22" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={accent}
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface CommunityPulseChartProps {
  members: ComputedMember[];
}

/**
 * 14-day collective community XP telemetry bar chart in the hero panel.
 */
export function CommunityPulseChart({ members }: CommunityPulseChartProps) {
  const dailyTotals = useMemo(() => {
    const byDate = new Map<string, { date: string; xp: number; solves: number }>();
    for (const m of members) {
      for (const day of m.activityCalendar.slice(-14)) {
        const cur = byDate.get(day.date);
        if (!cur) {
          byDate.set(day.date, { date: day.date, xp: day.xp, solves: day.count });
        } else {
          cur.xp += day.xp;
          cur.solves += day.count;
        }
      }
    }
    return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [members]);

  const maxXp = Math.max(1, ...dailyTotals.map((d) => d.xp));
  const total14d = dailyTotals.reduce((s, d) => s + d.xp, 0);

  return (
    <div className="rounded-xl border border-slate-200/90 bg-surface-0 px-3.5 py-3">
      <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-slate-500">
        <span>14-Day Group Velocity</span>
        <span className="font-semibold text-slate-800 tabular-nums">{Math.round(total14d)} XP</span>
      </div>
      <div className="flex h-11 items-end gap-1">
        {dailyTotals.map((d, idx) => {
          const isToday = idx === dailyTotals.length - 1;
          const pct = Math.max(8, Math.round((d.xp / maxXp) * 100));
          return (
            <div
              key={d.date}
              className="group relative flex h-full flex-1 items-end"
              title={`${d.date}: ${Math.round(d.xp)} XP (${d.solves} solves)`}
            >
              <div
                className={`w-full rounded-t-[2px] transition-all ${
                  isToday
                    ? "bg-signal"
                    : d.xp > 0
                    ? "bg-sky-700/45 group-hover:bg-sky-700"
                    : "bg-slate-200"
                }`}
                style={{ height: `${d.xp > 0 ? pct : 10}%` }}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

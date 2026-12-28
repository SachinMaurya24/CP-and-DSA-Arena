"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { formatIstDisplayDate } from "@/lib/ist";
import type { ActivityDay } from "@/lib/types";

interface ActivityHeatmapProps {
  calendar: ActivityDay[];
}

function getLevelClass(count: number): string {
  if (count <= 0) return "bg-surface-2 border-slate-200/80";
  if (count === 1) return "bg-teal-200/90 border-teal-300";
  if (count === 2) return "bg-teal-400 border-teal-500/70";
  if (count <= 4) return "bg-teal-600 border-teal-700/70";
  return "bg-teal-800 border-teal-900";
}

export function ActivityHeatmap({ calendar }: ActivityHeatmapProps) {
  const [hovered, setHovered] = useState<ActivityDay | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Organize chronological all-time days into columns of 7 days (rows)
  const weeks = useMemo(() => {
    const cols: ActivityDay[][] = [];
    for (let i = 0; i < calendar.length; i += 7) {
      cols.push(calendar.slice(i, i + 7));
    }
    return cols;
  }, [calendar]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollLeft = scrollRef.current.scrollWidth;
    }
  }, [calendar.length]);

  const totalSolves = useMemo(
    () => calendar.reduce((sum, day) => sum + day.count, 0),
    [calendar]
  );
  const totalXp = useMemo(
    () => Math.round(calendar.reduce((sum, day) => sum + day.xp, 0) * 10) / 10,
    [calendar]
  );
  const activeDaysCount = useMemo(
    () => calendar.filter((day) => day.count > 0).length,
    [calendar]
  );

  return (
    <div className="rounded-xl border border-slate-200/90 bg-surface-0 p-3.5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
            All-Time Activity Heatmap (IST)
          </h4>
          <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
            {totalSolves} solve{totalSolves === 1 ? "" : "s"} · {totalXp} XP across{" "}
            {activeDaysCount}/{calendar.length} active days
          </p>
        </div>

        <div className="min-h-[1.25rem] font-mono text-[11px] text-slate-700">
          {hovered ? (
            <span>
              <span className="text-slate-500">{formatIstDisplayDate(hovered.date)}:</span>{" "}
              <strong className="text-teal-700">{hovered.count}</strong> solved ·{" "}
              <strong className="text-amber-700">{hovered.xp} XP</strong>
            </span>
          ) : (
            <span className="text-slate-400">Hover or tap a cell</span>
          )}
        </div>
      </div>

      <div ref={scrollRef} className="overflow-x-auto pb-1">
        <div className="inline-flex gap-1.5">
          {weeks.map((week, wIdx) => (
            <div key={wIdx} className="flex flex-col gap-1.5">
              {week.map((day) => (
                <button
                  key={day.date}
                  type="button"
                  onMouseEnter={() => setHovered(day)}
                  onFocus={() => setHovered(day)}
                  onClick={() => setHovered(day)}
                  aria-label={`${formatIstDisplayDate(day.date)}: ${day.count} solved, ${day.xp} XP`}
                  className={`h-3.5 w-3.5 rounded-[3px] border transition sm:h-4 sm:w-4 ${getLevelClass(
                    day.count
                  )} ${hovered?.date === day.date ? "ring-1 ring-slate-900" : ""}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between font-mono text-[10px] text-slate-500">
        <span>{calendar[0] ? formatIstDisplayDate(calendar[0].date) : ""}</span>
        <div className="flex items-center gap-1">
          <span>Less</span>
          <span className="h-2.5 w-2.5 rounded-[2px] border border-slate-200/80 bg-surface-2" />
          <span className="h-2.5 w-2.5 rounded-[2px] border border-teal-300 bg-teal-200/90" />
          <span className="h-2.5 w-2.5 rounded-[2px] border border-teal-500/70 bg-teal-400" />
          <span className="h-2.5 w-2.5 rounded-[2px] border border-teal-700/70 bg-teal-600" />
          <span className="h-2.5 w-2.5 rounded-[2px] border border-teal-900 bg-teal-800" />
          <span>More</span>
        </div>
        <span>
          {calendar[calendar.length - 1]
            ? formatIstDisplayDate(calendar[calendar.length - 1].date)
            : ""}
        </span>
      </div>
    </div>
  );
}

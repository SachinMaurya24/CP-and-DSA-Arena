"use client";

import { useMemo } from "react";
import { Flame, Sparkles, Trophy } from "lucide-react";
import type { ComputedMember } from "@/lib/types";
import { ActivitySparkline } from "./Sparkline2D";

interface PodiumCardsProps {
  members: ComputedMember[];
  onSelectMember: (memberId: string) => void;
}

const RANK_STYLE = [
  {
    code: "01",
    label: "Weekly Leader",
    title: "XP Overlord",
    border: "border-amber-600/25",
    accentBar: "from-amber-600 via-amber-500 to-amber-700",
    badge: "bg-amber-50 text-amber-800 border-amber-600/25",
    spark: "#B45309",
  },
  {
    code: "02",
    label: "Runner-Up",
    title: "Bug Whisperer",
    border: "border-signal/25",
    accentBar: "from-signal via-sky-700 to-slate-500",
    badge: "bg-blue-50 text-signal border-signal/25",
    spark: "#1E40AF",
  },
  {
    code: "03",
    label: "Third Place",
    title: "Algo Goblin",
    border: "border-orange-700/25",
    accentBar: "from-orange-700 to-amber-600",
    badge: "bg-orange-50 text-orange-800 border-orange-700/25",
    spark: "#C2410C",
  },
];

export function PodiumCards({ members, onSelectMember }: PodiumCardsProps) {
  const top3 = useMemo(() => {
    return [...members]
      .sort((a, b) => {
        if (b.xp.week !== a.xp.week) return b.xp.week - a.xp.week;
        if (b.solved.week !== a.solved.week) return b.solved.week - a.solved.week;
        return b.xp.allTime - a.xp.allTime;
      })
      .slice(0, 3);
  }, [members]);

  if (top3.length === 0) return null;

  return (
    <section aria-label="Top 3 Weekly Podium" className="grid gap-3.5 md:grid-cols-3">
      {top3.map((member, idx) => {
        const style = RANK_STYLE[idx] ?? RANK_STYLE[2];
        return (
          <button
            key={member.id}
            type="button"
            onClick={() => onSelectMember(member.id)}
            className={`panel-obsidian panel-obsidian-hover group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left ${style.border}`}
          >
            {/* Precision top accent bar */}
            <div
              className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${style.accentBar}`}
            />

            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border font-mono text-xs font-bold tabular-nums ${style.badge}`}
                >
                  {style.code}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-display text-base font-semibold tracking-tight text-slate-900">
                      {member.name}
                    </span>
                    {member.isNewPersonalBest && (
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                    )}
                  </div>
                  <p className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    {style.label} · {style.title} · Y{member.year}
                  </p>
                </div>
              </div>

              {idx === 0 && <Trophy className="h-4 w-4 shrink-0 text-amber-600" />}
            </div>

            <div className="mt-4 flex items-end justify-between gap-3">
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    {member.xp.week}
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">XP / wk</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-500 tabular-nums">
                  <span>{member.solved.week} solved</span>
                  <span className="text-slate-300">·</span>
                  <span className="inline-flex items-center gap-0.5 font-medium text-teal-700">
                    <Flame className="h-3 w-3 text-orange-700" />
                    {member.streak.current}d
                  </span>
                </div>
              </div>

              <div className="shrink-0">
                <ActivitySparkline
                  calendar={member.activityCalendar}
                  accent={style.spark}
                  width={92}
                  height={28}
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5 font-mono text-[10px]">
              {member.cfHandle && (
                <span className="rounded bg-sky-50 px-1.5 py-0.5 text-sky-800 ring-1 ring-inset ring-sky-700/15">
                  CF {member.cfHandle}
                  {member.cfRating !== null ? ` · ${member.cfRating}` : ""}
                </span>
              )}
              {member.lcUsername && (
                <span className="rounded bg-teal-50 px-1.5 py-0.5 text-teal-800 ring-1 ring-inset ring-teal-700/15">
                  LC {member.lcUsername}
                  {member.lcTotalSolved !== null ? ` · ${member.lcTotalSolved}` : ""}
                </span>
              )}
            </div>
          </button>
        );
      })}
    </section>
  );
}

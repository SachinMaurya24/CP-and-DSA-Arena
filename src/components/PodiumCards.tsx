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
    label: "1st place",
    border: "border-amber-300",
    badge: "bg-amber-50 text-amber-800",
    spark: "#B45309",
  },
  {
    code: "02",
    label: "2nd place",
    border: "border-slate-200",
    badge: "bg-slate-100 text-slate-700",
    spark: "#475569",
  },
  {
    code: "03",
    label: "3rd place",
    border: "border-slate-200",
    badge: "bg-slate-100 text-slate-700",
    spark: "#64748B",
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
            className={`panel-obsidian panel-obsidian-hover group flex min-h-[190px] flex-col justify-between rounded-2xl border p-5 text-left ${style.border}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-bold tabular-nums ${style.badge}`}
                >
                  {style.code}
                </span>
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">{style.label}</p>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    <span className="truncate font-display text-lg font-semibold tracking-tight text-slate-900">{member.name}</span>
                    {member.isNewPersonalBest && <Sparkles aria-label="New personal best" className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
                  </div>
                </div>
              </div>
              {idx === 0 && <Trophy aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-amber-600" />}
            </div>

            <div className="mt-4 flex items-end justify-between gap-3">
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                    {member.xp.week}
                  </span>
                  <span className="font-mono text-xs text-slate-500">weekly XP</span>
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

            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3 font-mono text-[10px]">
              {member.cfHandle && (
                <span className="rounded-md bg-slate-50 px-2 py-1 text-slate-600">
                  CF {member.cfHandle}
                  {member.cfRating !== null ? ` · ${member.cfRating}` : ""}
                </span>
              )}
              {member.lcUsername && (
                <span className="rounded-md bg-slate-50 px-2 py-1 text-slate-600">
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

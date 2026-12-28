"use client";

import { useState } from "react";
import {
  Activity,
  Award,
  CalendarCheck2,
  ChevronDown,
  ChevronUp,
  Flame,
  RotateCcw,
  TrendingUp,
  Trophy,
  Users,
} from "lucide-react";
import type { AwardEntry, Awards, LeaderboardOutput } from "@/lib/types";

interface SpotlightCardsProps {
  summary: LeaderboardOutput["summary"];
  awards: Awards;
  onSelectMember: (memberId: string) => void;
}

interface AwardTileProps {
  title: string;
  entry: AwardEntry;
  icon: React.ReactNode;
  accentClass: string;
  emptyText: string;
  onSelectMember: (memberId: string) => void;
}

function AwardTile({
  title,
  entry,
  icon,
  accentClass,
  emptyText,
  onSelectMember,
}: AwardTileProps) {
  const isClickable = Boolean(entry);
  return (
    <button
      type="button"
      disabled={!isClickable}
      onClick={() => entry && onSelectMember(entry.id)}
      className={`panel-obsidian group flex flex-col justify-between rounded-2xl p-4 text-left transition ${
        isClickable
          ? "panel-obsidian-hover cursor-pointer"
          : "cursor-default opacity-70"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-slate-500">
          {title}
        </span>
        <span className={`flex h-6 w-6 items-center justify-center rounded-lg border ${accentClass}`}>
          {icon}
        </span>
      </div>

      {entry ? (
        <div className="mt-3">
          <p className="truncate font-display text-sm font-semibold text-slate-900">{entry.name}</p>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="font-mono text-xs font-semibold text-amber-700 tabular-nums">
              {entry.label}
            </span>
            <span className="truncate text-[11px] text-slate-500">{entry.subtitle}</span>
          </div>
        </div>
      ) : (
        <div className="mt-3">
          <p className="text-xs font-medium text-slate-500">Up for grabs</p>
          <p className="mt-0.5 text-[11px] text-slate-400">{emptyText}</p>
        </div>
      )}
    </button>
  );
}

export function SpotlightCards({ summary, awards, onSelectMember }: SpotlightCardsProps) {
  const [showMore, setShowMore] = useState(false);
  const activeTodayPreview =
    summary.activeTodayNames.length > 0
      ? summary.activeTodayNames.slice(0, 3).join(", ") +
        (summary.activeTodayNames.length > 3 ? ` +${summary.activeTodayNames.length - 3}` : "")
      : "No solves yet today";

  return (
    <section aria-label="Community stats and weekly awards" className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="panel-obsidian rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-slate-500">
              Active Today
            </span>
            <Activity className="h-4 w-4 text-teal-700" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {summary.activeTodayCount}
              <span className="text-base font-normal text-slate-400">
                /{summary.totalMembers}
              </span>
            </span>
            <span className="font-mono text-xs font-semibold text-teal-700 tabular-nums">
              +{summary.totalXpToday} XP
            </span>
          </div>
          <p className="mt-1 truncate text-[11px] text-slate-500">{activeTodayPreview}</p>
        </div>

        <div className="panel-obsidian rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-medium uppercase tracking-wider text-slate-500">
              Weekly Participation
            </span>
            <Users className="h-4 w-4 text-signal" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {summary.weeklyParticipationPct}%
            </span>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              {summary.activeThisWeekCount}/{summary.totalMembers} active
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-gradient-to-r from-signal via-sky-600 to-teal-600 transition-all"
              style={{ width: `${Math.min(100, Math.max(0, summary.weeklyParticipationPct))}%` }}
            />
          </div>
        </div>

        <AwardTile
          title="MVP of the Week"
          entry={awards.weeklyMvp}
          icon={<Trophy className="h-3.5 w-3.5" />}
          accentClass="border-amber-600/25 bg-amber-50 text-amber-800"
          emptyText="Highest weekly XP wins"
          onSelectMember={onSelectMember}
        />

        <AwardTile
          title="Biggest Climber"
          entry={awards.biggestClimber}
          icon={<TrendingUp className="h-3.5 w-3.5" />}
          accentClass="border-teal-700/25 bg-teal-50 text-teal-800"
          emptyText="Beat last week's XP"
          onSelectMember={onSelectMember}
        />
      </div>

      <button
        type="button"
        aria-expanded={showMore}
        onClick={() => setShowMore((open) => !open)}
        className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-slate-500 transition hover:text-signal"
      >
        {showMore ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        <span>{showMore ? "Hide extra awards" : "Show all 6 weekly recognitions"}</span>
      </button>

      {showMore && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <AwardTile
            title="Iron Streak"
            entry={awards.ironStreak}
            icon={<Flame className="h-3.5 w-3.5" />}
            accentClass="border-orange-700/25 bg-orange-50 text-orange-800"
            emptyText="Solve daily to ignite"
            onSelectMember={onSelectMember}
          />
          <AwardTile
            title="Personal Best"
            entry={awards.personalBest}
            icon={<Award className="h-3.5 w-3.5" />}
            accentClass="border-signal/25 bg-blue-50 text-signal"
            emptyText="Top weekly high score"
            onSelectMember={onSelectMember}
          />
          <AwardTile
            title="Consistency Award"
            entry={awards.consistencyAward}
            icon={<CalendarCheck2 className="h-3.5 w-3.5" />}
            accentClass="border-teal-700/25 bg-teal-50 text-teal-800"
            emptyText="Most active days / week"
            onSelectMember={onSelectMember}
          />
          <AwardTile
            title="Comeback Award"
            entry={awards.comebackAward}
            icon={<RotateCcw className="h-3.5 w-3.5" />}
            accentClass="border-amber-600/25 bg-amber-50 text-amber-800"
            emptyText="Return after 0 solves last wk"
            onSelectMember={onSelectMember}
          />
        </div>
      )}
    </section>
  );
}

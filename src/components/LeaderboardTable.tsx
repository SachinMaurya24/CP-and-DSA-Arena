"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Award,
  ExternalLink,
  Flame,
  LayoutGrid,
  List,
  Search,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import type { ComputedMember, PlatformFilter, TimeFilter } from "@/lib/types";
import { ActivitySparkline } from "./Sparkline2D";

interface LeaderboardTableProps {
  members: ComputedMember[];
  onSelectMember: (memberId: string) => void;
}

const PLATFORM_TABS: Array<{ id: PlatformFilter; label: string }> = [
  { id: "overall", label: "Overall" },
  { id: "codeforces", label: "Codeforces" },
  { id: "leetcode", label: "LeetCode" },
];

const TIME_TABS: Array<{ id: TimeFilter; label: string }> = [
  { id: "today", label: "Today" },
  { id: "week", label: "This Week" },
  { id: "month", label: "This Month" },
  { id: "allTime", label: "All-Time" },
];

function getMetric(
  member: ComputedMember,
  platform: PlatformFilter,
  time: TimeFilter
): { xp: number; solved: number } {
  if (platform === "codeforces") {
    switch (time) {
      case "today":
        return { xp: member.xp.cfToday, solved: member.solved.cfToday };
      case "week":
        return { xp: member.xp.cfWeek, solved: member.solved.cfWeek };
      case "month":
        return { xp: member.xp.cfMonth, solved: member.solved.cfMonth };
      case "allTime":
        return { xp: member.xp.cfAllTime, solved: member.solved.cfAllTime };
    }
  }
  if (platform === "leetcode") {
    switch (time) {
      case "today":
        return { xp: member.xp.lcToday, solved: member.solved.lcToday };
      case "week":
        return { xp: member.xp.lcWeek, solved: member.solved.lcWeek };
      case "month":
        return { xp: member.xp.lcMonth, solved: member.solved.lcMonth };
      case "allTime":
        return { xp: member.xp.lcAllTime, solved: member.solved.lcAllTime };
    }
  }
  switch (time) {
    case "today":
      return { xp: member.xp.today, solved: member.solved.today };
    case "week":
      return { xp: member.xp.week, solved: member.solved.week };
    case "month":
      return { xp: member.xp.month, solved: member.solved.month };
    case "allTime":
      return { xp: member.xp.allTime, solved: member.solved.allTime };
  }
}

function formatRankBadge(rank: number): string {
  if (rank === 1) return "border-amber-600/30 bg-amber-50 text-amber-800";
  if (rank === 2) return "border-signal/25 bg-blue-50 text-signal";
  if (rank === 3) return "border-orange-700/25 bg-orange-50 text-orange-800";
  return "border-slate-200 bg-surface-2 text-slate-600";
}

export function LeaderboardTable({ members, onSelectMember }: LeaderboardTableProps) {
  const [platform, setPlatform] = useState<PlatformFilter>("overall");
  const [time, setTime] = useState<TimeFilter>("week");
  const [view, setView] = useState<"table" | "grid">("table");
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const previousRanks = useMemo(
    () => new Map(
      [...members]
        .sort((a, b) => b.xp.prevWeek - a.xp.prevWeek || b.solved.prevWeek - a.solved.prevWeek || a.name.localeCompare(b.name))
        .map((member, index) => [member.id, index + 1])
    ),
    [members]
  );

  const searchIndex = useMemo(
    () => new Map(
      members.map((member) => [
        member.id,
        [member.name, member.cfHandle, member.lcUsername]
          .filter((value): value is string => Boolean(value))
          .map((value) => value.toLowerCase()),
      ])
    ),
    [members]
  );

  const ranked = useMemo(() => {
    const q = query.trim().toLowerCase();
    const mapped = members.map((member) => {
      const { xp, solved } = getMetric(member, platform, time);
      return { member, xp, solved, previousRank: previousRanks.get(member.id) ?? members.length };
    });

    mapped.sort((a, b) => {
      if (b.xp !== a.xp) return b.xp - a.xp;
      if (b.solved !== a.solved) return b.solved - a.solved;
      if (b.member.streak.current !== a.member.streak.current) {
        return b.member.streak.current - a.member.streak.current;
      }
      return a.member.name.localeCompare(b.member.name);
    });

    const withRanks = mapped.map((item, idx) => ({ ...item, rank: idx + 1 }));
    if (!q) return withRanks;

    return withRanks.filter(({ member }) => searchIndex.get(member.id)?.some((value) => value.includes(q)));
  }, [members, platform, time, query, previousRanks, searchIndex]);

  return (
    <section className="panel-obsidian overflow-hidden rounded-2xl">
      {/* Controls Toolbar */}
      <div className="flex flex-col gap-3 border-b border-border-subtle p-4">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          {/* Platform + Timeframe Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Platform filter"
              className="inline-flex rounded-xl border border-slate-200 bg-surface-2 p-0.5"
            >
              {PLATFORM_TABS.map((tab) => {
                const active = platform === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setPlatform(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-white text-slate-900 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div
              role="tablist"
              aria-label="Timeframe filter"
              className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-surface-2 p-0.5"
            >
              {TIME_TABS.map((tab) => {
                const active = time === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setTime(tab.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-blue-50 text-signal ring-1 ring-inset ring-signal/25"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search + View Switcher */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 lg:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name or handle..."
                aria-label="Search members by name or handle"
                className="w-full rounded-xl border border-slate-200 bg-surface-0 py-1.5 pl-8 pr-8 text-xs text-slate-900 placeholder-slate-400 outline-none transition focus:border-signal/50 focus:bg-white"
              />
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[9px] text-slate-500">
                /
              </kbd>
            </div>

            <div className="hidden rounded-xl border border-slate-200 bg-surface-2 p-0.5 md:inline-flex">
              <button
                type="button"
                onClick={() => setView("table")}
                aria-label="Table view"
                className={`rounded-lg p-1.5 transition ${
                  view === "table"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setView("grid")}
                aria-label="Card grid view"
                className={`rounded-lg p-1.5 transition ${
                  view === "grid"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Desktop Table View */}
      {view === "table" && (
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-surface-0 font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="w-16 px-4 py-3 text-center">Rank</th>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Handles &amp; Rating</th>
                <th className="px-4 py-3">14d Pulse</th>
                <th className="px-4 py-3 text-center">Streak</th>
                <th className="px-4 py-3 text-right">Solved</th>
                <th className="px-4 py-3 text-right">XP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ranked.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-xs text-slate-500">
                    No members match &ldquo;{query}&rdquo;.
                  </td>
                </tr>
              ) : (
                ranked.map(({ member, rank, xp, solved, previousRank }) => (
                  <tr
                    key={member.id}
                    onClick={() => onSelectMember(member.id)}
                    className="group cursor-pointer transition hover:bg-slate-50/90"
                  >
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border font-mono text-xs font-bold tabular-nums ${formatRankBadge(
                          rank
                        )}`}
                      >
                        {rank}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            member.streak.activeToday
                              ? "bg-teal-600 ring-2 ring-teal-600/20"
                              : "bg-slate-300"
                          }`}
                          title={
                            member.streak.activeToday ? "Active today (IST)" : "No solve yet today"
                          }
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-display font-semibold text-slate-900 group-hover:text-signal">
                              {member.name}
                            </span>
                            {!query.trim() && time === "week" && platform === "overall" && previousRank - rank !== 0 && (
                              <span className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-semibold ${previousRank > rank ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`} title={`Moved ${Math.abs(previousRank - rank)} place${Math.abs(previousRank - rank) === 1 ? "" : "s"} compared with last week`}>
                                {previousRank > rank ? "▲" : "▼"} {Math.abs(previousRank - rank)}
                              </span>
                            )}
                            <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                              Y{member.year}
                            </span>
                            {member.isNewPersonalBest && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-amber-600/25 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-medium text-amber-800">
                                <Sparkles className="h-2.5 w-2.5" />
                                PB
                              </span>
                            )}
                            {!member.isNewPersonalBest &&
                              member.xp.week > 0 &&
                              member.personalBestWeeklyXp > 0 &&
                              member.xp.week >= member.personalBestWeeklyXp * 0.85 && (
                                <span className="inline-flex items-center gap-0.5 rounded border border-signal/25 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] text-signal">
                                  <Award className="h-2.5 w-2.5" />
                                  Near PB
                                </span>
                              )}
                            {member.xp.bonusCappedToday && time === "today" && (
                              <span
                                className="inline-flex items-center gap-0.5 rounded border border-rose-700/20 bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] text-rose-800"
                                title="Daily +15 bonus XP cap reached"
                              >
                                <ShieldAlert className="h-2.5 w-2.5" />
                                Cap
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {member.activeDaysThisWeek}/7 active this week · PB{" "}
                            <span className="font-mono text-slate-600 tabular-nums">
                              {member.personalBestWeeklyXp} XP
                            </span>
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex flex-col gap-1 text-xs">
                        {member.cfHandle ? (
                          <a
                            href={`https://codeforces.com/profile/${encodeURIComponent(member.cfHandle)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex w-fit items-center gap-1 font-mono text-sky-800 hover:text-signal hover:underline"
                          >
                            <span>CF: {member.cfHandle}</span>
                            {member.cfRating !== null && (
                              <span className="rounded bg-sky-50 px-1 text-[10px] text-sky-800 ring-1 ring-inset ring-sky-700/15 tabular-nums">
                                {member.cfRating}
                              </span>
                            )}
                            <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                          </a>
                        ) : (
                          <span className="font-mono text-[11px] text-slate-400">CF: —</span>
                        )}

                        {member.lcUsername ? (
                          <a
                            href={`https://leetcode.com/u/${encodeURIComponent(member.lcUsername)}/`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex w-fit items-center gap-1 font-mono text-teal-800 hover:text-teal-950 hover:underline"
                          >
                            <span>LC: {member.lcUsername}</span>
                            {member.lcTotalSolved !== null && (
                              <span className="rounded bg-teal-50 px-1 text-[10px] text-teal-800 ring-1 ring-inset ring-teal-700/15 tabular-nums">
                                {member.lcTotalSolved} AC
                              </span>
                            )}
                            <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                          </a>
                        ) : (
                          <span className="font-mono text-[11px] text-slate-400">LC: —</span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <ActivitySparkline
                        calendar={member.activityCalendar}
                        accent={member.streak.activeToday ? "#0F766E" : "#1E40AF"}
                      />
                    </td>

                    <td className="px-4 py-3 text-center">
                      {member.streak.current > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-teal-700/20 bg-teal-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-teal-800 tabular-nums">
                          <Flame className="h-3 w-3 text-orange-700" />
                          {member.streak.current}d
                        </span>
                      ) : (
                        <span className="font-mono text-xs text-slate-400 tabular-nums">0d</span>
                      )}
                    </td>

                    <td className="px-4 py-3 text-right font-mono text-xs font-medium text-slate-700 tabular-nums">
                      {solved}
                    </td>

                    <td className="px-4 py-3 text-right">
                      <span className="font-mono text-base font-bold text-amber-700 tabular-nums">
                        {xp}
                      </span>
                      <span className="ml-1 font-mono text-[10px] text-slate-500">XP</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Desktop Bento Grid View */}
      {view === "grid" && (
        <div className="hidden grid-cols-2 gap-3 p-4 md:grid lg:grid-cols-3">
          {ranked.length === 0 ? (
            <p className="col-span-full py-10 text-center text-xs text-slate-500">
              No members match &ldquo;{query}&rdquo;.
            </p>
          ) : (
            ranked.map(({ member, rank, xp, solved, previousRank }) => (
              <button
                key={member.id}
                type="button"
                onClick={() => onSelectMember(member.id)}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/90 bg-surface-0 p-4 text-left transition hover:border-signal/35 hover:bg-white"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border font-mono text-xs font-bold tabular-nums ${formatRankBadge(
                        rank
                      )}`}
                    >
                      {rank}
                    </span>
                    <div className="min-w-0">
                      {!query.trim() && time === "week" && platform === "overall" && previousRank !== rank && <span className={`mb-1 inline-flex rounded-full px-1.5 py-0.5 font-mono text-[9px] font-semibold ${previousRank > rank ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>{previousRank > rank ? "▲" : "▼"} {Math.abs(previousRank - rank)} since last week</span>}
                      <div className="truncate font-display text-sm font-semibold text-slate-900">
                        {member.name}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">
                        Year {member.year} · {member.activeDaysThisWeek}/7d active
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-mono text-lg font-bold text-amber-700 tabular-nums">
                      {xp}
                    </div>
                    <div className="font-mono text-[9px] uppercase text-slate-500">XP</div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-[11px] text-slate-600 tabular-nums">
                    <span>{solved} solved</span>
                    <span className="text-slate-300">·</span>
                    <span className="inline-flex items-center gap-0.5 font-medium text-teal-700">
                      <Flame className="h-3 w-3 text-orange-700" />
                      {member.streak.current}d
                    </span>
                  </div>
                  <ActivitySparkline
                    calendar={member.activityCalendar}
                    accent={member.streak.activeToday ? "#0F766E" : "#1E40AF"}
                    width={76}
                    height={22}
                  />
                </div>
              </button>
            ))
          )}
        </div>
      )}

      {/* Mobile Cards */}
      <div className="divide-y divide-slate-100 md:hidden">
        {ranked.length === 0 ? (
          <p className="px-4 py-8 text-center text-xs text-slate-500">
            No members match &ldquo;{query}&rdquo;.
          </p>
        ) : (
          ranked.map(({ member, rank, xp, solved }) => (
            <button
              key={member.id}
              type="button"
              onClick={() => onSelectMember(member.id)}
              className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-slate-50"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-mono text-xs font-bold tabular-nums ${formatRankBadge(
                    rank
                  )}`}
                >
                  {rank}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        member.streak.activeToday ? "bg-teal-600" : "bg-slate-300"
                      }`}
                    />
                    <span className="truncate font-display text-sm font-semibold text-slate-900">
                      {member.name}
                    </span>
                    {member.isNewPersonalBest && (
                      <span className="shrink-0 rounded border border-amber-600/25 bg-amber-50 px-1 py-0.5 font-mono text-[9px] font-medium text-amber-800">
                        PB
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                    <span>{solved} solved</span>
                    <span className="text-slate-300">·</span>
                    <span className="inline-flex items-center gap-0.5 font-medium text-teal-700">
                      <Flame className="h-3 w-3 text-orange-700" />
                      {member.streak.current}d
                    </span>
                    <span className="text-slate-300">·</span>
                    <span>{member.activeDaysThisWeek}/7d wk</span>
                  </div>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <div className="font-mono text-base font-bold text-amber-700 tabular-nums">{xp}</div>
                <div className="font-mono text-[10px] text-slate-500">XP</div>
              </div>
            </button>
          ))
        )}
      </div>

      {/* Footer legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 bg-surface-0 px-4 py-2.5 text-[11px] text-slate-500">
        <span>Click any member to inspect telemetry, heatmap, solves, or edit handles.</span>
        <span className="font-mono">
          {ranked.length} member{ranked.length === 1 ? "" : "s"} shown
        </span>
      </div>
    </section>
  );
}

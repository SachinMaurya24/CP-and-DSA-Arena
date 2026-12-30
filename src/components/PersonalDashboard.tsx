"use client";

import { Activity, ArrowUpRight, BarChart3, Flame, Gauge, Sparkles, X } from "lucide-react";
import type { ComputedMember } from "@/lib/types";
import { ActivityHeatmap } from "./ActivityHeatmap";
import { ActivitySparkline } from "./Sparkline2D";

interface PersonalDashboardProps {
  member: ComputedMember;
  members: ComputedMember[];
  onSelect: (id: string) => void;
  onClear: () => void;
}

function getPracticeFocus(member: ComputedMember) {
  if (member.cfHandle && member.cfRating !== null) {
    const target = Math.max(800, Math.min(3500, Math.round((member.cfRating + 150) / 100) * 100));
    const buckets = [
      { label: "≤1000", count: member.difficultyBreakdown.cf.le1000, midpoint: 900 },
      { label: "1100–1300", count: member.difficultyBreakdown.cf.r1100_1300, midpoint: 1200 },
      { label: "1400–1500", count: member.difficultyBreakdown.cf.r1400_1500, midpoint: 1450 },
      { label: "1600–1800", count: member.difficultyBreakdown.cf.r1600_1800, midpoint: 1700 },
      { label: "1900+", count: member.difficultyBreakdown.cf.r1900Plus, midpoint: 2000 },
    ];
    const nearest = buckets.reduce((best, bucket) =>
      Math.abs(bucket.midpoint - target) < Math.abs(best.midpoint - target) ? bucket : best
    );
    return {
      title: `Try Codeforces problems around ${target}`,
      detail: `A steady next step from your current ${member.cfRating} rating. Your history has ${nearest.count} solves in the ${nearest.label} range.`,
      link: `https://codeforces.com/problemset?tags=&rating=${target}-${target + 100}`,
      linkLabel: "Find problems",
    };
  }
  if (member.lcUsername) {
    const { easy, medium, hard } = member.difficultyBreakdown.lc;
    const focus = medium <= easy ? "Medium" : hard < Math.max(3, Math.round(medium * 0.25)) ? "Hard" : "Medium";
    const detail = focus === "Medium"
      ? `You have ${easy} Easy and ${medium} Medium solves. Build pattern fluency with a few Medium problems this week.`
      : `You have ${medium} Medium and ${hard} Hard solves. Add a Hard problem when you have time to stretch.`;
    return {
      title: `Make ${focus} your next LeetCode focus`,
      detail,
      link: `https://leetcode.com/problemset/?difficulty=${focus.toLowerCase()}`,
      linkLabel: "Browse problems",
    };
  }
  return {
    title: "Connect a platform to get a practice target",
    detail: "Add a Codeforces or LeetCode username and your dashboard will use your public solve history.",
    link: "",
    linkLabel: "",
  };
}

export function PersonalDashboard({ member, members, onSelect, onClear }: PersonalDashboardProps) {
  const focus = getPracticeFocus(member);
  const solved = member.solved.allTime;
  const weeklyGoal = 5;
  const weeklyProgress = Math.min(weeklyGoal, member.solved.week);

  return (
    <section className="mb-8 space-y-5" aria-labelledby="personal-dashboard-title">
      <div className="rounded-3xl border border-slate-800 bg-slate-950 p-5 text-white sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-slate-400"><Sparkles className="h-3.5 w-3.5 text-amber-300" /> Your practice dashboard</p>
            <h2 id="personal-dashboard-title" className="mt-2 font-display text-3xl font-semibold tracking-tight">Welcome back, {member.name.split(" ")[0]}.</h2>
            <p className="mt-1 text-sm text-slate-400">A snapshot of your progress and a next step picked from your solve history.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="profile-picker" className="sr-only">Choose dashboard profile</label>
            <select id="profile-picker" value={member.id} onChange={(event) => onSelect(event.target.value)} className="max-w-48 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs text-white outline-none focus:border-white/40">
              {members.map((item) => <option className="text-slate-900" key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <button type="button" onClick={onClear} className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-xs text-slate-300 hover:bg-white/10"><X className="h-3.5 w-3.5" /> Hide</button>
          </div>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-white/[.06] p-4"><div className="flex items-center justify-between text-xs text-slate-400"><span>Codeforces rating</span><Gauge className="h-4 w-4" /></div><p className="mt-2 font-mono text-2xl font-semibold tabular-nums">{member.cfRating ?? "—"}</p><p className="mt-1 text-[11px] text-slate-500">{member.cfMaxRating ? `Personal best ${member.cfMaxRating}` : member.cfRank || (member.cfHandle ? "Rating unavailable" : "No CF profile")}</p></div>
          <div className="rounded-2xl border border-white/10 bg-white/[.06] p-4"><div className="flex items-center justify-between text-xs text-slate-400"><span>Problems solved</span><BarChart3 className="h-4 w-4" /></div><p className="mt-2 font-mono text-2xl font-semibold tabular-nums">{solved}</p><p className="mt-1 text-[11px] text-slate-500">{member.solved.week} this week · {member.lcTotalSolved ?? 0} LeetCode total</p></div>
          <div className="rounded-2xl border border-white/10 bg-white/[.06] p-4"><div className="flex items-center justify-between text-xs text-slate-400"><span>Current streak</span><Flame className="h-4 w-4" /></div><p className="mt-2 font-mono text-2xl font-semibold tabular-nums">{member.streak.current} days</p><p className="mt-1 text-[11px] text-slate-500">Best streak {member.streak.longest} days</p></div>
          <div className="rounded-2xl border border-white/10 bg-white/[.06] p-4"><div className="flex items-center justify-between text-xs text-slate-400"><span>Weekly target</span><Activity className="h-4 w-4" /></div><p className="mt-2 font-mono text-2xl font-semibold tabular-nums">{weeklyProgress}<span className="text-base text-slate-500"> / {weeklyGoal}</span></p><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-teal-400" style={{ width: `${(weeklyProgress / weeklyGoal) * 100}%` }} /></div></div>
        </div>
        <div className="mt-3 flex items-center gap-3 rounded-xl border border-white/10 bg-white/[.04] px-4 py-3"><ActivitySparkline calendar={member.activityCalendar} accent="#5eead4" width={126} height={34} /><span className="text-xs text-slate-400">14 day activity · {member.activeDaysThisWeek} active days this week</span></div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_.9fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-[11px] font-bold uppercase tracking-[.14em] text-slate-500">Recommended next step</p>
          <h3 className="mt-2 font-display text-xl font-semibold">{focus.title}</h3>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">{focus.detail}</p>
          {focus.link && <a href={focus.link} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-700">{focus.linkLabel}<ArrowUpRight className="h-3.5 w-3.5" /></a>}
          <p className="mt-4 border-t border-slate-100 pt-3 text-[11px] leading-5 text-slate-500">Practice targets use rating and difficulty history. Topic tags are not available in the data this dashboard currently syncs.</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-[11px] font-bold uppercase tracking-[.14em] text-slate-500">Difficulty mix</p>
          <div className="mt-4 space-y-3">
            {[
              { label: "CF ≤1000", count: member.difficultyBreakdown.cf.le1000, total: member.solved.cfAllTime, color: "bg-sky-600" },
              { label: "CF 1100–1500", count: member.difficultyBreakdown.cf.r1100_1300 + member.difficultyBreakdown.cf.r1400_1500, total: member.solved.cfAllTime, color: "bg-indigo-600" },
              { label: "CF 1600+", count: member.difficultyBreakdown.cf.r1600_1800 + member.difficultyBreakdown.cf.r1900Plus, total: member.solved.cfAllTime, color: "bg-violet-600" },
              { label: "LC Easy / Medium / Hard", count: member.difficultyBreakdown.lc.easy + member.difficultyBreakdown.lc.medium + member.difficultyBreakdown.lc.hard, total: member.difficultyBreakdown.lc.easy + member.difficultyBreakdown.lc.medium + member.difficultyBreakdown.lc.hard, color: "bg-teal-600" },
            ].map((item) => <div key={item.label}><div className="mb-1 flex justify-between text-xs"><span className="text-slate-600">{item.label}</span><span className="font-mono text-slate-800">{item.count}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className={`h-full rounded-full ${item.color}`} style={{ width: `${item.total ? Math.min(100, item.count / item.total * 100) : 0}%` }} /></div></div>)}
          </div>
        </div>
      </div>
      <ActivityHeatmap calendar={member.activityCalendar} />
    </section>
  );
}

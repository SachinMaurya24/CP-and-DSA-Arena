"use client";

import { useState } from "react";
import { ArrowRight, Check, Dices, Flame, Heart, Target } from "lucide-react";
import type { ComputedMember } from "@/lib/types";

interface CommunitySideQuestsProps {
  members: ComputedMember[];
  totalXpWeek: number;
  onSelectMember: (memberId: string) => void;
}

const PAIRING_LINES = [
  "Your next debugging buddy is…",
  "Today's friendly rival:",
  "The algorithm gods picked…",
  "Queue up a mini duel with…",
];

export function CommunitySideQuests({ members, totalXpWeek, onSelectMember }: CommunitySideQuestsProps) {
  const [pick, setPick] = useState<ComputedMember | null>(null);
  const [pairingLine, setPairingLine] = useState(PAIRING_LINES[0]);
  const weeklyGoal = Math.max(500, members.length * 100);
  const progress = Math.min(100, Math.round((totalXpWeek / weeklyGoal) * 100));
  const streaksAtRisk = [...members]
    .filter((member) => member.streak.current > 0 && !member.streak.activeToday)
    .sort((a, b) => b.streak.current - a.streak.current);

  function pickBuddy() {
    const options = pick && members.length > 1 ? members.filter((member) => member.id !== pick.id) : members;
    setPick(options[Math.floor(Math.random() * options.length)] ?? null);
    setPairingLine(PAIRING_LINES[Math.floor(Math.random() * PAIRING_LINES.length)]);
  }

  return (
    <section aria-label="Community side quests" className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      <div className="relative overflow-hidden rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-5">
        <div className="absolute -right-5 -top-7 h-24 w-24 rounded-full bg-violet-200/40 blur-2xl" />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.14em] text-indigo-700"><Target className="h-3.5 w-3.5" /> Weekly side quest</p>
            <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">The XP pile</h3>
            <p className="mt-1 text-sm text-slate-600">Can the squad stack {weeklyGoal.toLocaleString()} XP this week?</p>
          </div>
          <span className="rounded-xl border border-indigo-200 bg-white/80 px-2.5 py-1.5 font-mono text-sm font-bold text-indigo-800">{progress}%</span>
        </div>
        <div className="relative mt-5 h-2.5 overflow-hidden rounded-full bg-indigo-100" role="progressbar" aria-label="Weekly XP goal" aria-valuenow={Math.min(totalXpWeek, weeklyGoal)} aria-valuemin={0} aria-valuemax={weeklyGoal}>
          <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-[width] duration-700" style={{ width: `${progress}%` }} />
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-slate-500"><span>{totalXpWeek.toLocaleString()} XP banked</span><span>{Math.max(0, weeklyGoal - totalXpWeek).toLocaleString()} to go ✨</span></div>
      </div>

      <div className="rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 via-white to-amber-50 p-5">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.14em] text-orange-800"><Flame className="h-3.5 w-3.5" /> Queue up a duel</p>
        <div className="mt-2 flex min-h-[58px] items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">{pick ? pairingLine : "Need a coding buddy? Let fate decide."}</p>
            {pick && <button type="button" onClick={() => onSelectMember(pick.id)} className="mt-0.5 truncate text-left font-display text-lg font-semibold text-slate-900 hover:text-orange-800">{pick.name} <span className="font-mono text-xs font-medium text-slate-500">· {pick.streak.current} day streak</span></button>}
          </div>
          <button type="button" onClick={pickBuddy} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-orange-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700"><Dices className="h-4 w-4" />{pick ? "Reroll" : "Pick a buddy"}<ArrowRight className="h-3 w-3" /></button>
        </div>
        {!pick && <p className="mt-1 text-xs text-slate-500">Tap their name to check their stats and choose a problem together.</p>}
      </div>

      <div className={`relative overflow-hidden rounded-2xl border p-5 ${streaksAtRisk.length ? "border-amber-200 bg-gradient-to-br from-amber-50 via-white to-orange-50" : "border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50"}`}>
        <div className={`absolute -right-5 -top-7 h-24 w-24 rounded-full blur-2xl ${streaksAtRisk.length ? "bg-amber-200/40" : "bg-emerald-200/40"}`} />
        <div className="relative flex items-center justify-between gap-3">
          <p className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.14em] ${streaksAtRisk.length ? "text-amber-800" : "text-emerald-800"}`}><Heart className="h-3.5 w-3.5" /> Streak check-in</p>
          <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl border bg-white/80 ${streaksAtRisk.length ? "border-amber-200 text-amber-700" : "border-emerald-200 text-emerald-700"}`} aria-hidden="true">
            {streaksAtRisk.length ? <Flame className="h-5 w-5" /> : <Check className="h-5 w-5" />}
          </div>
        </div>
        <div className="relative mt-3 flex items-baseline gap-2">
          <h3 className="font-display text-lg font-semibold text-slate-900">{streaksAtRisk.length ? "Needs a nudge" : "All clear"}</h3>
          <span className={`text-xs font-semibold ${streaksAtRisk.length ? "text-amber-800" : "text-emerald-800"}`}>{streaksAtRisk.length ? `${streaksAtRisk.length} to check in` : "Today"}</span>
        </div>
        {streaksAtRisk.length ? <>
          <p className="relative mt-1 text-sm text-slate-600">These streaks are waiting on today’s solve.</p>
          <div className="relative mt-4 flex flex-wrap gap-2">{streaksAtRisk.map((member) => <button key={member.id} type="button" onClick={() => onSelectMember(member.id)} className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-white/90 px-2.5 py-1.5 text-xs font-medium text-slate-800 transition hover:border-amber-400 hover:text-amber-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700"><Flame className="h-3 w-3 text-orange-600" />{member.name}<span className="font-mono text-[10px] text-slate-500">{member.streak.current}d</span></button>)}</div>
        </> : <p className="relative mt-1 text-sm text-slate-600">No streaks need attention right now. Keep the momentum going.</p>}
      </div>
    </section>
  );
}

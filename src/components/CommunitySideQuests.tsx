"use client";

import { useState } from "react";
import { ArrowRight, Dices, Flame, Target } from "lucide-react";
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
  function pickBuddy() {
    const options = pick && members.length > 1 ? members.filter((member) => member.id !== pick.id) : members;
    setPick(options[Math.floor(Math.random() * options.length)] ?? null);
    setPairingLine(PAIRING_LINES[Math.floor(Math.random() * PAIRING_LINES.length)]);
  }

  return (
    <section aria-label="Community side quests" className="grid gap-3 md:grid-cols-2">
      <div className="panel-obsidian flex min-h-[190px] flex-col rounded-2xl p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.14em] text-slate-500"><span className="grid h-7 w-7 place-items-center rounded-lg bg-blue-50 text-signal"><Target className="h-3.5 w-3.5" /></span> Weekly side quest</p>
            <h3 className="mt-3 font-display text-lg font-semibold text-slate-900">The XP pile</h3>
            <p className="mt-1 text-sm text-slate-600">Can the squad stack {weeklyGoal.toLocaleString()} XP this week?</p>
          </div>
          <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-sm font-bold text-slate-700">{progress}%</span>
        </div>
        <div className="mt-auto pt-5">
          <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Weekly XP goal" aria-valuenow={Math.min(totalXpWeek, weeklyGoal)} aria-valuemin={0} aria-valuemax={weeklyGoal}>
            <div className="h-full rounded-full bg-signal transition-[width] duration-700" style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs text-slate-500"><span>{totalXpWeek.toLocaleString()} XP banked</span><span>{Math.max(0, weeklyGoal - totalXpWeek).toLocaleString()} to go</span></div>
        </div>
      </div>

      <div className="panel-obsidian flex min-h-[190px] flex-col rounded-2xl p-5">
        <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.14em] text-slate-500"><span className="grid h-7 w-7 place-items-center rounded-lg bg-orange-50 text-orange-700"><Flame className="h-3.5 w-3.5" /></span> Queue up a duel</p>
        <div className="mt-3 flex flex-1 items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-slate-500">{pick ? pairingLine : "Find a coding buddy for your next solve."}</p>
            {pick && <button type="button" onClick={() => onSelectMember(pick.id)} className="mt-1 truncate text-left font-display text-lg font-semibold text-slate-900 hover:text-signal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal">{pick.name} <span className="font-mono text-xs font-medium text-slate-500">· {pick.streak.current} day streak</span></button>}
          </div>
          <button type="button" onClick={pickBuddy} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-signal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"><Dices className="h-4 w-4" />{pick ? "Reroll" : "Pick a buddy"}<ArrowRight className="h-3 w-3" /></button>
        </div>
        {!pick && <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-500">Your pick opens their profile so you can plan a problem together.</p>}
      </div>
    </section>
  );
}

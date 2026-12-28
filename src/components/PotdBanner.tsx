"use client";

import { Calendar, CheckCircle2, ExternalLink, Sparkles, Users } from "lucide-react";
import { formatIstDisplayDate } from "@/lib/ist";
import type { EnrichedPotd, PotdProblem } from "@/lib/types";

interface PotdBannerProps {
  potd: EnrichedPotd;
  currentIstDate: string;
  onSelectMember: (memberId: string) => void;
}

interface PotdCardProps {
  label: string;
  accent: "teal" | "signal";
  problem: PotdProblem;
  solvedBy: string[];
  solvedByIds: string[];
  onSelectMember: (memberId: string) => void;
}

function PotdCard({
  label,
  accent,
  problem,
  solvedBy,
  solvedByIds,
  onSelectMember,
}: PotdCardProps) {
  const isCf = problem.platform === "codeforces";
  const badgeClasses =
    accent === "teal"
      ? "border-teal-700/25 bg-teal-50 text-teal-800"
      : "border-signal/25 bg-blue-50 text-signal";

  return (
    <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/90 bg-surface-0 p-4 transition hover:border-slate-300">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span
              className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${badgeClasses}`}
            >
              {label}
            </span>
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                isCf
                  ? "bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-700/15"
                  : "bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-700/15"
              }`}
            >
              {isCf ? "CF" : "LC"}
            </span>
            <span className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-700 ring-1 ring-inset ring-slate-200">
              {problem.difficulty}
            </span>
          </div>

          <span className="inline-flex items-center gap-1 rounded-full border border-amber-600/25 bg-amber-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
            <Sparkles className="h-2.5 w-2.5" />
            2x XP
          </span>
        </div>

        <a
          href={problem.url}
          target="_blank"
          rel="noreferrer"
          className="mt-2.5 inline-flex items-center gap-1.5 font-display text-base font-semibold text-slate-900 transition hover:text-signal hover:underline"
        >
          <span>{problem.title}</span>
          <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" />
        </a>
        <p className="mt-0.5 font-mono text-[11px] text-slate-500">{problem.problemId}</p>
      </div>

      <div className="border-t border-slate-200/80 pt-2.5">
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 font-medium text-slate-500">
            <Users className="h-3 w-3 text-teal-700" />
            Solved today ({solvedBy.length}):
          </span>
          {solvedBy.length > 0 ? (
            solvedBy.map((name, idx) => (
              <button
                key={solvedByIds[idx] ?? name}
                type="button"
                onClick={() => solvedByIds[idx] && onSelectMember(solvedByIds[idx])}
                className="inline-flex items-center gap-1 rounded-full border border-teal-700/20 bg-teal-50 px-2 py-0.5 text-[10px] font-medium text-teal-800 transition hover:bg-teal-100"
              >
                <CheckCircle2 className="h-2.5 w-2.5" />
                {name}
              </button>
            ))
          ) : (
            <span className="italic text-slate-500">First solver claims the board today.</span>
          )}
        </div>
      </div>
    </div>
  );
}

export function PotdBanner({ potd, currentIstDate, onSelectMember }: PotdBannerProps) {
  const isStale = potd.date !== currentIstDate;

  return (
    <section aria-label="Problem of the Day" className="panel-obsidian rounded-2xl p-4 sm:p-5">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h2 className="font-display text-sm font-semibold tracking-tight text-slate-900">
            Problem of the Day
          </h2>
          <span className="rounded-full border border-amber-600/25 bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-medium text-amber-800">
            2x Bonus Active
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px]">
          <span className="inline-flex items-center gap-1 text-slate-500">
            <Calendar className="h-3 w-3" />
            {formatIstDisplayDate(potd.date)}
          </span>
          {isStale && (
            <span className="rounded border border-amber-600/25 bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
              Update POTD
            </span>
          )}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <PotdCard
          label="Beginner"
          accent="teal"
          problem={potd.beginner}
          solvedBy={potd.beginnerSolvedBy}
          solvedByIds={potd.beginnerSolvedByIds}
          onSelectMember={onSelectMember}
        />
        <PotdCard
          label="Challenge"
          accent="signal"
          problem={potd.challenge}
          solvedBy={potd.challengeSolvedBy}
          solvedByIds={potd.challengeSolvedByIds}
          onSelectMember={onSelectMember}
        />
      </div>
    </section>
  );
}

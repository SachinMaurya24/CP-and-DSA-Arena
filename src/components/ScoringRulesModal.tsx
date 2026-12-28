"use client";

import { ShieldCheck, X, Flame, Zap, Clock, Award, RefreshCw } from "lucide-react";
import { useEffect } from "react";

interface ScoringRulesModalProps {
  open: boolean;
  onClose: () => void;
}

const CF_TIERS = [
  { label: "Unrated / ≤ 1000", xp: "1 XP", note: "Easy tier (diminishing returns after 5/day)" },
  { label: "1100 – 1300", xp: "3 XP", note: "Uncapped base XP" },
  { label: "1400 – 1500", xp: "5 XP", note: "Uncapped base XP" },
  { label: "1600 – 1800", xp: "8 XP", note: "Uncapped base XP" },
  { label: "1900+", xp: "12 XP", note: "Uncapped base XP" },
];

const LC_TIERS = [
  { label: "Easy", xp: "1 XP", note: "Easy tier (diminishing returns after 5/day)", color: "text-teal-700" },
  { label: "Medium", xp: "3 XP", note: "Uncapped base XP", color: "text-amber-700" },
  { label: "Hard", xp: "6 XP", note: "Uncapped base XP", color: "text-rose-700" },
];

export function ScoringRulesModal({ open, onClose }: ScoringRulesModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="scoring-rules-title"
      onClick={onClose}
    >
      <div
        className="panel-obsidian relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-600/25 bg-amber-50 text-amber-800">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h2 id="scoring-rules-title" className="text-base font-semibold text-slate-900">
                How XP Works
              </h2>
              <p className="text-xs text-slate-500">
                Transparent, beginner-safe &amp; exploit-resistant scoring rules
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-surface-2 hover:text-slate-900"
            aria-label="Close scoring rules modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-5 overflow-y-auto px-5 py-5 text-sm">
          {/* Base Problem XP */}
          <section className="space-y-3">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
              <Zap className="h-3.5 w-3.5 text-amber-700" />
              Base Problem XP (Earned Once Per Unique Problem)
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {/* Codeforces */}
              <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-surface-0">
                <div className="border-b border-slate-200/80 bg-surface-2 px-3.5 py-2 text-xs font-semibold text-sky-800">
                  Codeforces (by Rating)
                </div>
                <table className="w-full text-left text-xs">
                  <tbody className="divide-y divide-slate-200/70">
                    {CF_TIERS.map((tier) => (
                      <tr key={tier.label}>
                        <td className="px-3.5 py-2 font-mono text-slate-700">{tier.label}</td>
                        <td className="px-3.5 py-2 text-right font-mono font-semibold text-amber-700 tabular-nums">
                          {tier.xp}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* LeetCode */}
              <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-surface-0">
                <div className="border-b border-slate-200/80 bg-surface-2 px-3.5 py-2 text-xs font-semibold text-teal-800">
                  LeetCode (by Difficulty)
                </div>
                <table className="w-full text-left text-xs">
                  <tbody className="divide-y divide-slate-200/70">
                    {LC_TIERS.map((tier) => (
                      <tr key={tier.label}>
                        <td className={`px-3.5 py-2 font-medium ${tier.color}`}>{tier.label}</td>
                        <td className="px-3.5 py-2 text-right font-mono font-semibold text-amber-700 tabular-nums">
                          {tier.xp}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="border-t border-slate-200/80 px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-500">
                  Metadata is cached once per unique problem slug and reconciled against total AC counts on every sync.
                </div>
              </div>
            </div>
          </section>

          {/* Anti-abuse rules */}
          <section className="space-y-2.5">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
              <RefreshCw className="h-3.5 w-3.5 text-teal-700" />
              Anti-Abuse &amp; Fairness Rules
            </h3>
            <ul className="space-y-2 rounded-xl border border-slate-200/90 bg-surface-0 p-3.5 text-xs leading-relaxed text-slate-600">
              <li className="flex gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-700" />
                <span>
                  <strong className="text-slate-900">Zero Duplicate XP:</strong> Every problem is deduplicated by{" "}
                  <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-slate-800 ring-1 ring-inset ring-slate-200">
                    (platform, problemId)
                  </code>
                  . Re-submitting an already-solved problem always yields <strong className="font-mono text-amber-700">0 XP</strong>.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-700" />
                <span>
                  <strong className="text-slate-900">Beginner-Safe Diminishing Returns:</strong> The first{" "}
                  <strong className="font-mono text-slate-900">5</strong> Easy / CF ≤1000 problems per IST day earn{" "}
                  <strong className="font-mono text-teal-700">100% XP</strong>. Any additional Easy / ≤1000 problems on the same IST day earn{" "}
                  <strong className="font-mono text-amber-700">50% XP (0.5 XP)</strong>.
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal-700" />
                <span>
                  <strong className="text-slate-900">One-Time Contest Participation Bonus:</strong> Participating in a live Codeforces contest awards{" "}
                  <strong className="font-mono text-amber-700">+5 XP</strong> strictly once per{" "}
                  <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-slate-800 ring-1 ring-inset ring-slate-200">
                    (member, contestId)
                  </code>
                  .
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-600" />
                <span>
                  <strong className="text-slate-900">Bonus Multipliers:</strong>{" "}
                  <strong className="text-amber-800">POTD = 2x XP</strong> (+1x bonus on active IST date).{" "}
                  <strong className="text-sky-800">Upsolve = 1.5x XP</strong> (+0.5x bonus for CF{" "}
                  <code className="rounded bg-white px-1 py-0.5 font-mono text-[11px] text-slate-800 ring-1 ring-inset ring-slate-200">PRACTICE</code>{" "}
                  within 48h of contest end).
                </span>
              </li>
              <li className="flex gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-700" />
                <span>
                  <strong className="text-slate-900">Daily Bonus Cap (+15 XP/day):</strong> Combined POTD + Upsolve + Contest bonuses are capped at{" "}
                  <strong className="font-mono text-rose-700">+15 XP per IST day</strong>. Genuine base problem-solving XP is{" "}
                  <strong className="text-slate-900">never capped</strong>.
                </span>
              </li>
            </ul>
          </section>

          {/* IST & Awards */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200/90 bg-surface-0 p-3.5 text-xs">
              <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-800">
                <Clock className="h-3.5 w-3.5 text-signal" />
                IST Calendar Boundaries
              </div>
              <p className="leading-relaxed text-slate-600">
                All Today, This Week (Mon–Sun), This Month, Streak, POTD, diminishing-return, and bonus-cap windows strictly use{" "}
                <span className="font-mono font-medium text-slate-800">Asia/Kolkata (UTC+05:30)</span> submission timestamps.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200/90 bg-surface-0 p-3.5 text-xs">
              <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-800">
                <Flame className="h-3.5 w-3.5 text-orange-700" />
                Active Days &amp; Streaks
              </div>
              <p className="leading-relaxed text-slate-600">
                An <strong className="text-slate-900">active day</strong> requires ≥1 unique accepted solve in IST. Your streak counts consecutive active days ending <strong className="text-slate-900">today or yesterday</strong>.
              </p>
            </div>
          </div>

          <section className="rounded-xl border border-slate-200/90 bg-surface-0 p-3.5 text-xs">
            <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-slate-800">
              <Award className="h-3.5 w-3.5 text-amber-700" />
              Weekly Awards
            </div>
            <p className="leading-relaxed text-slate-600">
              <strong className="text-slate-900">MVP</strong> (top weekly XP) ·{" "}
              <strong className="text-slate-900">Biggest Climber</strong> (top positive XP jump vs last week) ·{" "}
              <strong className="text-slate-900">Iron Streak</strong> (longest active streak) ·{" "}
              <strong className="text-slate-900">Personal Best</strong> (highest weekly XP ever) ·{" "}
              <strong className="text-slate-900">Consistency</strong> (most active days this week) ·{" "}
              <strong className="text-slate-900">Comeback</strong> (top weekly XP after 0 solves last week).
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

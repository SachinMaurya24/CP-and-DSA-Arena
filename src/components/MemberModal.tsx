"use client";

import { useEffect, useState } from "react";
import {
  Award,
  Calendar,
  Check,
  ExternalLink,
  Flame,
  Loader2,
  Pencil,
  RefreshCw,
  Sparkles,
  Trophy,
  Users,
  X,
} from "lucide-react";
import type { BackendInfo } from "@/lib/backend/storage";
import { formatIstDisplayDate } from "@/lib/ist";
import type { ComputedMember, LeaderboardOutput } from "@/lib/types";
import { ActivityHeatmap } from "./ActivityHeatmap";

interface MemberModalProps {
  member: ComputedMember | null;
  onClose: () => void;
  onLeaderboardUpdated?: (
    leaderboard: LeaderboardOutput,
    backend?: BackendInfo,
    message?: string
  ) => void;
}

export function MemberModal({ member, onClose, onLeaderboardUpdated }: MemberModalProps) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [year, setYear] = useState(1);
  const [cfHandle, setCfHandle] = useState("");
  const [lcUsername, setLcUsername] = useState("");

  useEffect(() => {
    if (!member) return;
    setEditing(false);
    setEditError(null);
    setName(member.name);
    setYear(member.year);
    setCfHandle(member.cfHandle ?? "");
    setLcUsername(member.lcUsername ?? "");
  }, [member]);

  useEffect(() => {
    if (!member) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [member, saving, onClose]);

  if (!member) return null;

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditError(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/members/${encodeURIComponent(member.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          year,
          cfHandle: cfHandle.trim() || null,
          lcUsername: lcUsername.trim() || null,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setEditError(payload.error || "Could not update handles.");
        setSaving(false);
        return;
      }
      setEditing(false);
      setSaving(false);
      onLeaderboardUpdated?.(
        payload.leaderboard,
        payload.backend,
        `Updated & re-synced ${name.trim()}!`
      );
    } catch {
      setEditError("Network error while saving changes.");
      setSaving(false);
    }
  };

  const handleRefreshMember = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: member.id }),
      });
      const payload = await res.json();
      if (res.ok && payload.leaderboard) {
        onLeaderboardUpdated?.(
          payload.leaderboard,
          payload.backend,
          `Refreshed ${member.name}'s stats.`
        );
      }
    } finally {
      setRefreshing(false);
    }
  };

  const cfBuckets = [
    { label: "≤1000", short: "≤1k", count: member.difficultyBreakdown.cf.le1000, color: "bg-slate-400" },
    { label: "1100–1300", short: "1.1–1.3k", count: member.difficultyBreakdown.cf.r1100_1300, color: "bg-teal-600" },
    { label: "1400–1500", short: "1.4–1.5k", count: member.difficultyBreakdown.cf.r1400_1500, color: "bg-sky-600" },
    { label: "1600–1800", short: "1.6–1.8k", count: member.difficultyBreakdown.cf.r1600_1800, color: "bg-signal" },
    { label: "1900+", short: "1.9k+", count: member.difficultyBreakdown.cf.r1900Plus, color: "bg-orange-700" },
  ];
  const cfTotalSynced = cfBuckets.reduce((s, b) => s + b.count, 0);

  const lcBuckets = [
    { label: "Easy", count: member.lcEasySolved ?? member.difficultyBreakdown.lc.easy, color: "bg-teal-600", text: "text-teal-700" },
    { label: "Medium", count: member.lcMediumSolved ?? member.difficultyBreakdown.lc.medium, color: "bg-amber-600", text: "text-amber-700" },
    { label: "Hard", count: member.lcHardSolved ?? member.difficultyBreakdown.lc.hard, color: "bg-rose-700", text: "text-rose-700" },
  ];
  const lcTotalBar = lcBuckets.reduce((s, b) => s + b.count, 0);
  const archetype = member.streak.current >= 7
    ? { title: "The Streak Guardian", detail: "Shows up day after day. The compiler fears consistency.", mark: "🔥" }
    : member.difficultyBreakdown.lc.hard + member.difficultyBreakdown.cf.r1900Plus >= 10
    ? { title: "The Boss-Fight Hunter", detail: "Hard problems are where the fun starts.", mark: "⚔️" }
    : member.activeDaysThisWeek >= 5
    ? { title: "The Daily Caster", detail: "A little practice, nearly every day. Smooth combo.", mark: "✨" }
    : member.solved.allTime >= 100
    ? { title: "The Problem Collector", detail: "100+ clears in the inventory. Keep stacking.", mark: "📚" }
    : { title: "The Curious Debugger", detail: "Every solve adds another tool to the kit.", mark: "🧩" };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-modal-title"
      onClick={() => !saving && onClose()}
    >
      <div
        className="panel-obsidian relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-[3px] w-full bg-gradient-to-r from-signal via-sky-600 to-teal-600" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  member.streak.activeToday
                    ? "bg-teal-600 ring-2 ring-teal-600/20"
                    : "bg-slate-300"
                }`}
              />
              <h2 id="member-modal-title" className="font-display text-lg font-semibold text-slate-900">
                {member.name}
              </h2>
              <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                Year {member.year}
              </span>
              {member.isNewPersonalBest && (
                <span className="inline-flex items-center gap-1 rounded border border-amber-600/25 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-800">
                  <Sparkles className="h-3 w-3" />
                  New Weekly PB
                </span>
              )}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              {member.cfHandle && (
                <a
                  href={`https://codeforces.com/profile/${encodeURIComponent(member.cfHandle)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-sky-800 hover:text-signal hover:underline"
                >
                  CF: {member.cfHandle}
                  {member.cfRating !== null && (
                    <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] text-sky-800 ring-1 ring-inset ring-sky-700/15 tabular-nums">
                      {member.cfRating}
                      {member.cfMaxRating ? ` (max ${member.cfMaxRating})` : ""}
                    </span>
                  )}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
              {member.lcUsername && (
                <a
                  href={`https://leetcode.com/u/${encodeURIComponent(member.lcUsername)}/`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-mono text-teal-800 hover:text-teal-950 hover:underline"
                >
                  LC: {member.lcUsername}
                  {member.lcTotalSolved !== null && (
                    <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] text-teal-800 ring-1 ring-inset ring-teal-700/15 tabular-nums">
                      {member.lcTotalSolved} total AC
                    </span>
                  )}
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={refreshing || saving}
              onClick={handleRefreshMember}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-surface-0 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 transition hover:border-slate-300 hover:bg-surface-2 disabled:opacity-50"
              title="Re-sync this member's Codeforces & LeetCode stats"
            >
              <RefreshCw className={`h-3 w-3 text-sky-700 ${refreshing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Sync</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditing((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition ${
                editing
                  ? "border-signal/35 bg-blue-50 text-signal"
                  : "border-slate-200 bg-surface-0 text-slate-700 hover:border-slate-300 hover:bg-surface-2"
              }`}
            >
              <Pencil className="h-3 w-3" />
              <span className="hidden sm:inline">Edit ID</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-surface-2 hover:text-slate-900"
              aria-label="Close member profile"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="space-y-4 overflow-y-auto px-5 py-4">
          {/* Zero-Verification Inline Edit Drawer */}
          {editing && (
            <form
              onSubmit={handleSaveEdit}
              className="space-y-3 rounded-xl border border-signal/25 bg-blue-50/40 p-4"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-signal">
                  Edit Profile &amp; Handles (No Verification)
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">Display Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-signal/60"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">Year</label>
                  <select
                    value={year}
                    onChange={(e) => setYear(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-signal/60"
                  >
                    {[1, 2, 3, 4, 5, 6].map((y) => (
                      <option key={y} value={y}>
                        Year {y}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-sky-800">Codeforces Handle</label>
                  <input
                    type="text"
                    value={cfHandle}
                    onChange={(e) => setCfHandle(e.target.value)}
                    placeholder="Optional"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-teal-800">LeetCode Username</label>
                  <input
                    type="text"
                    value={lcUsername}
                    onChange={(e) => setLcUsername(e.target.value)}
                    placeholder="Optional"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 outline-none focus:border-teal-600"
                  />
                </div>
              </div>

              {editError && <p className="text-xs text-rose-700">{editError}</p>}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setEditing(false)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 hover:bg-surface-2"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-signal px-4 py-1.5 text-xs font-semibold text-white hover:bg-signal-soft disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Saving &amp; Syncing...
                    </>
                  ) : (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Save &amp; Re-Sync
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* Stat tiles */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200/90 bg-surface-0 p-3">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Weekly PB</span>
                <Trophy className="h-3.5 w-3.5 text-amber-700" />
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                {member.personalBestWeeklyXp}
                <span className="ml-1 text-[11px] font-normal text-slate-500">XP</span>
              </div>
              <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                This week: {member.xp.week} XP
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-surface-0 p-3">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Streak</span>
                <Flame className="h-3.5 w-3.5 text-orange-700" />
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-teal-700 tabular-nums">
                {member.streak.current}d
              </div>
              <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                Longest: {member.streak.longest}d
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-surface-0 p-3">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Active Days</span>
                <Calendar className="h-3.5 w-3.5 text-signal" />
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
                {member.activeDaysThisWeek}
                <span className="text-sm font-normal text-slate-400">/7</span>
              </div>
              <div className="font-mono text-[10px] text-slate-500">This week (IST)</div>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-surface-0 p-3">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Contests</span>
                <Award className="h-3.5 w-3.5 text-amber-700" />
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-amber-700 tabular-nums">
                {member.contestsParticipated}
              </div>
              <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                All-time XP: {member.xp.allTime}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-violet-200 bg-gradient-to-r from-violet-50 to-indigo-50 p-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-200 bg-white text-xl shadow-sm" aria-hidden="true">{archetype.mark}</span>
            <div className="min-w-0"><p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-violet-700">Coder class unlocked</p><p className="font-display text-sm font-semibold text-slate-900">{archetype.title}</p><p className="text-xs text-slate-600">{archetype.detail}</p></div>
          </div>

          {/* All-time activity heatmap */}
          <ActivityHeatmap calendar={member.activityCalendar} />

          {/* Difficulty / Rating Breakdown */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200/90 bg-surface-0 p-3.5">
              <div className="flex items-center justify-between">
                <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-sky-800">
                  CF Synced Rating Breakdown
                </h4>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {cfTotalSynced} solves
                </span>
              </div>
              <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-surface-2">
                {cfTotalSynced > 0 &&
                  cfBuckets.map((b) =>
                    b.count > 0 ? (
                      <div
                        key={b.label}
                        className={b.color}
                        style={{ width: `${(b.count / cfTotalSynced) * 100}%` }}
                        title={`${b.label}: ${b.count}`}
                      />
                    ) : null
                  )}
              </div>
              <div className="mt-2.5 grid grid-cols-5 gap-1 text-center font-mono text-[10px] tabular-nums">
                {cfBuckets.map((b) => (
                  <div key={b.label} className="rounded border border-slate-200/80 bg-white px-1 py-1">
                    <div className="font-semibold text-slate-900">{b.count}</div>
                    <div className="whitespace-nowrap text-[9px] text-slate-500">{b.short}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200/90 bg-surface-0 p-3.5">
              <div className="flex items-center justify-between">
                <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                  LC Difficulty Breakdown
                </h4>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {lcTotalBar} total AC
                </span>
              </div>
              <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-surface-2">
                {lcTotalBar > 0 &&
                  lcBuckets.map((b) =>
                    b.count > 0 ? (
                      <div
                        key={b.label}
                        className={b.color}
                        style={{ width: `${(b.count / lcTotalBar) * 100}%` }}
                        title={`${b.label}: ${b.count}`}
                      />
                    ) : null
                  )}
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-1.5 text-center font-mono text-[10px] tabular-nums">
                {lcBuckets.map((b) => (
                  <div key={b.label} className="rounded border border-slate-200/80 bg-white px-2 py-1">
                    <div className={`text-xs font-semibold ${b.text}`}>{b.count}</div>
                    <div className="text-slate-500">{b.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Milestones */}
          {member.milestones.length > 0 && (
            <div className="rounded-xl border border-slate-200/90 bg-surface-0 p-3.5">
              <h4 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-700">
                Unlocked Milestones
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {member.milestones.map((m) => (
                  <span
                    key={m}
                    className="inline-flex items-center gap-1 rounded-full border border-teal-700/20 bg-teal-50 px-2.5 py-0.5 font-mono text-[11px] text-teal-800"
                  >
                    <Award className="h-3 w-3" />
                    {m}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Recent Solved Problems */}
          <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200/80 bg-surface-0 px-3.5 py-2.5">
              <h4 className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-700">
                Recent Solved Problems
              </h4>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                Last {member.recentSubmissions.length}
              </span>
            </div>

            {member.recentSubmissions.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-slate-500">
                No synced accepted submissions yet.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {member.recentSubmissions.map((sub) => (
                  <li key={sub.problemKey} className="px-3.5 py-2.5 transition hover:bg-slate-50">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                              sub.platform === "codeforces"
                                ? "bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-700/15"
                                : "bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-700/15"
                            }`}
                          >
                            {sub.platform === "codeforces" ? "CF" : "LC"}
                          </span>
                          <a
                            href={sub.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-900 hover:text-signal hover:underline"
                          >
                            <span className="truncate">{sub.title}</span>
                            <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                          </a>
                          <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                            {sub.difficulty}
                          </span>
                          {sub.isPotd && (
                            <span className="rounded border border-amber-600/25 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-800">
                              2x POTD
                            </span>
                          )}
                          {sub.isUpsolve && (
                            <span className="rounded border border-signal/25 bg-blue-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-signal">
                              1.5x Upsolve
                            </span>
                          )}
                          {sub.isDiminished && (
                            <span className="rounded border border-rose-700/20 bg-rose-50 px-1.5 py-0.5 font-mono text-[10px] text-rose-800">
                              50% DR
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                          <span className="font-mono">{formatIstDisplayDate(sub.istDate)}</span>
                          {sub.peersSolved.length > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-surface-0 px-2 py-0.5 text-[10px] text-slate-600">
                              <Users className="h-2.5 w-2.5 text-sky-700" />
                              Also solved by: {sub.peersSolved.join(", ")}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 text-right font-mono tabular-nums">
                        <span className="text-xs font-semibold text-amber-700">
                          +{sub.xpEarned} XP
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

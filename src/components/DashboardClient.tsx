"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, CheckCircle2, RefreshCw, Sparkles, UserPlus, Users } from "lucide-react";
import type { BackendInfo } from "@/lib/backend/storage";
import { formatIstDisplayDate } from "@/lib/ist";
import type { LeaderboardOutput } from "@/lib/types";
import { ArenaCanvas3D } from "./ArenaCanvas3D";
import { Header } from "./Header";
import { JoinModal } from "./JoinModal";
import { LeaderboardTable } from "./LeaderboardTable";
import { MemberModal } from "./MemberModal";
import { PodiumCards } from "./PodiumCards";
import { PotdBanner } from "./PotdBanner";
import { ScoringRulesModal } from "./ScoringRulesModal";
import { CommunityPulseChart } from "./Sparkline2D";
import { SpotlightCards } from "./SpotlightCards";
import { WhatsAppDigest } from "./WhatsAppDigest";

interface DashboardClientProps {
  initialData: LeaderboardOutput;
  initialBackend: BackendInfo;
}

export function DashboardClient({ initialData, initialBackend }: DashboardClientProps) {
  const [data, setData] = useState<LeaderboardOutput>(initialData);
  const [backend, setBackend] = useState<BackendInfo>(initialBackend);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [digestOpen, setDigestOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: "ok" | "err" } | null>(null);

  const showToast = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    setToast({ text, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Global keyboard shortcuts (J = Join modal)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "j" || e.key === "J") {
        e.preventDefault();
        setJoinOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleFullSync = useCallback(async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const payload = await res.json();
      if (!res.ok) {
        showToast(payload.error || "Sync failed.", "err");
      } else {
        setData(payload.leaderboard);
        if (payload.backend) setBackend(payload.backend);
        showToast(
          `Synced ${payload.leaderboard.summary.totalMembers} members in ${(
            (payload.syncDurationMs ?? 0) / 1000
          ).toFixed(1)}s.`
        );
      }
    } catch {
      showToast("Network error while syncing leaderboard.", "err");
    } finally {
      setSyncing(false);
    }
  }, [syncing, showToast]);

  const selectedMember = useMemo(
    () => data.members.find((m) => m.id === selectedMemberId) ?? null,
    [data.members, selectedMemberId]
  );

  // Deduplicated recent community problem feed with peer-solved social tags
  const recentCommunityProblems = useMemo(() => {
    const byKey = new Map<
      string,
      {
        problemKey: string;
        platform: "codeforces" | "leetcode";
        title: string;
        url: string;
        difficulty: string;
        istDate: string;
        timestamp: number;
        solvers: Array<{ id: string; name: string }>;
      }
    >();

    for (const member of data.members) {
      for (const sub of member.recentSubmissions) {
        const existing = byKey.get(sub.problemKey);
        if (!existing) {
          byKey.set(sub.problemKey, {
            problemKey: sub.problemKey,
            platform: sub.platform,
            title: sub.title,
            url: sub.url,
            difficulty: sub.difficulty,
            istDate: sub.istDate,
            timestamp: sub.timestamp,
            solvers: [{ id: member.id, name: member.name }],
          });
        } else {
          if (!existing.solvers.some((s) => s.id === member.id)) {
            existing.solvers.push({ id: member.id, name: member.name });
          }
          if (sub.timestamp > existing.timestamp) {
            existing.timestamp = sub.timestamp;
            existing.istDate = sub.istDate;
          }
        }
      }
    }

    return Array.from(byKey.values())
      .sort((a, b) => {
        if (b.solvers.length !== a.solvers.length) return b.solvers.length - a.solvers.length;
        return b.timestamp - a.timestamp;
      })
      .slice(0, 8);
  }, [data.members]);

  return (
    <div className="bg-telemetry-grid min-h-screen bg-surface-0 text-slate-900">
      <Header
        istDate={data.istDate}
        syncStatus={data.syncStatus}
        backend={backend}
        syncing={syncing}
        onSyncNow={handleFullSync}
        onOpenJoin={() => setJoinOpen(true)}
        onOpenRules={() => setRulesOpen(true)}
        onOpenDigest={() => setDigestOpen(true)}
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-7 sm:py-8">
        {/* Split Architectural 3D Hero Stage */}
        <section className="panel-obsidian relative overflow-hidden rounded-3xl p-5 sm:p-7">
          <div className="grid items-center gap-6 lg:grid-cols-12">
            {/* Left: Editorial Headline + Live Telemetry + Actions */}
            <div className="space-y-5 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-signal/20 bg-blue-50/90 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-signal">
                <Sparkles className="h-3 w-3" />
                Live IST Telemetry · Zero-Verification Join
              </div>

              <div>
                <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] lg:leading-[1.08]">
                  Precision rankings for{" "}
                  <span className="text-signal">daily problem solvers.</span>
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600">
                  Real-time Codeforces and LeetCode progress scored with anti-exploit XP, upsolve
                  multipliers, and IST streaks. Drop your handle in 5 seconds and watch your
                  telemetry go live.
                </p>
              </div>

              {/* Compact KPI Strip */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-slate-200/90 bg-surface-0 px-3 py-2.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Members
                  </div>
                  <div className="mt-1 font-mono text-xl font-bold text-slate-900 tabular-nums">
                    {data.summary.totalMembers}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/90 bg-surface-0 px-3 py-2.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Active Today
                  </div>
                  <div className="mt-1 font-mono text-xl font-bold text-teal-700 tabular-nums">
                    {data.summary.activeTodayCount}
                    <span className="text-xs font-normal text-slate-400">
                      /{data.summary.totalMembers}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200/90 bg-surface-0 px-3 py-2.5">
                  <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                    Weekly XP
                  </div>
                  <div className="mt-1 font-mono text-xl font-bold text-amber-700 tabular-nums">
                    {data.summary.totalXpWeek}
                  </div>
                </div>
              </div>

              {/* 2D 14-Day Velocity Bar Chart */}
              <CommunityPulseChart members={data.members} />

              {/* Primary CTA Row */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setJoinOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-signal px-5 py-2.5 text-xs font-semibold text-white shadow-signal transition hover:bg-signal-soft"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>Add Your Handle</span>
                </button>
                <button
                  type="button"
                  disabled={syncing}
                  onClick={handleFullSync}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-surface-2 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 text-sky-700 ${syncing ? "animate-spin" : ""}`} />
                  <span>{syncing ? "Refreshing Board..." : "Refresh All Stats"}</span>
                </button>
              </div>
            </div>

            {/* Right: Interactive Three.js 3D Constellation Viewport */}
            <div className="lg:col-span-6">
              <ArenaCanvas3D members={data.members} onSelectMember={setSelectedMemberId} />
            </div>
          </div>
        </section>

        {/* Top 3 Sculpted Podium */}
        <PodiumCards members={data.members} onSelectMember={setSelectedMemberId} />

        {/* POTD Banner */}
        <PotdBanner
          potd={data.potd}
          currentIstDate={data.istDate}
          onSelectMember={setSelectedMemberId}
        />

        {/* Spotlight Awards */}
        <SpotlightCards
          summary={data.summary}
          awards={data.awards}
          onSelectMember={setSelectedMemberId}
        />

        {/* Interactive Leaderboard Table / Bento Grid */}
        <LeaderboardTable members={data.members} onSelectMember={setSelectedMemberId} />

        {/* Recent Group Problem Pulse */}
        {recentCommunityProblems.length > 0 && (
          <section className="panel-obsidian overflow-hidden rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle px-4 py-3.5 sm:px-5">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Community Problem Pulse
                </h2>
                <p className="text-xs text-slate-500">
                  Recently solved problems across the group with peer tags
                </p>
              </div>
              <span className="rounded-md border border-slate-200 bg-surface-0 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                TOP {recentCommunityProblems.length} RECENT
              </span>
            </div>

            <div className="grid divide-y divide-slate-200/80 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
              {recentCommunityProblems.map((item, idx) => (
                <div
                  key={item.problemKey}
                  className={`flex flex-col justify-between gap-2.5 p-4 transition hover:bg-slate-50/90 ${
                    idx >= 2 ? "sm:border-t sm:border-slate-200/80" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          item.platform === "codeforces"
                            ? "bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-700/15"
                            : "bg-teal-50 text-teal-800 ring-1 ring-inset ring-teal-700/15"
                        }`}
                      >
                        {item.platform === "codeforces" ? "CF" : "LC"}
                      </span>
                      <span className="rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                        {item.difficulty}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500">
                        {formatIstDisplayDate(item.istDate)}
                      </span>
                    </div>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1.5 inline-flex items-center gap-1 text-sm font-medium text-slate-900 hover:text-signal hover:underline"
                    >
                      <span className="truncate">{item.title}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Users className="h-3 w-3 text-sky-700" />
                      Solved by:
                    </span>
                    {item.solvers.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedMemberId(s.id)}
                        className="rounded-full border border-slate-200 bg-surface-0 px-2.5 py-0.5 text-[10px] font-medium text-slate-700 transition hover:border-signal/40 hover:bg-blue-50 hover:text-signal"
                      >
                        {s.name}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200/80 bg-[#EBF0F6] py-6 text-center text-[11px] text-slate-500">
        <div className="mx-auto max-w-7xl px-4 sm:px-7">
          CP &amp; DSA Arena · Anchored strictly to{" "}
          <span className="font-mono font-medium text-slate-700">Asia/Kolkata (IST)</span> ·
          Zero-database GitHub + Vercel JSON backend validated with Zod.
        </div>
      </footer>

      {/* Live Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-medium shadow-xl backdrop-blur-md ${
            toast.tone === "ok"
              ? "border-teal-700/25 bg-white/95 text-teal-900"
              : "border-rose-700/25 bg-white/95 text-rose-900"
          }`}
        >
          <CheckCircle2
            className={`h-4 w-4 shrink-0 ${
              toast.tone === "ok" ? "text-teal-700" : "text-rose-700"
            }`}
          />
          <span>{toast.text}</span>
        </div>
      )}

      <JoinModal
        open={joinOpen}
        backend={backend}
        onClose={() => setJoinOpen(false)}
        onSuccess={({ leaderboard, backend: nextBackend, memberName, memberId, syncDurationMs }) => {
          setData(leaderboard);
          setBackend(nextBackend);
          setSelectedMemberId(memberId);
          showToast(
            `${memberName} added & synced live in ${(syncDurationMs / 1000).toFixed(1)}s!`
          );
        }}
      />

      <ScoringRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <WhatsAppDigest data={data} open={digestOpen} onClose={() => setDigestOpen(false)} />

      <MemberModal
        member={selectedMember}
        onClose={() => setSelectedMemberId(null)}
        onLeaderboardUpdated={(nextLeaderboard, nextBackend, message) => {
          setData(nextLeaderboard);
          if (nextBackend) setBackend(nextBackend);
          if (message) showToast(message);
        }}
      />
    </div>
  );
}

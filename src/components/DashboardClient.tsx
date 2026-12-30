"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, LogIn, RefreshCw } from "lucide-react";
import type { BackendInfo } from "@/lib/backend/storage";
import type { LeaderboardOutput } from "@/lib/types";
import { Header } from "./Header";
import { CommunitySideQuests } from "./CommunitySideQuests";
import { JoinModal } from "./JoinModal";
import { MemberModal } from "./MemberModal";
import { PodiumCards } from "./PodiumCards";
import { PotdBanner } from "./PotdBanner";
import { ScoringRulesModal } from "./ScoringRulesModal";
import { WhatsAppDigest } from "./WhatsAppDigest";
import { PersonalDashboard } from "./PersonalDashboard";
import { PersonalLoginModal } from "./PersonalLoginModal";

interface DashboardClientProps {
  initialData: LeaderboardOutput;
  initialBackend: BackendInfo;
}

export function DashboardClient({ initialData, initialBackend }: DashboardClientProps) {
  const [data, setData] = useState(initialData);
  const [backend, setBackend] = useState(initialBackend);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [digestOpen, setDigestOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [personalLoginOpen, setPersonalLoginOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [profileId, setProfileId] = useState<string | null>(null);
  const [personalProfile, setPersonalProfile] = useState<import("@/lib/types").ComputedMember | null>(null);
  const [profileReady, setProfileReady] = useState(false);
  const [soundOn, setSoundOn] = useState(false);

  useEffect(() => {
    setSoundOn(window.localStorage.getItem("cp-ui-sound") === "on");
  }, []);

  useEffect(() => {
    if (!soundOn) return;
    const playTap = () => {
      const AudioContextClass = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const context = new AudioContextClass();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(620, context.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(880, context.currentTime + 0.045);
      gain.gain.setValueAtTime(0.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.018, context.currentTime + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.075);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.08);
      oscillator.onended = () => void context.close();
    };
    document.addEventListener("click", playTap, true);
    return () => document.removeEventListener("click", playTap, true);
  }, [soundOn]);

  useEffect(() => {
    setProfileId(window.localStorage.getItem("cp-leaderboard-profile-id"));
    try {
      const storedProfile = window.localStorage.getItem("cp-personal-profile");
      if (storedProfile) setPersonalProfile(JSON.parse(storedProfile));
    } catch {
      window.localStorage.removeItem("cp-personal-profile");
    }
    setProfileReady(true);
  }, []);

  useEffect(() => {
    if (!profileReady) return;
    if (profileId) window.localStorage.setItem("cp-leaderboard-profile-id", profileId);
    else window.localStorage.removeItem("cp-leaderboard-profile-id");
  }, [profileId, profileReady]);

  const showToast = useCallback((text: string) => setToast(text), []);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    let active = true;
    const refreshCurrentWindows = async () => {
      try {
        const response = await fetch("/api/leaderboard", { cache: "no-store" });
        if (!response.ok) return;
        const payload = await response.json();
        if (active && payload.leaderboard) {
          setData(payload.leaderboard);
          if (payload.backend) setBackend(payload.backend);
        }
      } catch {
        // Keep showing the last good leaderboard if a background refresh fails.
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshCurrentWindows();
    };
    const timer = window.setInterval(() => void refreshCurrentWindows(), 5 * 60 * 1000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const handleFullSync = useCallback(async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const res = await fetch("/api/sync", { method: "POST" });
      const payload = await res.json();
      if (!res.ok) showToast(payload.error || "Sync failed.");
      else {
        setData(payload.leaderboard);
        if (payload.backend) setBackend(payload.backend);
        showToast(`Updated ${payload.leaderboard.summary.totalMembers} members.`);
      }
    } catch {
      showToast("Could not refresh the leaderboard.");
    } finally {
      setSyncing(false);
    }
  }, [syncing, showToast]);

  const selectedMember = useMemo(
    () => data.members.find((member) => member.id === selectedMemberId) ?? null,
    [data.members, selectedMemberId]
  );
  const profileMember = useMemo(
    () => personalProfile ?? data.members.find((member) => member.id === profileId) ?? null,
    [data.members, personalProfile, profileId]
  );

  return (
    <div className="app-backdrop text-slate-900">
      <Header
        istDate={data.istDate}
        syncStatus={data.syncStatus}
        backend={backend}
        syncing={syncing}
        onSyncNow={handleFullSync}
        onOpenJoin={() => setJoinOpen(true)}
        onOpenProfile={() => setPersonalLoginOpen(true)}
        onOpenRules={() => setRulesOpen(true)}
        onOpenDigest={() => setDigestOpen(true)}
        soundOn={soundOn}
        onToggleSound={() => setSoundOn((enabled) => {
          window.localStorage.setItem("cp-ui-sound", enabled ? "off" : "on");
          return !enabled;
        })}
      />

      <main className="mx-auto max-w-6xl px-5 py-9 sm:px-8 sm:py-12">
        <section className="hero-stage grid gap-8 rounded-[2rem] border border-white/80 p-6 sm:p-9 md:grid-cols-[1.15fr_.85fr] md:items-end">
          <span aria-hidden="true" className="hero-orb" />
          <div>
            <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[.16em] text-slate-600"><span className="eyebrow-dot h-2 w-2 rounded-full bg-signal" /> Community leaderboard <span className="font-mono text-slate-400">/ WEEKLY</span></p>
            <h2 className="mt-5 max-w-2xl font-display text-4xl font-semibold leading-[1.04] tracking-[-.045em] sm:text-6xl">
              Good work <span className="bg-gradient-to-r from-blue-800 via-indigo-700 to-teal-600 bg-clip-text text-transparent">adds up.</span>
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-6 text-slate-600 sm:text-base sm:leading-7">
              A shared record of the problems we solve, the streaks we build, and the progress we make together.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button onClick={() => setPersonalLoginOpen(true)} className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-900/15 hover:-translate-y-0.5 hover:bg-slate-700">
                <LogIn className="h-4 w-4" /> Personal login
              </button>
              <Link href="/leaderboard" className="inline-flex items-center gap-2 rounded-xl border border-slate-200/90 bg-white/80 px-4 py-3 text-sm font-semibold text-slate-800 shadow-sm hover:-translate-y-0.5 hover:bg-white">
                View leaderboard <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="surface-card grid grid-cols-3 rounded-2xl p-4 sm:p-5">
            <div className="pr-2"><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Members</p><p className="stat-glow mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{data.summary.totalMembers}</p></div>
            <div className="border-l border-slate-200 px-3"><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Active today</p><p className="stat-glow mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{data.summary.activeTodayCount}</p></div>
            <div className="border-l border-slate-200 pl-3"><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">XP this week</p><p className="stat-glow mt-2 font-mono text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{data.summary.totalXpWeek}</p></div>
          </div>
        </section>

        {profileMember && <PersonalDashboard member={profileMember} onChangeProfile={() => setPersonalLoginOpen(true)} onClear={() => { setPersonalProfile(null); window.localStorage.removeItem("cp-personal-profile"); setProfileId(null); }} />}

        <div className="py-7">
          <CommunitySideQuests members={data.members} totalXpWeek={data.summary.totalXpWeek} onSelectMember={setSelectedMemberId} />
        </div>

        <section className="py-8">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div><p className="text-xs font-semibold uppercase tracking-[.14em] text-slate-500">This week</p><h3 className="mt-1 font-display text-xl font-semibold">Top of the board</h3></div>
            <Link className="text-sm font-medium text-slate-600 hover:text-slate-950" href="/leaderboard">All rankings <ArrowRight className="ml-1 inline h-3.5 w-3.5" /></Link>
          </div>
          <PodiumCards members={data.members} onSelectMember={setSelectedMemberId} />
        </section>

        <section className="grid gap-8 border-t border-slate-200 py-8 lg:grid-cols-[1.2fr_.8fr]">
          <div>
            <div className="mb-4 flex items-end justify-between gap-4">
              <div><p className="text-xs font-semibold uppercase tracking-[.14em] text-slate-500">Daily challenge</p><h3 className="mt-1 font-display text-xl font-semibold">Problem of the day</h3></div>
              <Link className="text-sm font-medium text-slate-600 hover:text-slate-950" href="/activity">Recent solves <ArrowRight className="ml-1 inline h-3.5 w-3.5" /></Link>
            </div>
            <PotdBanner potd={data.potd} currentIstDate={data.istDate} onSelectMember={setSelectedMemberId} />
          </div>
          <div className="flex flex-col justify-between border-t border-slate-200 pt-5 lg:border-l lg:border-t-0 lg:pl-7 lg:pt-0">
            <div><p className="text-xs font-semibold uppercase tracking-[.14em] text-slate-500">Recent activity</p><h3 className="mt-1 font-display text-xl font-semibold">See what the group solved</h3><p className="mt-2 max-w-sm text-sm leading-6 text-slate-600">Browse the latest submissions and find a problem to take on next.</p></div>
            <Link href="/activity" className="mt-5 inline-flex items-center gap-2 self-start text-sm font-semibold text-slate-900 hover:text-slate-600">Explore activity <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </section>

        <section className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 py-5 text-sm text-slate-500">
          <span>Updated {data.istDate} · India time</span>
          <div className="flex flex-wrap items-center gap-4">
            <button type="button" onClick={() => setRulesOpen(true)} className="font-medium hover:text-slate-950">Scoring rules</button>
            <button type="button" onClick={() => setDigestOpen(true)} className="font-medium hover:text-slate-950">Share weekly digest</button>
            <button type="button" disabled={syncing} onClick={handleFullSync} className="inline-flex items-center gap-2 font-medium text-slate-700 hover:text-slate-950 disabled:opacity-50"><RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />{syncing ? "Refreshing" : "Refresh stats"}</button>
          </div>
        </section>
      </main>

      {toast && <div role="status" className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm shadow-lg"><CheckCircle2 className="h-4 w-4 text-emerald-700" />{toast}</div>}
      <JoinModal open={joinOpen} backend={backend} onClose={() => setJoinOpen(false)} onSuccess={({ leaderboard, backend: nextBackend, memberName, memberId }) => { setData(leaderboard); setBackend(nextBackend); setProfileId(memberId); showToast(`${memberName}'s dashboard is ready.`); }} />
      <PersonalLoginModal open={personalLoginOpen} onClose={() => setPersonalLoginOpen(false)} onLogin={(profile) => { setPersonalProfile(profile); window.localStorage.setItem("cp-personal-profile", JSON.stringify(profile)); showToast("Your personal dashboard is open."); }} />
      <ScoringRulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <WhatsAppDigest data={data} open={digestOpen} onClose={() => setDigestOpen(false)} />
      <MemberModal member={selectedMember} onClose={() => setSelectedMemberId(null)} onLeaderboardUpdated={(next, nextBackend, message) => { setData(next); if (nextBackend) setBackend(nextBackend); if (message) showToast(message); }} />
    </div>
  );
}

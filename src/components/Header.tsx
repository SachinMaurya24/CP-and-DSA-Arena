"use client";

import Link from "next/link";
import { AudioLines, AudioOff, LogIn, RefreshCw, Terminal, UserPlus } from "lucide-react";
import type { BackendInfo } from "@/lib/backend/storage";
import type { SyncStatus } from "@/lib/types";

interface HeaderProps {
  istDate: string;
  syncStatus: SyncStatus;
  backend: BackendInfo;
  syncing: boolean;
  onSyncNow: () => void;
  onOpenJoin: () => void;
  onOpenProfile?: () => void;
  onOpenRules: () => void;
  onOpenDigest: () => void;
  soundOn?: boolean;
  onToggleSound?: () => void;
}

export function Header({ istDate, syncStatus, syncing, onSyncNow, onOpenJoin, onOpenProfile, soundOn = false, onToggleSound }: HeaderProps) {
  const statusText = syncStatus.status === "ok" ? "Live" : syncStatus.status === "partial" ? "Partial sync" : "Sync issue";
  const statusColor = syncStatus.status === "ok" ? "bg-emerald-500" : syncStatus.status === "partial" ? "bg-amber-500" : "bg-rose-500";

  return (
    <header className="sticky top-0 z-30 border-b border-white/70 bg-white/75 shadow-[0_4px_24px_-20px_rgba(15,23,42,.35)] backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-3.5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-slate-950 via-blue-950 to-indigo-700 text-white shadow-md shadow-blue-950/15"><Terminal className="h-4 w-4" /></span>
          <span><span className="block font-display text-sm font-bold tracking-tight">CP &amp; DSA</span><span className="block text-[9px] font-semibold uppercase tracking-[.18em] text-slate-400">Community arena</span></span>
        </Link>
        <nav aria-label="Main navigation" className="order-3 flex w-full items-center gap-5 border-t border-slate-100 pt-2 text-sm sm:order-none sm:w-auto sm:border-0 sm:pt-0">
          <Link href="/" className="font-medium text-slate-600 hover:text-signal">Overview</Link>
          <Link href="/leaderboard" className="font-medium text-slate-600 hover:text-signal">Leaderboard</Link>
          <Link href="/activity" className="font-medium text-slate-600 hover:text-signal">Activity</Link>
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden items-center gap-1.5 text-xs text-slate-500 md:inline-flex"><span className={`h-1.5 w-1.5 rounded-full ${statusColor}`} />{statusText} · {istDate} IST</span>
          {onToggleSound && <button type="button" onClick={onToggleSound} aria-label={soundOn ? "Turn UI sounds off" : "Turn UI sounds on"} aria-pressed={soundOn} title={soundOn ? "UI sounds on" : "UI sounds off"} className={`rounded-lg p-2 transition-colors ${soundOn ? "bg-blue-50 text-signal" : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"}`}>{soundOn ? <AudioLines className="h-4 w-4" /> : <AudioOff className="h-4 w-4" />}</button>}
          <button type="button" onClick={onSyncNow} disabled={syncing} aria-label="Refresh stats" title="Refresh stats" className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} /></button>
          {onOpenProfile && <button type="button" onClick={onOpenProfile} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"><LogIn className="h-3.5 w-3.5" /><span>Personal login</span></button>}
          <button type="button" onClick={onOpenJoin} className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-700"><UserPlus className="h-3.5 w-3.5" /><span>Join</span></button>
        </div>
      </div>
    </header>
  );
}

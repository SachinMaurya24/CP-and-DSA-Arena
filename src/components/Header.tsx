"use client";

import Link from "next/link";
import { LogIn, RefreshCw, Terminal, UserPlus } from "lucide-react";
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
}

export function Header({ istDate, syncStatus, syncing, onSyncNow, onOpenJoin, onOpenProfile }: HeaderProps) {
  const statusText = syncStatus.status === "ok" ? "Live" : syncStatus.status === "partial" ? "Partial sync" : "Sync issue";
  const statusColor = syncStatus.status === "ok" ? "bg-emerald-500" : syncStatus.status === "partial" ? "bg-amber-500" : "bg-rose-500";

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-3 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white"><Terminal className="h-4 w-4" /></span>
          <span className="font-display text-sm font-semibold tracking-tight">CP &amp; DSA</span>
        </Link>
        <nav aria-label="Main navigation" className="order-3 flex w-full items-center gap-5 border-t border-slate-100 pt-2 text-sm sm:order-none sm:w-auto sm:border-0 sm:pt-0">
          <Link href="/" className="text-slate-600 hover:text-slate-950">Overview</Link>
          <Link href="/leaderboard" className="text-slate-600 hover:text-slate-950">Leaderboard</Link>
          <Link href="/activity" className="text-slate-600 hover:text-slate-950">Activity</Link>
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden items-center gap-1.5 text-xs text-slate-500 md:inline-flex"><span className={`h-1.5 w-1.5 rounded-full ${statusColor}`} />{statusText} · {istDate} IST</span>
          <button type="button" onClick={onSyncNow} disabled={syncing} aria-label="Refresh stats" title="Refresh stats" className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} /></button>
          {onOpenProfile && <button type="button" onClick={onOpenProfile} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"><LogIn className="h-3.5 w-3.5" /><span>Personal login</span></button>}
          <button type="button" onClick={onOpenJoin} className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-700"><UserPlus className="h-3.5 w-3.5" /><span>Join</span></button>
        </div>
      </div>
    </header>
  );
}

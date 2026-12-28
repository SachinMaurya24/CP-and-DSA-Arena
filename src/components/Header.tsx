"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  GitBranch,
  HelpCircle,
  MessageSquareText,
  RefreshCw,
  Terminal,
  UserPlus,
  XCircle,
} from "lucide-react";
import type { BackendInfo } from "@/lib/backend/storage";
import { formatIstDateTime, formatIstDisplayDate, formatRelativeTime } from "@/lib/ist";
import type { SyncStatus } from "@/lib/types";

interface HeaderProps {
  istDate: string;
  syncStatus: SyncStatus;
  backend: BackendInfo;
  syncing: boolean;
  onSyncNow: () => void;
  onOpenJoin: () => void;
  onOpenRules: () => void;
  onOpenDigest: () => void;
}

export function Header({
  istDate,
  syncStatus,
  backend,
  syncing,
  onSyncNow,
  onOpenJoin,
  onOpenRules,
  onOpenDigest,
}: HeaderProps) {
  const [showWarnings, setShowWarnings] = useState(false);
  const [relativeSync, setRelativeSync] = useState<string>("");

  useEffect(() => {
    const update = () => setRelativeSync(formatRelativeTime(syncStatus.lastSuccessfulSync));
    update();
    const timer = window.setInterval(update, 30_000);
    return () => window.clearInterval(timer);
  }, [syncStatus.lastSuccessfulSync]);

  const fullSyncIst = formatIstDateTime(syncStatus.lastSuccessfulSync);
  const displayDate = formatIstDisplayDate(istDate);

  const statusMeta =
    syncStatus.status === "ok"
      ? {
          icon: CheckCircle2,
          label: relativeSync ? `Synced ${relativeSync}` : "Synced",
          classes:
            "border-teal-700/20 bg-teal-50 text-teal-800 hover:bg-teal-100/70",
          dot: "bg-teal-600",
        }
      : syncStatus.status === "partial"
      ? {
          icon: AlertTriangle,
          label: relativeSync ? `Partial · ${relativeSync}` : "Partial sync",
          classes:
            "border-amber-700/25 bg-amber-50 text-amber-900 hover:bg-amber-100/70",
          dot: "bg-amber-600",
        }
      : {
          icon: XCircle,
          label: "API Error",
          classes:
            "border-rose-700/25 bg-rose-50 text-rose-800 hover:bg-rose-100/70",
          dot: "bg-rose-600",
        };

  const StatusIcon = statusMeta.icon;
  const hasDetails =
    syncStatus.warnings.length > 0 ||
    syncStatus.cfErrors.length > 0 ||
    syncStatus.lcErrors.length > 0 ||
    !syncStatus.cfApiOk ||
    !syncStatus.lcApiOk;

  return (
    <header className="sticky top-0 z-30 border-b border-border-subtle bg-white/85 backdrop-blur-xl">
      {/* Top telemetry strip */}
      <div className="border-b border-slate-200/80 bg-[#EBF0F6]/90">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-[11px] sm:px-7">
          <div className="flex flex-wrap items-center gap-2.5 text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-mono text-slate-700">
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dot}`} />
              {fullSyncIst}
            </span>
            <span className="hidden text-slate-300 sm:inline">/</span>
            <span className="inline-flex items-center gap-1 font-mono">
              CF{" "}
              <span className={syncStatus.cfApiOk ? "font-semibold text-sky-700" : "font-semibold text-rose-700"}>
                {syncStatus.cfApiOk ? "OK" : "ERR"}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 font-mono">
              LC{" "}
              <span className={syncStatus.lcApiOk ? "font-semibold text-teal-700" : "font-semibold text-rose-700"}>
                {syncStatus.lcApiOk ? "OK" : "ERR"}
              </span>
            </span>
            <span className="hidden text-slate-300 md:inline">/</span>
            <span
              className="hidden items-center gap-1 rounded border border-slate-300/80 bg-white/80 px-1.5 py-0.5 font-mono text-[10px] text-slate-700 md:inline-flex"
              title={
                backend.mode === "upstash"
                  ? "Connected to Upstash Redis KV on Vercel"
                  : backend.mode === "github"
                    ? `Connected directly to GitHub (${backend.repo}@${backend.branch})`
                    : "Local filesystem JSON storage"
              }
            >
              {backend.mode === "upstash" ? (
                <>
                  <Database className="h-2.5 w-2.5 text-teal-700" />
                  Upstash KV · Live
                </>
              ) : backend.mode === "github" ? (
                <>
                  <GitBranch className="h-2.5 w-2.5 text-teal-700" />
                  GitHub Sync · {backend.repo}
                </>
              ) : (
                <>
                  <Database className="h-2.5 w-2.5 text-signal" />
                  Local JSON Backend
                </>
              )}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden font-mono text-slate-500 sm:inline">IST · {displayDate}</span>
            <button
              type="button"
              onClick={() => setShowWarnings((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium transition ${statusMeta.classes}`}
              title={hasDetails ? "Inspect sync notices" : fullSyncIst}
            >
              <StatusIcon className="h-3 w-3" />
              <span>{statusMeta.label}</span>
              {hasDetails &&
                (showWarnings ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                ))}
            </button>
          </div>
        </div>

        {showWarnings && hasDetails && (
          <div className="border-t border-amber-300/70 bg-amber-50/95 px-4 py-2 text-xs text-amber-900 sm:px-7">
            <div className="mx-auto max-w-7xl space-y-1">
              <p className="font-semibold text-amber-900">
                Sync notices ({syncStatus.warnings.length}):
              </p>
              <ul className="list-disc space-y-0.5 pl-4 font-mono text-[11px] text-amber-800">
                {syncStatus.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>

      {/* Main Navigation Bar */}
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-7">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-signal/20 bg-blue-50 text-signal">
            <Terminal className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate font-display text-base font-semibold tracking-tight text-slate-900 sm:text-lg">
                CP &amp; DSA Arena
              </h1>
              <span className="shrink-0 rounded border border-slate-200 bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-slate-600">
                IST
              </span>
            </div>
            <p className="truncate text-xs text-slate-500">
              Codeforces &amp; LeetCode Live Telemetry
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={syncing}
            onClick={onSyncNow}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-surface-2 disabled:opacity-60"
            title="Fetch latest Codeforces & LeetCode submissions now"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-sky-700 ${syncing ? "animate-spin" : ""}`} />
            <span>{syncing ? "Syncing..." : "Sync"}</span>
          </button>

          <button
            type="button"
            onClick={onOpenRules}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-surface-2"
          >
            <HelpCircle className="h-3.5 w-3.5 text-amber-700" />
            <span>XP Rules</span>
          </button>

          <button
            type="button"
            onClick={onOpenDigest}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-700/20 bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 transition hover:bg-teal-100/80"
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">WhatsApp Digest</span>
            <span className="sm:hidden">Digest</span>
          </button>

          <button
            type="button"
            onClick={onOpenJoin}
            className="inline-flex items-center gap-1.5 rounded-xl bg-signal px-3.5 py-1.5 text-xs font-semibold text-white shadow-signal transition hover:bg-signal-soft"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Add Your ID</span>
            <kbd className="ml-0.5 hidden rounded bg-white/20 px-1 py-0.5 font-mono text-[9px] text-white md:inline">
              J
            </kbd>
          </button>
        </div>
      </div>
    </header>
  );
}

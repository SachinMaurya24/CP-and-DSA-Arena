"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, UserPlus, X, Zap } from "lucide-react";
import type { BackendInfo } from "@/lib/backend/storage";
import type { LeaderboardOutput } from "@/lib/types";

interface JoinModalProps {
  open: boolean;
  backend: BackendInfo;
  onClose: () => void;
  onSuccess: (payload: {
    leaderboard: LeaderboardOutput;
    backend: BackendInfo;
    memberName: string;
    memberId: string;
    syncDurationMs: number;
  }) => void;
}

export function JoinModal({ open, backend, onClose, onSuccess }: JoinModalProps) {
  const [name, setName] = useState("");
  const [year, setYear] = useState<number>(1);
  const [cfHandle, setCfHandle] = useState("");
  const [lcUsername, setLcUsername] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Enter your name to appear on the board.");
      return;
    }
    if (!cfHandle.trim() && !lcUsername.trim()) {
      setError("Add at least your Codeforces handle or LeetCode username.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/members", {
        method: "POST",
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
        setError(payload.error || "Could not add your handle right now.");
        setSubmitting(false);
        return;
      }

      const addedName = name.trim();
      setName("");
      setCfHandle("");
      setLcUsername("");
      setYear(1);
      setSubmitting(false);

      onSuccess({
        leaderboard: payload.leaderboard,
        backend: payload.backend,
        memberName: addedName,
        memberId: payload.member.id,
        syncDurationMs: payload.syncDurationMs ?? 0,
      });
      onClose();
    } catch {
      setError("Network error while connecting to the leaderboard backend.");
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="join-modal-title"
      onClick={() => !submitting && onClose()}
    >
      <div
        className="panel-obsidian relative w-full max-w-lg overflow-hidden rounded-t-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="h-[3px] w-full bg-gradient-to-r from-signal via-sky-600 to-teal-600" />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200/80 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-signal/20 bg-blue-50 text-signal">
              <UserPlus className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2
                id="join-modal-title"
                className="font-display text-base font-semibold tracking-tight text-slate-900"
              >
                Set Up Your Dashboard
              </h2>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                <Zap className="h-3 w-3 text-teal-700" />
                No password · Live CF &amp; LC sync
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-surface-2 hover:text-slate-900 disabled:opacity-40"
            aria-label="Close add handle modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-5">
          {/* Name */}
          <div>
            <label htmlFor="join-name" className="block text-xs font-medium text-slate-700">
              Display Name
            </label>
            <input
              id="join-name"
              type="text"
              required
              autoFocus
              disabled={submitting}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sachin Maurya"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface-0 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-signal/60 focus:bg-white"
            />
          </div>

          {/* Year selector */}
          <div>
            <span className="block text-xs font-medium text-slate-700">College Year</span>
            <div className="mt-1.5 grid grid-cols-4 gap-2">
              {[1, 2, 3, 4].map((y) => (
                <button
                  key={y}
                  type="button"
                  disabled={submitting}
                  onClick={() => setYear(y)}
                  className={`rounded-xl border py-2 font-mono text-xs font-medium transition ${
                    year === y
                      ? "border-signal/40 bg-blue-50 text-signal"
                      : "border-slate-200 bg-surface-0 text-slate-600 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  Year {y}
                </button>
              ))}
            </div>
          </div>

          {/* Handles */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="join-cf" className="block text-xs font-medium text-sky-800">
                Codeforces Handle
              </label>
              <input
                id="join-cf"
                type="text"
                disabled={submitting}
                value={cfHandle}
                onChange={(e) => setCfHandle(e.target.value)}
                placeholder="e.g. tourist"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface-0 px-3.5 py-2.5 font-mono text-xs text-slate-900 placeholder-slate-400 outline-none transition focus:border-sky-600 focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="join-lc" className="block text-xs font-medium text-teal-800">
                LeetCode Username
              </label>
              <input
                id="join-lc"
                type="text"
                disabled={submitting}
                value={lcUsername}
                onChange={(e) => setLcUsername(e.target.value)}
                placeholder="e.g. neetcoder"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface-0 px-3.5 py-2.5 font-mono text-xs text-slate-900 placeholder-slate-400 outline-none transition focus:border-teal-600 focus:bg-white"
              />
            </div>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500">
            At least one handle is required. We immediately pull public submissions. This profile
            also appears on the shared leaderboard and is saved to{" "}
            <span className="font-mono text-slate-700">
              {backend.mode === "upstash"
                ? "Upstash KV database"
                : backend.mode === "github"
                  ? `GitHub (${backend.repo})`
                  : "data/members.json"}
            </span>
            .
          </p>

          {error && (
            <div className="rounded-xl border border-rose-700/20 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
              {error}
            </div>
          )}

          {submitting && (
            <div className="flex items-center gap-2.5 rounded-xl border border-sky-700/20 bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
              <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-700" />
              <span>Syncing your live Codeforces &amp; LeetCode submissions...</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 transition hover:bg-surface-2 hover:text-slate-900 disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-signal px-5 py-2.5 text-xs font-semibold text-white shadow-signal transition hover:bg-signal-soft disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Adding &amp; Syncing...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Save profile &amp; sync</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

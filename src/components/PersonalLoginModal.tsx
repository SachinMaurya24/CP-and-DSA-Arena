"use client";

import { useEffect, useState } from "react";
import { LogIn, X } from "lucide-react";
import type { ComputedMember } from "@/lib/types";

interface PersonalLoginModalProps {
  open: boolean;
  onClose: () => void;
  onLogin: (profile: ComputedMember) => void;
}

export function PersonalLoginModal({ open, onClose, onLogin }: PersonalLoginModalProps) {
  const [cfHandle, setCfHandle] = useState("");
  const [lcUsername, setLcUsername] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCfHandle(window.localStorage.getItem("cp-personal-cf-handle") ?? "");
    setLcUsername(window.localStorage.getItem("cp-personal-lc-username") ?? "");
    setError(null);
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const cf = cfHandle.trim().toLowerCase();
    const lc = lcUsername.trim().toLowerCase();
    if (!cf && !lc) {
      setError("Enter a Codeforces handle or LeetCode username.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/personal-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cfHandle: cfHandle.trim(), lcUsername: lcUsername.trim() }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error || "Could not load that platform profile.");
        return;
      }
      window.localStorage.setItem("cp-personal-cf-handle", cfHandle.trim());
      window.localStorage.setItem("cp-personal-lc-username", lcUsername.trim());
      onLogin(payload.profile as ComputedMember);
      onClose();
    } catch {
      setError("Could not connect to the profile service. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="personal-login-title" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:rounded-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700"><LogIn className="h-4 w-4" /></span>
            <div><h2 id="personal-login-title" className="font-display text-base font-semibold">Personal login</h2><p className="mt-0.5 text-xs text-slate-500">Open your progress dashboard</p></div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Close personal login"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 px-5 py-5">
          <div><label htmlFor="personal-cf" className="block text-xs font-medium text-sky-800">Codeforces ID</label><input id="personal-cf" autoFocus value={cfHandle} onChange={(event) => setCfHandle(event.target.value)} placeholder="Your Codeforces handle" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-sky-500" /></div>
          <div><label htmlFor="personal-lc" className="block text-xs font-medium text-teal-800">LeetCode ID</label><input id="personal-lc" value={lcUsername} onChange={(event) => setLcUsername(event.target.value)} placeholder="Your LeetCode username" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-sm outline-none focus:border-teal-500" /></div>
          <p className="text-[11px] leading-5 text-slate-500">No app account or password. We load public platform stats and save your handles in this browser only. Your public leaderboard membership stays separate.</p>
          {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs leading-5 text-rose-800">{error}</p>}
          {loading && <p className="text-xs text-slate-500">Loading public platform stats…</p>}
          <div className="flex justify-end gap-2 pt-1"><button type="button" disabled={loading} onClick={onClose} className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:opacity-50">Cancel</button><button type="submit" disabled={loading} className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700 disabled:opacity-50">{loading ? "Loading…" : "Open dashboard"}</button></div>
        </form>
      </div>
    </div>
  );
}

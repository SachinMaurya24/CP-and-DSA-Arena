"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Link2, MessageSquareText, X } from "lucide-react";
import {
  DEFAULT_SITE_URL,
  formatDailyWhatsAppDigest,
  formatWeeklyWhatsAppDigest,
} from "@/lib/formatWhatsApp";
import type { LeaderboardOutput } from "@/lib/types";

interface WhatsAppDigestProps {
  data: LeaderboardOutput;
  open: boolean;
  onClose: () => void;
}

type DigestMode = "daily" | "weekly";

export function WhatsAppDigest({ data, open, onClose }: WhatsAppDigestProps) {
  const [mode, setMode] = useState<DigestMode>("daily");
  const [siteUrl, setSiteUrl] = useState(DEFAULT_SITE_URL);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (typeof window !== "undefined" && siteUrl === DEFAULT_SITE_URL) {
      const origin = window.location.origin;
      if (origin && !origin.includes("localhost") && !origin.includes("127.0.0.1")) {
        setSiteUrl(origin);
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, siteUrl]);

  const message = useMemo(() => {
    return mode === "daily"
      ? formatDailyWhatsAppDigest(data, siteUrl)
      : formatWeeklyWhatsAppDigest(data, siteUrl);
  }, [data, mode, siteUrl]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = message;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whatsapp-digest-title"
      onClick={onClose}
    >
      <div
        className="panel-obsidian relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-teal-700/20 bg-teal-50 text-teal-800">
              <MessageSquareText className="h-4 w-4" />
            </div>
            <div>
              <h2 id="whatsapp-digest-title" className="text-base font-semibold text-slate-900">
                WhatsApp Nightly Digest
              </h2>
              <p className="text-xs text-slate-500">
                Ready-to-paste formatted update for your college coding group
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-surface-2 hover:text-slate-900"
            aria-label="Close WhatsApp digest modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Controls & Preview */}
        <div className="space-y-4 overflow-y-auto px-5 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="tablist"
              aria-label="Digest mode"
              className="inline-flex rounded-lg border border-slate-200 bg-surface-2 p-0.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "daily"}
                onClick={() => {
                  setMode("daily");
                  setCopied(false);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  mode === "daily"
                    ? "bg-white text-teal-800 shadow-sm ring-1 ring-inset ring-teal-700/20"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Daily Digest
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "weekly"}
                onClick={() => {
                  setMode("weekly");
                  setCopied(false);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  mode === "weekly"
                    ? "bg-white text-amber-800 shadow-sm ring-1 ring-inset ring-amber-600/25"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Sunday Weekly Recap
              </button>
            </div>

            <div className="relative flex-1 sm:max-w-xs">
              <Link2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="url"
                value={siteUrl}
                onChange={(e) => setSiteUrl(e.target.value)}
                placeholder="https://your-leaderboard.vercel.app"
                aria-label="Leaderboard URL for WhatsApp message"
                className="w-full rounded-lg border border-slate-200 bg-surface-0 py-1.5 pl-8 pr-2.5 font-mono text-[11px] text-slate-800 placeholder-slate-400 outline-none focus:border-teal-600 focus:bg-white"
              />
            </div>
          </div>

          <pre className="max-h-80 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-slate-200/90 bg-surface-0 p-4 font-mono text-xs leading-relaxed text-slate-800">
            {message}
          </pre>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-500">
              Uses WhatsApp <code className="font-mono text-slate-700">*bold*</code> and{" "}
              <code className="font-mono text-slate-700">_italic_</code> formatting.
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition ${
                copied
                  ? "border border-teal-700/25 bg-teal-50 text-teal-800"
                  : "bg-teal-700 text-white hover:bg-teal-800"
              }`}
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy {mode === "daily" ? "Daily" : "Weekly"} Digest</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

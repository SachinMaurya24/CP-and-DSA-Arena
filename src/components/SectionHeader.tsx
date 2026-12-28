"use client";

import { useState } from "react";
import type { BackendInfo } from "@/lib/backend/storage";
import type { LeaderboardOutput } from "@/lib/types";
import { Header } from "./Header";
import { JoinModal } from "./JoinModal";

export function SectionHeader({ data, backend }: { data: LeaderboardOutput; backend: BackendInfo }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const sync = async () => {
    if (busy) return;
    setBusy(true);
    try { await fetch("/api/sync", { method: "POST" }); } finally { setBusy(false); window.location.reload(); }
  };
  return <>
    <Header istDate={data.istDate} syncStatus={data.syncStatus} backend={backend} syncing={busy} onSyncNow={sync} onOpenJoin={() => setOpen(true)} onOpenRules={() => {}} onOpenDigest={() => {}} />
    <JoinModal open={open} backend={backend} onClose={() => setOpen(false)} onSuccess={() => window.location.reload()} />
  </>;
}

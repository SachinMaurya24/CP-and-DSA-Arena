"use client";

import { useEffect, useMemo, useState } from "react";
import type { ComputedMember } from "@/lib/types";
import { LeaderboardTable } from "./LeaderboardTable";
import { MemberModal } from "./MemberModal";

interface LeaderboardClientProps {
  initialMembers: ComputedMember[];
}

export function LeaderboardClient({ initialMembers }: LeaderboardClientProps) {
  const [members, setMembers] = useState(initialMembers);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch("/api/leaderboard", { cache: "no-store" });
        if (!response.ok) return;
        const payload = await response.json();
        if (active && payload.leaderboard?.members) setMembers(payload.leaderboard.members);
      } catch {
        // Keep the current rankings if a background refresh fails.
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    const timer = window.setInterval(() => void refresh(), 5 * 60 * 1000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  const selectedMember = useMemo(
    () => members.find((member) => member.id === selectedMemberId) ?? null,
    [members, selectedMemberId]
  );

  return (
    <>
      <LeaderboardTable
        members={members}
        onSelectMember={setSelectedMemberId}
      />
      <MemberModal
        member={selectedMember}
        onClose={() => setSelectedMemberId(null)}
        onLeaderboardUpdated={(next) => {
          setMembers(next.members);
        }}
      />
    </>
  );
}

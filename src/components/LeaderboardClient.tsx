"use client";

import { useMemo, useState } from "react";
import type { ComputedMember } from "@/lib/types";
import { LeaderboardTable } from "./LeaderboardTable";
import { MemberModal } from "./MemberModal";

interface LeaderboardClientProps {
  initialMembers: ComputedMember[];
}

export function LeaderboardClient({ initialMembers }: LeaderboardClientProps) {
  const [members, setMembers] = useState(initialMembers);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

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

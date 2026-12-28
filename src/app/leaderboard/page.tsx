import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { loadLiveLeaderboard } from "@/lib/backend/syncEngine";
import { LeaderboardTable } from "@/components/LeaderboardTable";
import { SectionHeader } from "@/components/SectionHeader";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  const { leaderboard, backend } = await loadLiveLeaderboard();
  return <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
    <SectionHeader data={leaderboard} backend={backend} />
    <main className="mx-auto max-w-6xl px-5 py-9 sm:px-8 sm:py-12">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900"><ArrowLeft className="h-4 w-4" /> Overview</Link>
      <div className="mb-7 mt-6 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-semibold uppercase tracking-[.15em] text-slate-500">Rankings</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Leaderboard</h1><p className="mt-2 text-sm text-slate-600">Compare progress across platforms and time periods.</p></div>
        <span className="text-xs text-slate-500">{leaderboard.summary.totalMembers} members · {leaderboard.istDate} IST</span>
      </div>
      <LeaderboardTable members={leaderboard.members} onSelectMember={() => {}} />
    </main>
  </div>;
}

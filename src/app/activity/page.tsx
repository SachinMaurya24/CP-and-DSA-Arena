import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { loadLiveLeaderboard } from "@/lib/backend/syncEngine";
import { SectionHeader } from "@/components/SectionHeader";
import { CommunityPulseChart } from "@/components/Sparkline2D";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const { leaderboard, backend } = await loadLiveLeaderboard();
  const activity = leaderboard.members.flatMap((member) => member.recentSubmissions.map((submission) => ({ member, submission })))
    .sort((a, b) => b.submission.timestamp - a.submission.timestamp).slice(0, 60);

  return <div className="min-h-screen bg-[#f7f8fa] text-slate-900">
    <SectionHeader data={leaderboard} backend={backend} />
    <main className="mx-auto max-w-6xl px-5 py-9 sm:px-8 sm:py-12">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900"><ArrowLeft className="h-4 w-4" /> Overview</Link>
      <div className="mb-8 mt-6"><p className="text-xs font-semibold uppercase tracking-[.15em] text-slate-500">Community</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">Recent activity</h1><p className="mt-2 text-sm text-slate-600">Problems solved across the group, newest first.</p></div>
      <section className="mb-8 border-y border-slate-200 py-5">
        <div className="mb-3 flex items-end justify-between"><div><h2 className="text-sm font-semibold">Daily pace</h2><p className="mt-1 text-xs text-slate-500">Submissions over the last two weeks</p></div><span className="text-xs text-slate-500">{leaderboard.summary.totalSolvedAllTime} solved overall</span></div>
        <CommunityPulseChart members={leaderboard.members} />
      </section>
      <section>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">Latest solves</h2><span className="text-xs text-slate-500">{activity.length} submissions</span></div>
        {activity.length ? <div className="divide-y divide-slate-200 border-y border-slate-200">
          {activity.map(({ member, submission }, index) => <article key={`${member.id}-${submission.problemKey}-${submission.timestamp}-${index}`} className="grid gap-2 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
            <div className="min-w-0">
              <a href={submission.url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center gap-1.5 text-sm font-medium text-slate-900 hover:underline"><span className="truncate">{submission.title}</span><ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-slate-400" /></a>
              <p className="mt-1 text-xs text-slate-500">{member.name} <span className="mx-1 text-slate-300">·</span>{submission.platform === "codeforces" ? "Codeforces" : "LeetCode"}<span className="mx-1 text-slate-300">·</span>{submission.difficulty}</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 sm:justify-end"><span>{submission.istDate}</span><span className="font-medium text-slate-700">+{submission.xpEarned} XP</span></div>
          </article>)}
        </div> : <p className="border-y border-slate-200 py-8 text-sm text-slate-500">No recent solves yet.</p>}
      </section>
    </main>
  </div>;
}

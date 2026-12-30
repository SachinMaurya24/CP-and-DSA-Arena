import { NextResponse } from "next/server";
import { toIstDateString } from "@/lib/ist";
import { syncCodeforcesMembers } from "../../../../scripts/fetchers/codeforces";
import { syncLeetCodeMembers } from "../../../../scripts/fetchers/leetcode";
import { computeLeaderboardAndSnapshot } from "../../../../scripts/scoring";
import type { MemberInput, MemberSubmissionStore, ProblemCatalog } from "../../../../scripts/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { cfHandle?: unknown; lcUsername?: unknown };
    const cfHandle = typeof body.cfHandle === "string" ? body.cfHandle.trim() : "";
    const lcUsername = typeof body.lcUsername === "string" ? body.lcUsername.trim() : "";
    if (!cfHandle && !lcUsername) {
      return NextResponse.json({ error: "Enter a Codeforces handle or LeetCode username." }, { status: 400 });
    }

    const member: MemberInput = {
      id: "personal-profile",
      name: cfHandle || lcUsername,
      year: 1,
      cfHandle: cfHandle || null,
      lcUsername: lcUsername || null,
    };
    const submissionsStore: Record<string, MemberSubmissionStore> = {
      [member.id]: { submissions: {}, contests: {}, lastLcTotalAc: null, cfRating: null, cfMaxRating: null, cfRank: null, lcTotalSolved: null, lcEasySolved: null, lcMediumSolved: null, lcHardSolved: null },
    };
    const catalog: ProblemCatalog = {};
    const [cf, lc] = await Promise.all([
      syncCodeforcesMembers([member], submissionsStore, catalog),
      syncLeetCodeMembers([member], submissionsStore, catalog),
    ]);
    if ((cf.errors.length && cfHandle) || (lc.errors.length && lcUsername)) {
      const error = [...(cfHandle ? cf.errors : []), ...(lcUsername ? lc.errors : [])].join(" ");
      return NextResponse.json({ error: error || "Could not load that platform profile." }, { status: 422 });
    }

    const now = new Date();
    const todayIst = toIstDateString(now);
    const { leaderboard } = computeLeaderboardAndSnapshot({
      members: [member],
      submissionsStore,
      potd: {
        date: todayIst,
        beginner: { title: "Personal profile", platform: "codeforces", problemId: "personal", url: "https://codeforces.com/problemset", difficulty: "—" },
        challenge: { title: "Personal profile", platform: "leetcode", problemId: "personal", url: "https://leetcode.com/problemset/", difficulty: "—" },
      },
      dailySnapshots: [],
      contestEndTimes: cf.contestEndTimes,
      syncStatus: { lastSuccessfulSync: now.toISOString(), status: "ok", cfApiOk: cf.apiOk, lcApiOk: lc.apiOk, warnings: [...cf.warnings, ...lc.warnings], cfErrors: cf.errors, lcErrors: lc.errors },
      nowIso: now.toISOString(),
      todayIst,
    });
    const profile = leaderboard.members[0];
    if (!profile) return NextResponse.json({ error: "No profile data was returned." }, { status: 422 });
    return NextResponse.json({ profile }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load that platform profile.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

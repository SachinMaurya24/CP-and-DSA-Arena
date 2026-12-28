import { NextResponse } from "next/server";
import { z } from "zod";
import { runLeaderboardSync } from "@/lib/backend/syncEngine";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const SyncBodySchema = z
  .object({
    memberId: z.string().trim().min(1).optional(),
  })
  .optional();

export async function POST(request: Request) {
  try {
    let memberId: string | undefined;
    try {
      const raw = await request.json();
      const parsed = SyncBodySchema.safeParse(raw);
      if (parsed.success && parsed.data?.memberId) {
        memberId = parsed.data.memberId;
      }
    } catch {
      // Empty body is valid for full sync
    }

    const result = await runLeaderboardSync({
      targetMemberIds: memberId ? [memberId] : undefined,
      commitMessage: memberId
        ? `chore(data): live sync member ${memberId}`
        : "chore(data): manual live leaderboard sync",
    });

    return NextResponse.json({
      leaderboard: result.leaderboard,
      syncDurationMs: result.syncDurationMs,
      backend: result.backend,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sync failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { runLeaderboardSync } from "@/lib/backend/syncEngine";
import { PotdFileSchema } from "../../../../scripts/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = PotdFileSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid POTD format." },
        { status: 400 }
      );
    }

    const result = await runLeaderboardSync({
      overridePotd: parsed.data,
      recomputeOnly: true,
      commitMessage: `chore(potd): update POTD for ${parsed.data.date}`,
    });

    return NextResponse.json({
      leaderboard: result.leaderboard,
      backend: result.backend,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update POTD";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

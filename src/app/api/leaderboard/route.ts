import { NextResponse } from "next/server";
import { loadLiveLeaderboard } from "@/lib/backend/syncEngine";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await loadLiveLeaderboard();
    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load leaderboard";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

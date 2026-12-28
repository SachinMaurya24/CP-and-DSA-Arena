import { NextResponse } from "next/server";
import { z } from "zod";
import { readDataJson } from "@/lib/backend/storage";
import { runLeaderboardSync } from "@/lib/backend/syncEngine";
import type { MemberInput } from "../../../../../scripts/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const UpdateMemberBodySchema = z
  .object({
    name: z.string().trim().min(2).max(60).optional(),
    year: z.coerce.number().int().min(1).max(6).optional(),
    cfHandle: z
      .string()
      .trim()
      .max(60)
      .optional()
      .nullable()
      .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
    lcUsername: z
      .string()
      .trim()
      .max(60)
      .optional()
      .nullable()
      .transform((v) => (v === undefined ? undefined : v && v.length > 0 ? v : null)),
  });

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const json = await request.json();
    const parsed = UpdateMemberBodySchema.safeParse(json);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
        { status: 400 }
      );
    }

    const members = await readDataJson<MemberInput[]>("members.json", []);
    const idx = members.findIndex((m) => m.id === id);
    if (idx === -1) {
      return NextResponse.json({ error: "Member not found." }, { status: 404 });
    }

    const current = members[idx];
    const updated: MemberInput = {
      ...current,
      name: parsed.data.name ?? current.name,
      year: parsed.data.year ?? current.year,
      cfHandle: parsed.data.cfHandle !== undefined ? parsed.data.cfHandle : (current.cfHandle ?? null),
      lcUsername:
        parsed.data.lcUsername !== undefined ? parsed.data.lcUsername : (current.lcUsername ?? null),
    };

    if (!updated.cfHandle && !updated.lcUsername) {
      return NextResponse.json(
        { error: "Keep at least one handle (Codeforces or LeetCode)." },
        { status: 400 }
      );
    }

    const nextMembers = [...members];
    nextMembers[idx] = updated;

    const syncResult = await runLeaderboardSync({
      targetMemberIds: [updated.id],
      overrideMembers: nextMembers,
      commitMessage: `chore(members): update ${updated.name} (${updated.id})`,
    });

    return NextResponse.json({
      member: updated,
      leaderboard: syncResult.leaderboard,
      syncDurationMs: syncResult.syncDurationMs,
      backend: syncResult.backend,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to update member";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const members = await readDataJson<MemberInput[]>("members.json", []);
    const target = members.find((m) => m.id === id);
    if (!target) {
      return NextResponse.json({ error: "Member not found." }, { status: 404 });
    }
    if (members.length <= 1) {
      return NextResponse.json(
        { error: "Cannot remove the last remaining member on the leaderboard." },
        { status: 400 }
      );
    }

    const nextMembers = members.filter((m) => m.id !== id);
    const syncResult = await runLeaderboardSync({
      overrideMembers: nextMembers,
      recomputeOnly: true,
      commitMessage: `chore(members): remove ${target.name} (${target.id})`,
    });

    return NextResponse.json({
      removedId: id,
      leaderboard: syncResult.leaderboard,
      backend: syncResult.backend,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to remove member";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

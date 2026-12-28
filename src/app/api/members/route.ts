import { NextResponse } from "next/server";
import { z } from "zod";
import { getBackendInfo, readDataJson } from "@/lib/backend/storage";
import { runLeaderboardSync } from "@/lib/backend/syncEngine";
import type { MemberInput } from "../../../../scripts/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const AddMemberBodySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters.")
      .max(60, "Name must be 60 characters or fewer."),
    year: z.coerce.number().int().min(1).max(6).default(1),
    cfHandle: z
      .string()
      .trim()
      .max(60)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    lcUsername: z
      .string()
      .trim()
      .max(60)
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
  })
  .refine((data) => Boolean(data.cfHandle || data.lcUsername), {
    message: "Provide at least a Codeforces handle or a LeetCode username.",
    path: ["cfHandle"],
  });

function slugifyName(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return base || `member-${Date.now()}`;
}

export async function GET() {
  try {
    const members = await readDataJson<MemberInput[]>("members.json", []);
    return NextResponse.json(
      { members, backend: getBackendInfo() },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to load members";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

/**
 * Zero-verification instant member join.
 * Adds the member directly to members.json (local or GitHub) and immediately syncs
 * their Codeforces + LeetCode stats so they appear live on the leaderboard.
 */
export async function POST(request: Request) {
  try {
    const json = await request.json();
    const parsed = AddMemberBodySchema.safeParse(json);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        { error: firstIssue?.message ?? "Invalid member details." },
        { status: 400 }
      );
    }

    const { name, year, cfHandle, lcUsername } = parsed.data;
    const existingMembers = await readDataJson<MemberInput[]>("members.json", []);

    // Prevent accidental duplicate handles (case-insensitive)
    if (cfHandle) {
      const dupCf = existingMembers.find(
        (m) => m.cfHandle && m.cfHandle.toLowerCase() === cfHandle.toLowerCase()
      );
      if (dupCf) {
        return NextResponse.json(
          { error: `Codeforces handle "${cfHandle}" is already on the board under ${dupCf.name}.` },
          { status: 409 }
        );
      }
    }
    if (lcUsername) {
      const dupLc = existingMembers.find(
        (m) => m.lcUsername && m.lcUsername.toLowerCase() === lcUsername.toLowerCase()
      );
      if (dupLc) {
        return NextResponse.json(
          { error: `LeetCode username "${lcUsername}" is already on the board under ${dupLc.name}.` },
          { status: 409 }
        );
      }
    }

    // Generate unique slug ID
    const baseId = slugifyName(name);
    let candidateId = baseId;
    let suffix = 2;
    while (existingMembers.some((m) => m.id.toLowerCase() === candidateId.toLowerCase())) {
      candidateId = `${baseId}-${suffix++}`;
    }

    const newMember: MemberInput = {
      id: candidateId,
      name,
      year,
      cfHandle,
      lcUsername,
    };

    const nextMembers = [...existingMembers, newMember];

    // Live-sync only the newly joined member for speed (1–3s) while recomputing the full board
    const syncResult = await runLeaderboardSync({
      targetMemberIds: [newMember.id],
      overrideMembers: nextMembers,
      commitMessage: `feat(members): add ${newMember.name} (${newMember.id})`,
    });

    return NextResponse.json(
      {
        member: newMember,
        leaderboard: syncResult.leaderboard,
        syncDurationMs: syncResult.syncDurationMs,
        backend: syncResult.backend,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to add member";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

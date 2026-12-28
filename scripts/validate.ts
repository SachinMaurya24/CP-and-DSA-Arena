import fs from "node:fs";
import path from "node:path";
import {
  DailySnapshotsSchema,
  LeaderboardOutputSchema,
  MembersFileSchema,
  PotdFileSchema,
  ProblemCatalogSchema,
  SubmissionsFileSchema,
  type DailySnapshots,
  type LeaderboardOutput,
  type ProblemCatalog,
  type SubmissionsFile,
} from "./types";

const DATA_DIR = path.resolve(process.cwd(), "data");

export function assertValidPayload<T>(
  name: string,
  parser: { safeParse: (d: unknown) => { success: true; data: T } | { success: false; error: { issues: Array<{ path: (string | number)[]; message: string }> } } },
  data: unknown
): T {
  const result = parser.safeParse(data);
  if (!result.success) {
    const details = result.error.issues
      .slice(0, 10)
      .map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("\n");
    throw new Error(`Zod validation failed for ${name}:\n${details}`);
  }
  return result.data;
}

export function validateAllOutputs(payload: {
  problemCatalog: ProblemCatalog;
  submissions: SubmissionsFile;
  dailySnapshots: DailySnapshots;
  leaderboard: LeaderboardOutput;
}): {
  problemCatalog: ProblemCatalog;
  submissions: SubmissionsFile;
  dailySnapshots: DailySnapshots;
  leaderboard: LeaderboardOutput;
} {
  return {
    problemCatalog: assertValidPayload("problemCatalog.json", ProblemCatalogSchema, payload.problemCatalog),
    submissions: assertValidPayload("submissions.json", SubmissionsFileSchema, payload.submissions),
    dailySnapshots: assertValidPayload("dailySnapshots.json", DailySnapshotsSchema, payload.dailySnapshots),
    leaderboard: assertValidPayload("leaderboard.json", LeaderboardOutputSchema, payload.leaderboard),
  };
}

function readJson(fileName: string): unknown {
  const fullPath = path.join(DATA_DIR, fileName);
  const raw = fs.readFileSync(fullPath, "utf-8");
  return JSON.parse(raw);
}

// Allow running standalone via `npm run validate`
const isDirectRun =
  typeof process.argv[1] === "string" &&
  /[/\\]validate\.ts$/.test(process.argv[1]);

if (isDirectRun) {
  try {
    assertValidPayload("members.json", MembersFileSchema, readJson("members.json"));
    assertValidPayload("potd.json", PotdFileSchema, readJson("potd.json"));
    assertValidPayload("problemCatalog.json", ProblemCatalogSchema, readJson("problemCatalog.json"));
    assertValidPayload("submissions.json", SubmissionsFileSchema, readJson("submissions.json"));
    assertValidPayload("dailySnapshots.json", DailySnapshotsSchema, readJson("dailySnapshots.json"));
    assertValidPayload("leaderboard.json", LeaderboardOutputSchema, readJson("leaderboard.json"));
    console.log("All data/*.json files passed Zod schema validation.");
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}

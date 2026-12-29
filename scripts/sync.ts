import fs from "node:fs";
import path from "node:path";
import { toIstDateString } from "../src/lib/ist";
import {
  fetchRandomCfPotdProblem,
  syncCodeforcesMembers,
} from "./fetchers/codeforces";
import { syncLeetCodeMembers } from "./fetchers/leetcode";
import { computeLeaderboardAndSnapshot } from "./scoring";
import {
  DailySnapshotsSchema,
  MembersFileSchema,
  PotdFileSchema,
  ProblemCatalogSchema,
  SubmissionsFileSchema,
  type DailySnapshots,
  type MemberInput,
  type PotdFile,
  type ProblemCatalog,
  type SubmissionsFile,
  type SyncStatus,
} from "./types";
import { assertValidPayload, validateAllOutputs } from "./validate";

const DATA_DIR = path.resolve(process.cwd(), "data");

function readJsonOrDefault<T>(fileName: string, fallback: T): T {
  const fullPath = path.join(DATA_DIR, fileName);
  if (!fs.existsSync(fullPath)) return fallback;
  const raw = fs.readFileSync(fullPath, "utf-8").trim();
  if (!raw) return fallback;
  return JSON.parse(raw) as T;
}

function atomicWriteJson(fileName: string, data: unknown): void {
  const targetPath = path.join(DATA_DIR, fileName);
  const tempPath = path.join(DATA_DIR, `.${fileName}.tmp`);
  const content = `${JSON.stringify(data, null, 2)}\n`;
  fs.writeFileSync(tempPath, content, "utf-8");
  fs.renameSync(tempPath, targetPath);
}

function readPreviousLastSync(): string | null {
  try {
    const fullPath = path.join(DATA_DIR, "leaderboard.json");
    if (!fs.existsSync(fullPath)) return null;
    const raw = JSON.parse(fs.readFileSync(fullPath, "utf-8")) as {
      syncStatus?: { lastSuccessfulSync?: string };
    };
    return raw.syncStatus?.lastSuccessfulSync ?? null;
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  const nowDate = new Date();
  const nowIso = nowDate.toISOString();
  const todayIst = toIstDateString(nowDate);

  console.log(`[sync] Starting CP & DSA leaderboard sync at ${nowIso} (IST date: ${todayIst})`);

  // 1. Load & validate inputs
  const members: MemberInput[] = assertValidPayload(
    "members.json",
    MembersFileSchema,
    readJsonOrDefault("members.json", [])
  );
  let potd: PotdFile = assertValidPayload(
    "potd.json",
    PotdFileSchema,
    readJsonOrDefault("potd.json", {})
  );
  let potdUpdated = false;
  if (potd.date !== todayIst) {
    try {
      const randomBeginner = await fetchRandomCfPotdProblem(
        800,
        1000,
        potd.beginner.problemId
      );
      potd = {
        ...potd,
        date: todayIst,
        beginner: randomBeginner,
      };
      potdUpdated = true;
      console.log(
        `[sync] Auto-picked daily Codeforces POTD (${todayIst}): ${randomBeginner.problemId} - ${randomBeginner.title} (${randomBeginner.difficulty})`
      );
    } catch (err) {
      console.warn(
        `[sync] Failed to fetch random Codeforces POTD; keeping previous POTD: ${
          err instanceof Error ? err.message : String(err)
        }`
      );
    }
  }
  const problemCatalog: ProblemCatalog = assertValidPayload(
    "problemCatalog.json",
    ProblemCatalogSchema,
    readJsonOrDefault("problemCatalog.json", {})
  );
  const submissions: SubmissionsFile = assertValidPayload(
    "submissions.json",
    SubmissionsFileSchema,
    readJsonOrDefault("submissions.json", {})
  );
  const dailySnapshots: DailySnapshots = assertValidPayload(
    "dailySnapshots.json",
    DailySnapshotsSchema,
    readJsonOrDefault("dailySnapshots.json", [])
  );

  // Ensure every member has an initialized submission store
  for (const member of members) {
    if (!submissions[member.id]) {
      submissions[member.id] = {
        submissions: {},
        contests: {},
        lastLcTotalAc: null,
        cfRating: null,
        cfMaxRating: null,
        cfRank: null,
        lcTotalSolved: null,
        lcEasySolved: null,
        lcMediumSolved: null,
        lcHardSolved: null,
      };
    }
  }

  // 2. Fetch Codeforces & LeetCode data with rate-limit spacing
  console.log(`[sync] Syncing ${members.length} member(s) from Codeforces...`);
  const cfResult = await syncCodeforcesMembers(members, submissions, problemCatalog);
  console.log(
    `[sync] Codeforces done: apiOk=${cfResult.apiOk}, newSolves=${cfResult.newSubmissionsCount}, warnings=${cfResult.warnings.length}`
  );

  console.log(`[sync] Syncing ${members.length} member(s) from LeetCode...`);
  const lcResult = await syncLeetCodeMembers(members, submissions, problemCatalog);
  console.log(
    `[sync] LeetCode done: apiOk=${lcResult.apiOk}, newSolves=${lcResult.newSubmissionsCount}, catalogAdded=${lcResult.catalogAdditions}, warnings=${lcResult.warnings.length}`
  );

  // 3. Determine sync health status
  const warnings = [...cfResult.warnings, ...lcResult.warnings];
  const anyApiError = cfResult.errors.length > 0 || lcResult.errors.length > 0;
  let status: SyncStatus["status"] = "ok";
  if (!cfResult.apiOk && !lcResult.apiOk) {
    status = "error";
  } else if (!cfResult.apiOk || !lcResult.apiOk || anyApiError || warnings.length > 0) {
    status = "partial";
  }

  const prevLastSync = readPreviousLastSync();
  const lastSuccessfulSync = status === "error" && prevLastSync ? prevLastSync : nowIso;

  const syncStatus: SyncStatus = {
    lastSuccessfulSync,
    status,
    cfApiOk: cfResult.apiOk,
    lcApiOk: lcResult.apiOk,
    warnings,
    cfErrors: cfResult.errors,
    lcErrors: lcResult.errors,
  };

  // 4. Compute anti-exploit XP, streaks, awards, social tags & daily snapshot
  const { leaderboard, snapshot } = computeLeaderboardAndSnapshot({
    members,
    submissionsStore: submissions,
    potd,
    dailySnapshots,
    contestEndTimes: cfResult.contestEndTimes,
    syncStatus,
    nowIso,
    todayIst,
  });

  // 5. Upsert today's IST snapshot (keep one summary entry per IST date)
  const nextSnapshots = dailySnapshots.filter((s) => s.date !== todayIst);
  nextSnapshots.push(snapshot);
  nextSnapshots.sort((a, b) => a.date.localeCompare(b.date));

  // 6. Strict Zod validation gate BEFORE writing anything to disk
  const validated = validateAllOutputs({
    problemCatalog,
    submissions,
    dailySnapshots: nextSnapshots,
    leaderboard,
  });

  // 7. Atomic writes (only executed if ALL schemas pass)
  if (potdUpdated) {
    const validatedPotd = assertValidPayload("potd.json", PotdFileSchema, potd);
    atomicWriteJson("potd.json", validatedPotd);
  }
  atomicWriteJson("problemCatalog.json", validated.problemCatalog);
  atomicWriteJson("submissions.json", validated.submissions);
  atomicWriteJson("dailySnapshots.json", validated.dailySnapshots);
  atomicWriteJson("leaderboard.json", validated.leaderboard);

  console.log(
    `[sync] Success! status=${status} | Active Today: ${leaderboard.summary.activeTodayCount}/${leaderboard.summary.totalMembers} | Weekly Participation: ${leaderboard.summary.weeklyParticipationPct}% | Catalog size: ${Object.keys(validated.problemCatalog).length}`
  );
  if (warnings.length > 0) {
    console.warn(`[sync] Warnings (${warnings.length}):`);
    for (const w of warnings) console.warn(`  - ${w}`);
  }
}

main().catch((err) => {
  console.error("[sync] ABORTED — preserving previous valid JSON files.");
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});

import { toIstDateString } from "@/lib/ist";
import { syncCodeforcesMembers } from "../../../scripts/fetchers/codeforces";
import { syncLeetCodeMembers } from "../../../scripts/fetchers/leetcode";
import { computeLeaderboardAndSnapshot } from "../../../scripts/scoring";
import {
  DailySnapshotsSchema,
  MembersFileSchema,
  PotdFileSchema,
  ProblemCatalogSchema,
  SubmissionsFileSchema,
  type DailySnapshots,
  type LeaderboardOutput,
  type MemberInput,
  type PotdFile,
  type ProblemCatalog,
  type SubmissionsFile,
  type SyncStatus,
} from "../../../scripts/types";
import { assertValidPayload, validateAllOutputs } from "../../../scripts/validate";
import { getBackendInfo, readDataJson, writeDataFiles, type BackendInfo } from "./storage";

export interface SyncRunOptions {
  /** If provided, only fetch live CF/LC APIs for these member IDs (fast join/edit sync). */
  targetMemberIds?: string[];
  /** Optional updated members array to persist alongside the sync. */
  overrideMembers?: MemberInput[];
  /** Optional updated POTD config to persist alongside the sync. */
  overridePotd?: PotdFile;
  /** Skip external API calls and only recompute leaderboard from existing data. */
  recomputeOnly?: boolean;
  /** Git commit message when persisting in GitHub mode. */
  commitMessage?: string;
}

export interface SyncRunResult {
  leaderboard: LeaderboardOutput;
  members: MemberInput[];
  syncDurationMs: number;
  backend: BackendInfo;
}

function createEmptyMemberStore() {
  return {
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

export async function runLeaderboardSync(options: SyncRunOptions = {}): Promise<SyncRunResult> {
  const startedAt = Date.now();
  const nowDate = new Date();
  const nowIso = nowDate.toISOString();
  const todayIst = toIstDateString(nowDate);

  // 1. Load & validate all datasets
  // These reads are independent. Fetching them together avoids stacking backend
  // latency (especially when the configured store is GitHub or hosted Redis).
  const [storedMembers, storedPotd, rawProblemCatalog, rawSubmissions, rawDailySnapshots, prevLeaderboard] =
    await Promise.all([
      options.overrideMembers
        ? Promise.resolve(options.overrideMembers)
        : readDataJson<MemberInput[]>("members.json", []),
      options.overridePotd
        ? Promise.resolve(options.overridePotd)
        : readDataJson<PotdFile>("potd.json", {} as PotdFile),
      readDataJson<ProblemCatalog>("problemCatalog.json", {}),
      readDataJson<SubmissionsFile>("submissions.json", {}),
      readDataJson<DailySnapshots>("dailySnapshots.json", []),
      readDataJson<LeaderboardOutput | null>("leaderboard.json", null),
    ]);

  const members: MemberInput[] = assertValidPayload("members.json", MembersFileSchema, storedMembers);
  const potd: PotdFile = assertValidPayload("potd.json", PotdFileSchema, storedPotd);
  const problemCatalog: ProblemCatalog = assertValidPayload(
    "problemCatalog.json",
    ProblemCatalogSchema,
    rawProblemCatalog
  );
  const submissions: SubmissionsFile = assertValidPayload(
    "submissions.json",
    SubmissionsFileSchema,
    rawSubmissions
  );
  const dailySnapshots: DailySnapshots = assertValidPayload(
    "dailySnapshots.json",
    DailySnapshotsSchema,
    rawDailySnapshots
  );

  // Initialize submission stores for all active members
  for (const member of members) {
    if (!submissions[member.id]) {
      submissions[member.id] = createEmptyMemberStore();
    }
  }

  // 2. Fetch external stats unless recomputeOnly
  let cfApiOk = prevLeaderboard?.syncStatus.cfApiOk ?? true;
  let lcApiOk = prevLeaderboard?.syncStatus.lcApiOk ?? true;
  let warnings: string[] = [];
  let cfErrors: string[] = [];
  let lcErrors: string[] = [];
  let contestEndTimes: Record<number, number> = {};

  if (!options.recomputeOnly) {
    const membersToSync = options.targetMemberIds?.length
      ? members.filter((m) => options.targetMemberIds!.includes(m.id))
      : members;

    if (membersToSync.length > 0) {
      const [cfResult, lcResult] = await Promise.all([
        syncCodeforcesMembers(membersToSync, submissions, problemCatalog),
        syncLeetCodeMembers(membersToSync, submissions, problemCatalog),
      ]);

      cfApiOk = cfResult.apiOk;
      lcApiOk = lcResult.apiOk;
      warnings = [...cfResult.warnings, ...lcResult.warnings];
      cfErrors = cfResult.errors;
      lcErrors = lcResult.errors;
      contestEndTimes = cfResult.contestEndTimes;
    }
  }

  // 3. Build syncStatus
  const anyApiError = cfErrors.length > 0 || lcErrors.length > 0;
  let status: SyncStatus["status"] = "ok";
  if (!cfApiOk && !lcApiOk) {
    status = "error";
  } else if (!cfApiOk || !lcApiOk || anyApiError || warnings.length > 0) {
    status = "partial";
  }

  const prevLastSync = prevLeaderboard?.syncStatus.lastSuccessfulSync ?? null;
  const lastSuccessfulSync = status === "error" && prevLastSync ? prevLastSync : nowIso;

  const syncStatus: SyncStatus = {
    lastSuccessfulSync,
    status,
    cfApiOk,
    lcApiOk,
    warnings,
    cfErrors,
    lcErrors,
  };

  // 4. Compute leaderboard & daily snapshot
  const { leaderboard, snapshot } = computeLeaderboardAndSnapshot({
    members,
    submissionsStore: submissions,
    potd,
    dailySnapshots,
    contestEndTimes,
    syncStatus,
    nowIso,
    todayIst,
  });

  const nextSnapshots = dailySnapshots.filter((s) => s.date !== todayIst);
  nextSnapshots.push(snapshot);
  nextSnapshots.sort((a, b) => a.date.localeCompare(b.date));

  // 5. Strict Zod validation gate before persistence
  const validated = validateAllOutputs({
    problemCatalog,
    submissions,
    dailySnapshots: nextSnapshots,
    leaderboard,
  });

  // 6. Persist atomically (local FS or single GitHub commit)
  const filesToWrite: Record<string, unknown> = {
    "problemCatalog.json": validated.problemCatalog,
    "submissions.json": validated.submissions,
    "dailySnapshots.json": validated.dailySnapshots,
    "leaderboard.json": validated.leaderboard,
  };

  if (options.overrideMembers) {
    filesToWrite["members.json"] = members;
  }
  if (options.overridePotd) {
    filesToWrite["potd.json"] = potd;
  }

  const backend = await writeDataFiles(
    filesToWrite,
    options.commitMessage ?? `chore(data): sync leaderboard (${todayIst} IST)`
  );

  return {
    leaderboard: validated.leaderboard,
    members,
    syncDurationMs: Date.now() - startedAt,
    backend,
  };
}

export async function loadLiveLeaderboard(): Promise<{
  leaderboard: LeaderboardOutput;
  backend: BackendInfo;
}> {
  const [storedLeaderboard, rawMembers, rawPotd, rawSubmissions, rawSnapshots] = await Promise.all([
    readDataJson<LeaderboardOutput | null>("leaderboard.json", null),
    readDataJson<MemberInput[]>("members.json", []),
    readDataJson<PotdFile>("potd.json", {} as PotdFile),
    readDataJson<SubmissionsFile>("submissions.json", {}),
    readDataJson<DailySnapshots>("dailySnapshots.json", []),
  ]);
  if (!storedLeaderboard) {
    throw new Error("data/leaderboard.json not found. Run `npm run sync` first.");
  }

  // The persisted leaderboard is a sync snapshot. Its rolling day/week windows
  // become stale at midnight even when no submissions have changed, so rebuild
  // the response from canonical data for the current IST date on every read.
  const members = assertValidPayload("members.json", MembersFileSchema, rawMembers);
  const potd = assertValidPayload("potd.json", PotdFileSchema, rawPotd);
  const submissions = assertValidPayload("submissions.json", SubmissionsFileSchema, rawSubmissions);
  const dailySnapshots = assertValidPayload("dailySnapshots.json", DailySnapshotsSchema, rawSnapshots);
  const now = new Date();
  const { leaderboard } = computeLeaderboardAndSnapshot({
    members,
    submissionsStore: submissions,
    potd,
    dailySnapshots,
    contestEndTimes: {},
    syncStatus: storedLeaderboard.syncStatus,
    nowIso: now.toISOString(),
    todayIst: toIstDateString(now),
  });
  return {
    leaderboard,
    backend: getBackendInfo(),
  };
}

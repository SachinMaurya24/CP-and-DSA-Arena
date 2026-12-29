import { toIstDateString } from "../../src/lib/ist";
import type {
  MemberInput,
  MemberSubmissionStore,
  PotdProblem,
  ProblemCatalog,
  StoredContest,
  StoredSubmission,
} from "../types";

const CF_API_BASE = "https://codeforces.com/api";
const RATE_LIMIT_MS = 600;
const RETRY_DELAY_MS = 2000;
const SUBMISSIONS_PAGE_SIZE = 1000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface CfApiResponse<T> {
  status: "OK" | "FAILED";
  comment?: string;
  result?: T;
}

interface CfUserInfo {
  handle: string;
  rating?: number;
  maxRating?: number;
  rank?: string;
}

interface CfProblem {
  contestId?: number;
  index: string;
  name: string;
  rating?: number;
}

interface CfSubmission {
  id: number;
  contestId?: number;
  creationTimeSeconds: number;
  problem: CfProblem;
  author?: {
    participantType?: string;
  };
  verdict?: string;
}

interface CfRatingChange {
  contestId: number;
  contestName: string;
  handle: string;
  rank: number;
  ratingUpdateTimeSeconds: number;
  oldRating: number;
  newRating: number;
}

interface CfContest {
  id: number;
  name: string;
  phase: string;
  startTimeSeconds?: number;
  durationSeconds: number;
}

async function fetchCfJson<T>(url: string, retried = false): Promise<T> {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "college-cp-leaderboard-sync/1.0",
      Accept: "application/json",
    },
  });

  if ((res.status === 429 || res.status === 503) && !retried) {
    await sleep(RETRY_DELAY_MS);
    return fetchCfJson<T>(url, true);
  }

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }

  const data = (await res.json()) as CfApiResponse<T>;
  if (data.status !== "OK" || data.result === undefined) {
    throw new Error(data.comment || "Codeforces API returned FAILED status");
  }
  return data.result;
}

function buildCfProblemUrl(contestId: number | undefined, index: string): string {
  if (!contestId) return "https://codeforces.com/problemset";
  if (contestId >= 100000) {
    return `https://codeforces.com/gym/${contestId}/problem/${index}`;
  }
  return `https://codeforces.com/problemset/problem/${contestId}/${index}`;
}

export interface CfSyncResult {
  apiOk: boolean;
  warnings: string[];
  errors: string[];
  contestEndTimes: Record<number, number>;
  newSubmissionsCount: number;
}

export async function syncCodeforcesMembers(
  members: MemberInput[],
  submissionsStore: Record<string, MemberSubmissionStore>,
  problemCatalog: ProblemCatalog
): Promise<CfSyncResult> {
  const warnings: string[] = [];
  const errors: string[] = [];
  const contestEndTimes: Record<number, number> = {};
  let newSubmissionsCount = 0;

  const cfMembers = members.filter((m) => m.cfHandle && m.cfHandle.trim().length > 0);
  if (cfMembers.length === 0) {
    return { apiOk: true, warnings, errors, contestEndTimes, newSubmissionsCount };
  }

  let anySuccess = false;
  let hadFailure = false;

  // 1. Batched user.info call
  try {
    const handlesParam = cfMembers.map((m) => encodeURIComponent(m.cfHandle!.trim())).join(";");
    const users = await fetchCfJson<CfUserInfo[]>(`${CF_API_BASE}/user.info?handles=${handlesParam}`);
    anySuccess = true;
    const byLower = new Map(users.map((u) => [u.handle.toLowerCase(), u]));
    for (const member of cfMembers) {
      const info = byLower.get(member.cfHandle!.trim().toLowerCase());
      if (!info) continue;
      const store = submissionsStore[member.id];
      store.cfRating = info.rating ?? store.cfRating ?? null;
      store.cfMaxRating = info.maxRating ?? store.cfMaxRating ?? null;
      store.cfRank = info.rank ?? store.cfRank ?? null;
    }
  } catch (err) {
    hadFailure = true;
    const msg = `CF user.info batch failed: ${err instanceof Error ? err.message : String(err)}`;
    errors.push(msg);
    warnings.push(msg);
  }

  await sleep(RATE_LIMIT_MS);

  // 2. Contest list for upsolve 48h window detection (non-fatal)
  try {
    const contests = await fetchCfJson<CfContest[]>(`${CF_API_BASE}/contest.list?gym=false`);
    for (const c of contests) {
      if (typeof c.startTimeSeconds === "number" && typeof c.durationSeconds === "number") {
        contestEndTimes[c.id] = c.startTimeSeconds + c.durationSeconds;
      }
    }
  } catch (err) {
    warnings.push(
      `CF contest.list unavailable (upsolve detection skipped): ${
        err instanceof Error ? err.message : String(err)
      }`
    );
  }

  // 3. Per-user submissions & contest rating history
  for (const member of cfMembers) {
    const handle = member.cfHandle!.trim();
    const store = submissionsStore[member.id];

    // 3a. user.status (paginate through ALL historical submissions)
    try {
      let from = 1;
      const subs: CfSubmission[] = [];
      while (true) {
        await sleep(RATE_LIMIT_MS);
        const page = await fetchCfJson<CfSubmission[]>(
          `${CF_API_BASE}/user.status?handle=${encodeURIComponent(handle)}&from=${from}&count=${SUBMISSIONS_PAGE_SIZE}`
        );
        anySuccess = true;
        if (page.length === 0) break;
        subs.push(...page);
        if (page.length < SUBMISSIONS_PAGE_SIZE) break;
        from += page.length;
      }

      for (const sub of subs) {
        if (sub.verdict !== "OK") continue;
        const contestId = sub.problem.contestId ?? sub.contestId;
        if (!contestId || !sub.problem.index) continue;

        const problemId = `${contestId}${sub.problem.index}`;
        const problemKey = `codeforces:${problemId}`;
        const timestampMs = sub.creationTimeSeconds * 1000;
        const rating = typeof sub.problem.rating === "number" ? sub.problem.rating : null;
        const difficulty = rating !== null ? String(rating) : "Unrated";
        const url = buildCfProblemUrl(contestId, sub.problem.index);

        // Cache problem metadata permanently (update rating if previously null)
        const existingCatalog = problemCatalog[problemKey];
        if (!existingCatalog || (existingCatalog.rating === null && rating !== null)) {
          problemCatalog[problemKey] = {
            platform: "codeforces",
            problemId,
            title: sub.problem.name,
            url,
            rating,
            difficulty,
          };
        }

        const participantType = sub.author?.participantType ?? null;
        const prev = store.submissions[problemKey];

        // Deduplicate: keep earliest accepted timestamp ever
        if (!prev) {
          const entry: StoredSubmission = {
            platform: "codeforces",
            problemId,
            title: sub.problem.name,
            url,
            rating,
            difficulty,
            timestamp: timestampMs,
            istDate: toIstDateString(timestampMs),
            participantType,
            contestId,
          };
          store.submissions[problemKey] = entry;
          newSubmissionsCount++;
        } else if (timestampMs < prev.timestamp) {
          store.submissions[problemKey] = {
            ...prev,
            rating: prev.rating ?? rating,
            difficulty: prev.rating !== null ? prev.difficulty : difficulty,
            timestamp: timestampMs,
            istDate: toIstDateString(timestampMs),
            participantType: participantType ?? prev.participantType ?? null,
            contestId: contestId ?? prev.contestId ?? null,
          };
        } else if (prev.rating === null && rating !== null) {
          prev.rating = rating;
          prev.difficulty = String(rating);
        }

        // Also record live contest participation from CONTESTANT submissions
        if (participantType === "CONTESTANT" && contestId < 100000) {
          const cKey = String(contestId);
          if (!store.contests[cKey]) {
            const contestEntry: StoredContest = {
              contestId,
              contestName: `Codeforces Contest #${contestId}`,
              timestamp: timestampMs,
              istDate: toIstDateString(timestampMs),
              source: "submission",
            };
            store.contests[cKey] = contestEntry;
          }
        }
      }
    } catch (err) {
      hadFailure = true;
      const msg = `CF submissions failed for ${member.name} (${handle}): ${
        err instanceof Error ? err.message : String(err)
      }`;
      errors.push(msg);
      warnings.push(msg);
    }

    // 3b. user.rating (rated contest history for guaranteed contest participation tracking)
    await sleep(RATE_LIMIT_MS);
    try {
      const ratingHistory = await fetchCfJson<CfRatingChange[]>(
        `${CF_API_BASE}/user.rating?handle=${encodeURIComponent(handle)}`
      );
      anySuccess = true;
      for (const rc of ratingHistory) {
        const cKey = String(rc.contestId);
        const timestampMs = rc.ratingUpdateTimeSeconds * 1000;
        const existing = store.contests[cKey];
        if (!existing || existing.source === "submission") {
          store.contests[cKey] = {
            contestId: rc.contestId,
            contestName: rc.contestName,
            timestamp: existing ? Math.min(existing.timestamp, timestampMs) : timestampMs,
            istDate: toIstDateString(
              existing ? Math.min(existing.timestamp, timestampMs) : timestampMs
            ),
            rank: rc.rank,
            oldRating: rc.oldRating,
            newRating: rc.newRating,
            source: "rating",
          };
        }
      }
    } catch (err) {
      // Non-fatal: new/unrated users or transient errors shouldn't wipe data
      warnings.push(
        `CF contest history failed for ${member.name} (${handle}): ${
          err instanceof Error ? err.message : String(err)
        }`
      );
    }
  }

  return {
    apiOk: anySuccess && !hadFailure ? true : anySuccess ? false : false,
    warnings,
    errors,
    contestEndTimes,
    newSubmissionsCount,
  };
}

interface CfProblemsetResult {
  problems: CfProblem[];
}

/**
 * Fetches a random Codeforces problemset problem within [minRating, maxRating]
 * (excluding gym problems and an optional previous problemId).
 */
export async function fetchRandomCfPotdProblem(
  minRating = 800,
  maxRating = 1000,
  excludeProblemId?: string
): Promise<PotdProblem> {
  const result = await fetchCfJson<CfProblemsetResult>(
    `${CF_API_BASE}/problemset.problems`
  );

  const candidates = result.problems.filter((p) => {
    if (!p.contestId || p.contestId >= 100000) return false;
    if (typeof p.rating !== "number") return false;
    if (p.rating < minRating || p.rating > maxRating) return false;
    const problemId = `${p.contestId}${p.index}`;
    if (excludeProblemId && problemId === excludeProblemId) return false;
    return true;
  });

  if (candidates.length === 0) {
    throw new Error(
      `No Codeforces problems found in rating range ${minRating}-${maxRating}`
    );
  }

  const chosen = candidates[Math.floor(Math.random() * candidates.length)];
  const problemId = `${chosen.contestId}${chosen.index}`;

  return {
    title: chosen.name,
    platform: "codeforces",
    problemId,
    url: buildCfProblemUrl(chosen.contestId, chosen.index),
    difficulty: String(chosen.rating),
  };
}

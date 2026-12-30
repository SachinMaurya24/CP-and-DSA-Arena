import { toIstDateString } from "../../src/lib/ist";
import type {
  MemberInput,
  MemberSubmissionStore,
  ProblemCatalog,
  StoredSubmission,
} from "../types";

const LC_GRAPHQL_URL = "https://leetcode.com/graphql";
const RATE_LIMIT_MS = 500;
const RETRY_DELAY_MS = 1800;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const USER_PROFILE_QUERY = `
query getUserProfile($username: String!) {
  matchedUser(username: $username) {
    username
    submitStatsGlobal {
      acSubmissionNum {
        difficulty
        count
      }
    }
  }
  # LeetCode's public GraphQL API caps recentAcSubmissionList at 20 items server-side;
  # older solves cannot be backfilled unauthenticated, but every synced solve is retained permanently.
  recentAcSubmissionList(username: $username, limit: 20) {
    id
    title
    titleSlug
    timestamp
  }
}
`;

const QUESTION_DETAIL_QUERY = `
query getQuestionDetail($titleSlug: String!) {
  question(titleSlug: $titleSlug) {
    questionFrontendId
    title
    titleSlug
    difficulty
  }
}
`;

interface LcGraphQlResponse<T> {
  data?: T;
  errors?: Array<{ message: string }>;
}

interface LcProfileData {
  matchedUser: {
    username: string;
    submitStatsGlobal: {
      acSubmissionNum: Array<{ difficulty: string; count: number }>;
    };
  } | null;
  recentAcSubmissionList: Array<{
    id: string;
    title: string;
    titleSlug: string;
    timestamp: string;
  }> | null;
}

interface LcQuestionData {
  question: {
    questionFrontendId: string;
    title: string;
    titleSlug: string;
    difficulty: string;
  } | null;
}

async function fetchLcGraphQl<T>(
  query: string,
  variables: Record<string, string>,
  retried = false
): Promise<T> {
  const res = await fetch(LC_GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Referer: "https://leetcode.com",
      "User-Agent": "Mozilla/5.0 (compatible; college-cp-leaderboard-sync/1.0)",
    },
    body: JSON.stringify({ query, variables }),
  });

  if ((res.status === 429 || res.status >= 500) && !retried) {
    await sleep(RETRY_DELAY_MS);
    return fetchLcGraphQl<T>(query, variables, true);
  }

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }

  const json = (await res.json()) as LcGraphQlResponse<T>;
  if (json.errors?.length && !json.data) {
    throw new Error(json.errors.map((e) => e.message).join("; "));
  }
  if (!json.data) {
    throw new Error("LeetCode GraphQL returned empty data");
  }
  return json.data;
}

export interface LcSyncResult {
  apiOk: boolean;
  warnings: string[];
  errors: string[];
  newSubmissionsCount: number;
  catalogAdditions: number;
}

export async function syncLeetCodeMembers(
  members: MemberInput[],
  submissionsStore: Record<string, MemberSubmissionStore>,
  problemCatalog: ProblemCatalog
): Promise<LcSyncResult> {
  const warnings: string[] = [];
  const errors: string[] = [];
  let newSubmissionsCount = 0;
  let catalogAdditions = 0;

  const lcMembers = members.filter((m) => m.lcUsername && m.lcUsername.trim().length > 0);
  if (lcMembers.length === 0) {
    return { apiOk: true, warnings, errors, newSubmissionsCount, catalogAdditions };
  }

  let anySuccess = false;
  let hadFailure = false;

  for (const member of lcMembers) {
    const username = member.lcUsername!.trim();
    const store = submissionsStore[member.id];
    const previousTotalAc = store.lastLcTotalAc ?? null;

    await sleep(RATE_LIMIT_MS);
    try {
      const data = await fetchLcGraphQl<LcProfileData>(USER_PROFILE_QUERY, { username });
      if (!data.matchedUser) {
        hadFailure = true;
        const msg = `LC user not found: ${member.name} (${username})`;
        errors.push(msg);
        warnings.push(msg);
        continue;
      }

      anySuccess = true;
      const stats = data.matchedUser.submitStatsGlobal?.acSubmissionNum ?? [];
      const findCount = (label: string) => stats.find((s) => s.difficulty === label)?.count ?? null;

      const totalAcNow = findCount("All");
      const easyAc = findCount("Easy");
      const mediumAc = findCount("Medium");
      const hardAc = findCount("Hard");

      store.lcTotalSolved = totalAcNow ?? store.lcTotalSolved ?? null;
      store.lcEasySolved = easyAc ?? store.lcEasySolved ?? null;
      store.lcMediumSolved = mediumAc ?? store.lcMediumSolved ?? null;
      store.lcHardSolved = hardAc ?? store.lcHardSolved ?? null;

      const recent = data.recentAcSubmissionList ?? [];
      let capturedNewForUser = 0;

      for (const item of recent) {
        const slug = item.titleSlug;
        if (!slug) continue;
        const problemKey = `leetcode:${slug}`;
        const url = `https://leetcode.com/problems/${slug}/`;
        const timestampMs = Number(item.timestamp) * 1000;
        if (!Number.isFinite(timestampMs) || timestampMs <= 0) continue;

        // Fetch question metadata ONCE ever and cache in problemCatalog.json
        let catalogEntry = problemCatalog[problemKey];
        if (!catalogEntry) {
          await sleep(RATE_LIMIT_MS);
          try {
            const qData = await fetchLcGraphQl<LcQuestionData>(QUESTION_DETAIL_QUERY, {
              titleSlug: slug,
            });
            const q = qData.question;
            const difficulty =
              q?.difficulty === "Easy" || q?.difficulty === "Medium" || q?.difficulty === "Hard"
                ? q.difficulty
                : "Unknown";
            catalogEntry = {
              platform: "leetcode",
              problemId: slug,
              title: q?.title || item.title || slug,
              url,
              rating: null,
              difficulty,
            };
            problemCatalog[problemKey] = catalogEntry;
            catalogAdditions++;
          } catch (err) {
            warnings.push(
              `LC metadata lookup failed for ${slug} (difficulty will be refreshed on a later sync): ${
                err instanceof Error ? err.message : String(err)
              }`
            );
            catalogEntry = {
              platform: "leetcode",
              problemId: slug,
              title: item.title || slug,
              url,
              rating: null,
              difficulty: "Unknown",
            };
          }
        }

        const prev = store.submissions[problemKey];
        if (!prev) {
          const entry: StoredSubmission = {
            platform: "leetcode",
            problemId: slug,
            title: catalogEntry.title,
            url: catalogEntry.url,
            rating: null,
            difficulty: catalogEntry.difficulty,
            timestamp: timestampMs,
            istDate: toIstDateString(timestampMs),
          };
          store.submissions[problemKey] = entry;
          capturedNewForUser++;
          newSubmissionsCount++;
        } else {
          // Refresh cached metadata even when the earliest solve timestamp is unchanged.
          // A prior metadata request may have failed and left this solve as Unknown;
          // keeping the catalog's current difficulty here also lets XP recompute correctly.
          store.submissions[problemKey] = {
            ...prev,
            title: catalogEntry.title,
            difficulty: catalogEntry.difficulty,
            timestamp: Math.min(timestampMs, prev.timestamp),
            istDate: toIstDateString(Math.min(timestampMs, prev.timestamp)),
          };
        }
      }

      // Reconciliation check: detect potential sync gaps (>20 LC solves between syncs)
      if (previousTotalAc !== null && totalAcNow !== null) {
        const totalAcDelta = totalAcNow - previousTotalAc;
        if (totalAcDelta > capturedNewForUser) {
          warnings.push(
            `Sync gap for ${member.name} (${username}): LC total AC increased by +${totalAcDelta}, but only +${capturedNewForUser} new submission(s) appeared in recentAcSubmissionList(limit=20).`
          );
        }
      }

      if (totalAcNow !== null) {
        store.lastLcTotalAc = totalAcNow;
      }
    } catch (err) {
      hadFailure = true;
      const msg = `LC sync failed for ${member.name} (${username}): ${
        err instanceof Error ? err.message : String(err)
      }`;
      errors.push(msg);
      warnings.push(msg);
    }
  }

  return {
    apiOk: anySuccess && !hadFailure,
    warnings,
    errors,
    newSubmissionsCount,
    catalogAdditions,
  };
}

import {
  addIstDays,
  diffIstDays,
  getIstMonthPrefix,
  getIstWeekStart,
  getLastNDaysIst,
} from "../src/lib/ist";
import type {
  AwardEntry,
  Awards,
  ComputedMember,
  DailySnapshot,
  DailySnapshots,
  LeaderboardOutput,
  MemberInput,
  MemberSubmissionStore,
  PotdFile,
  RecentSubmission,
  StoredSubmission,
  SyncStatus,
} from "./types";

const DAILY_BONUS_CAP = 15;
const EASY_FULL_XP_LIMIT = 5;
const CONTEST_PARTICIPATION_BONUS = 5;
const UPSOLVE_WINDOW_SECONDS = 48 * 3600;
const MIN_HEATMAP_DAYS = 84; // Minimum 12-week window for new members; extends back for all-time data

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function getBaseProblemXp(sub: StoredSubmission): number {
  if (sub.platform === "codeforces") {
    const r = sub.rating;
    if (r === null || r <= 1000) return 1;
    if (r <= 1300) return 3;
    if (r <= 1500) return 5;
    if (r <= 1800) return 8;
    return 12;
  }
  // LeetCode
  switch (sub.difficulty) {
    case "Hard":
      return 6;
    case "Medium":
      return 3;
    default:
      return 1;
  }
}

export function isEasyProblem(sub: StoredSubmission): boolean {
  if (sub.platform === "codeforces") {
    return sub.rating === null || sub.rating <= 1000;
  }
  return sub.difficulty === "Easy";
}

interface ScoredSubmission {
  problemKey: string;
  submission: StoredSubmission;
  baseXp: number;
  effectiveXp: number;
  bonusXp: number;
  xpEarned: number;
  isDiminished: boolean;
  isPotd: boolean;
  isUpsolve: boolean;
}

export interface ComputeLeaderboardInput {
  members: MemberInput[];
  submissionsStore: Record<string, MemberSubmissionStore>;
  potd: PotdFile;
  dailySnapshots: DailySnapshots;
  contestEndTimes: Record<number, number>;
  syncStatus: SyncStatus;
  nowIso: string;
  todayIst: string;
}

export function computeLeaderboardAndSnapshot(input: ComputeLeaderboardInput): {
  leaderboard: LeaderboardOutput;
  snapshot: DailySnapshot;
} {
  const {
    members,
    submissionsStore,
    potd,
    dailySnapshots,
    contestEndTimes,
    syncStatus,
    nowIso,
    todayIst,
  } = input;

  const weekStart = getIstWeekStart(todayIst);
  const prevWeekStart = addIstDays(weekStart, -7);
  const prevWeekEnd = addIstDays(weekStart, -1);
  const monthPrefix = getIstMonthPrefix(todayIst);
  const minHeatmapStart = addIstDays(todayIst, -(MIN_HEATMAP_DAYS - 1));

  const beginnerPotdKey = `${potd.beginner.platform}:${potd.beginner.problemId}`;
  const challengePotdKey = `${potd.challenge.platform}:${potd.challenge.problemId}`;

  // Global map of problemKey -> members who solved it (for social tags)
  const globalSolvers = new Map<string, Array<{ id: string; name: string }>>();
  for (const member of members) {
    const store = submissionsStore[member.id];
    if (!store) continue;
    for (const problemKey of Object.keys(store.submissions)) {
      const list = globalSolvers.get(problemKey) ?? [];
      list.push({ id: member.id, name: member.name });
      globalSolvers.set(problemKey, list);
    }
  }

  // POTD solvers (strictly on potd.date in IST, OR if someone already cracked it on potd.date)
  const beginnerSolvedBy: string[] = [];
  const beginnerSolvedByIds: string[] = [];
  const challengeSolvedBy: string[] = [];
  const challengeSolvedByIds: string[] = [];

  for (const member of members) {
    const store = submissionsStore[member.id];
    if (!store) continue;
    const begSub = store.submissions[beginnerPotdKey];
    if (begSub && begSub.istDate === potd.date) {
      beginnerSolvedBy.push(member.name);
      beginnerSolvedByIds.push(member.id);
    }
    const chalSub = store.submissions[challengePotdKey];
    if (chalSub && chalSub.istDate === potd.date) {
      challengeSolvedBy.push(member.name);
      challengeSolvedByIds.push(member.id);
    }
  }

  // Previous personal best weekly XP from historical daily snapshots
  const prevBestByMember = new Map<string, number>();
  for (const snap of dailySnapshots) {
    for (const [mId, wXp] of Object.entries(snap.memberWeeklyXp)) {
      const curr = prevBestByMember.get(mId) ?? 0;
      if (wXp > curr) prevBestByMember.set(mId, wXp);
    }
  }

  const computedMembers: ComputedMember[] = [];
  const activeTodayNames: string[] = [];
  const hadActivityInPrev7Days = new Map<string, boolean>();
  const weeklyXpByMember = new Map<string, number>();

  for (const member of members) {
    const store: MemberSubmissionStore = submissionsStore[member.id] ?? {
      submissions: {},
      contests: {},
    };

    const allSubmissions = Object.entries(store.submissions).map(([problemKey, submission]) => ({
      problemKey,
      submission,
    }));

    // Sort chronologically for deterministic daily diminishing returns & bonus cap
    allSubmissions.sort((a, b) => {
      if (a.submission.timestamp !== b.submission.timestamp) {
        return a.submission.timestamp - b.submission.timestamp;
      }
      return a.problemKey.localeCompare(b.problemKey);
    });

    // Group unique submissions & unique contests by IST date
    const subsByDate = new Map<string, Array<{ problemKey: string; submission: StoredSubmission }>>();
    for (const item of allSubmissions) {
      const list = subsByDate.get(item.submission.istDate) ?? [];
      list.push(item);
      subsByDate.set(item.submission.istDate, list);
    }

    const contestsByDate = new Map<string, number>();
    const contestDates = new Set<string>();
    for (const contest of Object.values(store.contests)) {
      contestDates.add(contest.istDate);
      contestsByDate.set(contest.istDate, (contestsByDate.get(contest.istDate) ?? 0) + 1);
    }

    const allDates = Array.from(new Set([...subsByDate.keys(), ...contestDates])).sort();

    // Scoring accumulators
    let xpToday = 0;
    let xpWeek = 0;
    let xpPrevWeek = 0;
    let xpMonth = 0;
    let xpAllTime = 0;

    let cfToday = 0;
    let cfWeek = 0;
    let cfMonth = 0;
    let cfAllTime = 0;

    let lcToday = 0;
    let lcWeek = 0;
    let lcMonth = 0;
    let lcAllTime = 0;

    let bonusToday = 0;
    let rawBonusToday = 0;
    let bonusCappedToday = false;
    let diminishingReducedToday = false;

    let solvedToday = 0;
    let solvedWeek = 0;
    let solvedPrevWeek = 0;
    let solvedMonth = 0;
    // LeetCode's public recent submission feed only returns the latest 20 solves.
    // Use its profile totals for lifetime counts so older solves still contribute
    // to the overall problem count. Date based metrics below still require a
    // submission timestamp and therefore use the retained submission history.
    let solvedAllTime = allSubmissions.length;

    let solvedCfToday = 0;
    let solvedCfWeek = 0;
    let solvedCfMonth = 0;
    let solvedCfAllTime = 0;

    let solvedLcToday = 0;
    let solvedLcWeek = 0;
    let solvedLcMonth = 0;
    let solvedLcAllTime = 0;

    const difficultyBreakdown = {
      cf: { le1000: 0, r1100_1300: 0, r1400_1500: 0, r1600_1800: 0, r1900Plus: 0 },
      lc: { easy: 0, medium: 0, hard: 0 },
    };

    const historicalWeekXp = new Map<string, number>();
    const heatmapCounts = new Map<string, { count: number; xp: number }>();
    const activeSubmissionDates = new Set<string>();
    const activeDaysThisWeekSet = new Set<string>();
    let activeInPrevWeek = false;

    const scoredSubmissions: ScoredSubmission[] = [];

    for (const date of allDates) {
      const daySubs = subsByDate.get(date) ?? [];
      const dayContestCount = contestsByDate.get(date) ?? 0;
      let easyCountOnDay = 0;
      let bonusPoolRemaining = DAILY_BONUS_CAP;

      const isToday = date === todayIst;
      const isThisWeek = date >= weekStart && date <= todayIst;
      const isPrevWeek = date >= prevWeekStart && date <= prevWeekEnd;
      const isThisMonth = getIstMonthPrefix(date) === monthPrefix && date <= todayIst;
      const weekKey = getIstWeekStart(date);

      for (const { problemKey, submission } of daySubs) {
        activeSubmissionDates.add(date);
        if (isThisWeek) activeDaysThisWeekSet.add(date);
        if (isPrevWeek) activeInPrevWeek = true;

        const baseXp = getBaseProblemXp(submission);
        const isEasy = isEasyProblem(submission);
        let effectiveXp = baseXp;
        let isDiminished = false;

        if (isEasy) {
          easyCountOnDay++;
          if (easyCountOnDay > EASY_FULL_XP_LIMIT) {
            effectiveXp = round1(baseXp * 0.5);
            isDiminished = true;
            if (isToday) diminishingReducedToday = true;
          }
        }

        // Difficulty breakdown
        if (submission.platform === "codeforces") {
          solvedCfAllTime++;
          if (isToday) solvedCfToday++;
          if (isThisWeek) solvedCfWeek++;
          if (isThisMonth) solvedCfMonth++;

          const r = submission.rating;
          if (r === null || r <= 1000) difficultyBreakdown.cf.le1000++;
          else if (r <= 1300) difficultyBreakdown.cf.r1100_1300++;
          else if (r <= 1500) difficultyBreakdown.cf.r1400_1500++;
          else if (r <= 1800) difficultyBreakdown.cf.r1600_1800++;
          else difficultyBreakdown.cf.r1900Plus++;
        } else {
          solvedLcAllTime++;
          if (isToday) solvedLcToday++;
          if (isThisWeek) solvedLcWeek++;
          if (isThisMonth) solvedLcMonth++;

          if (submission.difficulty === "Hard") difficultyBreakdown.lc.hard++;
          else if (submission.difficulty === "Medium") difficultyBreakdown.lc.medium++;
          else difficultyBreakdown.lc.easy++;
        }

        // Bonus XP (POTD + Upsolve) — strictly subject to daily bonus cap
        let rawSubBonus = 0;
        let isPotd = false;
        let isUpsolve = false;

        if (
          date === potd.date &&
          (problemKey === beginnerPotdKey || problemKey === challengePotdKey)
        ) {
          rawSubBonus += baseXp; // +1x bonus = 2x total
          isPotd = true;
        }

        if (
          submission.platform === "codeforces" &&
          submission.participantType === "PRACTICE" &&
          submission.contestId != null
        ) {
          const endSec = contestEndTimes[submission.contestId];
          const subSec = Math.floor(submission.timestamp / 1000);
          if (
            typeof endSec === "number" &&
            subSec >= endSec &&
            subSec <= endSec + UPSOLVE_WINDOW_SECONDS
          ) {
            rawSubBonus += round1(baseXp * 0.5); // +0.5x bonus = 1.5x total
            isUpsolve = true;
          }
        }

        const appliedBonus = round1(Math.min(rawSubBonus, bonusPoolRemaining));
        bonusPoolRemaining = round1(Math.max(0, bonusPoolRemaining - appliedBonus));

        if (isToday) {
          rawBonusToday = round1(rawBonusToday + rawSubBonus);
          bonusToday = round1(bonusToday + appliedBonus);
          if (appliedBonus < rawSubBonus) bonusCappedToday = true;
        }

        const xpEarned = round1(effectiveXp + appliedBonus);

        // Totals
        xpAllTime = round1(xpAllTime + xpEarned);
        historicalWeekXp.set(weekKey, round1((historicalWeekXp.get(weekKey) ?? 0) + xpEarned));

        if (isToday) {
          xpToday = round1(xpToday + xpEarned);
          solvedToday++;
        }
        if (isThisWeek) {
          xpWeek = round1(xpWeek + xpEarned);
          solvedWeek++;
        }
        if (isPrevWeek) {
          xpPrevWeek = round1(xpPrevWeek + xpEarned);
          solvedPrevWeek++;
        }
        if (isThisMonth) {
          xpMonth = round1(xpMonth + xpEarned);
          solvedMonth++;
        }

        if (submission.platform === "codeforces") {
          cfAllTime = round1(cfAllTime + xpEarned);
          if (isToday) cfToday = round1(cfToday + xpEarned);
          if (isThisWeek) cfWeek = round1(cfWeek + xpEarned);
          if (isThisMonth) cfMonth = round1(cfMonth + xpEarned);
        } else {
          lcAllTime = round1(lcAllTime + xpEarned);
          if (isToday) lcToday = round1(lcToday + xpEarned);
          if (isThisWeek) lcWeek = round1(lcWeek + xpEarned);
          if (isThisMonth) lcMonth = round1(lcMonth + xpEarned);
        }

        const prevDay = heatmapCounts.get(date) ?? { count: 0, xp: 0 };
        heatmapCounts.set(date, {
          count: prevDay.count + 1,
          xp: round1(prevDay.xp + xpEarned),
        });

        scoredSubmissions.push({
          problemKey,
          submission,
          baseXp,
          effectiveXp,
          bonusXp: appliedBonus,
          xpEarned,
          isDiminished,
          isPotd,
          isUpsolve,
        });
      }

      // One-time Codeforces contest participation bonus (+5 XP each, capped inside daily bonus pool)
      if (dayContestCount > 0) {
        const rawContestBonus = dayContestCount * CONTEST_PARTICIPATION_BONUS;
        const appliedContestBonus = round1(Math.min(rawContestBonus, bonusPoolRemaining));
        bonusPoolRemaining = round1(Math.max(0, bonusPoolRemaining - appliedContestBonus));

        if (isToday) {
          rawBonusToday = round1(rawBonusToday + rawContestBonus);
          bonusToday = round1(bonusToday + appliedContestBonus);
          if (appliedContestBonus < rawContestBonus) bonusCappedToday = true;
        }

        xpAllTime = round1(xpAllTime + appliedContestBonus);
        cfAllTime = round1(cfAllTime + appliedContestBonus);
        historicalWeekXp.set(
          weekKey,
          round1((historicalWeekXp.get(weekKey) ?? 0) + appliedContestBonus)
        );

        if (isToday) {
          xpToday = round1(xpToday + appliedContestBonus);
          cfToday = round1(cfToday + appliedContestBonus);
        }
        if (isThisWeek) {
          xpWeek = round1(xpWeek + appliedContestBonus);
          cfWeek = round1(cfWeek + appliedContestBonus);
        }
        if (isPrevWeek) {
          xpPrevWeek = round1(xpPrevWeek + appliedContestBonus);
        }
        if (isThisMonth) {
          xpMonth = round1(xpMonth + appliedContestBonus);
          cfMonth = round1(cfMonth + appliedContestBonus);
        }
        const prevDay = heatmapCounts.get(date) ?? { count: 0, xp: 0 };
        heatmapCounts.set(date, {
          count: prevDay.count,
          xp: round1(prevDay.xp + appliedContestBonus),
        });
      }
    }

    if (store.lcTotalSolved !== null && store.lcTotalSolved !== undefined) {
      solvedLcAllTime = Math.max(solvedLcAllTime, store.lcTotalSolved);
      solvedAllTime = Math.max(allSubmissions.length, solvedCfAllTime + store.lcTotalSolved);
    }
    if (store.lcEasySolved !== null && store.lcEasySolved !== undefined) {
      difficultyBreakdown.lc.easy = store.lcEasySolved;
    }
    if (store.lcMediumSolved !== null && store.lcMediumSolved !== undefined) {
      difficultyBreakdown.lc.medium = store.lcMediumSolved;
    }
    if (store.lcHardSolved !== null && store.lcHardSolved !== undefined) {
      difficultyBreakdown.lc.hard = store.lcHardSolved;
    }

    // Active Day = >= 1 unique accepted submission in IST day
    const activeToday = activeSubmissionDates.has(todayIst);
    if (activeToday) activeTodayNames.push(member.name);
    hadActivityInPrev7Days.set(member.id, activeInPrevWeek);
    weeklyXpByMember.set(member.id, xpWeek);

    // Compute current streak (consecutive active IST days ending today or yesterday)
    let currentStreak = 0;
    const yesterdayIst = addIstDays(todayIst, -1);
    let cursor: string | null = activeSubmissionDates.has(todayIst)
      ? todayIst
      : activeSubmissionDates.has(yesterdayIst)
      ? yesterdayIst
      : null;

    while (cursor && activeSubmissionDates.has(cursor)) {
      currentStreak++;
      cursor = addIstDays(cursor, -1);
    }

    // Compute longest streak across all recorded unique submission dates
    const sortedActiveDates = Array.from(activeSubmissionDates).sort();
    let longestStreak = 0;
    let runningStreak = 0;
    for (let i = 0; i < sortedActiveDates.length; i++) {
      if (i > 0 && addIstDays(sortedActiveDates[i - 1], 1) === sortedActiveDates[i]) {
        runningStreak++;
      } else {
        runningStreak = 1;
      }
      if (runningStreak > longestStreak) longestStreak = runningStreak;
    }

    // Compute Personal Best Weekly XP across snapshots + historical weeks + current week
    const snapshotBest = prevBestByMember.get(member.id) ?? 0;
    let computedHistoryBest = 0;
    let pastWeekBest = 0;
    for (const [wk, val] of historicalWeekXp.entries()) {
      if (val > computedHistoryBest) computedHistoryBest = val;
      if (wk < weekStart && val > pastWeekBest) pastWeekBest = val;
    }
    const priorBest = Math.max(snapshotBest, pastWeekBest);
    const personalBestWeeklyXp = round1(Math.max(snapshotBest, computedHistoryBest, xpWeek));
    const isNewPersonalBest = xpWeek > 0 && xpWeek >= personalBestWeeklyXp && xpWeek > priorBest;

    // All-time activity heatmap calendar (minimum 12-week window for new members)
    const earliestDate = allDates.find((d) => d <= todayIst);
    const heatmapStart =
      earliestDate && earliestDate < minHeatmapStart
        ? getIstWeekStart(earliestDate)
        : minHeatmapStart;
    const heatmapDayCount = Math.max(MIN_HEATMAP_DAYS, diffIstDays(heatmapStart, todayIst) + 1);
    const activityCalendar = getLastNDaysIst(todayIst, heatmapDayCount).map((d) => {
      const entry = heatmapCounts.get(d);
      return {
        date: d,
        count: entry?.count ?? 0,
        xp: entry?.xp ?? 0,
      };
    });

    // Milestones
    const milestones: string[] = [];
    if (solvedAllTime >= 1) milestones.push("First Solve");
    if (solvedAllTime >= 25) milestones.push("25+ Synced Solves");
    if (solvedAllTime >= 50) milestones.push("50+ Synced Solves");
    if (longestStreak >= 3) milestones.push("3-Day Streak");
    if (longestStreak >= 7) milestones.push("7-Day Iron Streak");
    if (longestStreak >= 14) milestones.push("14-Day Unstoppable");
    if (Object.keys(store.contests).length >= 1) milestones.push("Contest Fighter");
    if (Object.keys(store.contests).length >= 10) milestones.push("10+ Contests");
    if (difficultyBreakdown.cf.r1400_1500 + difficultyBreakdown.cf.r1600_1800 + difficultyBreakdown.cf.r1900Plus >= 1) {
      milestones.push("1400+ CF Crusher");
    }
    if (difficultyBreakdown.lc.hard >= 1) milestones.push("LC Hard Slayer");
    if (isNewPersonalBest) milestones.push("New Weekly PB");
    if (activeDaysThisWeekSet.size >= 5) milestones.push("5+ Active Days/Wk");

    // Recent 15 submissions (most recent first) enriched with peer tags
    const recentSubmissions: RecentSubmission[] = scoredSubmissions
      .slice()
      .sort((a, b) => b.submission.timestamp - a.submission.timestamp)
      .slice(0, 15)
      .map((s) => {
        const peersSolved = (globalSolvers.get(s.problemKey) ?? [])
          .filter((p) => p.id !== member.id)
          .map((p) => p.name);
        return {
          problemKey: s.problemKey,
          platform: s.submission.platform,
          problemId: s.submission.problemId,
          title: s.submission.title,
          url: s.submission.url,
          rating: s.submission.rating,
          difficulty: s.submission.difficulty,
          timestamp: s.submission.timestamp,
          istDate: s.submission.istDate,
          baseXp: s.baseXp,
          effectiveXp: s.effectiveXp,
          bonusXp: s.bonusXp,
          xpEarned: s.xpEarned,
          isDiminished: s.isDiminished,
          isPotd: s.isPotd,
          isUpsolve: s.isUpsolve,
          peersSolved,
        };
      });

    computedMembers.push({
      id: member.id,
      name: member.name,
      year: member.year,
      cfHandle: member.cfHandle?.trim() || null,
      lcUsername: member.lcUsername?.trim() || null,
      cfRating: store.cfRating ?? null,
      cfMaxRating: store.cfMaxRating ?? null,
      cfRank: store.cfRank ?? null,
      lcTotalSolved: store.lcTotalSolved ?? null,
      lcEasySolved: store.lcEasySolved ?? null,
      lcMediumSolved: store.lcMediumSolved ?? null,
      lcHardSolved: store.lcHardSolved ?? null,
      xp: {
        today: xpToday,
        week: xpWeek,
        prevWeek: xpPrevWeek,
        month: xpMonth,
        allTime: xpAllTime,
        cfToday,
        cfWeek,
        cfMonth,
        cfAllTime,
        lcToday,
        lcWeek,
        lcMonth,
        lcAllTime,
        bonusToday,
        rawBonusToday,
        bonusCappedToday,
        diminishingReducedToday,
      },
      solved: {
        today: solvedToday,
        week: solvedWeek,
        prevWeek: solvedPrevWeek,
        month: solvedMonth,
        allTime: solvedAllTime,
        cfToday: solvedCfToday,
        cfWeek: solvedCfWeek,
        cfMonth: solvedCfMonth,
        cfAllTime: solvedCfAllTime,
        lcToday: solvedLcToday,
        lcWeek: solvedLcWeek,
        lcMonth: solvedLcMonth,
        lcAllTime: solvedLcAllTime,
      },
      difficultyBreakdown,
      personalBestWeeklyXp,
      isNewPersonalBest,
      activeDaysThisWeek: activeDaysThisWeekSet.size,
      contestsParticipated: Object.keys(store.contests).length,
      streak: {
        current: currentStreak,
        longest: longestStreak,
        activeToday,
      },
      activityCalendar,
      milestones,
      recentSubmissions,
    });
  }

  // Sort members by Weekly XP desc, then All-Time XP desc, then name
  computedMembers.sort((a, b) => {
    if (b.xp.week !== a.xp.week) return b.xp.week - a.xp.week;
    if (b.xp.allTime !== a.xp.allTime) return b.xp.allTime - a.xp.allTime;
    return a.name.localeCompare(b.name);
  });

  // Awards computation
  const weeklyMvpMember = computedMembers.find((m) => m.xp.week > 0) ?? null;
  const weeklyMvp: AwardEntry = weeklyMvpMember
    ? {
        id: weeklyMvpMember.id,
        name: weeklyMvpMember.name,
        value: weeklyMvpMember.xp.week,
        label: `${weeklyMvpMember.xp.week} XP`,
        subtitle: `${weeklyMvpMember.solved.week} solved this week`,
      }
    : null;

  const climberCandidates = computedMembers
    .filter((m) => m.xp.week > 0 && m.xp.week - m.xp.prevWeek > 0)
    .sort((a, b) => b.xp.week - b.xp.prevWeek - (a.xp.week - a.xp.prevWeek));
  const biggestClimber: AwardEntry = climberCandidates[0]
    ? {
        id: climberCandidates[0].id,
        name: climberCandidates[0].name,
        value: round1(climberCandidates[0].xp.week - climberCandidates[0].xp.prevWeek),
        label: `+${round1(climberCandidates[0].xp.week - climberCandidates[0].xp.prevWeek)} XP`,
        subtitle: `vs ${climberCandidates[0].xp.prevWeek} XP last week`,
      }
    : null;

  const streakCandidates = computedMembers
    .filter((m) => m.streak.current > 0)
    .sort((a, b) => {
      if (b.streak.current !== a.streak.current) return b.streak.current - a.streak.current;
      return b.xp.week - a.xp.week;
    });
  const ironStreak: AwardEntry = streakCandidates[0]
    ? {
        id: streakCandidates[0].id,
        name: streakCandidates[0].name,
        value: streakCandidates[0].streak.current,
        label: `${streakCandidates[0].streak.current}d streak`,
        subtitle: `Longest: ${streakCandidates[0].streak.longest}d`,
      }
    : null;

  const pbCandidates = computedMembers
    .filter((m) => m.personalBestWeeklyXp > 0)
    .sort((a, b) => {
      if (a.isNewPersonalBest !== b.isNewPersonalBest) return a.isNewPersonalBest ? -1 : 1;
      return b.personalBestWeeklyXp - a.personalBestWeeklyXp;
    });
  const personalBest: AwardEntry = pbCandidates[0]
    ? {
        id: pbCandidates[0].id,
        name: pbCandidates[0].name,
        value: pbCandidates[0].personalBestWeeklyXp,
        label: `${pbCandidates[0].personalBestWeeklyXp} XP PB`,
        subtitle: pbCandidates[0].isNewPersonalBest
          ? "New Personal Best this week!"
          : `All-time weekly high`,
      }
    : null;

  const consistencyCandidates = computedMembers
    .filter((m) => m.activeDaysThisWeek > 0)
    .sort((a, b) => {
      if (b.activeDaysThisWeek !== a.activeDaysThisWeek) {
        return b.activeDaysThisWeek - a.activeDaysThisWeek;
      }
      return b.xp.week - a.xp.week;
    });
  const consistencyAward: AwardEntry = consistencyCandidates[0]
    ? {
        id: consistencyCandidates[0].id,
        name: consistencyCandidates[0].name,
        value: consistencyCandidates[0].activeDaysThisWeek,
        label: `${consistencyCandidates[0].activeDaysThisWeek}/7 days`,
        subtitle: `${consistencyCandidates[0].xp.week} XP earned`,
      }
    : null;

  const comebackCandidates = computedMembers
    .filter((m) => m.xp.week > 0 && !hadActivityInPrev7Days.get(m.id))
    .sort((a, b) => b.xp.week - a.xp.week);
  const comebackAward: AwardEntry = comebackCandidates[0]
    ? {
        id: comebackCandidates[0].id,
        name: comebackCandidates[0].name,
        value: comebackCandidates[0].xp.week,
        label: `${comebackCandidates[0].xp.week} XP`,
        subtitle: `Back after 0 solves last week`,
      }
    : null;

  const awards: Awards = {
    weeklyMvp,
    biggestClimber,
    ironStreak,
    personalBest,
    consistencyAward,
    comebackAward,
  };

  const activeThisWeekCount = computedMembers.filter((m) => m.activeDaysThisWeek > 0).length;
  const totalMembers = computedMembers.length;
  const weeklyParticipationPct =
    totalMembers > 0 ? Math.round((activeThisWeekCount / totalMembers) * 100) : 0;
  const totalXpToday = round1(computedMembers.reduce((acc, m) => acc + m.xp.today, 0));
  const totalXpWeek = round1(computedMembers.reduce((acc, m) => acc + m.xp.week, 0));
  const totalSolvedAllTime = computedMembers.reduce((acc, m) => acc + m.solved.allTime, 0);

  const leaderboard: LeaderboardOutput = {
    generatedAt: nowIso,
    istDate: todayIst,
    weekStart,
    syncStatus,
    potd: {
      ...potd,
      beginnerSolvedBy,
      challengeSolvedBy,
      beginnerSolvedByIds,
      challengeSolvedByIds,
    },
    summary: {
      totalMembers,
      activeTodayCount: activeTodayNames.length,
      activeTodayNames,
      activeThisWeekCount,
      weeklyParticipationPct,
      totalSolvedAllTime,
      totalXpToday,
      totalXpWeek,
    },
    awards,
    members: computedMembers,
  };

  const top5 = computedMembers
    .slice()
    .sort((a, b) => {
      if (b.xp.today !== a.xp.today) return b.xp.today - a.xp.today;
      return b.xp.week - a.xp.week;
    })
    .slice(0, 5)
    .map((m) => ({
      id: m.id,
      name: m.name,
      xpToday: m.xp.today,
      xpWeek: m.xp.week,
      solvedToday: m.solved.today,
    }));

  const memberWeeklyXp: Record<string, number> = {};
  for (const [id, xp] of weeklyXpByMember.entries()) {
    memberWeeklyXp[id] = xp;
  }

  const snapshot: DailySnapshot = {
    date: todayIst,
    activeMembers: activeTodayNames.length,
    totalMembers,
    totalGroupXp: totalXpWeek,
    weeklyParticipationPct,
    top5,
    memberWeeklyXp,
  };

  return { leaderboard, snapshot };
}

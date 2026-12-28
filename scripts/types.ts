import { z } from "zod";

const DateStrSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");
const IsoTimestampSchema = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), "Expected valid ISO timestamp");
const FiniteNonNegNumber = z.number().finite().nonnegative();
const FiniteNumber = z.number().finite();

export const PlatformSchema = z.enum(["codeforces", "leetcode"]);
export type Platform = z.infer<typeof PlatformSchema>;

// ─── Input Schemas ───────────────────────────────────────────────────────────

export const MemberInputSchema = z.object({
  id: z.string().min(1).regex(/^[a-z0-9-]+$/i, "Member id should be slug-friendly"),
  name: z.string().min(1),
  year: z.number().int().min(1).max(6),
  cfHandle: z.string().nullable().optional(),
  lcUsername: z.string().nullable().optional(),
  note: z.string().optional(),
});
export type MemberInput = z.infer<typeof MemberInputSchema>;

export const MembersFileSchema = z.array(MemberInputSchema).min(1, "members.json must not be empty");

export const PotdProblemSchema = z.object({
  title: z.string().min(1),
  platform: PlatformSchema,
  problemId: z.string().min(1),
  url: z.string().url(),
  difficulty: z.string().min(1),
});
export type PotdProblem = z.infer<typeof PotdProblemSchema>;

export const PotdFileSchema = z.object({
  date: DateStrSchema,
  beginner: PotdProblemSchema,
  challenge: PotdProblemSchema,
});
export type PotdFile = z.infer<typeof PotdFileSchema>;

// ─── Persistent Cache & History Schemas ──────────────────────────────────────

export const ProblemCatalogEntrySchema = z.object({
  platform: PlatformSchema,
  problemId: z.string().min(1),
  title: z.string().min(1),
  url: z.string().url(),
  rating: z.number().finite().nullable(),
  difficulty: z.string().min(1),
});
export type ProblemCatalogEntry = z.infer<typeof ProblemCatalogEntrySchema>;

export const ProblemCatalogSchema = z.record(z.string(), ProblemCatalogEntrySchema);
export type ProblemCatalog = z.infer<typeof ProblemCatalogSchema>;

export const StoredSubmissionSchema = z.object({
  platform: PlatformSchema,
  problemId: z.string().min(1),
  title: z.string().min(1),
  url: z.string().url(),
  rating: z.number().finite().nullable(),
  difficulty: z.string().min(1),
  timestamp: z.number().int().positive(),
  istDate: DateStrSchema,
  participantType: z.string().nullable().optional(),
  contestId: z.number().int().nullable().optional(),
});
export type StoredSubmission = z.infer<typeof StoredSubmissionSchema>;

export const StoredContestSchema = z.object({
  contestId: z.number().int().positive(),
  contestName: z.string().min(1),
  timestamp: z.number().int().positive(),
  istDate: DateStrSchema,
  rank: z.number().int().nullable().optional(),
  oldRating: z.number().finite().nullable().optional(),
  newRating: z.number().finite().nullable().optional(),
  source: z.enum(["rating", "submission"]),
});
export type StoredContest = z.infer<typeof StoredContestSchema>;

export const MemberSubmissionStoreSchema = z.object({
  submissions: z.record(z.string(), StoredSubmissionSchema),
  contests: z.record(z.string(), StoredContestSchema),
  lastLcTotalAc: z.number().int().nonnegative().nullable().optional(),
  cfRating: z.number().finite().nullable().optional(),
  cfMaxRating: z.number().finite().nullable().optional(),
  cfRank: z.string().nullable().optional(),
  lcTotalSolved: z.number().int().nonnegative().nullable().optional(),
  lcEasySolved: z.number().int().nonnegative().nullable().optional(),
  lcMediumSolved: z.number().int().nonnegative().nullable().optional(),
  lcHardSolved: z.number().int().nonnegative().nullable().optional(),
});
export type MemberSubmissionStore = z.infer<typeof MemberSubmissionStoreSchema>;

export const SubmissionsFileSchema = z.record(z.string(), MemberSubmissionStoreSchema);
export type SubmissionsFile = z.infer<typeof SubmissionsFileSchema>;

export const DailySnapshotTopEntrySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  xpToday: FiniteNonNegNumber,
  xpWeek: FiniteNonNegNumber,
  solvedToday: z.number().int().nonnegative(),
});

export const DailySnapshotSchema = z.object({
  date: DateStrSchema,
  activeMembers: z.number().int().nonnegative(),
  totalMembers: z.number().int().positive(),
  totalGroupXp: FiniteNonNegNumber,
  weeklyParticipationPct: FiniteNonNegNumber.max(100),
  top5: z.array(DailySnapshotTopEntrySchema),
  memberWeeklyXp: z.record(z.string(), FiniteNonNegNumber),
});
export type DailySnapshot = z.infer<typeof DailySnapshotSchema>;

export const DailySnapshotsSchema = z.array(DailySnapshotSchema);
export type DailySnapshots = z.infer<typeof DailySnapshotsSchema>;

// ─── Computed Output Schema (`data/leaderboard.json`) ────────────────────────

export const SyncStatusSchema = z.object({
  lastSuccessfulSync: IsoTimestampSchema,
  status: z.enum(["ok", "partial", "error"]),
  cfApiOk: z.boolean(),
  lcApiOk: z.boolean(),
  warnings: z.array(z.string()),
  cfErrors: z.array(z.string()),
  lcErrors: z.array(z.string()),
});
export type SyncStatus = z.infer<typeof SyncStatusSchema>;

export const EnrichedPotdSchema = PotdFileSchema.extend({
  beginnerSolvedBy: z.array(z.string()),
  challengeSolvedBy: z.array(z.string()),
  beginnerSolvedByIds: z.array(z.string()),
  challengeSolvedByIds: z.array(z.string()),
});
export type EnrichedPotd = z.infer<typeof EnrichedPotdSchema>;

export const AwardEntrySchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    value: FiniteNumber,
    label: z.string().min(1),
    subtitle: z.string().min(1),
  })
  .nullable();
export type AwardEntry = z.infer<typeof AwardEntrySchema>;

export const AwardsSchema = z.object({
  weeklyMvp: AwardEntrySchema,
  biggestClimber: AwardEntrySchema,
  ironStreak: AwardEntrySchema,
  personalBest: AwardEntrySchema,
  consistencyAward: AwardEntrySchema,
  comebackAward: AwardEntrySchema,
});
export type Awards = z.infer<typeof AwardsSchema>;

export const ActivityDaySchema = z.object({
  date: DateStrSchema,
  count: z.number().int().nonnegative(),
  xp: FiniteNonNegNumber,
});
export type ActivityDay = z.infer<typeof ActivityDaySchema>;

export const RecentSubmissionSchema = z.object({
  problemKey: z.string().min(1),
  platform: PlatformSchema,
  problemId: z.string().min(1),
  title: z.string().min(1),
  url: z.string().url(),
  rating: z.number().finite().nullable(),
  difficulty: z.string().min(1),
  timestamp: z.number().int().positive(),
  istDate: DateStrSchema,
  baseXp: FiniteNonNegNumber,
  effectiveXp: FiniteNonNegNumber,
  bonusXp: FiniteNonNegNumber,
  xpEarned: FiniteNonNegNumber,
  isDiminished: z.boolean(),
  isPotd: z.boolean(),
  isUpsolve: z.boolean(),
  peersSolved: z.array(z.string()),
});
export type RecentSubmission = z.infer<typeof RecentSubmissionSchema>;

export const MemberXpBreakdownSchema = z.object({
  today: FiniteNonNegNumber,
  week: FiniteNonNegNumber,
  prevWeek: FiniteNonNegNumber,
  month: FiniteNonNegNumber,
  allTime: FiniteNonNegNumber,
  cfToday: FiniteNonNegNumber,
  cfWeek: FiniteNonNegNumber,
  cfMonth: FiniteNonNegNumber,
  cfAllTime: FiniteNonNegNumber,
  lcToday: FiniteNonNegNumber,
  lcWeek: FiniteNonNegNumber,
  lcMonth: FiniteNonNegNumber,
  lcAllTime: FiniteNonNegNumber,
  bonusToday: FiniteNonNegNumber,
  rawBonusToday: FiniteNonNegNumber,
  bonusCappedToday: z.boolean(),
  diminishingReducedToday: z.boolean(),
});

export const MemberSolvedBreakdownSchema = z.object({
  today: z.number().int().nonnegative(),
  week: z.number().int().nonnegative(),
  prevWeek: z.number().int().nonnegative(),
  month: z.number().int().nonnegative(),
  allTime: z.number().int().nonnegative(),
  cfToday: z.number().int().nonnegative(),
  cfWeek: z.number().int().nonnegative(),
  cfMonth: z.number().int().nonnegative(),
  cfAllTime: z.number().int().nonnegative(),
  lcToday: z.number().int().nonnegative(),
  lcWeek: z.number().int().nonnegative(),
  lcMonth: z.number().int().nonnegative(),
  lcAllTime: z.number().int().nonnegative(),
});

export const DifficultyBreakdownSchema = z.object({
  cf: z.object({
    le1000: z.number().int().nonnegative(),
    r1100_1300: z.number().int().nonnegative(),
    r1400_1500: z.number().int().nonnegative(),
    r1600_1800: z.number().int().nonnegative(),
    r1900Plus: z.number().int().nonnegative(),
  }),
  lc: z.object({
    easy: z.number().int().nonnegative(),
    medium: z.number().int().nonnegative(),
    hard: z.number().int().nonnegative(),
  }),
});

export const ComputedMemberSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  year: z.number().int().min(1).max(6),
  cfHandle: z.string().nullable(),
  lcUsername: z.string().nullable(),
  cfRating: z.number().finite().nullable(),
  cfMaxRating: z.number().finite().nullable(),
  cfRank: z.string().nullable(),
  lcTotalSolved: z.number().int().nonnegative().nullable(),
  lcEasySolved: z.number().int().nonnegative().nullable(),
  lcMediumSolved: z.number().int().nonnegative().nullable(),
  lcHardSolved: z.number().int().nonnegative().nullable(),
  xp: MemberXpBreakdownSchema,
  solved: MemberSolvedBreakdownSchema,
  difficultyBreakdown: DifficultyBreakdownSchema,
  personalBestWeeklyXp: FiniteNonNegNumber,
  isNewPersonalBest: z.boolean(),
  activeDaysThisWeek: z.number().int().min(0).max(7),
  contestsParticipated: z.number().int().nonnegative(),
  streak: z.object({
    current: z.number().int().nonnegative(),
    longest: z.number().int().nonnegative(),
    activeToday: z.boolean(),
  }),
  activityCalendar: z.array(ActivityDaySchema).length(84),
  milestones: z.array(z.string()),
  recentSubmissions: z.array(RecentSubmissionSchema),
});
export type ComputedMember = z.infer<typeof ComputedMemberSchema>;

export const LeaderboardOutputSchema = z.object({
  generatedAt: IsoTimestampSchema,
  istDate: DateStrSchema,
  weekStart: DateStrSchema,
  syncStatus: SyncStatusSchema,
  potd: EnrichedPotdSchema,
  summary: z.object({
    totalMembers: z.number().int().positive(),
    activeTodayCount: z.number().int().nonnegative(),
    activeTodayNames: z.array(z.string()),
    activeThisWeekCount: z.number().int().nonnegative(),
    weeklyParticipationPct: FiniteNonNegNumber.max(100),
    totalSolvedAllTime: z.number().int().nonnegative(),
    totalXpToday: FiniteNonNegNumber,
    totalXpWeek: FiniteNonNegNumber,
  }),
  awards: AwardsSchema,
  members: z.array(ComputedMemberSchema).min(1, "leaderboard.json members must not be empty"),
});
export type LeaderboardOutput = z.infer<typeof LeaderboardOutputSchema>;

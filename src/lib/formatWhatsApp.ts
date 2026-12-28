import { formatIstDisplayDate } from "./ist";
import type { LeaderboardOutput } from "./types";

export const DEFAULT_SITE_URL = "https://your-leaderboard.vercel.app";

export function formatDailyWhatsAppDigest(
  data: LeaderboardOutput,
  siteUrl: string = DEFAULT_SITE_URL
): string {
  const dateLabel = formatIstDisplayDate(data.istDate);
  const { summary, potd, members } = data;

  const activeList =
    summary.activeTodayNames.length > 0
      ? summary.activeTodayNames.join(", ")
      : "_No solves synced yet today — who's opening the board?_";

  const top5 = members
    .slice()
    .sort((a, b) => {
      if (b.xp.today !== a.xp.today) return b.xp.today - a.xp.today;
      if (b.solved.today !== a.solved.today) return b.solved.today - a.solved.today;
      return b.xp.week - a.xp.week;
    })
    .filter((m) => m.xp.today > 0)
    .slice(0, 5);

  const top5Block =
    top5.length > 0
      ? top5
          .map(
            (m, i) =>
              `${i + 1}. ${m.name} — *${m.xp.today} XP* (${m.solved.today} solved) | 🔥 ${m.streak.current}d`
          )
          .join("\n")
      : "_No XP logged yet today._";

  const activeStreaks = members
    .filter((m) => m.streak.current > 0)
    .sort((a, b) => b.streak.current - a.streak.current)
    .slice(0, 5);

  const streakLine =
    activeStreaks.length > 0
      ? activeStreaks.map((m) => `${m.name} (${m.streak.current}d)`).join(", ")
      : "_None active right now_";

  const begSolvers =
    potd.beginnerSolvedBy.length > 0
      ? `${potd.beginnerSolvedBy.length} — ${potd.beginnerSolvedBy.join(", ")}`
      : "0";
  const chalSolvers =
    potd.challengeSolvedBy.length > 0
      ? `${potd.challengeSolvedBy.length} — ${potd.challengeSolvedBy.join(", ")}`
      : "0";

  const lines = [
    `🚀 *CP & DSA Daily Pulse — ${dateLabel}*`,
    "",
    `🔥 *Active Today (${summary.activeTodayCount}/${summary.totalMembers}):*`,
    activeList,
    "",
    "🏆 *Top 5 Today:*",
    top5Block,
    "",
    `⚡ *Active Streaks:* ${streakLine}`,
    "",
    "📌 *POTD (2x XP):*",
    `• Beginner: ${potd.beginner.title} (${potd.beginner.difficulty}) — ${potd.beginner.url} (Solved by: ${begSolvers})`,
    `• Challenge: ${potd.challenge.title} (${potd.challenge.difficulty}) — ${potd.challenge.url} (Solved by: ${chalSolvers})`,
    "",
    `🔗 Full Leaderboard: ${siteUrl.trim() || DEFAULT_SITE_URL}`,
  ];

  return lines.join("\n");
}

export function formatWeeklyWhatsAppDigest(
  data: LeaderboardOutput,
  siteUrl: string = DEFAULT_SITE_URL
): string {
  const weekLabel = formatIstDisplayDate(data.weekStart);
  const { summary, awards, members } = data;

  const top10 = members
    .slice()
    .sort((a, b) => {
      if (b.xp.week !== a.xp.week) return b.xp.week - a.xp.week;
      if (b.solved.week !== a.solved.week) return b.solved.week - a.solved.week;
      return b.xp.allTime - a.xp.allTime;
    })
    .filter((m) => m.xp.week > 0)
    .slice(0, 10);

  const top10Block =
    top10.length > 0
      ? top10
          .map(
            (m, i) =>
              `${i + 1}. ${m.name} — *${m.xp.week} XP* (${m.solved.week} solved)`
          )
          .join("\n")
      : "_No weekly XP recorded yet._";

  const mvpLine = awards.weeklyMvp
    ? `${awards.weeklyMvp.name} (${awards.weeklyMvp.label})`
    : "_Up for grabs_";
  const climberLine = awards.biggestClimber
    ? `${awards.biggestClimber.name} (${awards.biggestClimber.label} vs last week)`
    : "_No positive jump yet_";
  const consistentLine = awards.consistencyAward
    ? `${awards.consistencyAward.name} (${awards.consistencyAward.label} active)`
    : "_Up for grabs_";
  const comebackLine = awards.comebackAward
    ? `${awards.comebackAward.name} (Back with ${awards.comebackAward.label}!)`
    : "_None this week_";
  const ironStreakLine = awards.ironStreak
    ? `${awards.ironStreak.name} (${awards.ironStreak.label})`
    : "_Up for grabs_";
  const pbLine = awards.personalBest
    ? `${awards.personalBest.name} (${awards.personalBest.label})`
    : "_Up for grabs_";

  const lines = [
    `📊 *Weekly CP & DSA Recap — Week of ${weekLabel}*`,
    `👥 *Weekly Participation:* ${summary.weeklyParticipationPct}% of the group active (${summary.activeThisWeekCount}/${summary.totalMembers})!`,
    "",
    `👑 *MVP:* ${mvpLine}`,
    `📈 *Biggest Climber:* ${climberLine}`,
    `🗓️ *Most Consistent:* ${consistentLine}`,
    `⚡ *Comeback Award:* ${comebackLine}`,
    `🔥 *Iron Streak:* ${ironStreakLine}`,
    `🏅 *Personal Best:* ${pbLine}`,
    "",
    "🏆 *Top 10 This Week:*",
    top10Block,
    "",
    "_Keep grinding!_ 💪",
    `🔗 ${siteUrl.trim() || DEFAULT_SITE_URL}`,
  ];

  return lines.join("\n");
}

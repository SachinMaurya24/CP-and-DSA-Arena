import { DashboardClient } from "@/components/DashboardClient";
import { loadLiveLeaderboard } from "@/lib/backend/syncEngine";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { leaderboard, backend } = await loadLiveLeaderboard();
  return <DashboardClient initialData={leaderboard} initialBackend={backend} />;
}

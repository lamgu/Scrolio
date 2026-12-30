import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getRankOverviewForUser } from "@/lib/db";
import { LevelPageClient } from "@/components/rank/LevelPageClient";

export const dynamic = "force-dynamic";

export default async function LevelPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/level");
  }

  const overview = await getRankOverviewForUser(user.id);
  return <LevelPageClient initialOverview={overview} />;
}

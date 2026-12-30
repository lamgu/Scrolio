import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getUserProgressSnapshot } from "@/lib/db";
import { LearningMapsWorkspace } from "@/components/learning-maps/LearningMapsWorkspace";

export const dynamic = "force-dynamic";

export default async function LearningMapsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/learning-maps");
  }
  const snapshot = await getUserProgressSnapshot(user.id);

  return (
    <LearningMapsWorkspace
      activeMapId="understanding-problems"
      snapshot={snapshot}
    />
  );
}

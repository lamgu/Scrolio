import { getCurrentUser } from "@/lib/auth";
import { getDefaultDemoUser, getUserProgressSnapshot } from "@/lib/db";
import { LearningMapsWorkspace } from "@/components/learning-maps/LearningMapsWorkspace";

export const dynamic = "force-dynamic";

export default async function LearningMapsPage() {
  const user = (await getCurrentUser()) || await getDefaultDemoUser();
  const snapshot = await getUserProgressSnapshot(user?.id || "usr_maya_01");

  return (
    <LearningMapsWorkspace
      activeMapId="understanding-problems"
      snapshot={snapshot}
    />
  );
}

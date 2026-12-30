import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDefaultDemoUser, getUserProgressSnapshot } from "@/lib/db";
import { LEARNING_MAP_IDS, type LearningMapId } from "@/lib/progression";
import { LearningMapsWorkspace } from "@/components/learning-maps/LearningMapsWorkspace";

export const dynamic = "force-dynamic";

export default async function LearningMapDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  if (!(LEARNING_MAP_IDS as string[]).includes(slug)) {
    notFound();
  }

  const activeMapId = slug as LearningMapId;
  const user = (await getCurrentUser()) || await getDefaultDemoUser();
  const snapshot = await getUserProgressSnapshot(user?.id || "usr_maya_01");

  return (
    <LearningMapsWorkspace activeMapId={activeMapId} snapshot={snapshot} />
  );
}

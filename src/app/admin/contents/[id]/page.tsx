import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import {
  getContentAssessmentConfig,
  getContentById,
  getDb,
  listCategories,
} from "@/lib/db";
import { canAccessAdmin } from "@/lib/rbac";
import { AdminContentDetailClient } from "@/components/admin/AdminContentDetailClient";
import { StatusAlertPage } from "@/components/shared/StatusAlertPage";

export const dynamic = "force-dynamic";

export default async function AdminContentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const admin = await getCurrentUser();
  if (!admin) {
    redirect("/login?next=/admin");
  }
  if (!canAccessAdmin(admin.role)) {
    return <StatusAlertPage variant="403" />;
  }

  const { id } = await params;
  const item = await getContentById(id, false);
  if (!item) {
    notFound();
  }

  const assessmentConfig = await getContentAssessmentConfig(id);
  const categories = await listCategories();

  // Gather live learner engagement stats for this content
  const db = await getDb();
  const completionRow = (await db
    .prepare(
      "SELECT COUNT(*) AS cnt, COUNT(DISTINCT user_id) AS unique_users FROM challenge_history WHERE challenge_id = ?"
    )
    .get(id)) as { cnt?: number; unique_users?: number } | undefined;

  const evalRow = (await db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        AVG(CASE WHEN competency = 'understanding-problems' THEN final_score END) AS avg_up,
        AVG(CASE WHEN competency = 'analyzing-perspectives' THEN final_score END) AS avg_ap,
        AVG(CASE WHEN competency = 'speaking' THEN final_score END) AS avg_sp
       FROM assessment_results
       WHERE challenge_id = ?`
    )
    .get(id)) as Record<string, unknown> | undefined;

  const stats = {
    completedAttempts: Number(completionRow?.cnt || 0),
    uniqueLearners: Number(completionRow?.unique_users || 0),
    totalEvaluations: Number(evalRow?.total || 0),
    avgUnderstanding: Math.round(Number(evalRow?.avg_up || 0)),
    avgAnalyzing: Math.round(Number(evalRow?.avg_ap || 0)),
    avgSpeaking: Math.round(Number(evalRow?.avg_sp || 0)),
  };

  return (
    <AdminContentDetailClient
      initialItem={item}
      initialAssessmentConfig={assessmentConfig}
      categories={categories}
      stats={stats}
    />
  );
}

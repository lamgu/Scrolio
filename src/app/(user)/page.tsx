import { getCurrentUser } from "@/lib/auth";
import { listContents } from "@/lib/db";
import { DiscoverFeed } from "@/components/user/DiscoverFeed";

export const dynamic = "force-dynamic";

export default async function DiscoverPage() {
  const sessionUser = await getCurrentUser();

  // Strictly load ONLY admin-authored & admin-sorted published contents, capped at 3 initially for fast rendering
  const { items, total } = listContents({
    status: "published",
    adminAuthoredOnly: true,
    limit: 3,
    offset: 0,
  });

  return (
    <DiscoverFeed
      initialContents={items}
      initialTotal={total}
      profileAvatar={sessionUser?.avatar_url || "/images/scrolio-mascot.png"}
    />
  );
}

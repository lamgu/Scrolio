import { getCurrentUser } from "@/lib/auth";
import { UserShellServer } from "@/components/user/UserShellServer";

export const dynamic = "force-dynamic";

export default async function UserLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const sessionUser = await getCurrentUser();
  return <UserShellServer sessionUser={sessionUser}>{children}</UserShellServer>;
}

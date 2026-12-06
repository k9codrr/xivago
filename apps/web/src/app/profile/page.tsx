import { redirect } from "next/navigation";
import { getOptionalUser } from "@/lib/guards";

export const metadata = { title: "Your profile" };

/**
 * /profile is a keep-alive tab: <TabShell> in the root layout renders
 * <ProfileTab> and ignores this route's output. This page only sends
 * signed-out visitors to login.
 */
export default async function ProfilePage() {
  const user = await getOptionalUser();
  if (!user) redirect("/login?callbackUrl=/profile");
  return null;
}

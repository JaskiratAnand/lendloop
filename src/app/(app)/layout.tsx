import { auth } from "@clerk/nextjs/server";
import { AppShell } from "@/components/app-shell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // AppShell renders the page only once the profile is ready, so a redirect
  // thrown by the page alone would never reach a signed-out visitor. Pages
  // still check too, because layouts do not run again on navigation.
  await auth.protect();
  return <AppShell>{children}</AppShell>;
}

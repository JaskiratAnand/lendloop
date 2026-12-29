import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { AdminPanel } from "@/components/admin/admin-panel";

export const metadata: Metadata = { title: "Admin" };

export default async function Page() {
  await auth.protect();
  return <AdminPanel />;
}

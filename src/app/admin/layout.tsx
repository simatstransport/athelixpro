import { redirect } from "next/navigation";
import { requireUser } from "@/lib/permissions/guards";
import { AdminShell } from "@/components/layout/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  try {
    const { profile } = await requireUser();
    if (profile.role === "ATHLETE") {
      redirect("/client/dashboard");
    }
    return <AdminShell profile={profile}>{children}</AdminShell>;
  } catch {
    redirect("/login");
  }
}

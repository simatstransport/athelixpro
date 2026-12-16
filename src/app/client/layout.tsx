import { redirect } from "next/navigation";
import { requireUser } from "@/lib/permissions/guards";
import { ClientShell } from "@/components/layout/ClientShell";

export const dynamic = "force-dynamic";

export default async function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  try {
    const { profile } = await requireUser();
    if (profile.role !== "ATHLETE") {
      redirect("/admin/dashboard");
    }
    return <ClientShell profile={profile}>{children}</ClientShell>;
  } catch {
    redirect("/login");
  }
}

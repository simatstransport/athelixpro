import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LoginView } from "@/components/auth/LoginView";
import type { UserRole } from "@/types/database";

export const dynamic = "force-dynamic";

const ADMIN_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "COACH",
  "AUTHORIZED_HEALTHCARE_PROFESSIONAL",
];

export default async function HomePage() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role, is_active")
        .eq("id", user.id)
        .single();

      if (profile?.is_active !== false) {
        const role = (profile?.role as UserRole | undefined) ?? "ATHLETE";
        redirect(
          ADMIN_ROLES.includes(role) ? "/admin/dashboard" : "/client/dashboard"
        );
      }
    }
  } catch (err) {
    // Re-throw Next.js redirect errors; ignore missing env during static checks
    if (
      err &&
      typeof err === "object" &&
      "digest" in err &&
      String((err as { digest?: string }).digest).startsWith("NEXT_REDIRECT")
    ) {
      throw err;
    }
  }

  return <LoginView />;
}

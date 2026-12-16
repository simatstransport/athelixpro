"use client";

import React, { useEffect, useState } from "react";
import { Shield, Activity } from "lucide-react";
import type { Profile, UserRole } from "@/types/database";
import { Card, Select, Badge } from "@/components/shared/ui";

export default function AdminSettingsPage() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [auditLogs, setAuditLogs] = useState<
    { id: string; actor_role: string; action: string; resource_table: string; created_at: string }[]
  >([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/users");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Only SUPER_ADMIN can manage roles and audit logs.");
      return;
    }
    setProfiles(data.profiles ?? []);
    setAuditLogs(data.auditLogs ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  async function updateRole(profileId: string, role: UserRole, isActive: boolean) {
    await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId, role, is_active: isActive }),
    });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Platform Settings &amp; Role Administration
        </h1>
        <p className="text-sm text-[#90949E]">
          Super Admin role assignment and security audit logs.
        </p>
      </div>

      {error ? (
        <Card>
          <p className="text-sm text-amber-300">{error}</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <h3 className="text-base font-semibold mb-4 flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#C6FF45]" />
              User Role Management
            </h3>
            <div className="space-y-3">
              {profiles.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-[#191C22] p-3.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-white">
                      {p.full_name || p.email}
                    </p>
                    <p className="text-xs text-[#90949E]">{p.email}</p>
                  </div>
                  <div className="w-48">
                    <Select
                      value={p.role}
                      onChange={(e) =>
                        updateRole(p.id, e.target.value as UserRole, p.is_active)
                      }
                      className="py-1.5 text-xs"
                    >
                      <option value="ATHLETE">ATHLETE</option>
                      <option value="COACH">COACH</option>
                      <option value="AUTHORIZED_HEALTHCARE_PROFESSIONAL">
                        HEALTHCARE PRO
                      </option>
                      <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                    </Select>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <h3 className="text-base font-semibold mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#C6FF45]" />
              Security Audit Logs
            </h3>
            <div className="space-y-2 max-h-[500px] overflow-y-auto">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between rounded-xl bg-[#191C22] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-white">{log.action}</p>
                    <p className="text-[#90949E]">
                      {log.resource_table} &bull;{" "}
                      {new Date(log.created_at).toLocaleString("en-IN")}
                    </p>
                  </div>
                  <Badge>{log.actor_role}</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

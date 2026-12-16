import type { Profile, UserRole } from "@/types/database";

interface CachedProfileEntry {
  profile: Profile;
  expiresAt: number;
}

const PROFILE_TTL_MS = 30_000; // 30 seconds
const profileCache = new Map<string, CachedProfileEntry>();

export function getCachedProfile(userId: string): Profile | null {
  const entry = profileCache.get(userId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    profileCache.delete(userId);
    return null;
  }
  return entry.profile;
}

export function setCachedProfile(profile: Profile): void {
  profileCache.set(profile.id, {
    profile,
    expiresAt: Date.now() + PROFILE_TTL_MS,
  });
}

export function invalidateCachedProfile(userId: string): void {
  profileCache.delete(userId);
}

// Lightweight role cache for middleware
interface CachedRoleEntry {
  role: UserRole;
  isActive: boolean;
  expiresAt: number;
}

const roleCache = new Map<string, CachedRoleEntry>();

export function getCachedRole(
  userId: string
): { role: UserRole; isActive: boolean } | null {
  const entry = roleCache.get(userId);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    roleCache.delete(userId);
    return null;
  }
  return { role: entry.role, isActive: entry.isActive };
}

export function setCachedRole(
  userId: string,
  role: UserRole,
  isActive: boolean
): void {
  roleCache.set(userId, {
    role,
    isActive,
    expiresAt: Date.now() + PROFILE_TTL_MS,
  });
}

export function invalidateCachedRole(userId: string): void {
  roleCache.delete(userId);
  profileCache.delete(userId);
}

import { SkeletonCard } from "@/components/shared/ui";

export default function ClientLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-6 w-44 rounded-lg bg-[#191C22]" />
      <div className="grid grid-cols-2 gap-3">
        <SkeletonCard />
        <SkeletonCard />
      </div>
      <div className="h-48 rounded-2xl border border-[#272B32] bg-[#121419]" />
    </div>
  );
}

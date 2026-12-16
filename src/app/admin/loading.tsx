import { SkeletonCard } from "@/components/shared/ui";

export default function AdminLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-56 rounded-lg bg-[#191C22]" />
        <div className="h-4 w-80 rounded-lg bg-[#121419]" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
      <div className="h-72 rounded-2xl border border-[#272B32] bg-[#121419]" />
    </div>
  );
}

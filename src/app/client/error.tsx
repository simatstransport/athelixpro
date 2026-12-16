"use client";

import React from "react";
import { AlertCircle } from "lucide-react";
import { Card, Button } from "@/components/shared/ui";

export default function ClientError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Card className="border-red-500/30 bg-red-500/5 space-y-3">
      <div className="flex items-center gap-2 text-red-400">
        <AlertCircle className="w-5 h-5" />
        <h2 className="text-base font-semibold">Unable to load dashboard</h2>
      </div>
      <p className="text-xs text-[#90949E]">
        {error.message || "A temporary error occurred while loading your dashboard."}
      </p>
      <Button onClick={() => reset()}>Try Again</Button>
    </Card>
  );
}

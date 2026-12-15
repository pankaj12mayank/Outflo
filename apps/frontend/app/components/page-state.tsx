"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { LoadingOverlay } from "@/app/components/global-loading";

export function PageLoading({ label = "Loading..." }: { label?: string }) {
  return <LoadingOverlay label={label} />;
}

export function PageError({
  message = "Something went wrong.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 px-4 text-center">
      <AlertCircle className="w-10 h-10 text-red-400" />
      <p className="text-sm text-gray-300 max-w-md">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="gap-2" onClick={onRetry}>
          <RefreshCw className="w-4 h-4" />
          Retry
        </Button>
      )}
    </div>
  );
}

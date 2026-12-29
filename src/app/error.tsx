"use client";

import { useEffect } from "react";
import { StatusAlertPage } from "@/components/shared/StatusAlertPage";

export default function AppErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Scrolio App Error]", error);
  }, [error]);

  return <StatusAlertPage variant="500" onRetry={() => reset()} />;
}

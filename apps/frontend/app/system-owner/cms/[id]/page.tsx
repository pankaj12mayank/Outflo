"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Legacy multi-page CMS — redirect to single landing editor. */
export default function LegacyCmsEditorRedirect() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/system-owner/cms");
  }, [router]);
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <p className="font-mono text-xs uppercase tracking-wider text-slate-500">
        Redirecting to landing editor…
      </p>
    </div>
  );
}

"use client";
import { useActionState } from "react";

type Result = { ok: boolean; message: string };

/** One repo's Connect or Disconnect. When it's refused it says why, under the button; when it works the card itself changes. */
export function RepoForm({ action, className, children }: { action: (was: Result | null, form: FormData) => Promise<Result>; className?: string; children: React.ReactNode }) {
  const [result, run] = useActionState(action, null);
  return (
    <form action={run}>
      <div className={className}>{children}</div>
      {result && !result.ok && <p role="alert" className="mt-1 px-2 text-sm text-danger">{result.message}</p>}
    </form>
  );
}

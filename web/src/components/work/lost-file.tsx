"use client";
import { RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { removeProjectFile } from "@/lib/project-files";
import { ACCEPT_ATTR } from "@/lib/project-file-types";
import { checkFiles, notAdded, sendFiles } from "@/lib/work-files";
import "./cover.css";

/** For the owner only: a file of theirs never finished uploading. Pick it again and it takes the lost one's place. */
export function LostFile({ project, id }: { project: string; /** The file that was lost. */ id: number }) {
  const router = useRouter(), pick = useRef<HTMLInputElement>(null), [say, setSay] = useState(""), [busy, setBusy] = useState(false);
  const again = async (list: FileList | null) => {
    const { ok, no } = await checkFiles(list); if (!ok[0]) { if (no.length) setSay(notAdded(no)); return; }
    setBusy(true);
    const failed = await sendFiles(project, [ok[0]], setSay).catch(() => [ok[0].name]);
    if (failed.length) { setBusy(false); return setSay("It stopped again. Check your connection, then try once more."); }
    await removeProjectFile(project, id); setSay("Added"); setBusy(false); router.refresh();
  };
  return (
    <span className="lf glass-over"><input ref={pick} type="file" accept={ACCEPT_ATTR} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { const el = e.target; void again(el.files).then(() => { el.value = ""; }); }} />
      <span role="status">{say || "Your video didn't finish uploading."}</span>{!busy && say !== "Added" && <button type="button" onClick={() => pick.current?.click()}><RotateCcw aria-hidden="true" /> Add it again</button>}</span>
  );
}

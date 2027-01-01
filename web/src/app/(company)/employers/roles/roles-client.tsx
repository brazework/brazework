"use client";
import { Loader2 } from "lucide-react";
import { useState, useTransition } from "react";
import { askConfirm } from "@/components/app/confirm-dialog";
import { Button } from "@/components/ui";
import { closeRole } from "./actions";

export function CloseRoleButton({ id }: { id: string }) {
  const [pending, start] = useTransition(), [said, setSaid] = useState("");
  const go = async () => {
    if (!(await askConfirm({ title: "Close this role?", body: "You keep the signed work people already sent.", confirmLabel: "Close role" }))) return;
    start(async () => { const r = await closeRole(id); setSaid(r.ok ? "" : r.message); });
  };
  return <><Button variant="outline" onClick={go} disabled={pending}>{pending ? <Loader2 className="size-4 animate-spin" /> : null} Close role</Button>{said && <span role="alert" className="text-xs text-danger">{said}</span>}</>;
}

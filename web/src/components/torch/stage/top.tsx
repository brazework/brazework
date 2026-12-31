import { TorchMark } from "@/components/work/torch-mark";
import { cn } from "@/lib/forge";
import "../brief.css";
import "./stage.css";

// The top of a page that has more under it (2026-12-30), for someone's signing link.
export function StageTop({ top, who, title, children, foot, className }: {
  /** A way back, above everything. */ top?: React.ReactNode;
  /** Who Torch is speaking for. */ who?: React.ReactNode;
  title: React.ReactNode;
  children?: React.ReactNode;
  /** Across the foot: a progress bar, or the page's numbers. */ foot?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("ts ts-top", className)}>
      <div className="ts-top-in">
        {top}
        {who && <p className="ts-who"><TorchMark size={26} /><span>{who}</span></p>}
        <h1 className="ts-h" data-long>{title}</h1>
        {children}
      </div>
      {foot && <div className="ts-foot">{foot}</div>}
    </div>
  );
}

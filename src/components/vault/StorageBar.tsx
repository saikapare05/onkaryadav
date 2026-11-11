import { formatBytes } from "@/lib/file-types";
import { cn } from "@/lib/utils";

export function StorageBar({ used, limit, className, tone = "default" }: { used: number; limit: number; className?: string; tone?: "default" | "sidebar" }) {
  const pct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  const pctLabel = pct > 0 && pct < 0.1 ? "<0.1" : pct.toFixed(pct < 10 ? 1 : 0);
  return (
    <div className={className}>
      <div className={cn("h-2 w-full overflow-hidden rounded-full", tone === "sidebar" ? "bg-sidebar-accent" : "bg-muted")}>
        <div
          className={cn("h-full origin-left animate-fill rounded-full", pct > 90 ? "bg-destructive" : "bg-gradient-progress")}
          style={{ width: `${Math.max(pct, used > 0 ? 1.5 : 0)}%` }}
        />
      </div>
      <div className={cn("mt-2 flex justify-between text-xs", tone === "sidebar" ? "text-sidebar-muted" : "text-muted-foreground")}>
        <span>
          {formatBytes(used)} of {formatBytes(limit, 0)}
        </span>
        <span className="font-mono">{pctLabel}%</span>
      </div>
    </div>
  );
}

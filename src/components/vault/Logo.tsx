import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-brand text-primary-foreground shadow-glow dark:text-foreground",
        className,
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 7.5 12 3l8 4.5v9L12 21l-8-4.5z" />
        <path d="M12 12v4.5" />
        <circle cx="12" cy="10" r="2" />
      </svg>
    </span>
  );
}

export function Logo({ className, compact, tone = "default" }: { className?: string; compact?: boolean; tone?: "default" | "sidebar" }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className={cn("font-display text-[15px] font-bold tracking-tight", tone === "sidebar" ? "text-sidebar-foreground" : "text-foreground")}>
            Omkr_Jadhav<span className="text-brand">_007</span>
          </span>
          <span className={cn("mt-1 font-mono text-[10px] uppercase tracking-[0.18em]", tone === "sidebar" ? "text-sidebar-muted" : "text-muted-foreground")}>
            Personal Cloud Vault
          </span>
        </span>
      )}
    </span>
  );
}

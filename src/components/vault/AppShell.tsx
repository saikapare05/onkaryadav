import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  LayoutDashboard, Files, FolderTree, Clock, Star, Trash2, Settings, Sparkles, Menu, Search, Upload, Moon, Sun,
  PanelLeftClose, PanelLeftOpen, LogOut, UserRound,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { fetchStats, qk } from "@/lib/vault";
import { useTheme } from "@/hooks/use-theme";
import { useAuthUser, useAvatarUrl, useProfile } from "@/hooks/use-profile";
import { Logo, LogoMark } from "./Logo";
import { StorageBar } from "./StorageBar";
import { useUpload } from "./UploadProvider";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/files", label: "All Files", icon: Files },
  { to: "/folders", label: "My Folders", icon: FolderTree },
  { to: "/recent", label: "Recent Files", icon: Clock },
  { to: "/starred", label: "Starred Files", icon: Star },
  { to: "/trash", label: "Trash", icon: Trash2 },
  { to: "/ai", label: "AI Assistant", icon: Sparkles },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

function SidebarNav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const { data: stats } = useQuery({ queryKey: qk.stats, queryFn: fetchStats });
  return (
    <TooltipProvider delayDuration={100}>
      <div className="flex h-full flex-col">
        <div className={cn("flex h-16 items-center px-4", collapsed && "justify-center px-0")}>
          <Link to="/dashboard" onClick={onNavigate}>{collapsed ? <LogoMark /> : <Logo tone="sidebar" />}</Link>
        </div>
        <nav className="mt-2 flex-1 space-y-1 px-3">
          {NAV.map((item) => {
            const active = pathname === item.to || pathname.startsWith(item.to + "/");
            const link = (
              <Link
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={cn(
                  "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
                  collapsed && "justify-center px-0",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-muted hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                )}
              >
                {active && <span className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-sidebar-primary" />}
                <item.icon className={cn("size-[18px] shrink-0", active && "text-sidebar-primary")} />
                {!collapsed && <span className="truncate">{item.label}</span>}
                {!collapsed && item.to === "/trash" && stats && stats.trash_files > 0 && (
                  <span className="ml-auto rounded-full bg-sidebar-accent px-2 font-mono text-[10px] text-sidebar-muted">{stats.trash_files}</span>
                )}
              </Link>
            );
            return collapsed ? (
              <Tooltip key={item.to}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            ) : (
              link
            );
          })}
        </nav>
        {stats && !collapsed && (
          <div className="m-3 rounded-2xl border border-sidebar-border bg-sidebar-accent/40 p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-sidebar-muted">Storage</p>
            <StorageBar used={stats.used_bytes} limit={stats.storage_limit} tone="sidebar" />
          </div>
        )}
      </div>
    </TooltipProvider>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setCollapsed(localStorage.getItem("vault-sidebar") === "collapsed");
  }, []);
  const toggleCollapsed = () => {
    setCollapsed((c) => {
      localStorage.setItem("vault-sidebar", c ? "open" : "collapsed");
      return !c;
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden border-r border-sidebar-border bg-sidebar transition-[width] duration-300 lg:block",
          collapsed ? "w-[76px]" : "w-64",
        )}
      >
        <SidebarNav collapsed={collapsed} />
      </aside>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 border-sidebar-border bg-sidebar p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SidebarNav collapsed={false} onNavigate={() => setMobileOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className={cn("transition-[padding] duration-300", collapsed ? "lg:pl-[76px]" : "lg:pl-64")}>
        <Topbar collapsed={collapsed} onToggleCollapsed={toggleCollapsed} onOpenMobile={() => setMobileOpen(true)} />
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

function Topbar({ collapsed, onToggleCollapsed, onOpenMobile }: { collapsed: boolean; onToggleCollapsed: () => void; onOpenMobile: () => void }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { openUpload } = useUpload();
  const { theme, toggle } = useTheme();
  const { data: profile } = useProfile();
  const { data: user } = useAuthUser();
  const { data: avatar } = useAvatarUrl(profile?.avatar_path);
  const [q, setQ] = useState("");

  function onSearch(e: FormEvent) {
    e.preventDefault();
    navigate({ to: "/files", search: { q: q.trim() || undefined } });
  }

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const initials = (profile?.username || user?.email || "?").slice(0, 2).toUpperCase();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b bg-background/80 px-3 backdrop-blur-xl sm:gap-3 sm:px-6 lg:px-8">
      <Button variant="ghost" size="icon" className="lg:hidden" onClick={onOpenMobile} aria-label="Open menu"><Menu /></Button>
      <Button variant="ghost" size="icon" className="hidden lg:inline-flex" onClick={onToggleCollapsed} aria-label="Toggle sidebar">
        {collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
      </Button>
      <form onSubmit={onSearch} className="relative max-w-xl flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search files, types, folders…" className="h-10 rounded-xl border-transparent bg-muted pl-9 shadow-none focus-visible:border-input focus-visible:bg-card" aria-label="Search files" />
      </form>
      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <Button variant="brand" className="hidden h-10 rounded-xl sm:inline-flex" onClick={() => openUpload()}>
          <Upload /> Upload
        </Button>
        <Button variant="brand" size="icon" className="rounded-xl sm:hidden" onClick={() => openUpload()} aria-label="Upload"><Upload /></Button>
        <Button variant="ghost" size="icon" onClick={toggle} aria-label="Toggle theme">{theme === "dark" ? <Sun /> : <Moon />}</Button>
        <DropdownMenu>
          <DropdownMenuTrigger className="rounded-full outline-none ring-ring focus-visible:ring-2" aria-label="Account menu">
            <Avatar className="size-9 border">
              {avatar && <AvatarImage src={avatar} alt="" />}
              <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">{initials}</AvatarFallback>
            </Avatar>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <DropdownMenuLabel className="font-normal">
              <p className="truncate text-sm font-semibold">{profile?.username || "Your account"}</p>
              <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate({ to: "/settings" })}><UserRound /> Profile & settings</DropdownMenuItem>
            <DropdownMenuItem onClick={signOut} className="text-destructive focus:text-destructive"><LogOut /> Log out</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

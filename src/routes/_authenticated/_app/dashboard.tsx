import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { formatDistanceToNow } from "date-fns";
import {
  Upload, FolderPlus, Files, Clock, HardDrive, Database, FileType2, FileImage, FileText, Star, ArrowRight, Sparkles, Archive,
} from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBytes } from "@/lib/file-types";
import { fetchActivity, fetchFavorites, fetchFolders, fetchRecentUploads, fetchRecentlyOpened, fetchStats, qk, type VaultFile } from "@/lib/vault";
import { useProfile } from "@/hooks/use-profile";
import { useUpload } from "@/components/vault/UploadProvider";
import { useVaultActions } from "@/components/vault/VaultActions";
import { FileIcon } from "@/components/vault/FileIcon";
import { FileMenu } from "@/components/vault/FileItem";
import { FolderCard } from "@/components/vault/FolderCard";
import { ActivityList } from "@/components/vault/ActivityList";
import { StorageBar } from "@/components/vault/StorageBar";

export const Route = createFileRoute("/_authenticated/_app/dashboard")({
  head: () => ({ meta: [
    { title: "Dashboard – Onkar Yadav" },
    { name: "description", content: "Overview of your personal cloud vault." },
    { property: "og:title", content: "Dashboard – Onkar Yadav" },
    { property: "og:description", content: "Overview of your personal cloud vault." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Dashboard,
});

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Dashboard() {
  const { data: profile } = useProfile();
  const { openUpload } = useUpload();
  const actions = useVaultActions();
  const stats = useQuery({ queryKey: qk.stats, queryFn: fetchStats });
  const recent = useQuery({ queryKey: ["dashboard", "recent"], queryFn: () => fetchRecentUploads(6) });
  const opened = useQuery({ queryKey: ["dashboard", "opened"], queryFn: () => fetchRecentlyOpened(5) });
  const favs = useQuery({ queryKey: ["dashboard", "favorites"], queryFn: () => fetchFavorites(5) });
  const folders = useQuery({ queryKey: qk.folders, queryFn: fetchFolders });
  const activity = useQuery({ queryKey: qk.activity, queryFn: () => fetchActivity(10) });

  const s = stats.data;
  const available = s ? Math.max(0, s.storage_limit - s.used_bytes) : 0;
  const pct = s && s.storage_limit ? (s.used_bytes / s.storage_limit) * 100 : 0;
  const rootFolders = (folders.data ?? []).filter((f) => !f.parent_id).slice(0, 8);

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <section className="relative animate-rise overflow-hidden rounded-3xl bg-gradient-brand p-6 text-primary-foreground shadow-lift sm:p-8 dark:text-foreground">
        <div className="absolute inset-0 bg-grid opacity-10" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.2em] opacity-80">Onkar Yadav · Personal Cloud Vault</p>
            <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">
              {greeting()}, {profile?.username || "there"}
            </h1>
            <p className="mt-1.5 max-w-md text-sm opacity-85">
              {s ? `You have ${s.total_files} file${s.total_files === 1 ? "" : "s"} safely stored.` : "Your files are safe, organized and ready when you need them."}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 lg:shrink-0">
            <QuickAction icon={<Upload />} label="Upload Files" onClick={() => openUpload(null)} primary />
            <QuickAction icon={<FolderPlus />} label="Create Folder" onClick={() => actions.newFolder(null)} />
            <QuickAction icon={<Files />} label="All Files" to="/files" />
            <QuickAction icon={<Clock />} label="Recent Files" to="/recent" />
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard loading={!s} icon={<Files />} label="Total files" value={s?.total_files.toLocaleString()} />
        <StatCard loading={!s} icon={<HardDrive />} label="Storage used" value={s && formatBytes(s.used_bytes)} hint={s && `${pct < 0.1 && pct > 0 ? "<0.1" : pct.toFixed(1)}% of ${formatBytes(s.storage_limit, 0)}`} />
        <StatCard loading={!s} icon={<Database />} label="Available" value={s && formatBytes(available)} />
        <StatCard loading={!s} icon={<Star />} label="Starred" value={s?.favorites.toLocaleString()} />
        <StatCard loading={!s} icon={<FileType2 />} label="PDF files" value={s?.pdf.toLocaleString()} tone="text-cat-pdf" />
        <StatCard loading={!s} icon={<FileImage />} label="Images" value={s?.image.toLocaleString()} tone="text-cat-image" />
        <StatCard loading={!s} icon={<FileText />} label="Word documents" value={s?.word.toLocaleString()} tone="text-cat-word" />
        <StatCard loading={!s} icon={<Archive />} label="Other documents" value={s?.other.toLocaleString()} tone="text-cat-archive" />
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          {/* Storage */}
          <Panel title="Storage overview" action={<Link to="/settings" className="text-xs font-medium text-brand hover:underline">Details</Link>}>
            {!s ? <Skeleton className="h-16" /> : (
              <>
                <div className="mb-4 flex items-end justify-between">
                  <div>
                    <p className="font-display text-3xl font-semibold">{pct < 0.1 && pct > 0 ? "<0.1" : pct.toFixed(1)}%</p>
                    <p className="text-xs text-muted-foreground">of your storage is in use</p>
                  </div>
                  <p className="text-right text-xs text-muted-foreground">
                    <span className="block font-semibold text-foreground">{formatBytes(available)}</span> available
                  </p>
                </div>
                <StorageBar used={s.used_bytes} limit={s.storage_limit} />
                {s.trash_bytes > 0 && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    Includes {formatBytes(s.trash_bytes)} in Trash. <Link to="/trash" className="font-medium text-brand hover:underline">Empty Trash</Link> to free space.
                  </p>
                )}
              </>
            )}
          </Panel>

          {/* Recent uploads */}
          <Panel title="Recent uploads" action={<Link to="/files" className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline">View all <ArrowRight className="size-3" /></Link>}>
            <FileMiniList files={recent.data} loading={recent.isLoading} empty={
              <div className="py-8 text-center">
                <p className="text-sm text-muted-foreground">No files yet — upload your first document.</p>
                <Button variant="brand" size="sm" className="mt-4" onClick={() => openUpload(null)}><Upload /> Upload files</Button>
              </div>
            } dateOf={(f) => f.created_at} />
          </Panel>

          {/* Quick access folders */}
          <Panel title="Quick access folders" action={<Link to="/folders" className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline">All folders <ArrowRight className="size-3" /></Link>}>
            {folders.isLoading ? (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>
            ) : rootFolders.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">No folders yet.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{rootFolders.map((f) => <FolderCard key={f.id} folder={f} />)}</div>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Recently opened" action={<Link to="/recent" className="text-xs font-medium text-brand hover:underline">View all</Link>}>
            <FileMiniList files={opened.data} loading={opened.isLoading} empty={<p className="py-6 text-center text-sm text-muted-foreground">Files you open will show up here.</p>} dateOf={(f) => f.last_opened_at ?? f.created_at} />
          </Panel>
          <Panel title="Favorite documents" action={<Link to="/starred" className="text-xs font-medium text-brand hover:underline">View all</Link>}>
            <FileMiniList files={favs.data} loading={favs.isLoading} empty={<p className="py-6 text-center text-sm text-muted-foreground">Star important files to pin them here.</p>} dateOf={(f) => f.updated_at} />
          </Panel>
          <Panel title="Recent activity">
            {activity.isLoading ? <Skeleton className="h-40" /> : <ActivityList items={activity.data ?? []} />}
          </Panel>
          <Link to="/ai" className="group flex items-center gap-3 rounded-2xl border bg-accent/50 p-4 transition-colors hover:bg-accent">
            <span className="grid size-10 place-items-center rounded-xl bg-gradient-brand text-primary-foreground dark:text-foreground"><Sparkles className="size-5" /></span>
            <span className="flex-1">
              <span className="block text-sm font-semibold">AI Assistant</span>
              <span className="block text-xs text-muted-foreground">Summaries, smart search & organizing</span>
            </span>
            <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}

function QuickAction({ icon, label, onClick, to, primary }: { icon: ReactNode; label: string; onClick?: () => void; to?: "/files" | "/recent"; primary?: boolean }) {
  const cls = `inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-all [&_svg]:size-4 ${primary ? "bg-card text-foreground shadow hover:brightness-95" : "bg-card/15 text-current backdrop-blur hover:bg-card/25"}`;
  if (to) return <Link to={to} className={cls}>{icon}{label}</Link>;
  return <button onClick={onClick} className={cls}>{icon}{label}</button>;
}

function StatCard({ icon, label, value, hint, loading, tone = "text-brand" }: { icon: ReactNode; label: string; value?: string | undefined; hint?: string | undefined; loading: boolean; tone?: string }) {
  return (
    <div className="animate-rise rounded-2xl border bg-card p-4 shadow-card sm:p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</p>
        <span className={`[&_svg]:size-4 ${tone}`}>{icon}</span>
      </div>
      {loading ? <Skeleton className="mt-3 h-7 w-20" /> : <p className="mt-2 font-display text-xl font-semibold sm:text-2xl">{value}</p>}
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="animate-rise rounded-2xl border bg-card p-5 shadow-card">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function FileMiniList({ files, loading, empty, dateOf }: { files?: VaultFile[] | undefined; loading: boolean; empty: ReactNode; dateOf: (f: VaultFile) => string }) {
  const a = useVaultActions();
  if (loading) return <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div>;
  if (!files?.length) return <>{empty}</>;
  return (
    <ul className="-mx-2 divide-y">
      {files.map((f) => (
        <li key={f.id} className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-muted/60">
          <button className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => a.preview(f)}>
            <FileIcon category={f.category} size="sm" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{f.original_name}</span>
              <span className="block text-xs text-muted-foreground">{formatBytes(f.size)} · {formatDistanceToNow(new Date(dateOf(f)), { addSuffix: true })}</span>
            </span>
          </button>
          <FileMenu file={f} />
        </li>
      ))}
    </ul>
  );
}


import { useEffect, useMemo, useRef, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { LayoutGrid, List, Loader2, SearchX, Upload, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import {
  BUCKET, FILTER_OPTIONS, PAGE_SIZE, SORT_OPTIONS, fetchFilesPage, fetchFolders, folderPath, qk,
  type FileQuery, type FilterKey, type SortKey,
} from "@/lib/vault";
import { EmptyState } from "./EmptyState";
import { FileCard, FileRow } from "./FileItem";
import { useUpload } from "./UploadProvider";

type ViewMode = "grid" | "list";

export function useViewMode() {
  const [view, setView] = useState<ViewMode>("grid");
  useEffect(() => {
    const v = localStorage.getItem("vault-view");
    if (v === "list" || v === "grid") setView(v);
  }, []);
  return [view, (v: ViewMode) => { localStorage.setItem("vault-view", v); setView(v); }] as const;
}

export function FileBrowser({
  scope,
  folderId,
  search,
  filter: filterProp,
  sort: sortProp,
  onFilterChange,
  onSortChange,
  showControls = true,
  showLocation = true,
  empty,
}: {
  scope: FileQuery["scope"];
  folderId?: string | undefined;
  search?: string | undefined;
  filter?: FilterKey | undefined;
  sort?: SortKey | undefined;
  onFilterChange?: ((f: FilterKey) => void) | undefined;
  onSortChange?: ((s: SortKey) => void) | undefined;
  showControls?: boolean;
  showLocation?: boolean;
  empty: { icon: LucideIcon; title: string; description: string; showUpload?: boolean };
}) {
  const [view, setView] = useViewMode();
  const [localFilter, setLocalFilter] = useState<FilterKey>("all");
  const [localSort, setLocalSort] = useState<SortKey>("newest");
  const filter = filterProp ?? localFilter;
  const sort = sortProp ?? localSort;
  const setFilter = onFilterChange ?? setLocalFilter;
  const setSort = onSortChange ?? setLocalSort;
  const { openUpload } = useUpload();

  const q: FileQuery = { scope, folderId, search, filter, sort };
  const files = useInfiniteQuery({
    queryKey: [...qk.files, scope, folderId ?? null, search ?? "", filter, sort],
    queryFn: ({ pageParam }) => fetchFilesPage(q, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.length === PAGE_SIZE ? all.length : undefined),
  });
  const { data: folders = [] } = useQuery({ queryKey: qk.folders, queryFn: fetchFolders });

  const items = useMemo(() => files.data?.pages.flat() ?? [], [files.data]);
  const imagePaths = useMemo(() => items.filter((f) => f.category === "image" && f.extension !== "heic").map((f) => f.storage_path), [items]);
  const { data: thumbs = {} } = useQuery({
    queryKey: ["thumbs", imagePaths],
    enabled: view === "grid" && imagePaths.length > 0,
    staleTime: 50 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase.storage.from(BUCKET).createSignedUrls(imagePaths, 3600);
      const map: Record<string, string> = {};
      for (const d of data ?? []) if (d.signedUrl && d.path) map[d.path] = d.signedUrl;
      return map;
    },
  });

  // Infinite scroll sentinel
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting && files.hasNextPage && !files.isFetchingNextPage) files.fetchNextPage();
    }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [files]);

  const locationOf = (id: string | null) =>
    showLocation ? folderPath(folders, id).map((f) => f.name).join(" / ") || "My Vault" : undefined;

  return (
    <div>
      {showControls && (
        <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 lg:pb-0">
            {FILTER_OPTIONS.map((o) => (
              <button
                key={o.value}
                onClick={() => setFilter(o.value)}
                className={cn(
                  "h-8 shrink-0 rounded-full border px-3.5 text-xs font-medium transition-colors",
                  filter === o.value ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:border-brand/40 hover:text-foreground",
                )}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
              <SelectTrigger className="h-9 w-44 bg-card" aria-label="Sort files"><SelectValue /></SelectTrigger>
              <SelectContent>
                {SORT_OPTIONS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="flex rounded-lg border bg-card p-0.5">
              <button onClick={() => setView("grid")} className={cn("grid size-8 place-items-center rounded-md", view === "grid" ? "bg-accent text-accent-foreground" : "text-muted-foreground")} aria-label="Grid view"><LayoutGrid className="size-4" /></button>
              <button onClick={() => setView("list")} className={cn("grid size-8 place-items-center rounded-md", view === "list" ? "bg-accent text-accent-foreground" : "text-muted-foreground")} aria-label="List view"><List className="size-4" /></button>
            </div>
          </div>
        </div>
      )}

      {files.isLoading ? (
        <BrowserSkeleton view={view} />
      ) : files.isError ? (
        <EmptyState icon={SearchX} title="Couldn't load files" description={(files.error as Error).message} action={<Button variant="outline" onClick={() => files.refetch()}>Try again</Button>} />
      ) : items.length === 0 ? (
        search || filter !== "all" ? (
          <EmptyState icon={SearchX} title="No matching files" description="Try a different search or filter." />
        ) : (
          <EmptyState
            icon={empty.icon}
            title={empty.title}
            description={empty.description}
            action={empty.showUpload ? <Button variant="brand" onClick={() => openUpload(folderId ?? null)}><Upload /> Upload files</Button> : undefined}
          />
        )
      ) : view === "grid" ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {items.map((f) => <FileCard key={f.id} file={f} thumb={thumbs[f.storage_path]} folderName={locationOf(f.folder_id)} />)}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-card">
          <div className="hidden grid-cols-[minmax(0,1fr)_120px_100px_140px_auto] gap-3 border-b bg-muted/50 px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground sm:grid">
            <span>Name</span><span>Type</span><span>Size</span><span>{scope === "recent" ? "Opened" : "Uploaded"}</span><span className="w-8" />
          </div>
          <div className="divide-y">
            {items.map((f) => <FileRow key={f.id} file={f} folderName={locationOf(f.folder_id)} dateLabel={scope === "recent" ? "opened" : "uploaded"} />)}
          </div>
        </div>
      )}

      <div ref={sentinel} className="h-px" />
      {files.isFetchingNextPage && (
        <div className="flex justify-center py-6"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
      )}
      {!files.isLoading && items.length > 0 && !files.hasNextPage && items.length >= PAGE_SIZE && (
        <p className="py-6 text-center text-xs text-muted-foreground">All {items.length} files loaded</p>
      )}
    </div>
  );
}

function BrowserSkeleton({ view }: { view: ViewMode }) {
  if (view === "list")
    return (
      <div className="space-y-2 rounded-2xl border bg-card p-3">
        {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-11 w-full" />)}
      </div>
    );
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: 10 }).map((_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border bg-card">
          <Skeleton className="aspect-[4/3] rounded-none" />
          <div className="space-y-2 p-3"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-3 w-1/2" /></div>
        </div>
      ))}
    </div>
  );
}

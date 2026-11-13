import { createContext, useCallback, useContext, useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { AlertCircle, CheckCircle2, ChevronUp, CloudUpload, Copy, Loader2, RotateCcw, UploadCloud, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { ACCEPT_ATTR, categoryOf, formatBytes, getExtension, validateUpload } from "@/lib/file-types";
import { BUCKET, fetchFolders, findDuplicateByHash, folderPath, qk } from "@/lib/vault";
import { sha256, uploadObject, UploadAbortedError } from "@/lib/upload";
import { FileIcon } from "./FileIcon";
import { invalidateVault } from "./VaultActions";

type Status = "queued" | "checking" | "duplicate" | "uploading" | "done" | "failed" | "canceled" | "invalid";
type Item = {
  id: string;
  file: File;
  folderId: string | null;
  status: Status;
  progress: number;
  error?: string | undefined;
  duplicateOf?: string | undefined;
  force?: boolean | undefined;
};

const CONCURRENCY = 3;

type Ctx = { openUpload: (folderId?: string | null) => void; addFiles: (files: File[], folderId?: string | null) => void };
const UploadContext = createContext<Ctx | null>(null);
export function useUpload() {
  const c = useContext(UploadContext);
  if (!c) throw new Error("useUpload must be used inside UploadProvider");
  return c;
}

export function UploadProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [folderId, setFolderId] = useState<string | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const controllers = useRef(new Map<string, AbortController>());
  const started = useRef(new Set<string>());
  const [dragging, setDragging] = useState(false);
  const { data: folders = [] } = useQuery({ queryKey: qk.folders, queryFn: fetchFolders });

  const patch = useCallback((id: string, p: Partial<Item>) => {
    setItems((all) => all.map((it) => (it.id === id ? { ...it, ...p } : it)));
  }, []);

  const addFiles = useCallback((files: File[], target?: string | null) => {
    const dest = target === undefined ? folderIdRef.current : target;
    const next: Item[] = files.map((file) => {
      const err = validateUpload(file);
      return { id: crypto.randomUUID(), file, folderId: dest, status: err ? "invalid" : "queued", progress: 0, error: err ?? undefined };
    });
    setItems((all) => [...next, ...all]);
    setOpen(true);
  }, []);

  const folderIdRef = useRef<string | null>(null);
  folderIdRef.current = folderId;

  const run = useCallback(
    async (item: Item) => {
      const ctrl = new AbortController();
      controllers.current.set(item.id, ctrl);
      try {
        patch(item.id, { status: "checking", progress: 0, error: undefined });
        const hash = await sha256(item.file);
        if (!item.force) {
          const dup = await findDuplicateByHash(hash);
          if (dup) {
            patch(item.id, { status: "duplicate", duplicateOf: dup.original_name });
            return;
          }
        }
        if (ctrl.signal.aborted) throw new UploadAbortedError();
        const { data: u } = await supabase.auth.getUser();
        if (!u.user) throw new Error("Your session expired. Please sign in again.");
        const ext = getExtension(item.file.name);
        const path = `${u.user.id}/${crypto.randomUUID()}.${ext}`;
        patch(item.id, { status: "uploading" });
        await uploadObject(path, item.file, (p) => patch(item.id, { progress: p }), ctrl.signal);
        const { error } = await supabase.from("files").insert({
          user_id: u.user.id,
          folder_id: item.folderId,
          original_name: item.file.name,
          extension: ext,
          category: categoryOf(ext),
          mime_type: item.file.type || null,
          size: item.file.size,
          storage_path: path,
          content_hash: hash,
        });
        if (error) {
          await supabase.storage.from(BUCKET).remove([path]);
          throw new Error(error.message);
        }
        patch(item.id, { status: "done", progress: 100 });
        invalidateVault(qc);
      } catch (e) {
        if (e instanceof UploadAbortedError) patch(item.id, { status: "canceled" });
        else patch(item.id, { status: "failed", error: e instanceof Error ? e.message : "Upload failed" });
      } finally {
        controllers.current.delete(item.id);
      }
    },
    [patch, qc],
  );

  // Scheduler: keep up to CONCURRENCY uploads running.
  useEffect(() => {
    const active = items.filter((i) => i.status === "checking" || i.status === "uploading").length;
    const slots = CONCURRENCY - active;
    if (slots <= 0) return;
    const ready = items.filter((i) => i.status === "queued" && !started.current.has(i.id)).slice(-slots);
    for (const it of ready) {
      started.current.add(it.id);
      void run(it);
    }
  }, [items, run]);

  // Toast when a batch completes.
  const prevActive = useRef(0);
  useEffect(() => {
    const active = items.filter((i) => ["queued", "checking", "uploading"].includes(i.status)).length;
    if (prevActive.current > 0 && active === 0) {
      const done = items.filter((i) => i.status === "done").length;
      if (done > 0) toast.success(`${done} file${done === 1 ? "" : "s"} uploaded`);
    }
    prevActive.current = active;
  }, [items]);

  const retry = (it: Item, force = false) => {
    started.current.delete(it.id);
    patch(it.id, { status: "queued", progress: 0, error: undefined, force: force || it.force });
  };
  const cancel = (it: Item) => {
    const c = controllers.current.get(it.id);
    if (c) c.abort();
    else patch(it.id, { status: "canceled" });
  };
  const clearFinished = () => setItems((all) => all.filter((i) => ["queued", "checking", "uploading", "duplicate"].includes(i.status)));

  const openUpload = useCallback((fid?: string | null) => {
    if (fid !== undefined) setFolderId(fid);
    setOpen(true);
  }, []);

  const activeCount = items.filter((i) => ["queued", "checking", "uploading"].includes(i.status)).length;
  const overall = items.length
    ? Math.round(items.filter((i) => i.status !== "invalid").reduce((s, i) => s + (i.status === "done" ? 100 : i.progress), 0) / Math.max(1, items.filter((i) => i.status !== "invalid").length))
    : 0;

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length) addFiles(files);
  };

  const pathLabel = (id: string | null) => folderPath(folders, id).map((f) => f.name).join(" / ") || "My Vault";

  return (
    <UploadContext.Provider value={{ openUpload, addFiles }}>
      {children}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[92dvh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b px-5 py-4 sm:px-6">
            <DialogTitle className="flex items-center gap-2"><CloudUpload className="size-5 text-brand" /> Upload files</DialogTitle>
            <DialogDescription>Files are stored privately — only you can open them.</DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
            <div className="mb-4 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <span className="text-sm font-medium text-muted-foreground">Upload to</span>
              <Select value={folderId ?? "__root"} onValueChange={(v) => setFolderId(v === "__root" ? null : v)}>
                <SelectTrigger className="h-9 sm:w-72"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__root">My Vault (no folder)</SelectItem>
                  {folders.map((f) => (
                    <SelectItem key={f.id} value={f.id}>{pathLabel(f.id)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <label
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cn(
                "group relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all",
                dragging ? "scale-[1.01] border-brand bg-accent" : "border-border bg-surface hover:border-brand/60 hover:bg-accent/40",
              )}
            >
              <span className={cn("grid size-16 place-items-center rounded-2xl bg-gradient-brand text-primary-foreground shadow-glow transition-transform dark:text-foreground", dragging ? "-translate-y-1 scale-110" : "group-hover:-translate-y-0.5")}>
                <UploadCloud className="size-7" />
              </span>
              <p className="mt-4 text-base font-semibold">{dragging ? "Drop to upload" : "Drag your files here"}</p>
              <p className="mt-1 text-sm text-muted-foreground">or</p>
              <span className="mt-2 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow">Browse Files</span>
              <input
                type="file"
                multiple
                accept={ACCEPT_ATTR}
                className="sr-only"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.length) addFiles(files, folderId);
                  e.target.value = "";
                }}
              />
              <p className="mt-5 text-xs text-muted-foreground">
                PDF, Word, Excel, PowerPoint, images, ZIP/RAR, TXT, CSV, JSON, XML and more · <span className="font-semibold text-foreground">Max 50 MB per file</span>
              </p>
            </label>

            {items.length > 0 && (
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-semibold">
                    {activeCount > 0 ? `Uploading ${activeCount} file${activeCount === 1 ? "" : "s"}…` : "Upload progress"}
                  </p>
                  <Button variant="ghost" size="sm" onClick={clearFinished}>Clear finished</Button>
                </div>
                <ul className="grid gap-2">
                  {items.map((it) => (
                    <UploadRow key={it.id} item={it} folderLabel={pathLabel(it.folderId)} onCancel={() => cancel(it)} onRetry={() => retry(it)} onForce={() => retry(it, true)} onSkip={() => patch(it.id, { status: "canceled", error: "Skipped duplicate" })} />
                  ))}
                </ul>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {!open && items.length > 0 && (activeCount > 0 || items.some((i) => i.status === "duplicate" || i.status === "failed")) && (
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-4 left-1/2 z-40 flex w-[min(92vw,22rem)] -translate-x-1/2 animate-rise items-center gap-3 rounded-2xl border bg-card p-3 text-left shadow-lift sm:left-auto sm:right-4 sm:translate-x-0"
        >
          <span className="grid size-10 place-items-center rounded-xl bg-accent text-accent-foreground">
            {activeCount > 0 ? <Loader2 className="size-5 animate-spin" /> : <AlertCircle className="size-5" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{activeCount > 0 ? `Uploading ${activeCount} file${activeCount === 1 ? "" : "s"}` : "Some uploads need attention"}</span>
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted">
              <span className="block h-full rounded-full bg-gradient-progress transition-all" style={{ width: `${overall}%` }} />
            </span>
          </span>
          <ChevronUp className="size-4 text-muted-foreground" />
        </button>
      )}
    </UploadContext.Provider>
  );
}

function UploadRow({ item, folderLabel, onCancel, onRetry, onForce, onSkip }: { item: Item; folderLabel: string; onCancel: () => void; onRetry: () => void; onForce: () => void; onSkip: () => void }) {
  const ext = getExtension(item.file.name);
  const busy = item.status === "checking" || item.status === "uploading" || item.status === "queued";
  return (
    <li className="animate-rise rounded-xl border bg-card p-3">
      <div className="flex items-center gap-3">
        <FileIcon category={categoryOf(ext)} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{item.file.name}</p>
          <p className="truncate text-xs text-muted-foreground">
            <span className="font-mono uppercase">{ext || "?"}</span> · {formatBytes(item.file.size)} · {folderLabel}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {item.status === "uploading" && <span className="w-10 text-right font-mono text-xs text-muted-foreground">{item.progress}%</span>}
          {item.status === "checking" && <span className="text-xs text-muted-foreground">Checking…</span>}
          {item.status === "queued" && <span className="text-xs text-muted-foreground">Waiting…</span>}
          {item.status === "done" && <CheckCircle2 className="size-5 text-success" />}
          {busy && (
            <Button size="icon" variant="ghost" className="size-8" onClick={onCancel} aria-label="Cancel upload"><X /></Button>
          )}
          {(item.status === "failed" || item.status === "canceled") && !item.error?.startsWith("Skipped") && (
            <Button size="sm" variant="outline" className="h-8" onClick={onRetry}><RotateCcw /> Retry</Button>
          )}
        </div>
      </div>
      {(item.status === "uploading" || item.status === "checking") && (
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-gradient-progress transition-[width] duration-200" style={{ width: `${item.status === "checking" ? 4 : item.progress}%` }} />
        </div>
      )}
      {item.status === "invalid" && <p className="mt-2 flex items-center gap-1.5 text-xs text-destructive"><AlertCircle className="size-3.5" /> {item.error}</p>}
      {item.status === "failed" && <p className="mt-2 flex items-center gap-1.5 text-xs text-destructive"><AlertCircle className="size-3.5" /> {item.error}</p>}
      {item.status === "canceled" && <p className="mt-2 text-xs text-muted-foreground">{item.error ?? "Canceled"}</p>}
      {item.status === "duplicate" && (
        <div className="mt-2.5 flex flex-wrap items-center gap-2 rounded-lg bg-accent/60 px-3 py-2 text-xs">
          <Copy className="size-3.5 text-accent-foreground" />
          <span className="flex-1">Already in your vault as “{item.duplicateOf}”.</span>
          <Button size="sm" variant="ghost" className="h-7" onClick={onSkip}>Skip</Button>
          <Button size="sm" variant="outline" className="h-7" onClick={onForce}>Upload anyway</Button>
        </div>
      )}
    </li>
  );
}

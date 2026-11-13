import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Check, Copy, Folder, FolderOpen, Home, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { CATEGORY_LABEL, formatBytes, splitName, validateName, type FileCategory } from "@/lib/file-types";
import { fetchFolders, folderPath, qk, type FolderWithCounts, type VaultFile } from "@/lib/vault";
import { FileIcon } from "./FileIcon";

export function RenameDialog({ file, onClose, onSubmit }: { file: VaultFile | null; onClose: () => void; onSubmit: (f: VaultFile, name: string) => Promise<void> }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const parts = file ? splitName(file.original_name) : { base: "", ext: "" };
  useEffect(() => {
    if (file) setValue(splitName(file.original_name).base);
  }, [file]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!file) return;
    const full = parts.ext ? `${value.trim()}.${parts.ext}` : value.trim();
    const err = validateName(value);
    if (err) { toast.error(err); return; }
    if (full === file.original_name) { onClose(); return; }
    setBusy(true);
    try {
      await onSubmit(file, full);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't rename");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={!!file} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Rename file</DialogTitle>
            <DialogDescription>The file type stays the same.</DialogDescription>
          </DialogHeader>
          <div className="flex items-center gap-2">
            <Input autoFocus value={value} onChange={(e) => setValue(e.target.value)} className="h-11" onFocus={(e) => e.currentTarget.select()} />
            {parts.ext && <span className="rounded-md bg-muted px-2.5 py-2 font-mono text-xs text-muted-foreground">.{parts.ext}</span>}
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="brand" disabled={busy}>{busy && <Loader2 className="animate-spin" />} Rename</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function FolderPicker({
  folders,
  value,
  onChange,
  excludeId,
}: {
  folders: FolderWithCounts[];
  value: string | null;
  onChange: (id: string | null) => void;
  excludeId?: string;
}) {
  const children = useMemo(() => {
    const m = new Map<string | null, FolderWithCounts[]>();
    for (const f of folders) {
      const k = f.parent_id ?? null;
      m.set(k, [...(m.get(k) ?? []), f]);
    }
    return m;
  }, [folders]);

  const render = (parent: string | null, depth: number): ReactNode =>
    (children.get(parent) ?? [])
      .filter((f) => f.id !== excludeId)
      .map((f) => (
        <div key={f.id}>
          <PickRow active={value === f.id} depth={depth} onClick={() => onChange(f.id)} icon={value === f.id ? FolderOpen : Folder} label={f.name} meta={`${f.file_count}`} />
          {render(f.id, depth + 1)}
        </div>
      ));

  return (
    <div className="max-h-72 overflow-y-auto rounded-xl border p-1.5">
      <PickRow active={value === null} depth={0} onClick={() => onChange(null)} icon={Home} label="My Vault (no folder)" />
      {render(null, 0)}
    </div>
  );
}

function PickRow({ active, depth, onClick, icon: Icon, label, meta }: { active: boolean; depth: number; onClick: () => void; icon: typeof Folder; label: string; meta?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors", active ? "bg-accent text-accent-foreground" : "hover:bg-muted")}
      style={{ paddingLeft: 10 + depth * 18 }}
    >
      <Icon className="size-4 shrink-0" />
      <span className="flex-1 truncate">{label}</span>
      {meta && <span className="font-mono text-[11px] text-muted-foreground">{meta}</span>}
      {active && <Check className="size-4" />}
    </button>
  );
}

export function MoveDialog({ file, onClose, onSubmit }: { file: VaultFile | null; onClose: () => void; onSubmit: (f: VaultFile, folderId: string | null) => Promise<void> }) {
  const { data: folders = [] } = useQuery({ queryKey: qk.folders, queryFn: fetchFolders, enabled: !!file });
  const [target, setTarget] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (file) setTarget(file.folder_id);
  }, [file]);

  async function submit() {
    if (!file) return;
    if (target === file.folder_id) { onClose(); return; }
    setBusy(true);
    try {
      await onSubmit(file, target);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't move file");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={!!file} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Move file</DialogTitle>
          <DialogDescription className="truncate">Choose a new folder for “{file?.original_name}”.</DialogDescription>
        </DialogHeader>
        <FolderPicker folders={folders} value={target} onChange={setTarget} />
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button variant="brand" onClick={submit} disabled={busy}>{busy && <Loader2 className="animate-spin" />} Move here</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function InfoDialog({ file, onClose }: { file: VaultFile | null; onClose: () => void }) {
  const { data: folders = [] } = useQuery({ queryKey: qk.folders, queryFn: fetchFolders, enabled: !!file });
  const [copied, setCopied] = useState(false);
  if (!file) return <Dialog open={false} />;
  const location = folderPath(folders, file.folder_id).map((f) => f.name).join(" / ") || "My Vault";
  const rows: [string, string][] = [
    ["Name", file.original_name],
    ["Type", `${CATEGORY_LABEL[file.category as FileCategory] ?? "File"} (.${file.extension})`],
    ["Size", `${formatBytes(file.size, 2)} (${file.size.toLocaleString()} bytes)`],
    ["Location", location],
    ["Uploaded", format(new Date(file.created_at), "d MMM yyyy, HH:mm")],
    ["Modified", format(new Date(file.updated_at), "d MMM yyyy, HH:mm")],
    ["Last opened", file.last_opened_at ? format(new Date(file.last_opened_at), "d MMM yyyy, HH:mm") : "Never"],
    ["MIME type", file.mime_type || "—"],
  ];

  async function copy() {
    await navigator.clipboard.writeText(rows.map(([k, v]) => `${k}: ${v}`).join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Dialog open={!!file} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader className="flex-row items-center gap-3 space-y-0">
          <FileIcon category={file.category} />
          <div className="min-w-0">
            <DialogTitle className="truncate text-base">{file.original_name}</DialogTitle>
            <DialogDescription>File information</DialogDescription>
          </div>
        </DialogHeader>
        <dl className="divide-y rounded-xl border text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="flex gap-4 px-3.5 py-2.5">
              <dt className="w-24 shrink-0 text-muted-foreground">{k}</dt>
              <dd className="min-w-0 flex-1 break-words font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        {file.ai_summary && (
          <div className="rounded-xl bg-accent/60 p-3.5 text-sm">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-accent-foreground"><Sparkles className="size-3.5" /> AI summary</p>
            <p className="text-foreground/90">{file.ai_summary}</p>
            {file.ai_tags && file.ai_tags.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {file.ai_tags.map((t) => <span key={t} className="rounded-full bg-card px-2 py-0.5 text-[11px]">{t}</span>)}
              </div>
            )}
          </div>
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={copy}>{copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy details"}</Button>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  destructive,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button
            variant={destructive ? "destructive" : "brand"}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm();
                onClose();
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Something went wrong");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" />} {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function NameDialog({
  open,
  title,
  description,
  initial = "",
  confirmLabel,
  onSubmit,
  onClose,
}: {
  open: boolean;
  title: string;
  description?: string;
  initial?: string;
  confirmLabel: string;
  onSubmit: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setValue(initial);
  }, [open, initial]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <form
          className="grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const err = validateName(value);
            if (err) { toast.error(err); return; }
            setBusy(true);
            try {
              await onSubmit(value.trim());
              onClose();
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Something went wrong");
            } finally {
              setBusy(false);
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <div className="grid gap-1.5">
            <Label htmlFor="name-input" className="sr-only">Name</Label>
            <Input id="name-input" autoFocus className="h-11" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Folder name" />
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" variant="brand" disabled={busy}>{busy && <Loader2 className="animate-spin" />} {confirmLabel}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

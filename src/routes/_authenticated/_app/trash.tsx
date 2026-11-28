import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format, formatDistanceToNow } from "date-fns";
import { Flame, RotateCcw, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatBytes } from "@/lib/file-types";
import { fetchTrash, permanentlyDelete, qk, restoreFile, type VaultFile } from "@/lib/vault";
import { PageHeader } from "@/components/vault/PageHeader";
import { EmptyState } from "@/components/vault/EmptyState";
import { FileIcon } from "@/components/vault/FileIcon";
import { ConfirmDialog, invalidateVault } from "@/components/vault/VaultActions";

export const Route = createFileRoute("/_authenticated/_app/trash")({
  head: () => ({ meta: [
    { title: "Trash – Onkar Yadav" },
    { name: "description", content: "Restore or permanently delete files." },
    { property: "og:title", content: "Trash – Onkar Yadav" },
    { property: "og:description", content: "Restore or permanently delete files." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: TrashPage,
});

function TrashPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: qk.trash, queryFn: fetchTrash });
  const [confirm, setConfirm] = useState<{ type: "one"; file: VaultFile } | { type: "all" } | null>(null);
  const files = data ?? [];
  const total = files.reduce((s, f) => s + f.size, 0);

  async function restore(f: VaultFile) {
    try {
      await restoreFile(f);
      toast.success(`Restored “${f.original_name}”`);
      invalidateVault(qc);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't restore");
    }
  }

  return (
    <>
      <PageHeader
        title="Trash"
        description={files.length ? `${files.length} file${files.length === 1 ? "" : "s"} · ${formatBytes(total)}. Restore anything you deleted by mistake.` : "Deleted files wait here until you remove them for good."}
        actions={files.length > 0 && <Button variant="destructive" onClick={() => setConfirm({ type: "all" })}><Flame /> Empty Trash</Button>}
      />
      {isLoading ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />)}</div>
      ) : files.length === 0 ? (
        <EmptyState icon={Trash2} title="Trash is empty" description="Files you delete will appear here." />
      ) : (
        <div className="divide-y overflow-hidden rounded-2xl border bg-card shadow-card">
          {files.map((f) => (
            <div key={f.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <FileIcon category={f.category} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{f.original_name}</p>
                  <p className="text-xs text-muted-foreground" title={f.deleted_at ? format(new Date(f.deleted_at), "d MMM yyyy, HH:mm") : ""}>
                    {formatBytes(f.size)} · Deleted {f.deleted_at ? formatDistanceToNow(new Date(f.deleted_at), { addSuffix: true }) : ""}
                  </p>
                </div>
              </div>
              <div className="flex gap-2 sm:shrink-0">
                <Button size="sm" variant="outline" onClick={() => restore(f)}><RotateCcw /> Restore</Button>
                <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirm({ type: "one", file: f })}><Trash2 /> Delete forever</Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <ConfirmDialog
        open={!!confirm}
        destructive
        title={confirm?.type === "all" ? "Empty Trash?" : "Delete forever?"}
        description={
          confirm?.type === "all"
            ? `All ${files.length} files in Trash will be permanently deleted. This can't be undone.`
            : `“${confirm?.type === "one" ? confirm.file.original_name : ""}” will be permanently deleted. This can't be undone.`
        }
        confirmLabel={confirm?.type === "all" ? "Empty Trash" : "Delete forever"}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          if (!confirm) return;
          const list = confirm.type === "all" ? files : [confirm.file];
          await permanentlyDelete(list);
          toast.success(confirm.type === "all" ? "Trash emptied" : "File permanently deleted");
          invalidateVault(qc);
        }}
      />
    </>
  );
}

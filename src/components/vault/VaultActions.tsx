import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { FolderInput, Trash2, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  createFolder,
  deleteFolder,
  downloadFile,
  logActivity,
  markOpened,
  moveFile,
  renameFile,
  renameFolder,
  restoreFile,
  setFavorite,
  trashFile,
  qk,
  type FolderWithCounts,
  type VaultFile,
} from "@/lib/vault";
import { PreviewDialog } from "./PreviewDialog";
import { ConfirmDialog, InfoDialog, MoveDialog, NameDialog, RenameDialog } from "./FileDialogs";

export function invalidateVault(qc: QueryClient) {
  for (const key of [qk.files, qk.stats, qk.folders, qk.activity, qk.trash, ["dashboard"]]) {
    qc.invalidateQueries({ queryKey: key });
  }
}

type Ctx = {
  preview: (f: VaultFile) => void;
  download: (f: VaultFile) => void;
  rename: (f: VaultFile) => void;
  move: (f: VaultFile) => void;
  info: (f: VaultFile) => void;
  toggleFavorite: (f: VaultFile) => void;
  trash: (f: VaultFile) => void;
  newFolder: (parentId: string | null) => void;
  renameFolder: (f: FolderWithCounts) => void;
  deleteFolder: (f: FolderWithCounts) => void;
};

const VaultActionsContext = createContext<Ctx | null>(null);

export function useVaultActions() {
  const ctx = useContext(VaultActionsContext);
  if (!ctx) throw new Error("useVaultActions must be used inside VaultActionsProvider");
  return ctx;
}

export function VaultActionsProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [previewing, setPreviewing] = useState<VaultFile | null>(null);
  const [renaming, setRenaming] = useState<VaultFile | null>(null);
  const [moving, setMoving] = useState<VaultFile | null>(null);
  const [infoFile, setInfoFile] = useState<VaultFile | null>(null);
  const [newFolderParent, setNewFolderParent] = useState<string | null | undefined>(undefined);
  const [renamingFolder, setRenamingFolder] = useState<FolderWithCounts | null>(null);
  const [deletingFolder, setDeletingFolder] = useState<FolderWithCounts | null>(null);

  const refresh = useCallback(() => invalidateVault(qc), [qc]);

  const toggleFavorite = useCallback(
    async (f: VaultFile) => {
      try {
        await setFavorite(f.id, !f.is_favorite);
        setPreviewing((p) => (p && p.id === f.id ? { ...p, is_favorite: !f.is_favorite } : p));
        toast.success(f.is_favorite ? "Removed from Starred" : "Added to Starred");
        refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't update");
      }
    },
    [refresh],
  );

  const trash = useCallback(
    async (f: VaultFile) => {
      try {
        await trashFile(f.id);
        setPreviewing((p) => (p?.id === f.id ? null : p));
        toast.success(`Moved “${f.original_name}” to Trash`, {
          action: {
            label: "Undo",
            onClick: async () => {
              await restoreFile({ ...f, is_deleted: true });
              refresh();
            },
          },
        });
        refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Couldn't delete");
      }
    },
    [refresh],
  );

  const download = useCallback(async (f: VaultFile) => {
    try {
      await downloadFile(f);
      qc.invalidateQueries({ queryKey: qk.activity });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Download failed");
    }
  }, [qc]);

  const preview = useCallback(
    (f: VaultFile) => {
      setPreviewing(f);
      void markOpened(f.id).then(() => {
        qc.invalidateQueries({ queryKey: ["dashboard"] });
        qc.invalidateQueries({ queryKey: [...qk.files, "recent"] });
      });
      void logActivity("open", f).then(() => qc.invalidateQueries({ queryKey: qk.activity }));
    },
    [qc],
  );

  const value = useMemo<Ctx>(
    () => ({
      preview,
      download,
      rename: setRenaming,
      move: setMoving,
      info: setInfoFile,
      toggleFavorite,
      trash,
      newFolder: (p) => setNewFolderParent(p),
      renameFolder: setRenamingFolder,
      deleteFolder: setDeletingFolder,
    }),
    [preview, download, toggleFavorite, trash],
  );

  return (
    <VaultActionsContext.Provider value={value}>
      {children}
      <PreviewDialog file={previewing} onClose={() => setPreviewing(null)} onDownload={download} onToggleFavorite={toggleFavorite} onInfo={setInfoFile} />
      <RenameDialog
        file={renaming}
        onClose={() => setRenaming(null)}
        onSubmit={async (f, name) => {
          await renameFile(f.id, name);
          toast.success("File renamed");
          refresh();
        }}
      />
      <MoveDialog
        file={moving}
        onClose={() => setMoving(null)}
        onSubmit={async (f, folderId) => {
          await moveFile(f.id, folderId);
          toast.success("File moved");
          refresh();
        }}
      />
      <InfoDialog file={infoFile} onClose={() => setInfoFile(null)} />
      <NameDialog
        open={newFolderParent !== undefined}
        title="New folder"
        description="Keep your documents organized."
        confirmLabel="Create"
        onClose={() => setNewFolderParent(undefined)}
        onSubmit={async (name) => {
          const f = await createFolder(name, newFolderParent ?? null);
          toast.success(`Folder “${f.name}” created`);
          refresh();
        }}
      />
      <NameDialog
        open={!!renamingFolder}
        title="Rename folder"
        initial={renamingFolder?.name ?? ""}
        confirmLabel="Rename"
        onClose={() => setRenamingFolder(null)}
        onSubmit={async (name) => {
          if (!renamingFolder) return;
          await renameFolder(renamingFolder.id, name);
          toast.success("Folder renamed");
          refresh();
        }}
      />
      <DeleteFolderDialog
        folder={deletingFolder}
        onClose={() => setDeletingFolder(null)}
        onConfirm={async (mode) => {
          if (!deletingFolder) return;
          await deleteFolder(deletingFolder.id, mode);
          toast.success(mode === "move" ? "Folder deleted — its files were kept" : "Folder deleted — its files are in Trash");
          refresh();
          if (window.location.pathname.includes(deletingFolder.id)) {
            navigate({ to: "/folders" });
          }
        }}
      />
    </VaultActionsContext.Provider>
  );
}

function DeleteFolderDialog({ folder, onClose, onConfirm }: { folder: FolderWithCounts | null; onClose: () => void; onConfirm: (mode: "move" | "trash") => Promise<void> }) {
  const [mode, setMode] = useState<"move" | "trash">("move");
  const [busy, setBusy] = useState(false);
  const empty = folder && folder.file_count === 0 && folder.subfolder_count === 0;
  const opts = [
    { value: "move" as const, icon: FolderInput, title: "Keep the contents", text: "Move its files and subfolders up one level." },
    { value: "trash" as const, icon: Trash2, title: "Delete the contents", text: "Move all files inside (including subfolders) to Trash." },
  ];
  return (
    <Dialog open={!!folder} onOpenChange={(o) => { if (!o && !busy) { onClose(); setMode("move"); } }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Delete “{folder?.name}”?</DialogTitle>
          <DialogDescription>
            {empty
              ? "This folder is empty."
              : `It contains ${folder?.file_count ?? 0} file${folder?.file_count === 1 ? "" : "s"}${folder?.subfolder_count ? ` and ${folder.subfolder_count} subfolder${folder.subfolder_count === 1 ? "" : "s"}` : ""}. What should happen to them?`}
          </DialogDescription>
        </DialogHeader>
        {!empty && (
          <div className="grid gap-2">
            {opts.map((o) => (
              <button
                key={o.value}
                type="button"
                onClick={() => setMode(o.value)}
                className={cn("flex items-start gap-3 rounded-xl border p-3.5 text-left transition-colors", mode === o.value ? "border-brand bg-accent/60" : "hover:bg-muted")}
              >
                <o.icon className={cn("mt-0.5 size-5", o.value === "trash" ? "text-destructive" : "text-brand")} />
                <span>
                  <span className="block text-sm font-semibold">{o.title}</span>
                  <span className="block text-xs text-muted-foreground">{o.text}</span>
                </span>
              </button>
            ))}
          </div>
        )}
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
          <Button
            variant="destructive"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm(empty ? "move" : mode);
                onClose();
                setMode("move");
              } catch (e) {
                toast.error(e instanceof Error ? e.message : "Couldn't delete folder");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" />} Delete folder
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { ConfirmDialog };

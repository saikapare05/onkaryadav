import { Link } from "@tanstack/react-router";
import { Folder, MoreVertical, Pencil, Trash2, FolderPlus } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/file-types";
import type { FolderWithCounts } from "@/lib/vault";
import { useVaultActions } from "./VaultActions";

export function FolderCard({ folder }: { folder: FolderWithCounts }) {
  const a = useVaultActions();
  return (
    <div className="group relative rounded-2xl border bg-card p-4 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-lift">
      <Link to="/folders/$folderId" params={{ folderId: folder.id }} className="absolute inset-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Open ${folder.name}`} />
      <div className="flex items-start justify-between">
        <span className="grid size-11 place-items-center rounded-xl bg-accent text-accent-foreground transition-transform group-hover:scale-105">
          <Folder className="size-5 fill-current/20" />
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative z-10 size-8 text-muted-foreground" aria-label="Folder actions"><MoreVertical /></Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => a.newFolder(folder.id)}><FolderPlus /> New subfolder</DropdownMenuItem>
            <DropdownMenuItem onClick={() => a.renameFolder(folder)}><Pencil /> Rename</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => a.deleteFolder(folder)} className="text-destructive focus:text-destructive"><Trash2 /> Delete</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <p className="mt-3 truncate text-sm font-semibold">{folder.name}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">
        {folder.file_count} file{folder.file_count === 1 ? "" : "s"}
        {folder.subfolder_count > 0 && ` · ${folder.subfolder_count} folder${folder.subfolder_count === 1 ? "" : "s"}`}
        {folder.total_size > 0 && ` · ${formatBytes(folder.total_size)}`}
      </p>
    </div>
  );
}

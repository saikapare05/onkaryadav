import { formatDistanceToNow, format } from "date-fns";
import { Download, Eye, FolderInput, Info, MoreVertical, Pencil, Star, Trash2 } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CATEGORY_LABEL, formatBytes, type FileCategory } from "@/lib/file-types";
import type { VaultFile } from "@/lib/vault";
import { FileIcon } from "./FileIcon";
import { useVaultActions } from "./VaultActions";

export function FileMenu({ file, align = "end" }: { file: VaultFile; align?: "start" | "end" }) {
  const a = useVaultActions();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8 shrink-0 text-muted-foreground" aria-label="File actions" onClick={(e) => e.stopPropagation()}>
          <MoreVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-48" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onClick={() => a.preview(file)}><Eye /> Preview</DropdownMenuItem>
        <DropdownMenuItem onClick={() => a.download(file)}><Download /> Download</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => a.rename(file)}><Pencil /> Rename</DropdownMenuItem>
        <DropdownMenuItem onClick={() => a.move(file)}><FolderInput /> Move to…</DropdownMenuItem>
        <DropdownMenuItem onClick={() => a.toggleFavorite(file)}>
          <Star className={cn(file.is_favorite && "fill-warning text-warning")} /> {file.is_favorite ? "Remove star" : "Add star"}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => a.info(file)}><Info /> File info</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => a.trash(file)} className="text-destructive focus:text-destructive"><Trash2 /> Move to Trash</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function FileCard({ file, thumb, folderName }: { file: VaultFile; thumb?: string | undefined; folderName?: string | undefined }) {
  const a = useVaultActions();
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => a.preview(file)}
      onKeyDown={(e) => e.key === "Enter" && a.preview(file)}
      className="group relative flex cursor-pointer flex-col overflow-hidden rounded-2xl border bg-card shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <div className="relative grid aspect-[4/3] place-items-center overflow-hidden bg-surface">
        {thumb ? (
          <img src={thumb} alt="" loading="lazy" className="size-full object-cover transition-transform duration-300 group-hover:scale-105" />
        ) : (
          <FileIcon category={file.category} size="lg" />
        )}
        <span className="absolute left-2.5 top-2.5 rounded-md bg-card/90 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-muted-foreground backdrop-blur">
          {file.extension}
        </span>
        {file.is_favorite && (
          <Star className="absolute right-2.5 top-2.5 size-4 fill-warning text-warning drop-shadow" />
        )}
      </div>
      <div className="flex items-start gap-2 p-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold" title={file.original_name}>{file.original_name}</p>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {formatBytes(file.size)} · {formatDistanceToNow(new Date(file.created_at), { addSuffix: true })}
          </p>
          {folderName && <p className="mt-0.5 truncate text-xs text-muted-foreground">{folderName}</p>}
        </div>
        <FileMenu file={file} />
      </div>
    </div>
  );
}

export function FileRow({ file, folderName, dateLabel = "uploaded" }: { file: VaultFile; folderName?: string | undefined; dateLabel?: "uploaded" | "opened" }) {
  const a = useVaultActions();
  const date = dateLabel === "opened" && file.last_opened_at ? file.last_opened_at : file.created_at;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => a.preview(file)}
      onKeyDown={(e) => e.key === "Enter" && a.preview(file)}
      className="group grid cursor-pointer grid-cols-[1fr_auto] items-center gap-3 px-3 py-2.5 transition-colors hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none sm:grid-cols-[minmax(0,1fr)_120px_100px_140px_auto] sm:px-4"
    >
      <div className="flex min-w-0 items-center gap-3">
        <FileIcon category={file.category} size="sm" />
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 truncate text-sm font-medium">
            <span className="truncate">{file.original_name}</span>
            {file.is_favorite && <Star className="size-3.5 shrink-0 fill-warning text-warning" />}
          </p>
          <p className="truncate text-xs text-muted-foreground sm:hidden">
            {formatBytes(file.size)} · {format(new Date(date), "d MMM yyyy")}
          </p>
          {folderName && <p className="hidden truncate text-xs text-muted-foreground sm:block">{folderName}</p>}
        </div>
      </div>
      <span className="hidden truncate text-xs text-muted-foreground sm:block">{CATEGORY_LABEL[file.category as FileCategory] ?? "File"} · .{file.extension}</span>
      <span className="hidden font-mono text-xs text-muted-foreground sm:block">{formatBytes(file.size)}</span>
      <span className="hidden text-xs text-muted-foreground sm:block">{format(new Date(date), "d MMM yyyy, HH:mm")}</span>
      <FileMenu file={file} />
    </div>
  );
}

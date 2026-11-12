import { formatDistanceToNow } from "date-fns";
import { Upload, Download, Pencil, Trash2, RotateCcw, FolderPlus, FolderInput, Star, StarOff, Eye, FolderX, Flame, Activity as ActivityIcon } from "lucide-react";
import type { Activity } from "@/lib/vault";

const ICONS: Record<string, typeof Upload> = {
  upload: Upload, download: Download, rename: Pencil, delete: Trash2, restore: RotateCcw, move: FolderInput,
  favorite: Star, unfavorite: StarOff, open: Eye, folder_create: FolderPlus, folder_rename: Pencil, folder_delete: FolderX,
  permanent_delete: Flame,
};

export function ActivityList({ items }: { items: Activity[] }) {
  if (!items.length) return <p className="py-8 text-center text-sm text-muted-foreground">No activity yet.</p>;
  return (
    <ol className="relative space-y-4 before:absolute before:inset-y-1 before:left-[15px] before:w-px before:bg-border">
      {items.map((a) => {
        const Icon = ICONS[a.action] ?? ActivityIcon;
        return (
          <li key={a.id} className="relative flex gap-3">
            <span className="relative z-10 grid size-8 shrink-0 place-items-center rounded-full border bg-card text-muted-foreground">
              <Icon className="size-3.5" />
            </span>
            <div className="min-w-0 pt-1">
              <p className="line-clamp-2 text-sm">{a.description}</p>
              <p className="text-xs text-muted-foreground" title={new Date(a.created_at).toLocaleString()}>
                {formatDistanceToNow(new Date(a.created_at), { addSuffix: true })}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

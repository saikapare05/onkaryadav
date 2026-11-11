import { FileText, FileImage, FileSpreadsheet, Presentation, FileArchive, FileCode2, File, FileType2, Folder } from "lucide-react";
import { cn } from "@/lib/utils";
import type { FileCategory } from "@/lib/file-types";

const ICONS: Record<FileCategory, typeof File> = {
  pdf: FileType2,
  image: FileImage,
  word: FileText,
  excel: FileSpreadsheet,
  powerpoint: Presentation,
  archive: FileArchive,
  text: FileCode2,
  other: File,
};

const TONES: Record<FileCategory, string> = {
  pdf: "bg-cat-pdf/12 text-cat-pdf",
  image: "bg-cat-image/12 text-cat-image",
  word: "bg-cat-word/12 text-cat-word",
  excel: "bg-cat-excel/12 text-cat-excel",
  powerpoint: "bg-cat-powerpoint/12 text-cat-powerpoint",
  archive: "bg-cat-archive/12 text-cat-archive",
  text: "bg-cat-text/12 text-cat-text",
  other: "bg-cat-other/12 text-cat-other",
};

export function FileIcon({ category, className, size = "md" }: { category: string; className?: string; size?: "sm" | "md" | "lg" }) {
  const cat = (category in ICONS ? category : "other") as FileCategory;
  const Icon = ICONS[cat];
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-xl",
        TONES[cat],
        size === "sm" && "size-8 rounded-lg [&_svg]:size-4",
        size === "md" && "size-10 [&_svg]:size-5",
        size === "lg" && "size-14 rounded-2xl [&_svg]:size-7",
        className,
      )}
    >
      <Icon />
    </span>
  );
}

export function FolderIcon({ className }: { className?: string }) {
  return (
    <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground [&_svg]:size-5", className)}>
      <Folder className="fill-current/20" />
    </span>
  );
}

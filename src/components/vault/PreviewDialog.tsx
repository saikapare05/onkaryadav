import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Download, Expand, Info, Loader2, Star, X, FileQuestion } from "lucide-react";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CATEGORY_LABEL, formatBytes, previewKind, type FileCategory } from "@/lib/file-types";
import { signedUrl, type VaultFile } from "@/lib/vault";
import { FileIcon } from "./FileIcon";

const PdfViewer = lazy(() => import("./viewers/PdfViewer"));
const ImageViewer = lazy(() => import("./viewers/ImageViewer"));
const DocxViewer = lazy(() => import("./viewers/DocxViewer"));
const SheetViewer = lazy(() => import("./viewers/SheetViewer"));
const TextViewer = lazy(() => import("./viewers/TextViewer"));

export function PreviewDialog({
  file,
  onClose,
  onDownload,
  onToggleFavorite,
  onInfo,
}: {
  file: VaultFile | null;
  onClose: () => void;
  onDownload: (f: VaultFile) => void;
  onToggleFavorite: (f: VaultFile) => void;
  onInfo: (f: VaultFile) => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const kind = file ? previewKind(file.extension) : "none";

  useEffect(() => {
    setUrl(null);
    setErr(null);
    if (!file || kind === "none") return;
    let alive = true;
    signedUrl(file.storage_path, { expiresIn: 600 })
      .then((u) => alive && setUrl(u))
      .catch((e: Error) => alive && setErr(e.message));
    return () => {
      alive = false;
    };
  }, [file, kind]);

  return (
    <Dialog open={!!file} onOpenChange={(o) => !o && onClose()}>
      <DialogContent hideClose className="flex h-[92dvh] max-w-6xl flex-col gap-0 overflow-hidden p-0">
        {file && (
          <div ref={box} className="flex h-full min-h-0 flex-col bg-card">
            <div className="flex items-center gap-3 border-b px-3 py-2.5 sm:px-4">
              <FileIcon category={file.category} size="sm" />
              <div className="min-w-0 flex-1">
                <DialogTitle className="truncate text-sm font-semibold">{file.original_name}</DialogTitle>
                <DialogDescription className="text-xs">
                  {CATEGORY_LABEL[file.category as FileCategory] ?? "File"} · {formatBytes(file.size)}
                </DialogDescription>
              </div>
              <div className="flex items-center gap-0.5">
                <Button size="icon" variant="ghost" onClick={() => onToggleFavorite(file)} aria-label={file.is_favorite ? "Remove star" : "Star"}>
                  <Star className={cn(file.is_favorite && "fill-warning text-warning")} />
                </Button>
                <Button size="icon" variant="ghost" onClick={() => onInfo(file)} aria-label="File info"><Info /></Button>
                <Button size="icon" variant="ghost" className="hidden sm:inline-flex" onClick={() => box.current?.requestFullscreen?.()} aria-label="Full screen"><Expand /></Button>
                <Button size="sm" variant="brand" className="mx-1" onClick={() => onDownload(file)}>
                  <Download /> <span className="hidden sm:inline">Download</span>
                </Button>
                <Button size="icon" variant="ghost" onClick={onClose} aria-label="Close preview"><X /></Button>
              </div>
            </div>
            <div className="min-h-0 flex-1 bg-surface">
              {kind === "none" ? (
                <Unsupported file={file} onDownload={onDownload} />
              ) : err ? (
                <p className="p-10 text-center text-sm text-destructive">{err}</p>
              ) : !url ? (
                <Loading />
              ) : (
                <Suspense fallback={<Loading />}>
                  {kind === "pdf" && <PdfViewer url={url} />}
                  {kind === "image" && <ImageViewer url={url} name={file.original_name} />}
                  {kind === "docx" && <DocxViewer url={url} />}
                  {kind === "sheet" && <SheetViewer url={url} />}
                  {kind === "text" && <TextViewer url={url} ext={file.extension} />}
                  {kind === "media" &&
                    (["mp3", "wav", "m4a"].includes(file.extension) ? (
                      <div className="grid h-full place-items-center p-6"><audio src={url} controls className="w-full max-w-lg" /></div>
                    ) : (
                      <div className="grid h-full place-items-center bg-foreground/90 p-2"><video src={url} controls className="max-h-full max-w-full" /></div>
                    ))}
                </Suspense>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Loading() {
  return (
    <div className="grid h-full min-h-64 place-items-center">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  );
}

function Unsupported({ file, onDownload }: { file: VaultFile; onDownload: (f: VaultFile) => void }) {
  return (
    <div className="grid h-full place-items-center p-6">
      <div className="w-full max-w-sm rounded-2xl border bg-card p-6 text-center shadow-card">
        <FileIcon category={file.category} size="lg" className="mx-auto" />
        <h3 className="mt-4 truncate font-semibold">{file.original_name}</h3>
        <p className="mt-1 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <FileQuestion className="size-3.5" /> Preview isn't available for .{file.extension} files
        </p>
        <dl className="mt-5 grid grid-cols-2 gap-y-2 text-left text-sm">
          <dt className="text-muted-foreground">Type</dt><dd className="text-right font-medium uppercase">{file.extension}</dd>
          <dt className="text-muted-foreground">Size</dt><dd className="text-right font-medium">{formatBytes(file.size)}</dd>
          <dt className="text-muted-foreground">Uploaded</dt><dd className="text-right font-medium">{format(new Date(file.created_at), "d MMM yyyy")}</dd>
        </dl>
        <Button variant="brand" className="mt-6 w-full" onClick={() => onDownload(file)}><Download /> Download</Button>
      </div>
    </div>
  );
}

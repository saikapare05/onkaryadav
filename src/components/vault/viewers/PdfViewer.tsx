import { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { ChevronLeft, ChevronRight, Loader2, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

export default function PdfViewer({ url }: { url: string }) {
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [scale, setScale] = useState(1);
  const [width, setWidth] = useState(800);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(Math.min(el.clientWidth - 32, 900)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-center gap-2 border-b bg-card px-3 py-2">
        <Button size="icon" variant="ghost" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft />
        </Button>
        <span className="min-w-24 text-center font-mono text-xs text-muted-foreground">
          {pages ? `${page} / ${pages}` : "—"}
        </span>
        <Button size="icon" variant="ghost" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages} aria-label="Next page">
          <ChevronRight />
        </Button>
        <span className="mx-2 h-5 w-px bg-border" />
        <Button size="icon" variant="ghost" onClick={() => setScale((s) => Math.max(0.5, +(s - 0.25).toFixed(2)))} aria-label="Zoom out">
          <Minus />
        </Button>
        <span className="w-12 text-center font-mono text-xs text-muted-foreground">{Math.round(scale * 100)}%</span>
        <Button size="icon" variant="ghost" onClick={() => setScale((s) => Math.min(3, +(s + 0.25).toFixed(2)))} aria-label="Zoom in">
          <Plus />
        </Button>
      </div>
      <div ref={wrap} className="flex-1 overflow-auto bg-surface p-4">
        <Document
          file={url}
          onLoadSuccess={({ numPages }) => setPages(numPages)}
          loading={<Spinner />}
          error={<p className="p-10 text-center text-sm text-muted-foreground">This PDF couldn't be displayed. You can still download it.</p>}
          className="flex justify-center"
        >
          <Page
            pageNumber={page}
            width={width}
            scale={scale}
            renderTextLayer={false}
            renderAnnotationLayer={false}
            loading={<Spinner />}
            className="overflow-hidden rounded-lg shadow-lift"
          />
        </Document>
      </div>
    </div>
  );
}

function Spinner() {
  return (
    <div className="grid h-64 place-items-center">
      <Loader2 className="size-6 animate-spin text-muted-foreground" />
    </div>
  );
}

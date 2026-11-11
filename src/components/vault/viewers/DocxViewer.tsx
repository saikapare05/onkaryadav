import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

export default function DocxViewer({ url }: { url: string }) {
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [{ default: mammoth }, buf] = await Promise.all([
          import("mammoth"),
          fetch(url).then((r) => r.arrayBuffer()),
        ]);
        const res = await mammoth.convertToHtml({ arrayBuffer: buf });
        if (alive) setHtml(res.value || "<p><em>This document is empty.</em></p>");
      } catch {
        if (alive) setError(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [url]);

  if (error) return <p className="p-10 text-center text-sm text-muted-foreground">This document couldn't be displayed. You can still download it.</p>;
  if (html === null) return <div className="grid h-64 place-items-center"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>;

  // Rendered in a sandboxed frame (no scripts) so document content can't touch the app.
  const doc = `<!doctype html><html><head><meta charset="utf-8"><style>
    body{font-family:Georgia,'Times New Roman',serif;color:#1d2433;line-height:1.6;max-width:760px;margin:0 auto;padding:48px 40px;background:#fff}
    img{max-width:100%;height:auto} table{border-collapse:collapse;width:100%} td,th{border:1px solid #d6dae3;padding:6px 8px}
    h1,h2,h3{font-family:system-ui,sans-serif;color:#141b33} a{color:#5b3fd1}
  </style></head><body>${html}</body></html>`;
  return (
    <div className="h-full overflow-hidden bg-surface p-3 sm:p-6">
      <iframe title="Document preview" sandbox="" srcDoc={doc} className="mx-auto h-full w-full max-w-4xl rounded-lg border bg-card shadow-lift" />
    </div>
  );
}

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

const MAX = 1024 * 1024;

export default function TextViewer({ url, ext }: { url: string; ext: string }) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    fetch(url)
      .then((r) => r.text())
      .then((t) => {
        let out = t.length > MAX ? t.slice(0, MAX) + "\n\n… (truncated — download to see the full file)" : t;
        if (ext === "json") {
          try {
            out = JSON.stringify(JSON.parse(t), null, 2);
          } catch {
            /* keep raw */
          }
        }
        if (alive) setText(out);
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, [url, ext]);
  if (error) return <p className="p-10 text-center text-sm text-muted-foreground">This file couldn't be displayed.</p>;
  if (text === null) return <div className="grid h-64 place-items-center"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>;
  return (
    <div className="h-full overflow-auto bg-card p-5">
      <pre className="font-mono text-xs leading-relaxed whitespace-pre-wrap break-words text-foreground">{text}</pre>
    </div>
  );
}

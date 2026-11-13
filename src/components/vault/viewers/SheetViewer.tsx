import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Sheet = { name: string; rows: (string | number | boolean | null)[][]; truncated: boolean };
const MAX_ROWS = 500;

export default function SheetViewer({ url }: { url: string }) {
  const [sheets, setSheets] = useState<Sheet[] | null>(null);
  const [active, setActive] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [XLSX, buf] = await Promise.all([import("xlsx"), fetch(url).then((r) => r.arrayBuffer())]);
        const wb = XLSX.read(buf, { type: "array" });
        const out = wb.SheetNames.slice(0, 20).map((name) => {
          const rows = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(wb.Sheets[name]!, { header: 1, defval: "" });
          return { name, rows: rows.slice(0, MAX_ROWS), truncated: rows.length > MAX_ROWS };
        });
        if (alive) setSheets(out);
      } catch {
        if (alive) setError(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [url]);

  if (error) return <p className="p-10 text-center text-sm text-muted-foreground">This spreadsheet couldn't be displayed. You can still download it.</p>;
  if (!sheets) return <div className="grid h-64 place-items-center"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>;
  const sheet = sheets[active] ?? sheets[0];
  if (!sheet) return <p className="p-10 text-center text-sm text-muted-foreground">This spreadsheet is empty.</p>;
  const cols = Math.max(0, ...sheet.rows.map((r) => r.length));

  return (
    <div className="flex h-full flex-col">
      {sheets.length > 1 && (
        <div className="flex gap-1 overflow-x-auto border-b bg-card px-3 py-2">
          {sheets.map((s, i) => (
            <button key={s.name} onClick={() => setActive(i)} className={cn("rounded-md px-3 py-1 text-xs font-medium whitespace-nowrap", i === active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted")}>
              {s.name}
            </button>
          ))}
        </div>
      )}
      <div className="flex-1 overflow-auto bg-card">
        {sheet.rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">This sheet is empty.</p>
        ) : (
          <table className="min-w-full border-collapse text-xs">
            <tbody>
              {sheet.rows.map((row, ri) => (
                <tr key={ri} className={ri === 0 ? "bg-muted font-semibold" : "hover:bg-muted/50"}>
                  <td className="sticky left-0 border-b border-r bg-muted px-2 py-1.5 text-right font-mono text-muted-foreground">{ri + 1}</td>
                  {Array.from({ length: cols }).map((_, ci) => (
                    <td key={ci} className="max-w-xs truncate border-b border-r px-3 py-1.5">{String(row[ci] ?? "")}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {sheet.truncated && <p className="p-3 text-center text-xs text-muted-foreground">Showing the first {MAX_ROWS} rows. Download the file to see everything.</p>}
      </div>
    </div>
  );
}

import { useMemo, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, FolderInput, Loader2, Search, ShieldCheck, Sparkles, Wand2, Check, FileSearch } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatBytes } from "@/lib/file-types";
import { fetchFolders, moveFile, qk, renameFile, type VaultFile } from "@/lib/vault";
import { analyzeDocument, smartSearch, suggestOrganization, type DocAnalysis } from "@/lib/ai.functions";
import { extractForAi } from "@/lib/extract-text";
import { useProfile } from "@/hooks/use-profile";
import { PageHeader } from "@/components/vault/PageHeader";
import { FileIcon } from "@/components/vault/FileIcon";
import { FileRow } from "@/components/vault/FileItem";
import { EmptyState } from "@/components/vault/EmptyState";
import { invalidateVault, useVaultActions } from "@/components/vault/VaultActions";

export const Route = createFileRoute("/_authenticated/_app/ai")({
  head: () => ({ meta: [
    { title: "AI Assistant – Onkar Yadav" },
    { name: "description", content: "Smart, opt-in tools for your documents." },
    { property: "og:title", content: "AI Assistant – Onkar Yadav" },
    { property: "og:description", content: "Smart, opt-in tools for your documents." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AiPage,
});

function AiPage() {
  const { data: profile, isLoading } = useProfile();
  return (
    <>
      <PageHeader title={<span className="flex items-center gap-2"><Sparkles className="size-6 text-brand" /> AI Assistant</span>} description="Optional smart tools. Nothing is sent to AI unless you ask." />
      {isLoading ? <Skeleton className="h-60 rounded-2xl" /> : !profile?.ai_enabled ? <AiConsent /> : (
        <Tabs defaultValue="search">
          <TabsList className="mb-5 h-auto flex-wrap justify-start">
            <TabsTrigger value="search"><Search className="mr-1.5 size-4" /> Smart search</TabsTrigger>
            <TabsTrigger value="analyze"><Wand2 className="mr-1.5 size-4" /> Analyze a document</TabsTrigger>
            <TabsTrigger value="organize"><FolderInput className="mr-1.5 size-4" /> Organize</TabsTrigger>
            <TabsTrigger value="duplicates"><Copy className="mr-1.5 size-4" /> Duplicates</TabsTrigger>
          </TabsList>
          <TabsContent value="search"><SmartSearch /></TabsContent>
          <TabsContent value="analyze"><Analyze /></TabsContent>
          <TabsContent value="organize"><Organize /></TabsContent>
          <TabsContent value="duplicates"><Duplicates /></TabsContent>
        </Tabs>
      )}
    </>
  );
}

function AiConsent() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  async function enable() {
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from("profiles").update({ ai_enabled: true }).eq("id", u.user!.id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: qk.profile });
    toast.success("AI features turned on");
  }
  return (
    <div className="mx-auto max-w-2xl rounded-3xl border bg-card p-6 shadow-card sm:p-8">
      <span className="grid size-12 place-items-center rounded-2xl bg-gradient-brand text-primary-foreground shadow-glow dark:text-foreground"><ShieldCheck className="size-6" /></span>
      <h2 className="mt-5 text-xl font-semibold">Turn on AI features?</h2>
      <p className="mt-2 text-sm text-muted-foreground">AI is off by default to keep your documents private. If you turn it on:</p>
      <ul className="mt-4 space-y-2.5 text-sm">
        <li className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-success" /> <span><b>Smart search</b> and <b>Organize</b> send only file names, types, folders and dates — never file contents.</span></li>
        <li className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-success" /> <span><b>Analyze</b> reads a document's text only when you pick that file and press Analyze.</span></li>
        <li className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-success" /> <span>Nothing is processed automatically, and the AI provider doesn't keep your data.</span></li>
        <li className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-success" /> <span>You can turn it off any time in Settings. All normal file features keep working either way.</span></li>
      </ul>
      <Button variant="brand" size="xl" className="mt-7" onClick={enable} disabled={busy}>{busy && <Loader2 className="animate-spin" />} Turn on AI features</Button>
    </div>
  );
}

function SmartSearch() {
  const search = useServerFn(smartSearch);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ files: VaultFile[]; explanation: string } | null>(null);
  const examples = ["Show my education certificates", "Invoices from this year", "Photos I uploaded recently", "My resume"];

  async function run(query: string) {
    if (query.trim().length < 2) return;
    setBusy(true);
    try {
      const res = await search({ data: { query } });
      let files: VaultFile[] = [];
      if (res.ids.length) {
        const { data } = await supabase.from("files").select("*").in("id", res.ids);
        const order = new Map(res.ids.map((id, i) => [id, i]));
        files = (data ?? []).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
      }
      setResult({ files, explanation: res.explanation });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Search failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); run(q); }} className="flex gap-2">
        <div className="relative flex-1">
          <Sparkles className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-brand" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ask in plain words, e.g. “Show my education certificates”" className="h-12 rounded-xl bg-card pl-10" />
        </div>
        <Button type="submit" variant="brand" className="h-12 rounded-xl px-5" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Search />} Search</Button>
      </form>
      <div className="flex flex-wrap gap-2">
        {examples.map((ex) => (
          <button key={ex} onClick={() => { setQ(ex); run(ex); }} className="rounded-full border bg-card px-3 py-1.5 text-xs text-muted-foreground hover:border-brand/40 hover:text-foreground">{ex}</button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Uses file names, types, folders, dates and any AI summaries you've created. Tip: analyze important documents first for better results.</p>
      {result && (
        <div className="space-y-3">
          <p className="rounded-xl bg-accent/60 px-4 py-3 text-sm">{result.explanation}</p>
          {result.files.length > 0 && (
            <div className="divide-y overflow-hidden rounded-2xl border bg-card shadow-card">
              {result.files.map((f) => <FileRow key={f.id} file={f} />)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const ANALYZABLE = ["pdf", "docx", "txt", "md", "csv", "json", "xml", "rtf", "xlsx", "xls", "png", "jpg", "jpeg", "webp", "gif"];

function Analyze() {
  const qc = useQueryClient();
  const analyze = useServerFn(analyzeDocument);
  const actions = useVaultActions();
  const [filter, setFilter] = useState("");
  const [selected, setSelected] = useState<VaultFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<(DocAnalysis & { suggested_folder_id: string | null; extension: string }) | null>(null);
  const { data: files, isLoading } = useQuery({
    queryKey: [...qk.files, "analyzable"],
    queryFn: async () => {
      const { data } = await supabase.from("files").select("*").eq("is_deleted", false).in("extension", ANALYZABLE).order("created_at", { ascending: false }).limit(300);
      return data ?? [];
    },
  });
  const { data: folders = [] } = useQuery({ queryKey: qk.folders, queryFn: fetchFolders });
  const shown = useMemo(() => (files ?? []).filter((f) => f.original_name.toLowerCase().includes(filter.toLowerCase())), [files, filter]);

  async function run(f: VaultFile) {
    setSelected(f);
    setResult(null);
    setBusy(true);
    try {
      const payload = await extractForAi(f);
      const res = await analyze({ data: { fileId: f.id, ...payload } });
      setResult(res);
      invalidateVault(qc);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Analysis failed");
    } finally {
      setBusy(false);
    }
  }

  async function applyName() {
    if (!selected || !result) return;
    const name = `${result.suggested_name}.${result.extension}`;
    try {
      await renameFile(selected.id, name);
      setSelected({ ...selected, original_name: name });
      toast.success("File renamed");
      invalidateVault(qc);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't rename");
    }
  }
  async function applyFolder() {
    if (!selected || !result?.suggested_folder_id) return;
    try {
      await moveFile(selected.id, result.suggested_folder_id);
      setSelected({ ...selected, folder_id: result.suggested_folder_id });
      toast.success(`Moved to “${result.suggested_folder}”`);
      invalidateVault(qc);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't move");
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div className="rounded-2xl border bg-card p-4 shadow-card">
        <p className="mb-3 text-sm font-semibold">Choose a document</p>
        <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter by name…" className="mb-3" />
        {isLoading ? <Skeleton className="h-40" /> : shown.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No PDFs, Word, text, spreadsheet or image files yet.</p>
        ) : (
          <ul className="max-h-[28rem] space-y-1 overflow-y-auto">
            {shown.map((f) => (
              <li key={f.id}>
                <button onClick={() => run(f)} disabled={busy} className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors ${selected?.id === f.id ? "bg-accent" : "hover:bg-muted"}`}>
                  <FileIcon category={f.category} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{f.original_name}</span>
                    <span className="block text-xs text-muted-foreground">{formatBytes(f.size)}{f.ai_summary ? " · analyzed" : ""}</span>
                  </span>
                  <Wand2 className="size-4 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="rounded-2xl border bg-card p-5 shadow-card">
        {!selected ? (
          <EmptyState icon={FileSearch} title="Pick a document to analyze" description="Get a summary, key details, a better file name and a folder suggestion." />
        ) : busy ? (
          <div className="grid min-h-64 place-items-center text-center">
            <div><Loader2 className="mx-auto size-7 animate-spin text-brand" /><p className="mt-3 text-sm text-muted-foreground">Reading “{selected.original_name}”…</p></div>
          </div>
        ) : result ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <FileIcon category={selected.category} />
              <div className="min-w-0"><p className="truncate font-semibold">{selected.original_name}</p><p className="text-xs text-brand">{result.document_type}</p></div>
            </div>
            <div><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Summary</p><p className="text-sm leading-relaxed">{result.summary}</p></div>
            {result.key_points.length > 0 && (
              <div><p className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Key details</p>
                <ul className="list-disc space-y-1 pl-5 text-sm">{result.key_points.map((k, i) => <li key={i}>{k}</li>)}</ul></div>
            )}
            <div className="flex flex-wrap gap-1.5">{result.tags.map((t) => <span key={t} className="rounded-full bg-accent px-2.5 py-0.5 text-xs text-accent-foreground">{t}</span>)}</div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">Suggested name</p>
                <p className="mt-0.5 truncate text-sm font-medium">{result.suggested_name}.{result.extension}</p>
                <Button size="sm" variant="soft" className="mt-2" onClick={applyName} disabled={selected.original_name === `${result.suggested_name}.${result.extension}`}>Apply name</Button>
              </div>
              <div className="rounded-xl border p-3">
                <p className="text-xs text-muted-foreground">Suggested folder</p>
                <p className="mt-0.5 truncate text-sm font-medium">{result.suggested_folder}</p>
                {result.suggested_folder_id ? (
                  <Button size="sm" variant="soft" className="mt-2" onClick={applyFolder} disabled={selected.folder_id === result.suggested_folder_id}>
                    {selected.folder_id === result.suggested_folder_id ? "Already there" : "Move there"}
                  </Button>
                ) : (
                  <Button size="sm" variant="soft" className="mt-2" onClick={() => actions.newFolder(null)}>Create a folder</Button>
                )}
              </div>
            </div>
            {folders.length === 0 && <p className="text-xs text-muted-foreground">Tip: create folders to get better suggestions.</p>}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Couldn't analyze this file. Try another one.</p>
        )}
      </div>
    </div>
  );
}

function Organize() {
  const qc = useQueryClient();
  const suggest = useServerFn(suggestOrganization);
  const [busy, setBusy] = useState(false);
  const [items, setItems] = useState<{ file: VaultFile; folderId: string; reason: string; done?: boolean }[] | null>(null);
  const { data: folders = [] } = useQuery({ queryKey: qk.folders, queryFn: fetchFolders });
  const fname = (id: string) => folders.find((f) => f.id === id)?.name ?? "folder";

  async function run() {
    setBusy(true);
    try {
      const res = await suggest();
      const ids = res.suggestions.map((s) => s.file_id);
      const { data } = ids.length ? await supabase.from("files").select("*").in("id", ids) : { data: [] as VaultFile[] };
      const byId = new Map((data ?? []).map((f) => [f.id, f]));
      setItems(res.suggestions.filter((s) => byId.has(s.file_id)).map((s) => ({ file: byId.get(s.file_id) as VaultFile, folderId: s.folder_id, reason: s.reason })));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't get suggestions");
    } finally {
      setBusy(false);
    }
  }
  async function apply(i: number) {
    if (!items) return;
    const it = items[i];
    if (!it) return;
    try {
      await moveFile(it.file.id, it.folderId);
      setItems(items.map((x, j) => (j === i ? { ...x, done: true } : x)));
      invalidateVault(qc);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't move");
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-card sm:flex-row sm:items-center">
        <div className="flex-1">
          <p className="font-semibold">Sort files that aren't in a folder</p>
          <p className="text-sm text-muted-foreground">Uses file names only. You approve each move.</p>
        </div>
        <Button variant="brand" onClick={run} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <Wand2 />} Suggest folders</Button>
      </div>
      {items && (items.length === 0 ? (
        <EmptyState icon={FolderInput} title="Nothing to organize" description="All your files are already in folders, or no confident matches were found." />
      ) : (
        <div className="divide-y overflow-hidden rounded-2xl border bg-card shadow-card">
          {items.map((it, i) => (
            <div key={it.file.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <FileIcon category={it.file.category} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{it.file.original_name}</p>
                  <p className="truncate text-xs text-muted-foreground">→ {fname(it.folderId)} · {it.reason}</p>
                </div>
              </div>
              <Button size="sm" variant={it.done ? "ghost" : "outline"} disabled={it.done} onClick={() => apply(i)}>{it.done ? <><Check /> Moved</> : "Move"}</Button>
            </div>
          ))}
          {items.some((x) => !x.done) && (
            <div className="flex justify-end bg-muted/40 px-4 py-3">
              <Button size="sm" variant="brand" onClick={async () => { for (let i = 0; i < items.length; i++) if (!items[i]?.done) await apply(i); }}>Apply all</Button>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function Duplicates() {
  const { data, isLoading } = useQuery({
    queryKey: [...qk.files, "duplicates"],
    queryFn: async () => {
      const { data } = await supabase.from("files").select("*").eq("is_deleted", false).not("content_hash", "is", null).order("created_at").limit(5000);
      const groups = new Map<string, VaultFile[]>();
      for (const f of data ?? []) groups.set(f.content_hash!, [...(groups.get(f.content_hash!) ?? []), f]);
      return [...groups.values()].filter((g) => g.length > 1);
    },
  });
  const wasted = (data ?? []).reduce((s, g) => s + g.slice(1).reduce((a, f) => a + f.size, 0), 0);
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Finds files with identical content (even if their names differ). Runs entirely in your vault — no AI needed.
        {wasted > 0 && <> You could free up <b className="text-foreground">{formatBytes(wasted)}</b>.</>}
      </p>
      {isLoading ? <Skeleton className="h-40 rounded-2xl" /> : !data?.length ? (
        <EmptyState icon={Copy} title="No duplicates found" description="Every file in your vault is unique." />
      ) : data.map((g) => (
        <div key={g[0]?.content_hash} className="overflow-hidden rounded-2xl border bg-card shadow-card">
          <p className="border-b bg-muted/50 px-4 py-2 text-xs font-medium text-muted-foreground">{g.length} identical copies · {formatBytes(g[0]?.size ?? 0)} each</p>
          <div className="divide-y">{g.map((f) => <FileRow key={f.id} file={f} />)}</div>
        </div>
      ))}
      {data && data.length > 0 && <p className="text-xs text-muted-foreground">Use the ⋮ menu to move extra copies to Trash. <Link to="/trash" className="text-brand hover:underline">Open Trash</Link></p>}
    </div>
  );
}

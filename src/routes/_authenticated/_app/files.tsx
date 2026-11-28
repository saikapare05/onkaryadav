import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { Files, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/vault/PageHeader";
import { FileBrowser } from "@/components/vault/FileBrowser";
import { useUpload } from "@/components/vault/UploadProvider";

const filters = ["all", "pdf", "image", "word", "excel", "powerpoint", "archive", "text", "other"] as const;
const sorts = ["newest", "oldest", "name-asc", "name-desc", "largest", "smallest"] as const;

export const Route = createFileRoute("/_authenticated/_app/files")({
  validateSearch: z.object({
    q: z.string().optional(),
    type: z.enum(filters).optional(),
    sort: z.enum(sorts).optional(),
  }),
  head: () => ({ meta: [
    { title: "All Files – Onkar Yadav" },
    { name: "description", content: "Browse, search and manage every file in your vault." },
    { property: "og:title", content: "All Files – Onkar Yadav" },
    { property: "og:description", content: "Browse, search and manage every file in your vault." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: AllFiles,
});

function AllFiles() {
  const { q, type = "all", sort = "newest" } = Route.useSearch();
  const navigate = useNavigate({ from: "/files" });
  const { openUpload } = useUpload();
  return (
    <>
      <PageHeader
        title={q ? `Results for “${q}”` : "All Files"}
        description={q ? "Matching file names, types and folders." : "Everything in your vault, in one place."}
        actions={
          <>
            {q && <Button variant="outline" onClick={() => navigate({ search: (s) => ({ ...s, q: undefined }) })}><X /> Clear search</Button>}
            <Button variant="brand" onClick={() => openUpload(null)}><Upload /> Upload</Button>
          </>
        }
      />
      <FileBrowser
        scope="all"
        search={q}
        filter={type}
        sort={sort}
        onFilterChange={(t) => navigate({ search: (s) => ({ ...s, type: t === "all" ? undefined : t }), replace: true })}
        onSortChange={(v) => navigate({ search: (s) => ({ ...s, sort: v === "newest" ? undefined : v }), replace: true })}
        empty={{ icon: Files, title: "Your vault is empty", description: "Upload PDFs, photos, documents and more — up to 50 MB each.", showUpload: true }}
      />
    </>
  );
}

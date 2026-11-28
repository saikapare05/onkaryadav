import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { FolderPlus, FolderTree, Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchFolders, qk } from "@/lib/vault";
import { PageHeader } from "@/components/vault/PageHeader";
import { FolderCard } from "@/components/vault/FolderCard";
import { EmptyState } from "@/components/vault/EmptyState";
import { FileBrowser } from "@/components/vault/FileBrowser";
import { useVaultActions } from "@/components/vault/VaultActions";

export const Route = createFileRoute("/_authenticated/_app/folders/")({
  head: () => ({ meta: [
    { title: "My Folders – Onkar Yadav" },
    { name: "description", content: "Organize your documents into folders." },
    { property: "og:title", content: "My Folders – Onkar Yadav" },
    { property: "og:description", content: "Organize your documents into folders." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: FoldersPage,
});

function FoldersPage() {
  const { data, isLoading } = useQuery({ queryKey: qk.folders, queryFn: fetchFolders });
  const a = useVaultActions();
  const root = (data ?? []).filter((f) => !f.parent_id);
  return (
    <>
      <PageHeader
        title="My Folders"
        description="Keep documents organized the way you think."
        actions={<Button variant="brand" onClick={() => a.newFolder(null)}><FolderPlus /> New folder</Button>}
      />
      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div>
      ) : root.length === 0 ? (
        <EmptyState icon={FolderTree} title="No folders yet" description="Create a folder to start organizing." action={<Button variant="brand" onClick={() => a.newFolder(null)}><FolderPlus /> New folder</Button>} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">{root.map((f) => <FolderCard key={f.id} folder={f} />)}</div>
      )}

      <h2 className="mb-4 mt-10 text-lg font-semibold">Not in a folder</h2>
      <FileBrowser scope="unfiled" showLocation={false} empty={{ icon: Inbox, title: "Everything is organized", description: "Files without a folder will show up here." }} />
    </>
  );
}

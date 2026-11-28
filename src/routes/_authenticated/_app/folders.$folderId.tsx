import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, FileQuestion, FolderOpen, FolderPlus, MoreHorizontal, Pencil, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { fetchFolders, folderPath, qk } from "@/lib/vault";
import { PageHeader } from "@/components/vault/PageHeader";
import { FolderCard } from "@/components/vault/FolderCard";
import { FileBrowser } from "@/components/vault/FileBrowser";
import { EmptyState } from "@/components/vault/EmptyState";
import { useUpload } from "@/components/vault/UploadProvider";
import { useVaultActions } from "@/components/vault/VaultActions";

export const Route = createFileRoute("/_authenticated/_app/folders/$folderId")({
  head: () => ({ meta: [
    { title: "Folder – Onkar Yadav" },
    { name: "description", content: "Files inside this folder." },
    { property: "og:title", content: "Folder – Onkar Yadav" },
    { property: "og:description", content: "Files inside this folder." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: FolderPage,
});

function FolderPage() {
  const { folderId } = Route.useParams();
  const { data: folders, isLoading } = useQuery({ queryKey: qk.folders, queryFn: fetchFolders });
  const { openUpload } = useUpload();
  const a = useVaultActions();
  const folder = folders?.find((f) => f.id === folderId);
  const children = (folders ?? []).filter((f) => f.parent_id === folderId);
  const path = folders ? folderPath(folders, folderId) : [];

  if (!isLoading && !folder) {
    return <EmptyState icon={FileQuestion} title="Folder not found" description="It may have been deleted." action={<Button asChild variant="outline"><Link to="/folders">Back to folders</Link></Button>} />;
  }

  return (
    <>
      <PageHeader
        title={<span className="flex items-center gap-2"><FolderOpen className="size-6 text-brand" />{folder?.name ?? "…"}</span>}
        description={folder ? `${folder.file_count} file${folder.file_count === 1 ? "" : "s"}` : undefined}
        actions={
          folder && (
            <>
              <Button variant="outline" onClick={() => a.newFolder(folderId)}><FolderPlus /> Subfolder</Button>
              <Button variant="brand" onClick={() => openUpload(folderId)}><Upload /> Upload here</Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild><Button variant="outline" size="icon" aria-label="Folder actions"><MoreHorizontal /></Button></DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => a.renameFolder(folder)}><Pencil /> Rename</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => a.deleteFolder(folder)} className="text-destructive focus:text-destructive"><Trash2 /> Delete folder</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </>
          )
        }
      >
        <nav className="mb-2 flex flex-wrap items-center gap-1 text-xs text-muted-foreground" aria-label="Breadcrumb">
          <Link to="/folders" className="hover:text-foreground">My Folders</Link>
          {path.map((p) => (
            <span key={p.id} className="flex items-center gap-1">
              <ChevronRight className="size-3" />
              {p.id === folderId ? <span className="text-foreground">{p.name}</span> : <Link to="/folders/$folderId" params={{ folderId: p.id }} className="hover:text-foreground">{p.name}</Link>}
            </span>
          ))}
        </nav>
      </PageHeader>

      {children.length > 0 && (
        <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">{children.map((f) => <FolderCard key={f.id} folder={f} />)}</div>
      )}
      <FileBrowser key={folderId} scope="folder" folderId={folderId} showLocation={false} empty={{ icon: FolderOpen, title: "This folder is empty", description: "Upload files here or move existing files into it.", showUpload: true }} />
    </>
  );
}

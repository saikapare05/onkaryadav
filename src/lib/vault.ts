import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { FileCategory } from "./file-types";

export const BUCKET = "vault";
export const PAGE_SIZE = 40;

export type VaultFile = Tables<"files">;
export type VaultFolder = Tables<"folders">;
export type Activity = Tables<"activities">;
export type Profile = Tables<"profiles">;

export type FolderWithCounts = {
  id: string;
  name: string;
  parent_id: string | null;
  created_at: string;
  updated_at: string;
  file_count: number;
  total_size: number;
  subfolder_count: number;
};

export type VaultStats = {
  total_files: number;
  used_bytes: number;
  active_bytes: number;
  trash_files: number;
  trash_bytes: number;
  pdf: number;
  image: number;
  word: number;
  excel: number;
  powerpoint: number;
  archive: number;
  other: number;
  favorites: number;
  storage_limit: number;
};

export type SortKey = "newest" | "oldest" | "name-asc" | "name-desc" | "largest" | "smallest";
export type FilterKey = "all" | FileCategory;

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name-asc", label: "Name: A to Z" },
  { value: "name-desc", label: "Name: Z to A" },
  { value: "largest", label: "Largest first" },
  { value: "smallest", label: "Smallest first" },
];

export const FILTER_OPTIONS: { value: FilterKey; label: string }[] = [
  { value: "all", label: "All files" },
  { value: "pdf", label: "PDF" },
  { value: "image", label: "Images" },
  { value: "word", label: "Word" },
  { value: "excel", label: "Excel" },
  { value: "powerpoint", label: "PowerPoint" },
  { value: "archive", label: "ZIP" },
  { value: "other", label: "Other" },
];

export const qk = {
  files: ["files"] as const,
  stats: ["stats"] as const,
  folders: ["folders"] as const,
  activity: ["activity"] as const,
  profile: ["profile"] as const,
  trash: ["trash"] as const,
};

function fail(error: { message: string } | null): asserts error is null {
  if (error) throw new Error(error.message);
}

export type FileQuery = {
  scope: "all" | "recent" | "starred" | "folder" | "unfiled";
  folderId?: string | undefined;
  search?: string | undefined;
  filter?: FilterKey | undefined;
  sort?: SortKey | undefined;
};

function escapeLike(s: string) {
  return s.replace(/[\\%_]/g, (m) => `\\${m}`).replace(/[,()]/g, " ");
}

export async function fetchFilesPage(q: FileQuery, page: number): Promise<VaultFile[]> {
  let query = supabase.from("files").select("*").eq("is_deleted", false);

  if (q.scope === "starred") query = query.eq("is_favorite", true);
  if (q.scope === "folder" && q.folderId) query = query.eq("folder_id", q.folderId);
  if (q.scope === "unfiled") query = query.is("folder_id", null);
  if (q.scope === "recent") query = query.not("last_opened_at", "is", null);

  if (q.filter && q.filter !== "all") {
    if (q.filter === "other") query = query.in("category", ["other", "text"]);
    else query = query.eq("category", q.filter);
  }

  const term = q.search?.trim();
  if (term) {
    const t = escapeLike(term.replace(/^\./, ""));
    const ors = [`original_name.ilike.%${t}%`, `extension.ilike.${t}%`, `category.ilike.${t}%`];
    const { data: matching } = await supabase.from("folders").select("id").ilike("name", `%${t}%`).limit(50);
    if (matching && matching.length) ors.push(`folder_id.in.(${matching.map((f) => f.id).join(",")})`);
    query = query.or(ors.join(","));
  }

  const sort = q.scope === "recent" ? "recent" : (q.sort ?? "newest");
  switch (sort) {
    case "recent":
      query = query.order("last_opened_at", { ascending: false });
      break;
    case "oldest":
      query = query.order("created_at", { ascending: true });
      break;
    case "name-asc":
      query = query.order("original_name", { ascending: true });
      break;
    case "name-desc":
      query = query.order("original_name", { ascending: false });
      break;
    case "largest":
      query = query.order("size", { ascending: false });
      break;
    case "smallest":
      query = query.order("size", { ascending: true });
      break;
    default:
      query = query.order("created_at", { ascending: false });
  }

  const from = page * PAGE_SIZE;
  const { data, error } = await query.range(from, from + PAGE_SIZE - 1);
  fail(error);
  return data ?? [];
}

export async function fetchRecentUploads(limit = 6) {
  const { data, error } = await supabase
    .from("files").select("*").eq("is_deleted", false)
    .order("created_at", { ascending: false }).limit(limit);
  fail(error);
  return data ?? [];
}

export async function fetchRecentlyOpened(limit = 6) {
  const { data, error } = await supabase
    .from("files").select("*").eq("is_deleted", false).not("last_opened_at", "is", null)
    .order("last_opened_at", { ascending: false }).limit(limit);
  fail(error);
  return data ?? [];
}

export async function fetchFavorites(limit = 6) {
  const { data, error } = await supabase
    .from("files").select("*").eq("is_deleted", false).eq("is_favorite", true)
    .order("updated_at", { ascending: false }).limit(limit);
  fail(error);
  return data ?? [];
}

export async function fetchTrash() {
  const { data, error } = await supabase
    .from("files").select("*").eq("is_deleted", true)
    .order("deleted_at", { ascending: false }).limit(1000);
  fail(error);
  return data ?? [];
}

export async function fetchStats(): Promise<VaultStats> {
  const { data, error } = await supabase.rpc("get_vault_stats");
  fail(error);
  return data as unknown as VaultStats;
}

export async function fetchFolders(): Promise<FolderWithCounts[]> {
  const { data, error } = await supabase.rpc("get_folders_with_counts");
  fail(error);
  return (data ?? []) as FolderWithCounts[];
}

export async function fetchActivity(limit = 12) {
  const { data, error } = await supabase
    .from("activities").select("*").order("created_at", { ascending: false }).limit(limit);
  fail(error);
  return data ?? [];
}

export async function fetchProfile(): Promise<Profile | null> {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return null;
  const { data, error } = await supabase.from("profiles").select("*").eq("id", u.user.id).maybeSingle();
  fail(error);
  return data;
}

// ---------- mutations ----------

export async function renameFile(id: string, name: string) {
  const { error } = await supabase.from("files").update({ original_name: name.trim() }).eq("id", id);
  fail(error);
}

export async function moveFile(id: string, folderId: string | null) {
  const { error } = await supabase.from("files").update({ folder_id: folderId }).eq("id", id);
  fail(error);
}

export async function setFavorite(id: string, value: boolean) {
  const { error } = await supabase.from("files").update({ is_favorite: value }).eq("id", id);
  fail(error);
}

export async function trashFile(id: string) {
  const { error } = await supabase.from("files").update({ is_deleted: true }).eq("id", id);
  fail(error);
}

export async function restoreFile(file: VaultFile) {
  // Return to its original folder when it still exists, otherwise to the vault root.
  let folderId = file.folder_id;
  if (folderId) {
    const { data } = await supabase.from("folders").select("id").eq("id", folderId).maybeSingle();
    if (!data) folderId = null;
  }
  const { error } = await supabase.from("files").update({ is_deleted: false, folder_id: folderId }).eq("id", file.id);
  fail(error);
}

export async function permanentlyDelete(files: Pick<VaultFile, "id" | "storage_path">[]) {
  for (let i = 0; i < files.length; i += 100) {
    const batch = files.slice(i, i + 100);
    const { error: sErr } = await supabase.storage.from(BUCKET).remove(batch.map((f) => f.storage_path));
    fail(sErr);
    const { error } = await supabase.from("files").delete().in("id", batch.map((f) => f.id));
    fail(error);
  }
}

export async function markOpened(id: string) {
  await supabase.from("files").update({ last_opened_at: new Date().toISOString() }).eq("id", id);
}

export async function logActivity(action: "download" | "open", file: VaultFile) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return;
  await supabase.from("activities").insert({
    user_id: u.user.id,
    action,
    file_id: file.id,
    description: `${action === "download" ? "Downloaded" : "Opened"} "${file.original_name}"`,
  });
}

export async function createFolder(name: string, parentId: string | null) {
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Not signed in");
  const { data, error } = await supabase
    .from("folders").insert({ name: name.trim(), parent_id: parentId, user_id: u.user.id }).select().single();
  fail(error);
  return data;
}

export async function renameFolder(id: string, name: string) {
  const { error } = await supabase.from("folders").update({ name: name.trim() }).eq("id", id);
  fail(error);
}

export async function deleteFolder(id: string, mode: "move" | "trash") {
  const { error } = await supabase.rpc("delete_folder", { _folder_id: id, _mode: mode });
  fail(error);
}

export async function signedUrl(path: string, opts?: { download?: string; expiresIn?: number }) {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, opts?.expiresIn ?? 300, opts?.download ? { download: opts.download } : undefined);
  fail(error);
  return data.signedUrl;
}

export async function downloadFile(file: VaultFile) {
  const url = await signedUrl(file.storage_path, { download: file.original_name, expiresIn: 60 });
  const a = document.createElement("a");
  a.href = url;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  void logActivity("download", file);
}

export async function findDuplicateByHash(hash: string) {
  const { data } = await supabase
    .from("files").select("id, original_name").eq("content_hash", hash).eq("is_deleted", false).limit(1);
  return data?.[0] ?? null;
}

/** Breadcrumb path from root to the given folder. */
export function folderPath(folders: FolderWithCounts[], id: string | null | undefined) {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const path: FolderWithCounts[] = [];
  let cur = id ? byId.get(id) : undefined;
  let guard = 0;
  while (cur && guard++ < 50) {
    path.unshift(cur);
    cur = cur.parent_id ? byId.get(cur.parent_id) : undefined;
  }
  return path;
}

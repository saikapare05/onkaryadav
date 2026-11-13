import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

type Ctx = { supabase: import("@supabase/supabase-js").SupabaseClient<import("@/integrations/supabase/types").Database>; userId: string };

async function assertAiEnabled({ supabase, userId }: Ctx) {
  const { data } = await supabase.from("profiles").select("ai_enabled").eq("id", userId).maybeSingle();
  if (!data?.ai_enabled) throw new Error("AI features are turned off. Turn them on in Settings → AI & privacy.");
}

async function folderNames({ supabase }: Ctx) {
  const { data } = await supabase.from("folders").select("id, name, parent_id").order("name");
  return data ?? [];
}

export type DocAnalysis = {
  summary: string;
  document_type: string;
  suggested_name: string;
  suggested_folder: string;
  key_points: string[];
  tags: string[];
};

/** Analyze one document the user explicitly chose. Content is extracted in the browser and sent only on request. */
export const analyzeDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      fileId: z.string().uuid(),
      text: z.string().max(40000).optional(),
      imageDataUrl: z.string().max(6_000_000).regex(/^data:image\/(png|jpe?g|webp|gif);base64,/).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAiEnabled(context);
    const { data: file, error } = await context.supabase.from("files").select("id, original_name, extension, category, size").eq("id", data.fileId).maybeSingle();
    if (error || !file) throw new Error("File not found");
    const folders = await folderNames(context);
    const { askJson } = await import("./ai.server");

    const parts: Parameters<typeof askJson>[0]["parts"] = [
      {
        type: "input_text",
        text:
          `File name: ${file.original_name}\nType: .${file.extension} (${file.category})\n` +
          `Existing folders: ${folders.map((f) => f.name).join(", ") || "(none)"}\n\n` +
          (data.text ? `Document content (may be truncated):\n"""\n${data.text}\n"""` : data.imageDataUrl ? "The image is attached." : "Only the file name is available."),
      },
    ];
    if (data.imageDataUrl) parts.push({ type: "input_image", image_url: data.imageDataUrl, detail: "auto" });

    const result = await askJson<DocAnalysis>({
      name: "document_analysis",
      instructions:
        "You help a person organize their private document vault. Analyze the document and return: a 2-4 sentence plain-language summary; " +
        "a short document type (e.g. 'Degree certificate', 'Invoice', 'Resume'); a clear descriptive file name WITHOUT extension using words separated by spaces or underscores, no slashes; " +
        "the best matching folder from the existing folders list (exact name), or a short new folder name if none fit; up to 6 key facts (names, dates, amounts, IDs) found in the content; and 3-6 lowercase tags. " +
        "Never invent facts that are not in the content. Return JSON only.",
      parts,
      schema: {
        type: "object",
        additionalProperties: false,
        required: ["summary", "document_type", "suggested_name", "suggested_folder", "key_points", "tags"],
        properties: {
          summary: { type: "string" },
          document_type: { type: "string" },
          suggested_name: { type: "string" },
          suggested_folder: { type: "string" },
          key_points: { type: "array", items: { type: "string" } },
          tags: { type: "array", items: { type: "string" } },
        },
      },
    });

    result.suggested_name = result.suggested_name.replace(/[/\\<>:"|?*]/g, " ").replace(/\.[a-z0-9]{1,5}$/i, "").trim().slice(0, 200);
    await context.supabase.from("files").update({ ai_summary: result.summary, ai_tags: result.tags.slice(0, 8) }).eq("id", file.id);
    const match = folders.find((f) => f.name.toLowerCase() === result.suggested_folder.toLowerCase());
    return { ...result, suggested_folder_id: match?.id ?? null, extension: file.extension };
  });

/** Natural-language search over file metadata (names, types, folders, dates, AI summaries). */
export const smartSearch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ query: z.string().trim().min(2).max(300) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAiEnabled(context);
    const [{ data: files }, folders] = await Promise.all([
      context.supabase
        .from("files")
        .select("id, original_name, extension, category, folder_id, created_at, ai_summary, ai_tags, is_favorite")
        .eq("is_deleted", false)
        .order("created_at", { ascending: false })
        .limit(600),
      folderNames(context),
    ]);
    if (!files?.length) return { ids: [] as string[], explanation: "Your vault has no files yet." };
    const fname = new Map(folders.map((f) => [f.id, f.name]));
    const lines = files.map((f, i) =>
      [i, f.original_name, f.category, fname.get(f.folder_id ?? "") ?? "-", f.created_at.slice(0, 10), f.is_favorite ? "starred" : "", (f.ai_tags ?? []).join(" "), (f.ai_summary ?? "").slice(0, 160)].join(" | "),
    );
    const { askJson } = await import("./ai.server");
    const res = await askJson<{ matches: number[]; explanation: string }>({
      name: "file_search",
      instructions:
        "You search a person's private file list. Each line is: index | file name | category | folder | upload date | starred | tags | summary. " +
        "Return the indexes of files that match the request, best match first (max 50), and one short sentence explaining what you found. If nothing matches, return an empty list.",
      parts: [{ type: "input_text", text: `Request: ${data.query}\n\nFiles:\n${lines.join("\n")}` }],
      schema: {
        type: "object",
        additionalProperties: false,
        required: ["matches", "explanation"],
        properties: { matches: { type: "array", items: { type: "integer" } }, explanation: { type: "string" } },
      },
    });
    const ids = res.matches.filter((i) => i >= 0 && i < files.length).slice(0, 50).map((i) => files[i]!.id);
    return { ids: Array.from(new Set(ids)), explanation: res.explanation };
  });

/** Suggest folders for files that aren't in one yet, based on file names only. */
export const suggestOrganization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAiEnabled(context);
    const [{ data: files }, folders] = await Promise.all([
      context.supabase.from("files").select("id, original_name, category, ai_tags").eq("is_deleted", false).is("folder_id", null).limit(80),
      folderNames(context),
    ]);
    if (!files?.length) return { suggestions: [] as { file_id: string; folder_id: string; reason: string }[] };
    if (!folders.length) throw new Error("Create a few folders first so the AI has somewhere to put files.");
    const { askJson } = await import("./ai.server");
    const res = await askJson<{ suggestions: { file: number; folder: number; reason: string }[] }>({
      name: "organize",
      instructions:
        "Assign each file to the most suitable existing folder using its name, category and tags. Only include files with a reasonably confident match. " +
        "Return file index, folder index and a very short reason (max 8 words).",
      parts: [{
        type: "input_text",
        text: `Folders:\n${folders.map((f, i) => `${i}: ${f.name}`).join("\n")}\n\nFiles:\n${files.map((f, i) => `${i}: ${f.original_name} (${f.category}) ${(f.ai_tags ?? []).join(" ")}`).join("\n")}`,
      }],
      schema: {
        type: "object",
        additionalProperties: false,
        required: ["suggestions"],
        properties: {
          suggestions: {
            type: "array",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["file", "folder", "reason"],
              properties: { file: { type: "integer" }, folder: { type: "integer" }, reason: { type: "string" } },
            },
          },
        },
      },
    });
    return {
      suggestions: res.suggestions
        .filter((s) => files[s.file] && folders[s.folder])
        .map((s) => ({ file_id: files[s.file]!.id, folder_id: folders[s.folder]!.id, reason: s.reason })),
    };
  });

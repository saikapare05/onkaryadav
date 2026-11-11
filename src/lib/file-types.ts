export const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB per file

export type FileCategory =
  | "pdf"
  | "image"
  | "word"
  | "excel"
  | "powerpoint"
  | "archive"
  | "text"
  | "other";

const CATEGORY_BY_EXT: Record<string, FileCategory> = {
  pdf: "pdf",
  jpg: "image", jpeg: "image", png: "image", webp: "image", gif: "image", svg: "image",
  bmp: "image", heic: "image", avif: "image",
  doc: "word", docx: "word", odt: "word", rtf: "word",
  xls: "excel", xlsx: "excel", ods: "excel", csv: "excel",
  ppt: "powerpoint", pptx: "powerpoint", odp: "powerpoint",
  zip: "archive", rar: "archive", "7z": "archive", tar: "archive", gz: "archive",
  txt: "text", md: "text", json: "text", xml: "text",
  mp3: "other", wav: "other", m4a: "other", mp4: "other", mov: "other", webm: "other",
};

/** Must match public.allowed_extension() in the database. */
export const ALLOWED_EXTENSIONS = Object.keys(CATEGORY_BY_EXT);

export const ACCEPT_ATTR = ALLOWED_EXTENSIONS.map((e) => `.${e}`).join(",");

export function getExtension(name: string): string {
  const i = name.lastIndexOf(".");
  if (i <= 0 || i === name.length - 1) return "";
  return name.slice(i + 1).toLowerCase();
}

export function categoryOf(ext: string): FileCategory {
  return CATEGORY_BY_EXT[ext.toLowerCase()] ?? "other";
}

export function validateUpload(file: { name: string; size: number }): string | null {
  const ext = getExtension(file.name);
  if (!ext) return "File has no extension";
  if (!ALLOWED_EXTENSIONS.includes(ext)) return `.${ext} files are not supported`;
  if (file.size <= 0) return "File is empty";
  if (file.size > MAX_FILE_SIZE) return "File is larger than 50 MB";
  return null;
}

export function validateName(name: string): string | null {
  const n = name.trim();
  if (!n) return "Name can't be empty";
  if (n.length > 255) return "Name is too long";
  if (/[/\\<>:"|?*]/.test(n)) return 'Name can\'t contain / \\ < > : " | ? *';
  return null;
}

export function formatBytes(bytes: number, digits = 1): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const v = bytes / Math.pow(1024, i);
  return `${v.toFixed(i === 0 ? 0 : digits)} ${units[i]}`;
}

export const CATEGORY_LABEL: Record<FileCategory, string> = {
  pdf: "PDF",
  image: "Image",
  word: "Word",
  excel: "Spreadsheet",
  powerpoint: "Presentation",
  archive: "Archive",
  text: "Text",
  other: "Other",
};

export type PreviewKind = "pdf" | "image" | "docx" | "sheet" | "text" | "media" | "none";

export function previewKind(ext: string): PreviewKind {
  if (ext === "pdf") return "pdf";
  if (["jpg", "jpeg", "png", "webp", "gif", "svg", "bmp", "avif"].includes(ext)) return "image";
  if (ext === "docx") return "docx";
  if (["xlsx", "xls", "ods", "csv"].includes(ext)) return "sheet";
  if (["txt", "md", "json", "xml"].includes(ext)) return "text";
  if (["mp3", "wav", "m4a", "mp4", "webm", "mov"].includes(ext)) return "media";
  return "none";
}

/** Display name without extension, used in rename inputs. */
export function splitName(name: string): { base: string; ext: string } {
  const ext = getExtension(name);
  return { base: ext ? name.slice(0, -(ext.length + 1)) : name, ext };
}

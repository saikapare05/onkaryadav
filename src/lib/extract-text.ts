import { previewKind } from "./file-types";
import { signedUrl, type VaultFile } from "./vault";

const MAX_CHARS = 30000;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** Extract readable text (or an image) from a file, in the browser, for an AI request the user asked for. */
export async function extractForAi(file: VaultFile): Promise<{ text?: string | undefined; imageDataUrl?: string | undefined }> {
  const url = await signedUrl(file.storage_path, { expiresIn: 300 });
  const kind = previewKind(file.extension);

  if (kind === "image") {
    if (file.size > MAX_IMAGE_BYTES || !["png", "jpg", "jpeg", "webp", "gif"].includes(file.extension)) return {};
    const blob = await fetch(url).then((r) => r.blob());
    const dataUrl = await new Promise<string>((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(String(fr.result));
      fr.onerror = rej;
      fr.readAsDataURL(blob);
    });
    return { imageDataUrl: dataUrl.replace(/^data:image\/jpg/, "data:image/jpeg") };
  }

  if (file.extension === "pdf") {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
    const doc = await pdfjs.getDocument({ url }).promise;
    let text = "";
    for (let p = 1; p <= Math.min(doc.numPages, 15) && text.length < MAX_CHARS; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();
      text += content.items.map((i) => ("str" in i ? i.str : "")).join(" ") + "\n";
    }
    return { text: text.trim().slice(0, MAX_CHARS) || undefined };
  }

  if (kind === "docx") {
    const [{ default: mammoth }, buf] = await Promise.all([import("mammoth"), fetch(url).then((r) => r.arrayBuffer())]);
    const res = await mammoth.extractRawText({ arrayBuffer: buf });
    return { text: res.value.slice(0, MAX_CHARS) };
  }

  if (kind === "sheet") {
    const [XLSX, buf] = await Promise.all([import("xlsx"), fetch(url).then((r) => r.arrayBuffer())]);
    const wb = XLSX.read(buf, { type: "array" });
    const text = wb.SheetNames.slice(0, 3).map((n) => `# ${n}\n${XLSX.utils.sheet_to_csv(wb.Sheets[n]!)}`).join("\n\n");
    return { text: text.slice(0, MAX_CHARS) };
  }

  if (kind === "text" || file.extension === "rtf") {
    const t = await fetch(url).then((r) => r.text());
    return { text: t.slice(0, MAX_CHARS) };
  }

  return {};
}

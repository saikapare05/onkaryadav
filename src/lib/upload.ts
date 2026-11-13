import { supabase } from "@/integrations/supabase/client";
import { BUCKET } from "./vault";

export async function sha256(file: File): Promise<string> {
  const buf = await file.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

export class UploadAbortedError extends Error {
  constructor() {
    super("Upload canceled");
  }
}

/**
 * Upload directly to private storage with real progress events and cancellation.
 * Storage access rules only allow writing inside the signed-in user's own folder.
 */
export async function uploadObject(
  path: string,
  file: File,
  onProgress: (pct: number) => void,
  signal: AbortSignal,
): Promise<void> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Your session expired. Please sign in again.");
  const base = (import.meta.env["VITE_SUPABASE_URL"] as string).replace(/\/+$/, "");
  const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string;
  const url = `${base}/storage/v1/object/${BUCKET}/${path.split("/").map(encodeURIComponent).join("/")}`;

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.setRequestHeader("apikey", key);
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      let msg = `Upload failed (${xhr.status})`;
      try {
        const body = JSON.parse(xhr.responseText);
        msg = body.message || body.error || msg;
      } catch {
        /* ignore */
      }
      if (xhr.status === 413) msg = "File is larger than 50 MB";
      reject(new Error(msg));
    };
    xhr.onerror = () => reject(new Error("Network error — check your connection"));
    xhr.onabort = () => reject(new UploadAbortedError());
    if (signal.aborted) return reject(new UploadAbortedError());
    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}

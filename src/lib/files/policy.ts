// What may be uploaded. Files are always served as downloads (never rendered
// inline), so this list is about keeping the store tidy, not the only defence.

export const MAX_FILE_BYTES = 4 * 1024 * 1024; // fits under serverless request limits

const ALLOWED = new Set([
  "pdf", "png", "jpg", "jpeg", "gif", "webp", "svg", "txt", "md", "csv", "json",
  "doc", "docx", "xls", "xlsx", "ppt", "pptx", "odt", "ods", "odp", "rtf",
  "zip", "fig", "sketch", "psd", "ai", "mp4", "mov",
]);

export function extensionOf(name: string) {
  const m = /\.([a-z0-9]{1,8})$/i.exec(name);
  return m ? m[1].toLowerCase() : "";
}

export function checkUpload(file: { name: string; size: number }): string | null {
  if (!file.name || file.size === 0) return "Choose a file to upload.";
  if (file.size > MAX_FILE_BYTES) return "Files can be up to 4 MB.";
  if (!ALLOWED.has(extensionOf(file.name))) return "That file type isn't allowed. Use PDF, images, Office documents, text or ZIP.";
  return null;
}

/** A safe download name: no paths, no control or quote characters. */
export function safeFileName(name: string) {
  const base = name.split(/[\\/]/).pop() ?? "file";
  const clean = base.replace(/[\u0000-\u001f\u007f"\\]/g, "").replace(/\s+/g, " ").trim().slice(0, 150);
  return clean || "file";
}

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

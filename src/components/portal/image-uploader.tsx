"use client";

import { useEffect, useId, useRef, useState } from "react";
import { uploadMediaImage } from "@/app/portal/content/media-actions";

// Drag-and-drop uploader for website images. Files go straight to the media store as they are
// dropped; the form then saves the list of image URLs (first = cover) in a hidden field.

type Item = { key: string; url?: string; preview: string; status: "uploading" | "done" | "error"; error?: string };

const ACCEPT = "image/png,image/jpeg,image/webp,image/gif";
const MAX_EDGE = 2400; // px; bigger photos are scaled down in the browser before upload
const RECOMPRESS_OVER = 1.5 * 1024 * 1024;

let seq = 0;
const nextKey = () => `img-${Date.now()}-${seq++}`;

/** Scales big photos down and re-encodes them as WebP so uploads stay small and fast. GIFs pass as-is. */
async function prepare(file: File): Promise<Blob> {
  if (file.type === "image/gif") return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size <= RECOMPRESS_OVER) {
      bmp.close();
      return file;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.88));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

export function ImageUploader({
  name,
  label,
  hint,
  defaultValue = [],
  max = 12,
  aspect = "aspect-[16/10]",
}: {
  name: string;
  label: string;
  hint?: string;
  defaultValue?: string[];
  max?: number;
  aspect?: string;
}) {
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>(() => defaultValue.map((url) => ({ key: nextKey(), url, preview: url, status: "done" })));
  const [over, setOver] = useState(false);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const single = max === 1;

  // Free the in-memory previews when the component goes away.
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const set = previews.current;
    return () => set.forEach((u) => URL.revokeObjectURL(u));
  }, []);

  const uploading = items.some((i) => i.status === "uploading");
  const value = items.filter((i) => i.status === "done" && i.url).map((i) => i.url!).join("\n");

  async function add(files: File[]) {
    setNotice(null);
    const images = files.filter((f) => ACCEPT.split(",").includes(f.type));
    if (images.length < files.length) setNotice("Only PNG, JPG, WebP and GIF images can be added.");
    const room = single ? 1 : max - items.filter((i) => i.status !== "error").length;
    if (room <= 0) return setNotice(`Up to ${max} images. Remove one to add another.`);
    const batch = images.slice(0, room);
    if (images.length > room) setNotice(`Up to ${max} images, so only the first ${room} were added.`);

    const fresh = batch.map((f) => {
      const preview = URL.createObjectURL(f);
      previews.current.add(preview);
      return { key: nextKey(), preview, status: "uploading" as const, file: f };
    });
    setItems((cur) => [...(single ? [] : cur), ...fresh.map((f) => ({ key: f.key, preview: f.preview, status: f.status }))]);

    for (const f of fresh) {
      let result: Awaited<ReturnType<typeof uploadMediaImage>>;
      try {
        const blob = await prepare(f.file);
        const fd = new FormData();
        fd.append("file", blob, f.file.name);
        result = await uploadMediaImage(fd);
      } catch {
        result = { ok: false, error: "Upload failed. Check your connection and try again." };
      }
      setItems((cur) =>
        cur.map((i) => (i.key !== f.key ? i : result.ok ? { ...i, url: result.url, status: "done" } : { ...i, status: "error", error: result.error })),
      );
    }
  }

  const remove = (key: string) => setItems((cur) => cur.filter((i) => i.key !== key));
  const move = (key: string, by: number) =>
    setItems((cur) => {
      const from = cur.findIndex((i) => i.key === key);
      const to = from + by;
      if (from < 0 || to < 0 || to >= cur.length) return cur;
      const next = [...cur];
      const [it] = next.splice(from, 1);
      next.splice(to, 0, it);
      return next;
    });

  const isFileDrag = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes("Files");

  return (
    <div className="relative">
      <p id={`${id}-label`} className="text-sm font-semibold">
        {label}
      </p>
      <input type="hidden" name={name} value={value} />
      {uploading && (
        // Blocks saving until every image has finished uploading.
        <input
          aria-hidden="true"
          tabIndex={-1}
          required
          value=""
          onChange={() => {}}
          ref={(el) => el?.setCustomValidity("Wait for the images to finish uploading.")}
          className="pointer-events-none absolute size-px opacity-0"
        />
      )}

      <div
        role="button"
        tabIndex={0}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-hint`}
        onClick={() => fileInput.current?.click()}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), fileInput.current?.click())}
        onPaste={(e) => {
          const files = Array.from(e.clipboardData.files);
          if (files.length) add(files);
        }}
        onDragEnter={(e) => isFileDrag(e) && (e.preventDefault(), setOver(true))}
        onDragOver={(e) => isFileDrag(e) && (e.preventDefault(), (e.dataTransfer.dropEffect = "copy"))}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(false)}
        onDrop={(e) => {
          if (!isFileDrag(e)) return;
          e.preventDefault();
          setOver(false);
          add(Array.from(e.dataTransfer.files));
        }}
        className={`mt-2 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed px-6 py-8 text-center transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-signal ${
          over ? "scale-[1.01] border-signal bg-signal/5" : "border-line-strong bg-paper hover:border-ink"
        }`}
      >
        <span className={`flex size-11 items-center justify-center rounded-lg transition-colors ${over ? "bg-signal text-ink" : "bg-surface text-ink"}`}>
          <svg viewBox="0 0 24 24" className={`size-5 transition-transform duration-200 ${over ? "-translate-y-0.5" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M12 16V4m0 0l-4 4m4-4l4 4M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <span className="text-sm font-semibold">{over ? "Drop to upload" : single ? "Drag a photo here, or click to choose" : "Drag images here, or click to choose"}</span>
        <span id={`${id}-hint`} className="text-xs text-graphite">
          {hint ?? "PNG, JPG, WebP or GIF. Large photos are resized automatically."}
        </span>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept={ACCEPT}
        multiple={!single}
        className="hidden"
        onChange={(e) => {
          add(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />

      {notice && (
        <p role="status" className="mt-2 text-xs text-signal-ink">
          {notice}
        </p>
      )}

      {items.length > 0 && (
        <ul className={`mt-4 grid gap-3 ${single ? "max-w-48" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"}`}>
          {items.map((it, i) => (
            <li
              key={it.key}
              draggable={!single && it.status === "done"}
              onDragStart={(e) => {
                setDragKey(it.key);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragEnd={() => setDragKey(null)}
              onDragOver={(e) => {
                if (!dragKey || dragKey === it.key) return;
                e.preventDefault();
                const from = items.findIndex((x) => x.key === dragKey);
                move(dragKey, i - from);
              }}
              className={`animate-drop-in group relative overflow-hidden rounded-lg border bg-surface ${
                dragKey === it.key ? "border-signal opacity-60" : it.status === "error" ? "border-signal-ink" : "border-line"
              } ${!single && it.status === "done" ? "cursor-grab active:cursor-grabbing" : ""}`}
            >
              <div className={`relative ${aspect} bg-paper`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={it.preview} alt="" className={`absolute inset-0 size-full object-cover transition ${it.status === "uploading" ? "opacity-50 blur-[1px]" : ""}`} />
                {it.status === "uploading" && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="size-7 animate-spin rounded-full border-2 border-ink/20 border-t-signal" aria-label="Uploading" />
                  </span>
                )}
                {!single && i === 0 && it.status === "done" && (
                  <span className="absolute left-2 top-2 rounded bg-ink px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-paper">Cover</span>
                )}
                <button
                  type="button"
                  onClick={() => remove(it.key)}
                  aria-label={`Remove image ${i + 1}`}
                  className="absolute right-2 top-2 inline-flex size-8 items-center justify-center rounded-md bg-ink/80 text-paper opacity-100 transition hover:bg-ink sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                >
                  <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
              {it.status === "error" ? (
                <p className="p-2 text-xs text-signal-ink">{it.error}</p>
              ) : (
                !single && (
                  <div className="flex items-center justify-between px-2 py-1.5">
                    <span className="font-mono text-[11px] text-graphite">{String(i + 1).padStart(2, "0")}</span>
                    <span className="flex gap-1">
                      <button type="button" onClick={() => move(it.key, -1)} disabled={i === 0} aria-label={`Move image ${i + 1} earlier`} className="rounded px-1.5 text-sm hover:bg-paper disabled:opacity-30">
                        ←
                      </button>
                      <button type="button" onClick={() => move(it.key, 1)} disabled={i === items.length - 1} aria-label={`Move image ${i + 1} later`} className="rounded px-1.5 text-sm hover:bg-paper disabled:opacity-30">
                        →
                      </button>
                    </span>
                  </div>
                )
              )}
            </li>
          ))}
        </ul>
      )}
      {!single && items.length > 1 && <p className="mt-2 text-xs text-graphite">Drag to reorder. The first image is the cover.</p>}
    </div>
  );
}

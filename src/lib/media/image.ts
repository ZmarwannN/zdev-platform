// Public website images. The type is decided from the file's own bytes, never from its name
// or the browser's claim, and only plain raster formats are accepted (no SVG: it can carry script).

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export type ImageKind = { mime: "image/png" | "image/jpeg" | "image/webp" | "image/gif"; ext: "png" | "jpg" | "webp" | "gif" };

export function sniffImage(b: Uint8Array): ImageKind | null {
  const at = (i: number, ...bytes: number[]) => bytes.every((v, k) => b[i + k] === v);
  if (b.length < 12) return null;
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { mime: "image/png", ext: "png" };
  if (at(0, 0xff, 0xd8, 0xff)) return { mime: "image/jpeg", ext: "jpg" };
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return { mime: "image/webp", ext: "webp" };
  if (at(0, 0x47, 0x49, 0x46, 0x38)) return { mime: "image/gif", ext: "gif" };
  return null;
}

/** Best-effort pixel size from the header; null when it can't be read cheaply. */
export function imageSize(b: Uint8Array, kind: ImageKind): { width: number; height: number } | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  try {
    switch (kind.ext) {
      case "png":
        return { width: v.getUint32(16), height: v.getUint32(20) };
      case "gif":
        return { width: v.getUint16(6, true), height: v.getUint16(8, true) };
      case "webp": {
        const chunk = String.fromCharCode(b[12], b[13], b[14], b[15]);
        if (chunk === "VP8X") return { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
        if (chunk === "VP8 ") return { width: v.getUint16(26, true) & 0x3fff, height: v.getUint16(28, true) & 0x3fff };
        if (chunk === "VP8L") {
          const bits = v.getUint32(21, true);
          return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
        }
        return null;
      }
      case "jpg": {
        let i = 2;
        while (i + 9 < b.length) {
          if (b[i] !== 0xff) return null;
          const marker = b[i + 1];
          const len = v.getUint16(i + 2);
          if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
            return { height: v.getUint16(i + 5), width: v.getUint16(i + 7) };
          }
          i += 2 + len;
        }
        return null;
      }
    }
  } catch {
    return null;
  }
}

const MEDIA_PATH = /^\/media\/([0-9a-f-]{36})\.(png|jpg|webp|gif)$/;

export const mediaUrl = (id: string, ext: ImageKind["ext"]) => `/media/${id}.${ext}`;

/** The asset id behind a /media/… URL, or null for any other image reference. */
export function mediaIdFromUrl(url: string): string | null {
  return MEDIA_PATH.exec(url)?.[1] ?? null;
}

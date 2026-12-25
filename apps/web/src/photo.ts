import { parseSeen, VISION_MAX_IMAGE_CHARS, type SeenItem } from "@muepordee/schema";

/** Longest side of the photo we send. Enough to see a carton of eggs, and small on mobile data. */
export const PHOTO_MAX_SIDE = 1024;

export function fitSize(width: number, height: number, max = PHOTO_MAX_SIDE): { width: number; height: number } {
  const k = Math.min(1, max / Math.max(width, height, 1));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

/**
 * Cuts Exif, XMP and IPTC data out of a JPEG. Drawing the photo again already loses the place and the time,
 * but some browsers write a new, empty Exif part, and the server refuses any photo that has one.
 */
export function dropMetadata(jpeg: Uint8Array): Uint8Array {
  const keep: Uint8Array[] = [jpeg.subarray(0, 2)];
  let i = 2;
  while (i + 4 <= jpeg.length && jpeg[i] === 0xff && jpeg[i + 1] !== 0xda) {
    const end = i + 2 + jpeg[i + 2]! * 256 + jpeg[i + 3]!;
    if (jpeg[i + 1] !== 0xe1 && jpeg[i + 1] !== 0xed) keep.push(jpeg.subarray(i, end));
    i = end;
  }
  keep.push(jpeg.subarray(i));
  const out = new Uint8Array(keep.reduce((n, part) => n + part.length, 0));
  let at = 0;
  for (const part of keep) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

export function toBase64(bytes: Uint8Array): string {
  let text = "";
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}

/** Makes the photo small on this device and leaves out where and when it was taken. Null when it is not a photo we can read. */
export async function shrinkPhoto(file: Blob): Promise<string | null> {
  try {
    const picture = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { width, height } = fitSize(picture.width, picture.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const pen = canvas.getContext("2d");
    if (!pen) return null;
    pen.fillStyle = "white";
    pen.fillRect(0, 0, width, height);
    pen.drawImage(picture, 0, 0, width, height);
    picture.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.8));
    if (!blob || blob.type !== "image/jpeg") return null;
    const image = toBase64(dropMetadata(new Uint8Array(await blob.arrayBuffer())));
    return image.length <= VISION_MAX_IMAGE_CHARS ? image : null;
  } catch {
    return null;
  }
}

export type Seen = { ok: true; items: SeenItem[] } | { ok: false; why: "busy" | "failed" };

/** Sends the small photo, and only that, to our server. The answer is a suggestion for the user to check. */
export async function seePhoto(image: string, opts: { apiUrl: string; fetchFn?: typeof fetch; timeoutMs?: number }): Promise<Seen> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), opts.timeoutMs ?? 25_000);
  try {
    const res = await (opts.fetchFn ?? globalThis.fetch)(`${opts.apiUrl.replace(/\/+$/, "")}/api/vision`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ image }),
      signal: ctl.signal,
      credentials: "omit",
    });
    if (!res.ok) return { ok: false, why: res.status === 429 ? "busy" : "failed" };
    const items = parseSeen(await res.json());
    return items ? { ok: true, items } : { ok: false, why: "failed" };
  } catch {
    return { ok: false, why: "failed" };
  } finally {
    clearTimeout(timer);
  }
}

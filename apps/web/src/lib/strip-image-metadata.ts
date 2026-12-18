/**
 * Removes EXIF data (GPS location, device, time) from photos before upload by
 * re-drawing them on a canvas (Privacy Policy s.3: we don't keep where a photo
 * was taken). JPEG and WebP only: PNG rarely carries location, GIFs would
 * lose animation, and HEIC can't be decoded in most browsers. Orientation is
 * applied first so photos don't turn sideways. Any failure returns the
 * original file, so an upload never breaks because of this.
 */
const STRIPPABLE = new Set(["image/jpeg", "image/jpg", "image/webp"]);

export async function stripImageMetadata(file: File): Promise<File> {
  if (typeof window === "undefined" || !STRIPPABLE.has(file.type)) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const type = file.type === "image/webp" ? "image/webp" : "image/jpeg";
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92));
    if (!blob) return file;
    return new File([blob], file.name, { type, lastModified: Date.now() });
  } catch {
    return file;
  }
}

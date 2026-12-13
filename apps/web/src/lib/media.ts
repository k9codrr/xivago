/** Helpers for the photos and videos attached to a post. */

export const isVideoUrl = (url: string) => /\.(mp4|webm|mov|m4v)(\?.*)?(#.*)?$/i.test(url);

/**
 * A video URL that draws its first frame as a still. iOS Safari shows a blank
 * box for `preload="metadata"` unless a start time is given.
 */
export function videoThumbSrc(url: string): string {
  return url.includes("#") ? url : `${url}#t=0.1`;
}

/** The same media with videos first, so a post opens on its video. Keeps the order within each kind. */
export function videoFirst(urls: string[] | null | undefined): string[] {
  const list = urls ?? [];
  return [...list.filter(isVideoUrl), ...list.filter((u) => !isVideoUrl(u))];
}

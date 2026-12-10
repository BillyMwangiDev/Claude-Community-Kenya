import { getHiddenPhotoSrcs } from "@/lib/hidden-photos";
import { media } from "@/redesign/data/media";
import type { Photo } from "@/redesign/data/types";
import { liveDataEnabled, liveGalleryPhotos } from "@/redesign/lib/live";

/** Preview only: the community photos the live site publishes (no database, so no hidden list to read). */
async function loadLiveGalleryPhotos(): Promise<Photo[]> {
  try {
    return (await liveGalleryPhotos()).map((p) => ({
      id: p.id,
      src: p.url,
      alt: p.alt ?? p.event?.title ?? "Community photo",
      caption: p.caption ?? undefined,
      credit: p.photographer ?? undefined,
      width: 1600,
      height: 1067,
    }));
  } catch (error) {
    console.error("[live-data] gallery photos unavailable:", error instanceof Error ? error.message : error);
    return [];
  }
}

/** The gallery wall's real community photos, minus any photo an admin hid. */
export async function loadGalleryPhotos(): Promise<Photo[]> {
  if (liveDataEnabled()) return loadLiveGalleryPhotos();
  const { realPhotos } = await import("@/redesign/data/media");
  let hidden: ReadonlySet<string>;
  try {
    hidden = await getHiddenPhotoSrcs();
  } catch {
    hidden = new Set(realPhotos.map((m) => m.src ?? ""));
  }
  return realPhotos.filter((m) => m.src && !hidden.has(m.src));
}

export type VisibleMedia = { [K in keyof typeof media]: Photo | null };

/**
 * The redesign's static photos with every photo an admin hid (hidden_photos table) set to null.
 * Fails closed like their loadPublicPhotos(): if the table cannot be read, every photo is hidden.
 */
export async function loadMedia(): Promise<VisibleMedia> {
  let hidden: ReadonlySet<string>;
  try {
    hidden = await getHiddenPhotoSrcs();
  } catch (error) {
    console.error("[HiddenPhotos] Could not read hidden_photos; hiding every static photo:", error);
    hidden = new Set(Object.values(media).map((m) => m.src ?? ""));
  }
  return Object.fromEntries(Object.entries(media).map(([k, m]) => [k, hidden.has(m.src ?? "") ? null : m])) as VisibleMedia;
}

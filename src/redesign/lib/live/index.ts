/**
 * Preview-only live data fallback.
 *
 * The fork's preview deployment has no DATABASE_URL, so every list on the public pages would be
 * empty. When DATABASE_URL is missing, this module reads the same public data that the live
 * community site already publishes, with plain unauthenticated GET requests:
 *
 *   /api/stats, /api/community     public JSON
 *   /events, /blog, /showcase, /about, /events/[slug]
 *                                  the data each public page embeds for the browser
 *
 * It sends no cookies, no credentials and no secrets, it follows no redirects, it times out,
 * and the responses are cached for ten minutes. Anything that fails or has an unexpected shape
 * gives an empty result, so the pages fall back to the same empty states as before. When
 * DATABASE_URL is set (production), none of this runs.
 */
import type { Event } from "@/lib/types";
import type { BlogPostView } from "@/lib/data";
import { isObjectArrayWithSlug, readArray } from "./flight";

/** The live site we read from. Overridable for tests and for a future public JSON endpoint. */
const BASE_URL = (process.env.LIVE_FEED_BASE_URL || "https://claude-community-kenya.vercel.app").replace(/\/+$/, "");
const REVALIDATE_SECONDS = 600;
const TIMEOUT_MS = 8000;

/** The fallback runs only where there is no database. */
export function liveDataEnabled(): boolean {
  return !process.env.DATABASE_URL;
}

async function get(path: string, accept: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(BASE_URL + path, {
      method: "GET",
      headers: { accept, "user-agent": "cck-redesign-preview/1.0 (read-only)" },
      credentials: "omit",
      redirect: "manual",
      signal: controller.signal,
      next: { revalidate: REVALIDATE_SECONDS },
    });
    if (!res.ok) throw new Error(`${path} answered ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

async function getJson<T>(path: string): Promise<T> {
  return JSON.parse(await get(path, "application/json")) as T;
}

const getPage = (path: string) => get(path, "text/html");

const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const optStr = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);
const optNum = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** Their titles and summaries arrive HTML-escaped in a few places ("&#x27;"). */
export function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

// ---------- Events ----------

const EVENT_TYPES: readonly Event["type"][] = ["meetup", "workshop", "career-talk", "hackathon", "conversations"];
const EVENT_STATUSES: readonly Event["status"][] = ["upcoming", "registration-open", "completed", "sold-out"];

export function toEvent(raw: Record<string, unknown>): Event | null {
  const slug = optStr(raw.slug);
  const title = optStr(raw.title);
  const date = optStr(raw.date);
  if (!slug || !title || !date) return null;
  const type = EVENT_TYPES.find((t) => t === raw.type) ?? "meetup";
  const status = EVENT_STATUSES.find((s) => s === raw.status) ?? "completed";
  return {
    id: optStr(raw.id),
    slug,
    title,
    date: date.slice(0, 10),
    time: str(raw.time),
    venue: str(raw.venue),
    city: str(raw.city),
    type,
    status,
    description: str(raw.description),
    fullDescription: optStr(raw.fullDescription),
    agenda: strList(raw.agenda),
    registrationUrl: optStr(raw.registrationUrl),
    lumaUrl: optStr(raw.lumaUrl),
    host: optStr(raw.host),
    partnerOrg: optStr(raw.partnerOrg),
    highlights: strList(raw.highlights),
    attendeeCount: optNum(raw.attendeeCount),
    capacity: optNum(raw.capacity),
    posterUrl: optStr(raw.posterUrl),
    photosUrl: optStr(raw.photosUrl),
    recordingUrl: optStr(raw.recordingUrl),
    slidesUrl: optStr(raw.slidesUrl),
    prizes: strList(raw.prizes),
    rules: strList(raw.rules),
    audiences: strList(raw.audiences),
    intents: strList(raw.intents),
    featured: raw.featured === true,
  };
}

/** Every public event, newest first (the same order their database fetcher uses). */
export async function liveEvents(): Promise<Event[]> {
  const raw = readArray<Record<string, unknown>>(await getPage("/events"), "events");
  const seen = new Set<string>();
  return raw
    .map(toEvent)
    .filter((e): e is Event => e !== null && !seen.has(e.slug) && !!seen.add(e.slug))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export async function liveEventBySlug(slug: string): Promise<Event | null> {
  return (await liveEvents()).find((e) => e.slug === slug) ?? null;
}

// ---------- Photos ----------

export interface LivePhoto {
  id: string;
  url: string;
  thumbnailUrl: string | null;
  alt: string | null;
  caption: string | null;
  photographer: string | null;
  featured: boolean;
  event: { slug: string; title: string; date: string; city: string } | null;
}

const isPhotoArray = (v: unknown): boolean =>
  Array.isArray(v) && v.length > 0 && v.every((x) => x && typeof x === "object" && typeof (x as { url?: unknown }).url === "string");

export function toPhoto(raw: Record<string, unknown>): LivePhoto | null {
  const id = optStr(raw.id);
  const url = optStr(raw.url);
  if (!id || !url) return null;
  const ev = raw.event && typeof raw.event === "object" ? (raw.event as Record<string, unknown>) : null;
  return {
    id,
    url,
    thumbnailUrl: optStr(raw.thumbnailUrl) ?? null,
    alt: optStr(raw.alt) ?? null,
    caption: optStr(raw.caption) ?? null,
    photographer: optStr(raw.photographer) ?? null,
    featured: raw.featured === true,
    event: ev && optStr(ev.slug) ? { slug: str(ev.slug), title: str(ev.title), date: str(ev.date).slice(0, 10), city: str(ev.city) } : null,
  };
}

function toPhotos(raw: Record<string, unknown>[]): LivePhoto[] {
  const seen = new Set<string>();
  return raw.map(toPhoto).filter((p): p is LivePhoto => p !== null && !seen.has(p.id) && !!seen.add(p.id));
}

/** Photos of one event, from its public page. */
export async function liveEventPhotos(slug: string): Promise<LivePhoto[]> {
  const html = await getPage("/events/" + encodeURIComponent(slug));
  const photos = toPhotos(readArray<Record<string, unknown>>(html, "photos", isPhotoArray));
  return photos.map((p) => ({ ...p, event: p.event ?? null }));
}

/** Photos for the gallery: the about page's featured photos, then the full photo list of each event they belong to. */
export async function liveGalleryPhotos(): Promise<LivePhoto[]> {
  const featured = toPhotos(readArray<Record<string, unknown>>(await getPage("/about"), "photos", isPhotoArray));
  const slugs = [...new Set(featured.map((p) => p.event?.slug).filter((s): s is string => !!s))].slice(0, 6);
  const perEvent = await Promise.all(slugs.map((s) => liveEventPhotos(s).catch(() => [] as LivePhoto[])));
  const all = new Map<string, LivePhoto>();
  for (const p of [...featured, ...perEvent.flat()]) {
    const known = all.get(p.id);
    all.set(p.id, known ? { ...known, event: known.event ?? p.event } : p);
  }
  return [...all.values()];
}

/** One album per event that has photos, with the event's own details. Events that are not in the public list are left out. */
export async function liveAlbums(): Promise<{ album: { slug: string; title: string; city: string; date: Date }; photos: LivePhoto[] }[]> {
  const [photos, events] = await Promise.all([liveGalleryPhotos(), liveEvents()]);
  const groups = new Map<string, LivePhoto[]>();
  for (const p of photos) {
    if (!p.event) continue;
    groups.set(p.event.slug, [...(groups.get(p.event.slug) ?? []), p]);
  }
  return [...groups.entries()]
    .flatMap(([slug, list]) => {
      const event = events.find((e) => e.slug === slug);
      if (!event) return [];
      const ordered = [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
      return [{ album: { slug, title: event.title, city: event.city, date: new Date(`${event.date}T00:00:00Z`) }, photos: ordered }];
    })
    .sort((a, b) => b.album.date.getTime() - a.album.date.getTime());
}

// ---------- Blog ----------

export function toPost(raw: Record<string, unknown>): BlogPostView | null {
  const slug = optStr(raw.slug);
  const title = optStr(raw.title);
  if (!slug || !title) return null;
  const content = typeof raw.content === "string" && !/^\$[0-9a-f]+$/i.test(raw.content) ? raw.content : "";
  return {
    slug,
    title,
    date: str(raw.date).slice(0, 10),
    excerpt: str(raw.excerpt),
    content,
    author: str(raw.author, "Claude Community Kenya"),
    tags: strList(raw.tags),
    readingTime: optNum(raw.readingTime) ?? 1,
    featured: raw.featured === true,
    status: str(raw.status, "PUBLISHED"),
    views: optNum(raw.views) ?? 0,
    audiences: strList(raw.audiences),
    intents: strList(raw.intents),
  };
}

export async function liveBlogPosts(): Promise<BlogPostView[]> {
  const raw = readArray<Record<string, unknown>>(await getPage("/blog"), "posts");
  return raw.map(toPost).filter((p): p is BlogPostView => p !== null);
}

// ---------- Showcase ----------

export interface LiveShowcasePost {
  id: string;
  slug: string;
  type: "MCP" | "PROMPT" | "WORKFLOW" | "TOOL" | "SHOWCASE" | "PROJECT";
  title: string;
  shortDescription: string;
  tags: string[];
  authorName: string | null;
  upvoteCount: number;
  commentCount: number;
  createdAt: string;
}

const SHOWCASE_TYPES = ["MCP", "PROMPT", "WORKFLOW", "TOOL", "SHOWCASE", "PROJECT"] as const;

export function toShowcasePost(raw: Record<string, unknown>): LiveShowcasePost | null {
  const slug = optStr(raw.slug);
  const title = optStr(raw.title);
  if (!slug || !title) return null;
  return {
    id: optStr(raw.id) ?? slug,
    slug,
    type: SHOWCASE_TYPES.find((t) => t === raw.type) ?? "PROJECT",
    title: decodeEntities(title),
    shortDescription: decodeEntities(str(raw.shortDescription)),
    tags: strList(raw.tags).map(decodeEntities),
    authorName: optStr(raw.authorName) ? decodeEntities(str(raw.authorName)) : null,
    upvoteCount: optNum(raw.upvoteCount) ?? 0,
    commentCount: optNum(raw.commentCount) ?? 0,
    createdAt: str(raw.createdAt),
  };
}

const isShowcaseArray = (v: unknown): boolean =>
  isObjectArrayWithSlug(v) && (v as { shortDescription?: unknown }[]).every((x) => typeof x.shortDescription === "string");

/** The showcase page lists every approved post; /api/community is the JSON fallback if that page changes. */
export async function liveShowcase(): Promise<LiveShowcasePost[]> {
  try {
    const raw = readArray<Record<string, unknown>>(await getPage("/showcase"), "items", isShowcaseArray);
    const posts = raw.map(toShowcasePost).filter((p): p is LiveShowcasePost => p !== null);
    if (posts.length) return posts;
  } catch (error) {
    console.error("[live-data] showcase page unavailable:", error instanceof Error ? error.message : error);
  }
  const json = await getJson<{ success?: boolean; data?: Record<string, unknown>[] }>("/api/community?limit=50");
  return (json.success && Array.isArray(json.data) ? json.data : []).map(toShowcasePost).filter((p): p is LiveShowcasePost => p !== null);
}

// ---------- Stats ----------

export interface LiveStats {
  eventsHeld: number;
  cities: number;
  cityNames: string[];
  members: number;
  resources: number;
}

export function toStats(json: unknown): LiveStats | null {
  const data = (json as { success?: boolean; data?: Record<string, unknown> } | null)?.data;
  if (!data || (json as { success?: boolean }).success !== true) return null;
  const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);
  return {
    eventsHeld: n(data.eventsHeld),
    cities: Array.isArray(data.citiesActive) ? data.citiesActive.length : 0,
    cityNames: strList(data.citiesActive),
    members: n(data.totalMembers),
    resources: n(data.resourceCount),
  };
}

export async function liveStats(): Promise<LiveStats | null> {
  return toStats(await getJson<unknown>("/api/stats"));
}

/**
 * Preview-only live data fallback. Drop this folder (and the guarded early
 * returns that call it) to remove it; nothing else depends on it.
 *
 * A preview deployment has no DATABASE_URL, so every public list would be
 * empty. When DATABASE_URL is missing, the readers in lib/data.ts,
 * lib/showcase/queries.ts, lib/home/home-stats.ts and lib/hidden-photos.ts
 * call this module instead. It reads what the live community site already
 * publishes, with plain unauthenticated GET requests to its public pages,
 * from the data each page embeds for the browser (see flight.ts).
 *
 * No cookies, no credentials, no secrets. It follows no redirects, times out
 * after eight seconds and caches for ten minutes. Anything that fails or has
 * an unexpected shape gives an empty result, so pages show their normal empty
 * states. With DATABASE_URL set (production), none of this runs.
 */
import type { Event } from "@/lib/types"
import type { BlogPostView, PhotoView, TeamMemberView } from "@/lib/data"
import type { ShowcasePostView } from "@/lib/showcase/queries"
import { readArray } from "./flight"

const BASE_URL = (process.env.LIVE_FEED_BASE_URL || "https://www.claudekenya.org").replace(/\/+$/, "")
const REVALIDATE_SECONDS = 600
const TIMEOUT_MS = 8000

/** The fallback runs only where there is no database, and never under the test runner. */
export function liveDataEnabled(): boolean {
  return !process.env.DATABASE_URL && process.env.NODE_ENV !== "test"
}

async function getPage(path: string): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(BASE_URL + path, {
      method: "GET",
      headers: { accept: "text/html", "user-agent": "cck-karibu-preview/1.0 (read-only)" },
      credentials: "omit",
      redirect: "manual",
      signal: controller.signal,
      next: { revalidate: REVALIDATE_SECONDS },
    })
    if (!res.ok) throw new Error(`${path} answered ${res.status}`)
    return await res.text()
  } finally {
    clearTimeout(timer)
  }
}

/** Reads one page, or an empty string when it fails (logged once). */
async function softPage(path: string): Promise<string> {
  try {
    return await getPage(path)
  } catch (error) {
    console.error("[live-data]", path, error instanceof Error ? error.message : error)
    return ""
  }
}

const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback)
const optStr = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined)
const optNum = (v: unknown): number | undefined => (typeof v === "number" && Number.isFinite(v) ? v : undefined)
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [])
const toDate = (v: unknown): Date | null => {
  if (typeof v !== "string" || !v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d
}
const isUrlArray = (v: unknown): boolean =>
  Array.isArray(v) &&
  v.length > 0 &&
  v.every((x) => x && typeof x === "object" && typeof (x as { url?: unknown }).url === "string")
const isNamedArray = (v: unknown): boolean =>
  Array.isArray(v) &&
  v.length > 0 &&
  v.every((x) => x && typeof x === "object" && typeof (x as { name?: unknown }).name === "string")

// ---------- Events ----------

const EVENT_TYPES: readonly Event["type"][] = ["meetup", "workshop", "career-talk", "hackathon", "conversations"]
const EVENT_STATUSES: readonly Event["status"][] = ["upcoming", "registration-open", "completed", "sold-out", "cancelled"]

export function toEvent(raw: Record<string, unknown>): Event | null {
  const slug = optStr(raw.slug)
  const title = optStr(raw.title)
  const date = optStr(raw.date)
  if (!slug || !title || !date) return null
  return {
    id: optStr(raw.id),
    slug,
    title,
    date: date.slice(0, 10),
    time: str(raw.time),
    venue: str(raw.venue),
    city: str(raw.city),
    type: EVENT_TYPES.find((t) => t === raw.type) ?? "meetup",
    status: EVENT_STATUSES.find((s) => s === raw.status) ?? "completed",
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
  }
}

/** Every public event, newest first (the order getEvents uses). */
export async function liveEvents(): Promise<Event[]> {
  const raw = readArray<Record<string, unknown>>(await softPage("/events"), "events")
  const seen = new Set<string>()
  return raw
    .map(toEvent)
    .filter((e): e is Event => e !== null && !seen.has(e.slug) && Boolean(seen.add(e.slug)))
    .sort((a, b) => b.date.localeCompare(a.date))
}

// ---------- Photos ----------

export function toPhoto(raw: Record<string, unknown>): PhotoView | null {
  const id = optStr(raw.id)
  const url = optStr(raw.url)
  if (!id || !url) return null
  const ev = raw.event && typeof raw.event === "object" ? (raw.event as Record<string, unknown>) : null
  const evDate = ev ? toDate(ev.date) : null
  return {
    id,
    url,
    thumbnailUrl: optStr(raw.thumbnailUrl) ?? null,
    alt: optStr(raw.alt) ?? null,
    caption: optStr(raw.caption) ?? null,
    photographer: optStr(raw.photographer) ?? null,
    featured: raw.featured === true,
    takenAt: toDate(raw.takenAt),
    event:
      ev && optStr(ev.slug) && evDate
        ? { slug: str(ev.slug), title: str(ev.title), date: evDate, city: str(ev.city) }
        : null,
    // Live photo URLs are already sized; skip the optimiser, as for R2.
    fromR2: true,
  }
}

function toPhotos(raw: Record<string, unknown>[]): PhotoView[] {
  const seen = new Set<string>()
  return raw.map(toPhoto).filter((p): p is PhotoView => p !== null && !seen.has(p.id) && Boolean(seen.add(p.id)))
}

/** Photos of one event, from its public page. */
export async function liveEventPhotos(slug: string): Promise<PhotoView[]> {
  const html = await softPage("/events/" + encodeURIComponent(slug))
  return toPhotos(readArray<Record<string, unknown>>(html, "photos", isUrlArray))
}

/** The About page's photos (community life and featured photos). */
export async function liveAboutPhotos(): Promise<PhotoView[]> {
  return toPhotos(readArray<Record<string, unknown>>(await softPage("/about"), "photos", isUrlArray))
}

/** One cover per past event that has photos, from that event's own page. */
export async function liveEventCovers(events: readonly Event[], limit = 12): Promise<Record<string, string>> {
  const candidates = events.filter((e) => !e.posterUrl).slice(0, limit)
  const perEvent = await Promise.all(candidates.map(async (e) => [e.slug, await liveEventPhotos(e.slug)] as const))
  const covers: Record<string, string> = {}
  for (const [slug, photos] of perEvent) {
    const first = [...photos].sort((a, b) => Number(b.featured) - Number(a.featured))[0]
    if (first) covers[slug] = first.thumbnailUrl ?? first.url
  }
  return covers
}

// ---------- Team ----------

export function toTeamMember(raw: Record<string, unknown>): TeamMemberView | null {
  const name = optStr(raw.name)
  if (!name) return null
  return {
    slug: optStr(raw.slug),
    name,
    role: str(raw.role),
    tagline: optStr(raw.tagline),
    location: optStr(raw.location),
    bio: str(raw.bio),
    longBio: optStr(raw.longBio),
    linkedIn: optStr(raw.linkedIn),
    github: optStr(raw.github),
    twitter: optStr(raw.twitter),
    website: optStr(raw.website),
    avatar: optStr(raw.avatar),
    active: raw.active !== false,
    featured: raw.featured === true,
  }
}

export async function liveTeam(): Promise<TeamMemberView[]> {
  const raw = readArray<Record<string, unknown>>(await softPage("/about"), "team", isNamedArray)
  return raw.map(toTeamMember).filter((m): m is TeamMemberView => m !== null)
}

// ---------- Blog ----------

export function toPost(raw: Record<string, unknown>): BlogPostView | null {
  const slug = optStr(raw.slug)
  const title = optStr(raw.title)
  if (!slug || !title) return null
  const content = typeof raw.content === "string" && !/^\$[0-9a-f]+$/i.test(raw.content) ? raw.content : ""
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
  }
}

export async function liveBlogPosts(): Promise<BlogPostView[]> {
  const raw = readArray<Record<string, unknown>>(await softPage("/blog"), "posts")
  return raw.map(toPost).filter((p): p is BlogPostView => p !== null)
}

// ---------- Showcase ----------

const SUBMISSION_TYPES = ["MCP", "PROMPT", "WORKFLOW", "TOOL", "SHOWCASE", "PROJECT"] as const

export function toShowcasePost(raw: Record<string, unknown>): ShowcasePostView | null {
  const slug = optStr(raw.slug)
  const title = optStr(raw.title)
  if (!slug || !title) return null
  const type = SUBMISSION_TYPES.find((t) => t === raw.type) ?? "PROJECT"
  const counts =
    raw.reactionCounts && typeof raw.reactionCounts === "object" && !Array.isArray(raw.reactionCounts)
      ? (raw.reactionCounts as Record<string, number>)
      : {}
  return {
    id: optStr(raw.id) ?? slug,
    slug,
    type,
    title,
    shortDescription: str(raw.shortDescription),
    fullDescription: str(raw.fullDescription),
    url: optStr(raw.url) ?? null,
    repoUrl: optStr(raw.repoUrl) ?? null,
    installInstructions: optStr(raw.installInstructions) ?? null,
    tags: strList(raw.tags),
    authorName: optStr(raw.authorName) ?? null,
    coverImageUrl: optStr(raw.coverImageUrl) ?? null,
    media: Array.isArray(raw.media) ? (raw.media as ShowcasePostView["media"]) : [],
    needs: strList(raw.needs) as ShowcasePostView["needs"],
    builtWith: null,
    eventName: optStr(raw.eventName) ?? null,
    eventSlug: optStr(raw.eventSlug) ?? null,
    upvoteCount: optNum(raw.upvoteCount) ?? 0,
    commentCount: optNum(raw.commentCount) ?? 0,
    reactionCounts: counts,
    createdAt: str(raw.createdAt),
    lastActivityAt: str(raw.lastActivityAt) || str(raw.createdAt),
  }
}

const isShowcaseArray = (v: unknown): boolean =>
  Array.isArray(v) &&
  v.length > 0 &&
  v.every((x) => x && typeof x === "object" && typeof (x as { shortDescription?: unknown }).shortDescription === "string")

/** Approved showcase posts from the public showcase pages (first pages only). */
export async function liveShowcase(maxPages = 4): Promise<ShowcasePostView[]> {
  const all = new Map<string, ShowcasePostView>()
  for (let page = 1; page <= maxPages; page++) {
    const html = await softPage(page === 1 ? "/showcase?sort=recent" : `/showcase?sort=recent&page=${page}`)
    const posts = readArray<Record<string, unknown>>(html, "items", isShowcaseArray)
      .map(toShowcasePost)
      .filter((p): p is ShowcasePostView => p !== null)
    const before = all.size
    for (const post of posts) all.set(post.slug, post)
    if (posts.length === 0 || all.size === before) break
  }
  return [...all.values()]
}

// ---------- Static photos the live site still shows ----------

/**
 * The static photo paths the live pages show right now. An admin may have
 * hidden some; the live pages already leave those out, so keeping only paths
 * that appear in them carries the hiding over. Returns null when no page
 * could be read (the caller then fails closed).
 */
export async function liveVisibleStaticPhotos(candidates: readonly string[]): Promise<Set<string> | null> {
  const pages = await Promise.all(["/", "/about", "/blog", "/faq", "/join"].map(softPage))
  const html = pages.join("\n")
  if (!html.trim()) return null
  return new Set(candidates.filter((src) => html.includes(src)))
}

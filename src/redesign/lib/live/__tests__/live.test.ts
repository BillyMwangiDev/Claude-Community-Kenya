import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  decodeEntities,
  liveAlbums,
  liveBlogPosts,
  liveDataEnabled,
  liveEvents,
  liveGalleryPhotos,
  liveShowcase,
  liveStats,
  toEvent,
  toStats,
} from "../index";
import { page } from "./helpers";

const event = (over: Record<string, unknown> = {}) => ({
  id: "e1", slug: "nairobi-meetup", title: "Nairobi | Claude Meetup", date: "2026-10-16", time: "3:00 PM", venue: "Hackhouse",
  city: "Nairobi", type: "meetup", status: "completed", description: "Keynote.", agenda: [], registrationUrl: "$undefined",
  lumaUrl: "https://luma.com/x", attendeeCount: 316, capacity: "$undefined", posterUrl: "$undefined", featured: false, ...over,
});

const photo = (id: string, slug: string, over: Record<string, unknown> = {}) => ({
  id, url: "https://media.claudekenya.org/events/" + slug + "/full/" + id + ".webp",
  thumbnailUrl: "https://media.claudekenya.org/events/" + slug + "/thumb/" + id + ".webp", alt: "", caption: null, photographer: null,
  featured: false, event: { slug, title: "Nairobi | Claude Meetup", date: "$D2026-10-16T00:00:00.000Z", city: "Nairobi" }, ...over,
});

const flightPage = (props: Record<string, unknown>) => page("5:" + JSON.stringify([["$", "div", null, props]]) + "\n", 64);

function mockSite(routes: Record<string, string | (() => Response)>) {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const path = url.replace("https://claude-community-kenya.vercel.app", "");
    const hit = routes[path];
    if (hit === undefined) return new Response("not found", { status: 404 });
    return typeof hit === "function" ? hit() : new Response(hit, { status: 200 });
  });
  return calls;
}

beforeEach(() => vi.unstubAllGlobals());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("live data switch", () => {
  it("runs only when DATABASE_URL is missing", () => {
    vi.stubEnv("DATABASE_URL", "");
    expect(liveDataEnabled()).toBe(true);
    vi.stubEnv("DATABASE_URL", "postgresql://placeholder");
    expect(liveDataEnabled()).toBe(false);
  });
});

describe("requests", () => {
  it("are plain GETs with no credentials, no cookies and no redirects, and are cached for ten minutes", async () => {
    const calls = mockSite({ "/events": flightPage({ events: [event()] }) });
    await liveEvents();
    expect(calls).toHaveLength(1);
    const init = calls[0].init as RequestInit & { next?: { revalidate?: number } };
    expect(init.method).toBe("GET");
    expect(init.credentials).toBe("omit");
    expect(init.redirect).toBe("manual");
    expect(init.next?.revalidate).toBe(600);
    expect(JSON.stringify(init.headers).toLowerCase()).not.toMatch(/cookie|authorization|token/);
    expect(init.body).toBeUndefined();
  });

  it("treat a redirect or an error status as a failure", async () => {
    mockSite({ "/events": () => new Response("", { status: 307, headers: { location: "https://www.claudekenya.org/" } }) });
    await expect(liveEvents()).rejects.toThrow();
    mockSite({ "/events": () => new Response("boom", { status: 500 }) });
    await expect(liveEvents()).rejects.toThrow();
  });

  it("stop waiting after the timeout", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", (_u: string, init: RequestInit) => new Promise((_res, rej) => init.signal?.addEventListener("abort", () => rej(new Error("aborted")))));
    const pending = liveEvents();
    const assertion = expect(pending).rejects.toThrow("aborted");
    await vi.advanceTimersByTimeAsync(9000);
    await assertion;
    vi.useRealTimers();
  });
});

describe("events", () => {
  it("maps events to their database shape, newest first, without duplicates", async () => {
    mockSite({ "/events": flightPage({ events: [event({ slug: "old", date: "2026-01-24" }), event(), event()] }) });
    const list = await liveEvents();
    expect(list.map((e) => e.slug)).toEqual(["nairobi-meetup", "old"]);
    expect(list[0]).toMatchObject({ city: "Nairobi", type: "meetup", status: "completed", attendeeCount: 316, lumaUrl: "https://luma.com/x" });
    expect(list[0].capacity).toBeUndefined();
    expect(list[0].posterUrl).toBeUndefined();
  });

  it("degrades when fields are missing or unknown", () => {
    expect(toEvent({ slug: "a", title: "A" })).toBeNull();
    const e = toEvent({ slug: "a", title: "A", date: "2026-10-16T00:00:00Z", type: "strange", status: "strange" })!;
    expect(e).toMatchObject({ date: "2026-10-16", type: "meetup", status: "completed", venue: "", city: "", description: "" });
  });

  it("gives an empty list when the page format is not recognised", async () => {
    mockSite({ "/events": "<html><body>no data</body></html>" });
    expect(await liveEvents()).toEqual([]);
  });
});

describe("photos and albums", () => {
  it("reads gallery photos from the about page and each event it belongs to, and groups albums by event", async () => {
    mockSite({
      "/about": flightPage({ photos: [photo("p1", "nairobi-meetup", { featured: true })] }),
      "/events/nairobi-meetup": flightPage({ photos: [photo("p1", "nairobi-meetup"), photo("p2", "nairobi-meetup")] }),
      "/events": flightPage({ events: [event()] }),
    });
    expect((await liveGalleryPhotos()).map((p) => p.id).sort()).toEqual(["p1", "p2"]);
    const albums = await liveAlbums();
    expect(albums).toHaveLength(1);
    expect(albums[0].album).toMatchObject({ slug: "nairobi-meetup", title: "Nairobi | Claude Meetup", city: "Nairobi" });
    expect(albums[0].photos[0].id).toBe("p1");
    expect(albums[0].photos[0].event?.date).toBe("2026-10-16");
  });

  it("leaves out albums whose event is not in the public list", async () => {
    mockSite({
      "/about": flightPage({ photos: [photo("p1", "ghost")] }),
      "/events/ghost": flightPage({ photos: [photo("p1", "ghost")] }),
      "/events": flightPage({ events: [event()] }),
    });
    expect(await liveAlbums()).toEqual([]);
  });

  it("keeps the featured photos when one event page fails", async () => {
    mockSite({ "/about": flightPage({ photos: [photo("p1", "nairobi-meetup")] }) });
    expect((await liveGalleryPhotos()).map((p) => p.id)).toEqual(["p1"]);
  });
});

describe("blog", () => {
  it("maps posts and resolves the article text that the page sends as a separate row", async () => {
    const body = "# Title\n\nSome text → more.";
    const stream =
      "1c:T" + new TextEncoder().encode(body).length.toString(16) + "," + body +
      "5:" + JSON.stringify([{ posts: [{ slug: "p", title: "P", date: "2026-09-26", excerpt: "E", content: "$1c", author: "Peter Kibet", tags: ["a"], readingTime: 7, featured: false, status: "PUBLISHED", views: 3 }] }]) + "\n";
    mockSite({ "/blog": page(stream, 50) });
    const posts = await liveBlogPosts();
    expect(posts).toHaveLength(1);
    expect(posts[0]).toMatchObject({ slug: "p", content: body, author: "Peter Kibet", readingTime: 7, tags: ["a"] });
  });

  it("uses empty text when the article row is missing", async () => {
    mockSite({ "/blog": flightPage({ posts: [{ slug: "p", title: "P", content: "$9f" }] }) });
    expect((await liveBlogPosts())[0].content).toBe("");
  });
});

describe("showcase", () => {
  const post = { id: "s1", slug: "s", type: "TOOL", title: "Anthropic&#x27;s tutorial", shortDescription: "A &amp; B", tags: ["x"], authorName: "Ana", upvoteCount: 4, commentCount: 1, createdAt: "2026-08-27T08:32:45.489Z" };

  it("reads the page and decodes escaped text", async () => {
    mockSite({ "/showcase": flightPage({ items: [{ name: "Home", url: "/" }], more: { items: [post] } }) });
    const [p] = await liveShowcase();
    expect(p).toMatchObject({ title: "Anthropic's tutorial", shortDescription: "A & B", type: "TOOL", upvoteCount: 4, authorName: "Ana" });
  });

  it("falls back to the community JSON when the page cannot be read", async () => {
    mockSite({ "/showcase": "<html></html>", "/api/community?limit=50": JSON.stringify({ success: true, data: [post] }) });
    expect((await liveShowcase()).map((p) => p.slug)).toEqual(["s"]);
  });

  it("decodes entities", () => {
    expect(decodeEntities("It&#x27;s &quot;fine&quot; &lt;ok&gt; &amp; done &#8211;")).toBe("It's \"fine\" <ok> & done –");
  });
});

describe("stats", () => {
  const ok = { success: true, data: { discordMembers: 153, whatsappMembers: 2100, linkedinMembers: 366, totalMembers: 2619, eventsHeld: 10, citiesActive: ["Nairobi", "Mombasa", "Kisumu"], resourceCount: 33 } };

  it("reads the real numbers", async () => {
    mockSite({ "/api/stats": JSON.stringify(ok) });
    expect(await liveStats()).toEqual({ eventsHeld: 10, cities: 3, cityNames: ["Nairobi", "Mombasa", "Kisumu"], members: 2619, resources: 33 });
  });

  it("treats missing, negative or malformed numbers as zero, and an unsuccessful answer as no stats", () => {
    expect(toStats({ success: true, data: { totalMembers: -4, eventsHeld: "9", citiesActive: "x" } })).toEqual({ eventsHeld: 0, cities: 0, cityNames: [], members: 0, resources: 0 });
    expect(toStats({ success: false })).toBeNull();
    expect(toStats(null)).toBeNull();
  });
});

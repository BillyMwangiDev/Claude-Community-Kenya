import { describe, expect, it } from "vitest"
import { pickEventCovers } from "../event-covers"

describe("pickEventCovers", () => {
  it("keeps the first photo per event, preferring the thumbnail", () => {
    const covers = pickEventCovers([
      { eventSlug: "a", url: "/a1.jpg", thumbnailUrl: "/a1-thumb.jpg" },
      { eventSlug: "a", url: "/a2.jpg", thumbnailUrl: null },
      { eventSlug: "b", url: "/b1.jpg", thumbnailUrl: null },
    ])
    expect(covers).toEqual({ a: "/a1-thumb.jpg", b: "/b1.jpg" })
  })

  it("never gives a photo with no event to any event", () => {
    expect(pickEventCovers([{ eventSlug: null, url: "/x.jpg", thumbnailUrl: null }])).toEqual({})
  })
})

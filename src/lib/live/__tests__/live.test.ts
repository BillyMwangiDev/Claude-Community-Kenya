import { describe, expect, it } from "vitest"
import { toEvent, toShowcasePost, liveDataEnabled } from "../index"

describe("live data adapter", () => {
  it("is off under the test runner", () => {
    expect(liveDataEnabled()).toBe(false)
  })

  it("keeps a cancelled event as cancelled and defaults unknown status to completed", () => {
    const base = { slug: "a", title: "A", date: "2026-12-20T00:00:00.000Z" }
    expect(toEvent({ ...base, status: "cancelled" })?.status).toBe("cancelled")
    expect(toEvent({ ...base, status: "weird" })?.status).toBe("completed")
    expect(toEvent({ ...base, status: "upcoming" })?.date).toBe("2026-12-20")
  })

  it("reads showcase types in the database's upper case", () => {
    expect(toShowcasePost({ slug: "s", title: "S", type: "MCP" })?.type).toBe("MCP")
    expect(toShowcasePost({ slug: "s", title: "S", type: "nonsense" })?.type).toBe("PROJECT")
  })
})

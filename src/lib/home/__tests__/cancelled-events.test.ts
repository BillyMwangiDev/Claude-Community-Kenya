/**
 * Regression: a cancelled event dated in the future must never be shown as
 * coming up, and the next event is always the soonest one still on.
 *
 * Reproduced on main (ed3bbfd) before the fix: the data layer mapped
 * CANCELLED to "completed", and the home season split (seasonProgress) looks
 * at the date only, so a cancelled event next month sat in the home "Coming
 * up" list.
 */
import { describe, it, expect, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({ prisma: {} }))

import { seasonProgress } from "../home-data"
import { splitEvents } from "@/lib/events/event-list"
import type { Event } from "@/lib/types"

const TODAY = "2026-12-10"
const ev = (slug: string, date: string, status: Event["status"] = "upcoming") =>
  ({ slug, date, status, city: "Nairobi", type: "meetup", title: slug }) as Event

describe("cancelled future events", () => {
  const cancelled = ev("cancelled-jan", "2027-01-15", "cancelled")
  const soon = ev("soon", "2026-12-20")
  const later = ev("later", "2027-02-01")

  it("are not in the home Coming up list", () => {
    const { ahead } = seasonProgress([later, cancelled, soon], TODAY)
    expect(ahead.map((e) => e.slug)).toEqual(["soon", "later"])
  })

  it("are not in the home So far list either, since they never happened", () => {
    const { held } = seasonProgress([cancelled, ev("held", "2026-11-01", "completed")], TODAY)
    expect(held.map((e) => e.slug)).toEqual(["held"])
  })

  it("are not upcoming on /events", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-12-10T09:00:00+03:00"))
    try {
      const { upcoming } = splitEvents([cancelled, soon])
      expect(upcoming.map((e) => e.slug)).toEqual(["soon"])
    } finally {
      vi.useRealTimers()
    }
  })

  it("put the soonest event first in Coming up", () => {
    const { ahead } = seasonProgress([later, soon], TODAY)
    expect(ahead[0]?.slug).toBe("soon")
  })
})

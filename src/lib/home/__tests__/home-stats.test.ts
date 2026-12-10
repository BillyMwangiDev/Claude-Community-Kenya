import { describe, it, expect, vi } from "vitest"

vi.mock("@/lib/prisma", () => ({ prisma: {} }))

import { buildHomeStats, countCities } from "../home-stats"

describe("buildHomeStats", () => {
  it("hides the strip until at least one event has been held", () => {
    expect(buildHomeStats({ eventsHeld: 0, cities: 2, projects: 40 })).toEqual([])
  })

  it("shows events, cities and projects in order", () => {
    const stats = buildHomeStats({ eventsHeld: 12, cities: 3, projects: 41 })
    expect(stats.map((s) => [s.key, s.value, s.label])).toEqual([
      ["events", 12, "events held"],
      ["cities", 3, "cities so far"],
      ["projects", 41, "projects shared"],
    ])
  })

  it("leaves out a zero count instead of printing 0, and uses the singular for one", () => {
    const stats = buildHomeStats({ eventsHeld: 1, cities: 1, projects: 0 })
    expect(stats.map((s) => s.label)).toEqual(["event held", "city so far"])
  })
})

describe("countCities", () => {
  it("counts distinct cities, ignoring case, spaces and blanks", () => {
    expect(countCities(["Nairobi", "nairobi ", "Mombasa", "", null, undefined])).toBe(2)
  })
})

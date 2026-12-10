/**
 * The next event is the soonest one still on. getNextEvent asks the database
 * for upcoming or registration-open events dated today or later, earliest
 * first, so a cancelled event or a later date can never be picked. (On main
 * this already held; the "furthest event" bug was in the redesign branch's
 * own page code. This test keeps it that way.)
 */
import { describe, expect, it, vi } from "vitest"

const { findFirst } = vi.hoisted(() => ({ findFirst: vi.fn<(args: unknown) => Promise<null>>(async () => null) }))
vi.mock("@/lib/prisma", () => ({ prisma: { event: { findFirst } } }))

import { getNextEvent } from "@/lib/data"

describe("getNextEvent", () => {
  it("asks for the earliest event that is still on", async () => {
    await getNextEvent()
    const args = (findFirst.mock.calls[0] as unknown[])[0] as {
      where: { status: { in: string[] }; date: { gte: Date } }
      orderBy: { date: string }
    }
    expect(args.orderBy).toEqual({ date: "asc" })
    expect(args.where.status.in).toEqual(["UPCOMING", "REGISTRATION_OPEN"])
    expect(args.where.status.in).not.toContain("CANCELLED")
    expect(args.where.date.gte).toBeInstanceOf(Date)
  })
})

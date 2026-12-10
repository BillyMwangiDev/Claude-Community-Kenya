/**
 * Home stats strip: three plain counts read from the database, never typed in
 * by hand. Events held (past and not cancelled), cities those events were in,
 * and approved showcase posts. Member counts stay off the site.
 *
 * The strip stays hidden until real data exists: no events held means no
 * strip at all, and any count of zero is left out rather than shown as "0".
 */

import { prisma } from "@/lib/prisma"
import { startOfTodayEAT } from "@/lib/event-dates"
import { liveDataEnabled, liveEvents, liveShowcase } from "@/lib/live"

export interface HomeStat {
  /** Stable key for React and tests. */
  key: "events" | "cities" | "projects"
  value: number
  label: string
}

export interface HomeStatInput {
  eventsHeld: number
  cities: number
  projects: number
}

/** The stats to show, in order, or an empty list when there is nothing real yet. */
export function buildHomeStats({ eventsHeld, cities, projects }: HomeStatInput): HomeStat[] {
  if (!Number.isFinite(eventsHeld) || eventsHeld <= 0) return []
  const all: HomeStat[] = [
    { key: "events", value: eventsHeld, label: eventsHeld === 1 ? "event held" : "events held" },
    { key: "cities", value: cities, label: cities === 1 ? "city so far" : "cities so far" },
    { key: "projects", value: projects, label: projects === 1 ? "project shared" : "projects shared" },
  ]
  return all.filter((stat) => Number.isFinite(stat.value) && stat.value > 0)
}

/** Distinct, trimmed city names, case-insensitive. */
export function countCities(cities: readonly (string | null | undefined)[]): number {
  return new Set(cities.map((city) => city?.trim().toLowerCase()).filter((city): city is string => Boolean(city))).size
}

/** Reads the three counts. Throws on a database error; callers fail soft. */
export async function getHomeStats(): Promise<HomeStat[]> {
  if (liveDataEnabled()) {
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" })
    const held = (await liveEvents()).filter((e) => e.date < today && e.status !== "cancelled")
    const projects = (await liveShowcase()).length
    return buildHomeStats({ eventsHeld: held.length, cities: countCities(held.map((e) => e.city)), projects })
  }
  const [held, projects] = await Promise.all([
    prisma.event.findMany({
      where: { date: { lt: startOfTodayEAT() }, status: { not: "CANCELLED" } },
      select: { city: true },
    }),
    prisma.communitySubmission.count({ where: { status: "APPROVED" } }),
  ])
  return buildHomeStats({ eventsHeld: held.length, cities: countCities(held.map((row) => row.city)), projects })
}

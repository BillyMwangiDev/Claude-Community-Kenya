/**
 * Footer guard: every footer link is an existing route, and the spec S1 links
 * are all present.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FOOTER_CITIES, FOOTER_EXPLORE, FOOTER_GET_INVOLVED } from "../footer-links";

describe("footer-links", () => {
  it("carries the spec S1 links", () => {
    expect(FOOTER_GET_INVOLVED.map((link) => link.label)).toEqual([
      "Get involved",
      "FAQ",
      "Code of conduct",
      "Your data",
    ]);
  });

  it.each([...FOOTER_EXPLORE, ...FOOTER_GET_INVOLVED].map((link) => [link.label, link.href]))(
    "%s -> %s is an existing route",
    (_label, href) => {
      expect(existsSync(join(process.cwd(), "src/app", href, "page.tsx"))).toBe(true);
    },
  );

  it("names the cities the community meets in", () => {
    expect(FOOTER_CITIES).toEqual(["Nairobi", "Mombasa", "Kisumu"]);
    const src = readFileSync("src/components/karibu/KaribuFooter.tsx", "utf8");
    expect(src).toContain("FOOTER_CITIES.map");
    expect(src).toContain("<PhotoRemovalLink");
  });

  it("footer copy is plain English and anchors the no-JS menu target", () => {
    const src = readFileSync("src/components/karibu/KaribuFooter.tsx", "utf8");
    expect(src).not.toMatch(/Karibu\./);
    expect(src).toMatch(/id="site-links"/);
  });
});

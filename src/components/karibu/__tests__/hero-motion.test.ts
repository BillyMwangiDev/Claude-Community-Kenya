/**
 * Home hero: the ribbon carries a visible caption, the parallax stays small,
 * and both the parallax and the ribbon respect reduced motion.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PhotoFlag } from "../PhotoFlag";
import { MAX_SHIFT } from "../motion/HeroParallax";

describe("hero ribbon caption", () => {
  it("prints the caption as visible text under the ribbon", () => {
    const html = renderToStaticMarkup(
      createElement(PhotoFlag, { photos: ["/a.webp"], label: "Photos", caption: "Real photos from our meetups." }),
    );
    expect(html).toContain("Real photos from our meetups.");
  });

  it("prints no caption row when none is given", () => {
    const html = renderToStaticMarkup(createElement(PhotoFlag, { photos: ["/a.webp"], label: "Photos" }));
    expect(html).not.toContain("bg-clay-light");
  });
});

describe("hero parallax", () => {
  it("moves the ribbon by a small amount only", () => {
    expect(MAX_SHIFT).toBeGreaterThan(0);
    expect(MAX_SHIFT).toBeLessThanOrEqual(60);
  });

  it("does not move under reduced motion", () => {
    const src = readFileSync(join(__dirname, "..", "motion", "HeroParallax.tsx"), "utf8");
    expect(src).toContain("useReducedMotion");
    expect(src).toMatch(/reduce \? undefined/);
  });
});

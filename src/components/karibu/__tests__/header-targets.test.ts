/**
 * KaribuHeader: every link in the bar is at least 44px tall, the bar never
 * changes height on scroll, and the sliding underline respects reduced motion.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const source = readFileSync(join(__dirname, "..", "KaribuHeader.tsx"), "utf8");

describe("KaribuHeader", () => {
  it("gives every link a 44px target", () => {
    const links = source.split("<Link").slice(1);
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      const className = link.slice(0, link.indexOf("</Link>")).match(/className=(?:"[^"]*"|\{`[^`]*`\})/)?.[0] ?? "";
      expect(className).toMatch(/\b(min-h-11|h-11)\b/);
    }
  });

  it("keeps one height and only changes rule and shadow on scroll", () => {
    expect(source).toContain("h-header");
    expect(source).not.toMatch(/scrolled \? "[^"]*\bh-\d/);
  });

  it("wraps the underline motion in reduced-motion handling", () => {
    expect(source).toContain('MotionConfig reducedMotion="user"');
    expect(source).toContain("layoutId=");
  });
});

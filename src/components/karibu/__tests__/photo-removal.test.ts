/**
 * Photos: every Karibu view that shows community photos carries the
 * /photos/remove link, and the shared Photo component prints its alt and
 * only prints a caption when one is given.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Photo } from "../kit/Photo";
import { PhotoRemovalLink, PHOTO_REMOVAL_HREF, PHOTO_REMOVAL_LABEL } from "../kit/PhotoRemovalLink";

const KARIBU = join(__dirname, "..");
const VIEWS_WITH_PHOTOS = [
  "KaribuHome.tsx",
  "KaribuAbout.tsx",
  "KaribuEventDetail.tsx",
  "KaribuSeason.tsx",
  "PhotoGrid.tsx",
];

describe("photo removal link", () => {
  it.each(VIEWS_WITH_PHOTOS)("%s shows the removal link", (file) => {
    const source = readFileSync(join(KARIBU, file), "utf8");
    expect(source).toContain("<PhotoRemovalLink");
  });

  it("points at /photos/remove with plain wording", () => {
    const html = renderToStaticMarkup(createElement(PhotoRemovalLink));
    expect(html).toContain(`href="${PHOTO_REMOVAL_HREF}"`);
    expect(html).toContain(PHOTO_REMOVAL_LABEL);
    expect(html).toContain("min-h-11");
  });
});

describe("Photo", () => {
  it("prints the alt and the caption", () => {
    const html = renderToStaticMarkup(
      createElement(Photo, { src: "/x.jpg", alt: "Members at a workshop", caption: "Nairobi", sizes: "100vw" }),
    );
    expect(html).toContain('alt="Members at a workshop"');
    expect(html).toContain("<figcaption");
  });

  it("leaves out the caption when none is given", () => {
    const html = renderToStaticMarkup(createElement(Photo, { src: "/x.jpg", alt: "A meetup", sizes: "100vw" }));
    expect(html).not.toContain("<figcaption");
  });
});

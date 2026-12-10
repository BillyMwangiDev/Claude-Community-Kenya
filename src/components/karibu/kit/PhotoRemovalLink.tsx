/**
 * PhotoRemovalLink: the "Want a photo of you removed?" link to /photos/remove.
 * Shown on every page that shows community photos (home hero ribbon, About,
 * event photo strips, season photos), so the promise is never more than a
 * glance away. 44px tall so it is easy to tap.
 */

import Link from "next/link";

type Tone = "paper" | "onDark";

const TONE_CLASS: Record<Tone, string> = {
  paper:
    "text-ink-muted decoration-ink-muted/50 hover:text-clay focus-visible:ring-clay",
  onDark:
    "text-on-panel-dark-muted decoration-on-panel-dark-muted/50 hover:text-clay-light focus-visible:ring-clay-light",
};

export const PHOTO_REMOVAL_HREF = "/photos/remove";
export const PHOTO_REMOVAL_LABEL = "Want a photo of you removed?";

export function PhotoRemovalLink({ tone = "paper", className = "" }: { tone?: Tone; className?: string }) {
  return (
    <Link
      href={PHOTO_REMOVAL_HREF}
      className={`inline-flex min-h-11 items-center font-inter text-small underline underline-offset-4 transition-colors focus-visible:outline-none focus-visible:ring-2 ${TONE_CLASS[tone]} ${className}`}
    >
      {PHOTO_REMOVAL_LABEL}
    </Link>
  );
}

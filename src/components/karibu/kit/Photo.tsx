/**
 * Photo: the one shared component for a real community photo. A photo is
 * always shown clean, with any caption underneath, never text on top of it.
 * The frame has a fixed aspect ratio so the page does not jump while the
 * image loads. `alt` is required: describe the people and the moment, or
 * pass the caption when there is nothing more to say.
 *
 * Every page that shows community photos also shows PhotoRemovalLink, so
 * anyone can ask for a photo of them to come off.
 */

import Image from "next/image";

export type PhotoRatio = "4/3" | "3/2" | "1/1";

const RATIO_CLASS: Record<PhotoRatio, string> = {
  "4/3": "aspect-[4/3]",
  "3/2": "aspect-[3/2]",
  "1/1": "aspect-square",
};

export interface PhotoProps {
  src: string;
  /** Required. What the photo shows, read aloud by screen readers. */
  alt: string;
  /** Optional line printed under the photo. */
  caption?: string;
  ratio?: PhotoRatio;
  priority?: boolean;
  /** The `sizes` attribute for the image, so the browser fetches a fitting file. */
  sizes: string;
  /** Skip the Next image optimiser (photos already served resized from R2). */
  unoptimized?: boolean;
  /** Extra classes for the frame, for a border or a hover group. */
  frameClassName?: string;
  /** Extra classes for the image itself, for a hover zoom. */
  imageClassName?: string;
  /** Anything that sits over the frame, such as a "+4 more" count. */
  overlay?: React.ReactNode;
}

export function Photo({
  src,
  alt,
  caption,
  ratio = "4/3",
  priority = false,
  sizes,
  unoptimized,
  frameClassName = "",
  imageClassName = "",
  overlay,
}: PhotoProps) {
  return (
    <figure>
      <div className={`relative w-full overflow-hidden rounded-card bg-paper-alt ${RATIO_CLASS[ratio]} ${frameClassName}`}>
        <Image
          src={src}
          alt={alt}
          fill
          priority={priority}
          sizes={sizes}
          unoptimized={unoptimized}
          className={`object-cover ${imageClassName}`}
        />
        {overlay}
      </div>
      {caption ? <figcaption className="mt-2 font-inter text-caption text-ink-muted">{caption}</figcaption> : null}
    </figure>
  );
}

"use client";

/**
 * StatsStrip: the Home counts (events held, cities, projects shared) in a
 * calm row under the hero. Numbers are real and always in the HTML, so the
 * strip reads correctly without JavaScript. When the strip starts below the
 * fold, each number counts up once as it scrolls into view. Under reduced
 * motion, or when it is already on screen at load, the final number simply
 * stays put. Renders nothing when there are no stats.
 */

import { useEffect, useRef } from "react";
import { animate, useInView, useReducedMotion } from "framer-motion";
import type { HomeStat } from "@/lib/home/home-stats";

const COUNT_SECONDS = 1.1;

function CountUp({ value }: { value: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduce = useReducedMotion();
  const inView = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const armed = useRef(false);
  const format = (n: number) => Math.round(n).toLocaleString("en-US");

  // Arm the count only when the number starts off screen, so nothing visible
  // ever jumps back to zero. The digits are written straight to the DOM node,
  // so the count does not re-render React sixty times a second.
  useEffect(() => {
    const el = ref.current;
    if (reduce || !el) return;
    if (el.getBoundingClientRect().top > window.innerHeight) {
      armed.current = true;
      el.textContent = format(0);
    }
  }, [reduce]);

  useEffect(() => {
    const el = ref.current;
    if (!inView || !armed.current || !el) return;
    armed.current = false;
    const controls = animate(0, value, {
      duration: COUNT_SECONDS,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        el.textContent = format(latest);
      },
      onComplete: () => {
        el.textContent = format(value);
      },
    });
    return () => {
      controls.stop();
      el.textContent = format(value);
    };
  }, [inView, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {format(value)}
    </span>
  );
}

export function StatsStrip({ stats }: { stats: readonly HomeStat[] }) {
  if (stats.length === 0) return null;
  return (
    <section aria-label="The community in numbers">
      <dl className="grid grid-cols-3 divide-x divide-sand border-y border-sand">
        {stats.map((stat) => (
          <div key={stat.key} className="flex flex-col-reverse gap-1 px-3 py-5 first:pl-0 sm:px-6 lg:py-7">
            <dt className="font-inter text-small text-ink-muted">{stat.label}</dt>
            <dd className="font-display text-title font-medium tracking-tight text-ink lg:text-display-sm">
              <CountUp value={stat.value} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

"use client";

/**
 * HeroParallax: a slow, small drift for the home hero's photo ribbon. As the
 * page scrolls through the hero, the ribbon moves down a little (at most
 * MAX_SHIFT px over the hero's height), so it settles behind the words
 * instead of leaving at the same speed. Transform only, so nothing reflows.
 * Under prefers-reduced-motion the ribbon does not move at all.
 */

import type { ReactNode } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

/** The most the ribbon shifts, in px. Kept small on purpose: calm, not showy. */
export const MAX_SHIFT = 48;
/** Roughly the hero's height at lg; past this the shift holds. */
const SCROLL_RANGE = 640;

export function HeroParallax({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, SCROLL_RANGE], [0, MAX_SHIFT], { clamp: true });
  return (
    <motion.div className={className} style={reduce ? undefined : { y }}>
      {children}
    </motion.div>
  );
}

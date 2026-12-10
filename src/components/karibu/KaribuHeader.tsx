"use client";

/**
 * KaribuHeader: the 56px top bar. Logo, the community name and a compact Join
 * link on phones; from `lg` it also carries the five doors, a sign-in or
 * account link and the theme toggle (the phone menu sheet, which holds
 * Appearance, does not exist on desktop). Sticky and never changes height.
 *
 * At the top of the page the bar sits flat on the paper with no rule. Once
 * the page scrolls, a sand rule and a soft shadow fade in so the bar reads as
 * a layer over the content. On desktop a clay underline marks the current
 * door and slides to whichever door the pointer or focus is on (Framer
 * Motion shared layout; instant under reduced motion). Every control is at
 * least 44px tall.
 */

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { MotionConfig, motion } from "framer-motion";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { JOIN_NAV, PRIMARY_NAV, isNavActive } from "@/components/karibu/nav-links";
import { KaribuThemeToggle } from "@/components/karibu/KaribuThemeToggle";
import { WRAP } from "@/components/karibu/kit";

/** Scrolled past this many pixels, the bar shows its rule and shadow. */
const SCROLL_THRESHOLD = 8;

function subscribeScroll(onChange: () => void) {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
}
const readScrolled = () => window.scrollY > SCROLL_THRESHOLD;
const readScrolledOnServer = () => false;

export function KaribuHeader() {
  const pathname = usePathname();
  const { status } = useSession();
  const isAuthed = status === "authenticated";
  const scrolled = useSyncExternalStore(subscribeScroll, readScrolled, readScrolledOnServer);
  const [pointed, setPointed] = useState<string | null>(null);
  const activeHref = PRIMARY_NAV.find((item) => isNavActive(pathname, item))?.href ?? null;
  const underlineHref = pointed ?? activeHref;

  return (
    <header
      data-scrolled={scrolled ? "true" : undefined}
      className={`sticky top-0 z-50 h-header border-b bg-paper pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] transition-[border-color,box-shadow] duration-[320ms] ease-[var(--ease-reversible)] motion-reduce:transition-none ${
        scrolled ? "border-sand shadow-[0_6px_18px_-12px_rgba(35,32,27,0.35)]" : "border-transparent"
      }`}
    >
      <div className={`${WRAP} flex h-full items-center gap-3`}>
        <Link
          href="/"
          aria-label="Claude Community Kenya, home"
          className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 lg:flex-none"
        >
          <Image
            src="/images/cck-logo.webp"
            alt=""
            width={34}
            height={34}
            priority
            className="h-[34px] w-[34px] shrink-0 rounded-full"
          />
          <span className="min-w-0 truncate font-display text-body font-medium text-ink lg:text-subtitle">
            Claude Community Kenya
          </span>
        </Link>

        <nav aria-label="Main" className="ml-auto hidden items-center gap-1 lg:flex">
          <MotionConfig reducedMotion="user">
            <ul className="flex items-center gap-1" onMouseLeave={() => setPointed(null)}>
              {PRIMARY_NAV.map((item) => {
                const active = item.href === activeHref;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onMouseEnter={() => setPointed(item.href)}
                      onFocus={() => setPointed(item.href)}
                      onBlur={() => setPointed(null)}
                      className={`relative inline-flex min-h-11 items-center px-3 font-inter text-small font-medium transition-colors lg:text-body ${
                        active ? "text-clay" : "text-ink-soft hover:text-clay"
                      }`}
                    >
                      {item.label}
                      {underlineHref === item.href ? (
                        <motion.span
                          layoutId="karibu-nav-underline"
                          aria-hidden="true"
                          transition={{ type: "spring", stiffness: 420, damping: 38 }}
                          className="absolute inset-x-3 bottom-1.5 h-0.5 rounded-full bg-clay"
                        />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </MotionConfig>
          <Link
            href={isAuthed ? "/dashboard" : "/login"}
            className="inline-flex min-h-11 items-center px-3 font-inter text-small font-medium text-ink-soft transition-colors hover:text-clay lg:text-body"
          >
            {isAuthed ? "Dashboard" : "Sign in"}
          </Link>
          <KaribuThemeToggle />
        </nav>

        <Link
          href={JOIN_NAV.href}
          className="inline-flex h-11 shrink-0 items-center rounded-ctl bg-band-bg px-4 font-inter text-small font-semibold text-on-band transition-colors hover:bg-band-bg-hover"
        >
          {JOIN_NAV.label}
        </Link>
      </div>
    </header>
  );
}

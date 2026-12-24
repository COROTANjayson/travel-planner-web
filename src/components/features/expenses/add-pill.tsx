"use client";

import { useEffect, useState } from "react";
import { PlusIcon } from "@phosphor-icons/react";

/** The floating mobile Add pill: it shrinks to its icon while scrolling down so it covers less of the list. */
export function useAddPill() {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      // Ignore small jitters (e.g. mobile toolbars resizing the viewport).
      if (Math.abs(y - last) < 8) return;
      setCompact(y > last && y > 80);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return {
    className: `min-h-12 ${compact ? "w-12 px-0" : ""}`,
    content: (
      <>
        <PlusIcon aria-hidden="true" />
        <span className={compact ? "sr-only" : undefined}>Add</span>
      </>
    ),
  };
}

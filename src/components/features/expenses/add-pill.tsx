"use client";

import { useEffect, useState } from "react";
import { PlusIcon } from "@phosphor-icons/react";

/** The floating mobile Add pill: it shrinks to its icon while scrolling down so it covers less of the list. */
export function useAddPill(label = "Add") {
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
    // 15px and a 1px border each side of a 16px icon: with its label folded away the pill is a 48px circle.
    className: "min-h-12 gap-0 px-[15px]",
    content: (
      <>
        <PlusIcon aria-hidden="true" />
        <span
          className={`grid transition-[grid-template-columns,margin,opacity] duration-200 ease-out motion-reduce:transition-none ${compact ? "ml-0 grid-cols-[0fr] opacity-0" : "ml-2 grid-cols-[1fr]"}`}
        >
          <span className="min-w-0 overflow-hidden whitespace-nowrap">
            {label}
          </span>
        </span>
      </>
    ),
  };
}

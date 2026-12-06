"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

// Each page change fades the content in from slightly below. Done with the
// Web Animations API on <main>, so pages aren't remounted (they keep their
// state, and hidden pages Next keeps around aren't reloaded).
export default function PageTransition() {
  const pathname = usePathname();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    document.querySelector("main")?.animate(
      [
        { opacity: 0, transform: "translateY(10px)" },
        { opacity: 1, transform: "none" },
      ],
      { duration: 380, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
    );
  }, [pathname]);
  return null;
}

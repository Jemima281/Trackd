"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { useAuth } from "@/components/AuthProvider";
import Avatar from "@/components/Avatar";

// Tab icons: outline normally, filled when the tab is open.
function Icon({ name, active }: { name: string; active: boolean }) {
  const fill = active ? "currentColor" : "none";
  const common = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 24 24" className={`h-[22px] w-[22px] ${active ? "animate-pop" : ""}`} aria-hidden>
      {name === "home" && <path {...common} fill={fill} fillOpacity={0.2} d="M3.5 10.5 12 3.8l8.5 6.7V19a1.5 1.5 0 0 1-1.5 1.5h-4.2v-5.6H9.2v5.6H5A1.5 1.5 0 0 1 3.5 19z" />}
      {name === "search" && (
        <g {...common}>
          <circle cx="11" cy="11" r="6.5" fill={fill} fillOpacity={0.2} />
          <path d="m16 16 4.5 4.5" />
        </g>
      )}
      {name === "dex" && (
        <g {...common}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.8" fill={fill} fillOpacity={0.2} />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1.8" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1.8" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1.8" fill={fill} fillOpacity={0.2} />
        </g>
      )}
      {name === "ranks" && (
        <g {...common}>
          <path d="M7 4h10v5a5 5 0 0 1-10 0z" fill={fill} fillOpacity={0.2} />
          <path d="M7 6H4.5v1.5A3.5 3.5 0 0 0 8 11M17 6h2.5v1.5A3.5 3.5 0 0 1 16 11M12 14v3.5M8.5 20.5h7M10 17.5h4" />
        </g>
      )}
      {name === "friends" && (
        <g {...common}>
          <circle cx="9" cy="8.5" r="3.5" fill={fill} fillOpacity={0.2} />
          <path d="M3 20c.6-3.6 3-5.5 6-5.5s5.4 1.9 6 5.5" />
          <path d="M15.5 5.3a3.3 3.3 0 0 1 0 6.4M18 14.8c1.7.7 2.8 2.4 3.1 5.2" />
        </g>
      )}
    </svg>
  );
}

const links = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/search", label: "Search", icon: "search" },
  { href: "/dex", label: "Dex", icon: "dex" },
  { href: "/ranks", label: "Ranks", icon: "ranks" },
  { href: "/friends", label: "Friends", icon: "friends" },
];

function TopLinks({ pathname }: { pathname: string | null }) {
  return links.map((l) => (
    <Link
      key={l.href}
      href={l.href}
      className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${
        pathname === l.href
          ? "bg-amber-400 text-black"
          : "text-white/70 hover:bg-white/10 hover:text-white"
      }`}
    >
      {l.label}
    </Link>
  ));
}

function TabLinks({ pathname }: { pathname: string | null }) {
  const current = links.findIndex((l) => pathname === l.href);
  return (
    <>
      {/* A soft pill that slides to the open tab. */}
      <span
        aria-hidden
        className={`pointer-events-none absolute top-1.5 h-11 w-1/5 transition-[transform,opacity] duration-500 ease-[var(--ease-out-soft)] ${current < 0 ? "opacity-0" : "opacity-100"}`}
        style={{ transform: `translateX(${Math.max(0, current) * 100}%)` }}
      >
        <span className="mx-auto block h-full w-14 rounded-2xl bg-amber-400/12" />
      </span>
      {links.map((l, i) => (
        <Link
          key={l.href}
          href={l.href}
          className={`relative flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
            i === current ? "text-amber-400" : "text-white/55 hover:text-white/80"
          }`}
        >
          <Icon name={l.icon} active={i === current} />
          {l.label}
        </Link>
      ))}
    </>
  );
}

// The current pathname isn't known while prerendering pages like
// /u/[username], so only the link highlighting waits behind Suspense (showing
// un-highlighted links meanwhile). Keep anything that reads auth state out of
// these boundaries: auth can change before they hydrate, causing a mismatch.
type LinksComponent = (props: { pathname: string | null }) => React.ReactNode;

function Highlighted({ Links }: { Links: LinksComponent }) {
  return <Links pathname={usePathname()} />;
}

function WithPathname({ Links }: { Links: LinksComponent }) {
  return (
    <Suspense fallback={<Links pathname={null} />}>
      <Highlighted Links={Links} />
    </Suspense>
  );
}

export default function Nav() {
  const { user, profile, loading } = useAuth();

  return (
    <>
      {/* Top bar (desktop) */}
      <header className="sticky top-0 z-10 border-b border-white/10 bg-background/80 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link href="/" className="text-xl font-black tracking-tight">
            {/* A tiny vermilion seal, like the stamps the app is named after. */}
            <span className="mr-1.5 inline-flex h-6 w-6 -translate-y-0.5 items-center justify-center rounded-[5px] bg-[#d63027] text-[13px] font-black leading-none text-[#fff6ec] ring-1 ring-inset ring-[#fff6ec]/40">
              朱
            </span>
            shuin
          </Link>
          <nav className="hidden gap-1 sm:flex">
            <WithPathname Links={TopLinks} />
          </nav>
          <div className="flex w-24 justify-end">
            {loading ? null : user ? (
              <Link href="/profile" aria-label="Your profile">
                <Avatar
                  username={profile?.username ?? user.email ?? "?"}
                  url={profile?.avatar_url}
                />
              </Link>
            ) : (
              <Link
                href="/login"
                className="rounded-full border border-white/15 px-4 py-1.5 text-sm font-medium hover:bg-white/10"
              >
                Log in
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Bottom tab bar (phones) */}
      <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-white/10 bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
        <WithPathname Links={TabLinks} />
      </nav>
    </>
  );
}

"use client";

import { useEffect, useState } from "react";
import { useAuth, type Profile } from "@/components/AuthProvider";
import ShareDialog, { CARD_FONT as FONT, CARD_H as H, CARD_W as W, imageAsData } from "@/components/ShareImage";
import { fallbackColor } from "@/components/ShareRankCard";
import { CATEGORY } from "@/lib/categories";
import { sharpCover } from "@/lib/cover";
import type { Entry, Status } from "@/lib/entries";
import { formatRating } from "@/lib/rating";

// A story-sized card for one title: cover, rating, how far you got and the
// XP it earned. Works for anything in a Dex, whatever its status.

const STATUS_HEX: Record<Status, string> = {
  completed: "#34d399",
  in_progress: "#38bdf8",
  planning: "#a78bfa",
  dropped: "#f87171",
};

function ratingHex(r: number) {
  if (r >= 8.5) return "#34d399";
  if (r >= 7) return "#bef264";
  if (r >= 5) return "#fbbf24";
  if (r >= 3) return "#fb923c";
  return "#f87171";
}

function statusText(e: Entry) {
  const c = CATEGORY[e.media_type];
  switch (e.status) {
    case "completed":
      return "COMPLETED";
    case "in_progress":
      return c.doing.toUpperCase();
    case "planning":
      return `WANT TO ${c.plan.toUpperCase()}`;
    case "dropped":
      return "DROPPED";
  }
}

// Break a title into at most `max` lines of roughly `width` characters.
function wrap(text: string, width: number, max: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    if (!line) line = word;
    else if ((line + " " + word).length <= width) line += " " + word;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  const out = lines.slice(0, max).map((l) => (l.length > width + 4 ? `${l.slice(0, width + 2)}…` : l));
  if (lines.length > max) out[max - 1] = `${out[max - 1].replace(/[\s,.:;-]+$/, "")}…`;
  return out;
}

function duration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
}

function stats(e: Entry): { value: string; label: string }[] {
  const out = [{ value: `+${e.xp.toLocaleString()}`, label: "XP earned" }];
  const minutes = e.progress * (e.unit_minutes ?? 0);
  if (e.media_type === "movie") {
    if (e.unit_minutes) out.push({ value: duration(e.unit_minutes), label: "runtime" });
  } else if (e.media_type === "game") {
    if (e.progress) out.push({ value: `${e.progress.toLocaleString()}h`, label: "played" });
  } else {
    const unit = CATEGORY[e.media_type].unit;
    const of = e.total_units && e.status !== "completed" ? ` / ${e.total_units.toLocaleString()}` : "";
    if (e.progress) out.push({ value: `${e.progress.toLocaleString()}${of}`, label: unit });
    if (minutes >= 60) out.push({ value: `${Math.round(minutes / 60).toLocaleString()}h`, label: "time spent" });
  }
  return out;
}

export function MediaShareCard({ entry, profile, cover, photo }: { entry: Entry; profile: Profile; cover: string | null; photo: string | null }) {
  const accent = STATUS_HEX[entry.status];
  const title = wrap(entry.title, 22, 3);
  const meta = [`${CATEGORY[entry.media_type].label}`, entry.year, entry.subtitle].filter(Boolean).join("  ·  ");
  const tiles = stats(entry);
  const titleTop = 1190;
  const afterTitle = titleTop + (title.length - 1) * 84;
  const tileW = (W - 180 - (tiles.length - 1) * 24) / tiles.length;
  const status = statusText(entry);

  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <defs>
        <filter id="m-blur" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="60" />
        </filter>
        <filter id="m-shadow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="36" />
        </filter>
        <linearGradient id="m-fade" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0b0b10" stopOpacity="0.35" />
          <stop offset="0.45" stopColor="#0b0b10" stopOpacity="0.6" />
          <stop offset="0.7" stopColor="#0b0b10" stopOpacity="0.96" />
          <stop offset="1" stopColor="#0b0b10" stopOpacity="1" />
        </linearGradient>
        <clipPath id="m-cover">
          <rect x="250" y="210" width="580" height="870" rx="36" />
        </clipPath>
        <clipPath id="m-avatar">
          <circle cx="122" cy="1810" r="34" />
        </clipPath>
      </defs>

      <rect width={W} height={H} fill="#0b0b10" />
      {cover && (
        <image href={cover} x="-200" y="-200" width={W + 400} height={H + 400} preserveAspectRatio="xMidYMid slice" filter="url(#m-blur)" opacity="0.75" />
      )}
      <rect width={W} height={H} fill="url(#m-fade)" />

      {/* Logo and status */}
      <rect x="72" y="72" width="64" height="64" rx="12" fill="#d63027" />
      <text x="104" y="116" textAnchor="middle" fontSize="38" fontWeight="900" fill="#fff6ec" fontFamily={FONT}>
        朱
      </text>
      <text x="152" y="118" fontSize="46" fontWeight="900" fill="#fff" fontFamily={FONT}>
        shuin
      </text>
      <g>
        <rect x={W - 72 - (status.length * 21 + 84)} y="76" width={status.length * 21 + 84} height="56" rx="28" fill={accent} fillOpacity="0.18" stroke={accent} strokeOpacity="0.7" strokeWidth="2" />
        <circle cx={W - 72 - (status.length * 21 + 84) + 34} cy="104" r="8" fill={accent} />
        <text x={W - 72 - (status.length * 21 + 84) + 54} y="115" fontSize="30" fontWeight="800" letterSpacing="2" fill={accent} fontFamily={FONT}>
          {status}
        </text>
      </g>

      {/* Cover */}
      <rect x="280" y="260" width="520" height="830" rx="36" fill="#000" opacity="0.7" filter="url(#m-shadow)" />
      {cover ? (
        <image href={cover} x="250" y="210" width="580" height="870" preserveAspectRatio="xMidYMid slice" clipPath="url(#m-cover)" />
      ) : (
        <>
          <rect x="250" y="210" width="580" height="870" rx="36" fill="#1c1c26" />
          <text x={W / 2} y="700" textAnchor="middle" fontSize="200" fontFamily={FONT}>
            {CATEGORY[entry.media_type].icon}
          </text>
        </>
      )}
      <rect x="250" y="210" width="580" height="870" rx="36" fill="none" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="2" />

      {/* Title */}
      {title.map((line, i) => (
        <text key={i} x={W / 2} y={titleTop + i * 84} textAnchor="middle" fontSize="76" fontWeight="900" fill="#fff" fontFamily={FONT}>
          {line}
        </text>
      ))}
      <text x={W / 2} y={afterTitle + 70} textAnchor="middle" fontSize="34" fontWeight="600" fill="#ffffff99" fontFamily={FONT}>
        {meta.length > 52 ? `${meta.slice(0, 51)}…` : meta}
      </text>

      {/* Rating */}
      {entry.rating != null ? (
        <text x={W / 2} y={afterTitle + 210} textAnchor="middle" fontFamily={FONT}>
          <tspan fontSize="110" fontWeight="900" fill={ratingHex(entry.rating)}>
            ★ {formatRating(entry.rating)}
          </tspan>
          <tspan fontSize="48" fontWeight="700" fill="#ffffff66">
            {" "}/ 10
          </tspan>
        </text>
      ) : null}

      {/* Stats */}
      {tiles.map((t, i) => {
        const x = 90 + i * (tileW + 24);
        return (
          <g key={t.label}>
            <rect x={x} y="1530" width={tileW} height="170" rx="32" fill="#ffffff0f" stroke="#ffffff1f" strokeWidth="2" />
            <text x={x + tileW / 2} y="1615" textAnchor="middle" fontSize={t.value.length > 9 ? 46 : 58} fontWeight="900" fill={i === 0 ? "#fbbf24" : "#fff"} fontFamily={FONT}>
              {t.value}
            </text>
            <text x={x + tileW / 2} y="1665" textAnchor="middle" fontSize="28" fontWeight="600" fill="#ffffff80" fontFamily={FONT}>
              {t.label}
            </text>
          </g>
        );
      })}

      {/* Who, and where */}
      <circle cx="122" cy="1810" r="38" fill="#0b0b10" />
      {photo ? (
        <image href={photo} x="88" y="1776" width="68" height="68" clipPath="url(#m-avatar)" preserveAspectRatio="xMidYMid slice" />
      ) : (
        <>
          <circle cx="122" cy="1810" r="34" fill={fallbackColor(profile.username)} />
          <text x="122" y="1825" textAnchor="middle" fontSize="38" fontWeight="900" fill="#000" fontFamily={FONT}>
            {profile.username[0].toUpperCase()}
          </text>
        </>
      )}
      <text x="176" y="1822" fontSize="36" fontWeight="800" fill="#fff" fontFamily={FONT}>
        @{profile.username}
      </text>
      <text x={W - 90} y="1822" textAnchor="end" fontSize="36" fontWeight="800" fill="#fbbf24" fontFamily={FONT}>
        shuin.io
      </text>
    </svg>
  );
}

// Opens the share card for one entry. Render it with `open` controlled from
// outside (e.g. right after finishing something) or use ShareMediaButton.
export function ShareMediaDialog({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const { profile } = useAuth();
  const [art, setArt] = useState<{ cover: string | null; photo: string | null } | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([imageAsData(sharpCover(entry.cover), true), imageAsData(profile?.avatar_url)]).then(
      async ([cover, photo]) => {
        // A sharpened URL that doesn't exist falls back to the saved one.
        if (!cover && entry.cover && sharpCover(entry.cover) !== entry.cover) cover = await imageAsData(entry.cover, true);
        if (!cancelled) setArt({ cover, photo });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [entry.cover, profile?.avatar_url]);

  if (!profile) return null;
  const slug = entry.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "card";
  return (
    <ShareDialog
      label={`${entry.title} card`}
      filename={`shuin-${slug}.png`}
      shareText={`${entry.title} on Shuin · shuin.io`}
      onClose={onClose}
      card={art ? <MediaShareCard entry={entry} profile={profile} cover={art.cover} photo={art.photo} /> : null}
    />
  );
}

export default function ShareMediaButton({
  entry,
  className,
  children = "📸 Share",
}: {
  entry: Entry;
  className?: string;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        {children}
      </button>
      {open && <ShareMediaDialog entry={entry} onClose={() => setOpen(false)} />}
    </>
  );
}

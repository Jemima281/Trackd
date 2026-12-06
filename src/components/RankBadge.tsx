"use client";

import { useId } from "react";
import type { Rank, Tier } from "@/lib/ranks";
import type { MediaType } from "@/lib/search";

// Rank emblems, drawn as SVG, Liftoff-style: the icon shows the category
// (trophy for overall, katanas for anime, open manga, a webtoon phone for
// manhwa, clapperboard for movies, a TV set for TV, a stack of books) and the bevelled hexagon frame shows the tier,
// growing more ornate as you climb:
//   Bronze riveted hexagon · Silver side blades + gem · Gold laurels + gem ·
//   Platinum feathered wings · Diamond crystal wings + diamond ·
//   Master horns, flames, laurels · Legend golden wings, crown, sunburst
//
// To use artwork instead, put images in /public/ranks/ and list them here,
// keyed "category-Tier", e.g. { "manga-Gold": "/ranks/manga-gold.png" }.
const IMAGE_OVERRIDES: Partial<Record<`${MediaType | "overall"}-${Tier}`, string>> = {};

const SIZES = { sm: 44, md: 72, lg: 170 };

type Palette = {
  light: string;
  mid: string;
  dark: string;
  deep: string; // darkest, for the inner field edge
  glow: string; // centre glow of the field
};

const PALETTES: Record<Tier, Palette> = {
  Bronze: { light: "#ffd6a8", mid: "#c07a3e", dark: "#7a4219", deep: "#2a1407", glow: "#a8642e" },
  Silver: { light: "#ffffff", mid: "#c9d1db", dark: "#6c7886", deep: "#1b2129", glow: "#8b97a6" },
  Gold: { light: "#fff6c2", mid: "#f2c230", dark: "#9a6a00", deep: "#2e1d00", glow: "#c9900a" },
  Platinum: { light: "#eafffb", mid: "#73e3d4", dark: "#13786f", deep: "#04201e", glow: "#2fb3a3" },
  Diamond: { light: "#eef6ff", mid: "#78b4ff", dark: "#3a3cc0", deep: "#0b0b3a", glow: "#4f6dff" },
  Master: { light: "#ffd9d4", mid: "#f0473f", dark: "#8e1717", deep: "#2a0505", glow: "#c1271f" },
  Legend: { light: "#fff3b5", mid: "#e98af7", dark: "#6b23c0", deep: "#170434", glow: "#a43be0" },
};

const GOLD: Palette = PALETTES.Gold;

// ---------- geometry helpers ----------

const CX = 100;
const CY = 104;

function hex(r: number, cx = CX, cy = CY) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = ((-90 + i * 60) * Math.PI) / 180;
    return `${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`;
  }).join(" ");
}

function hexVertices(r: number) {
  return Array.from({ length: 6 }, (_, i) => {
    const a = ((-90 + i * 60) * Math.PI) / 180;
    return [CX + Math.cos(a) * r, CY + Math.sin(a) * r] as const;
  });
}

// A pointed leaf/feather from (x, y), `len` long, pointing at `deg` degrees.
function blade(x: number, y: number, len: number, deg: number, width: number, bend = 0.15) {
  const a = (deg * Math.PI) / 180;
  const tx = x + Math.cos(a) * len;
  const ty = y + Math.sin(a) * len;
  const nx = -Math.sin(a);
  const ny = Math.cos(a);
  const mx = x + Math.cos(a) * len * 0.45;
  const my = y + Math.sin(a) * len * 0.45;
  const b = len * bend;
  const c1 = `${(mx + nx * width + Math.cos(a) * b).toFixed(1)} ${(my + ny * width + Math.sin(a) * b).toFixed(1)}`;
  const c2 = `${(mx - nx * width * 0.7).toFixed(1)} ${(my - ny * width * 0.7).toFixed(1)}`;
  return `M${x.toFixed(1)} ${y.toFixed(1)} Q${c1} ${tx.toFixed(1)} ${ty.toFixed(1)} Q${c2} ${x.toFixed(1)} ${y.toFixed(1)}Z`;
}

// A broad feather with a rounded tip, from (x, y), `len` long, at `deg` degrees.
function feather(x: number, y: number, len: number, deg: number, width: number) {
  const a = (deg * Math.PI) / 180;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const nx = -uy;
  const ny = ux;
  const at = (t: number, side: number) =>
    `${(x + ux * len * t + nx * width * side).toFixed(1)} ${(y + uy * len * t + ny * width * side).toFixed(1)}`;
  return [
    `M${x.toFixed(1)} ${y.toFixed(1)}`,
    `Q${at(0.5, 1.1)} ${at(0.9, 0.55)}`,
    `Q${at(1.06, 0)} ${at(0.9, -0.55)}`,
    `Q${at(0.5, -1.1)} ${x.toFixed(1)} ${y.toFixed(1)}Z`,
  ].join(" ");
}

function quill(x: number, y: number, len: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  return `M${x.toFixed(1)} ${y.toFixed(1)} L${(x + Math.cos(a) * len * 0.85).toFixed(1)} ${(y + Math.sin(a) * len * 0.85).toFixed(1)}`;
}

// Mirror children across the vertical centre line.
function Mirror({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <g transform={`translate(${CX * 2} 0) scale(-1 1)`}>{children}</g>
    </>
  );
}

// ---------- ornaments (drawn behind the medallion) ----------

function Wings({ id, palette, layers }: { id: string; palette: Palette; layers: 2 | 3 }) {
  // A fan of broad feathers from the "shoulder" beside the medallion,
  // longest at the top, in overlapping layers.
  const rows = [
    { n: 7, root: [58, 96], len: [72, 42], deg: [-118, -200], fill: `url(#${id}-wingA)` },
    { n: 6, root: [60, 100], len: [54, 32], deg: [-126, -196], fill: `url(#${id}-wingB)` },
    { n: 5, root: [62, 102], len: [36, 24], deg: [-134, -192], fill: `url(#${id}-wingC)` },
  ].slice(3 - layers);
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-wingA`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={palette.light} />
          <stop offset="1" stopColor={palette.dark} />
        </linearGradient>
        <linearGradient id={`${id}-wingB`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor={palette.mid} />
        </linearGradient>
        <linearGradient id={`${id}-wingC`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor={palette.light} />
        </linearGradient>
      </defs>
      <Mirror>
        {rows.map((row, r) => (
          <g key={r} fill={row.fill} stroke={palette.dark} strokeWidth="0.9" strokeLinejoin="round">
            {Array.from({ length: row.n }, (_, i) => {
              const t = i / (row.n - 1);
              const len = row.len[0] + (row.len[1] - row.len[0]) * t;
              const deg = row.deg[0] + (row.deg[1] - row.deg[0]) * t;
              const y = row.root[1] + i * 2;
              return (
                <g key={i}>
                  <path d={feather(row.root[0], y, len, deg, len * 0.2)} />
                  <path d={quill(row.root[0], y, len, deg)} fill="none" stroke="rgb(255 255 255 / 0.55)" strokeWidth="0.8" />
                </g>
              );
            })}
          </g>
        ))}
      </Mirror>
    </g>
  );
}

function CrystalWings({ id, palette }: { id: string; palette: Palette }) {
  const shards = [
    "M64 84 L18 44 L30 78 Z",
    "M62 94 L6 76 L28 98 Z",
    "M64 104 L12 112 L36 116 Z",
    "M66 112 L26 138 L46 128 Z",
  ];
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-shard`} x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor={palette.mid} />
          <stop offset="1" stopColor={palette.dark} />
        </linearGradient>
      </defs>
      <Mirror>
        {shards.map((d) => (
          <g key={d}>
            <path d={d} fill={`url(#${id}-shard)`} stroke={palette.dark} strokeWidth="1" strokeLinejoin="round" />
            <path d={d} fill="none" stroke="rgb(255 255 255 / 0.55)" strokeWidth="0.6" transform="translate(1.5 -1)" />
          </g>
        ))}
      </Mirror>
    </g>
  );
}

function Blades({ palette }: { palette: Palette }) {
  return (
    <Mirror>
      <path
        d="M44 90 L22 104 L44 118 L40 104 Z"
        fill={palette.mid}
        stroke={palette.dark}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M40 104 L22 104" stroke="rgb(255 255 255 / 0.6)" strokeWidth="1" />
    </Mirror>
  );
}

function Laurel({ id, palette, rise = 0 }: { id: string; palette: Palette; rise?: number }) {
  const leaves = Array.from({ length: 8 }, (_, i) => {
    const deg = 120 + i * 17 - rise;
    const a = (deg * Math.PI) / 180;
    const r = 72;
    return { x: CX + Math.cos(a) * r, y: CY - Math.sin(a) * r * 0.95, deg };
  });
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-leaf`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={palette.light} />
          <stop offset="1" stopColor={palette.dark} />
        </linearGradient>
      </defs>
      <Mirror>
        <path
          d={`M${leaves[0].x} ${leaves[0].y} ${leaves.map((l) => `L${l.x.toFixed(1)} ${l.y.toFixed(1)}`).join(" ")}`}
          fill="none"
          stroke={palette.dark}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {leaves.map((l, i) => (
          <g key={i} fill={`url(#${id}-leaf)`} stroke={palette.dark} strokeWidth="0.8">
            <path d={blade(l.x, l.y, 19, -l.deg + 205, 6.5, 0.05)} />
            <path d={blade(l.x, l.y, 16, -l.deg + 125, 5.5, 0.05)} />
          </g>
        ))}
      </Mirror>
    </g>
  );
}

function Horns({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-horn`} x1="0" y1="1" x2="0.3" y2="0">
          <stop offset="0" stopColor="#3b0c0c" />
          <stop offset="0.6" stopColor="#d9c7a3" />
          <stop offset="1" stopColor="#fffbe8" />
        </linearGradient>
      </defs>
      <Mirror>
        <path
          d="M74 62 C56 56 40 40 36 10 C48 26 62 36 84 44 Z"
          fill={`url(#${id}-horn)`}
          stroke="#2a0606"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {[0.25, 0.45, 0.65].map((t) => (
          <path
            key={t}
            d={`M${74 - t * 30} ${60 - t * 34} q${6} ${-2} ${10} ${-8}`}
            fill="none"
            stroke="rgb(60 10 10 / 0.6)"
            strokeWidth="1.2"
          />
        ))}
      </Mirror>
    </g>
  );
}

function Flames({ id }: { id: string }) {
  const tongues = [
    { x: 100, h: 66, w: 18 },
    { x: 80, h: 50, w: 14 },
    { x: 120, h: 50, w: 14 },
    { x: 64, h: 34, w: 12 },
    { x: 136, h: 34, w: 12 },
  ];
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-fire`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor="#b91c1c" />
          <stop offset="0.45" stopColor="#f97316" />
          <stop offset="1" stopColor="#fde68a" />
        </linearGradient>
      </defs>
      {tongues.map((t) => {
        const base = 52;
        return (
          <path
            key={t.x}
            d={`M${t.x - t.w} ${base} C${t.x - t.w} ${base - t.h * 0.5} ${t.x - t.w * 0.2} ${base - t.h * 0.6} ${t.x} ${base - t.h} C${t.x + t.w * 0.3} ${base - t.h * 0.6} ${t.x + t.w} ${base - t.h * 0.45} ${t.x + t.w} ${base} Z`}
            fill={`url(#${id}-fire)`}
            stroke="#7f1d1d"
            strokeWidth="0.8"
          />
        );
      })}
    </g>
  );
}

function Halo() {
  return (
    <g>
      {Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        const long = i % 2 === 0;
        const r1 = 52;
        const r2 = long ? 98 : 80;
        const w = long ? 0.05 : 0.035;
        const p = (ang: number, r: number) =>
          `${(CX + Math.cos(ang) * r).toFixed(1)} ${(CY + Math.sin(ang) * r).toFixed(1)}`;
        return (
          <path
            key={i}
            d={`M${p(a - w, r1)} L${p(a, r2)} L${p(a + w, r1)} Z`}
            fill={long ? GOLD.light : GOLD.mid}
            opacity={long ? 0.4 : 0.22}
          />
        );
      })}
    </g>
  );
}

function Crown({ id, y = 32 }: { id: string; y?: number }) {
  return (
    <g transform={`translate(0 ${y - 32})`}>
      <defs>
        <linearGradient id={`${id}-crown`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6c2" />
          <stop offset="0.5" stopColor="#f2c230" />
          <stop offset="1" stopColor="#8a5a00" />
        </linearGradient>
      </defs>
      <path
        d="M70 44 L66 14 L82 28 L100 6 L118 28 L134 14 L130 44 Z"
        fill={`url(#${id}-crown)`}
        stroke="#5a3a00"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <rect x="69" y="38" width="62" height="9" rx="2" fill={`url(#${id}-crown)`} stroke="#5a3a00" strokeWidth="1.2" />
      {[
        [66, 14],
        [100, 6],
        [134, 14],
      ].map(([x, yy]) => (
        <circle key={x} cx={x} cy={yy} r="3.6" fill="#fffbe6" stroke="#5a3a00" strokeWidth="1" />
      ))}
      <circle cx="100" cy="42.5" r="3.2" fill="#e11d48" stroke="#5a3a00" strokeWidth="0.8" />
      <circle cx="84" cy="42.5" r="2.4" fill="#2563eb" />
      <circle cx="116" cy="42.5" r="2.4" fill="#2563eb" />
    </g>
  );
}

function TopGem({ color, y = 38 }: { color: string; y?: number }) {
  return (
    <g>
      <path d={`M100 ${y - 12} L110 ${y} L100 ${y + 12} L90 ${y} Z`} fill={color} stroke="#000" strokeOpacity="0.5" strokeWidth="1.2" />
      <path d={`M100 ${y - 12} L104 ${y} L100 ${y + 12}`} fill="rgb(255 255 255 / 0.35)" />
    </g>
  );
}

function Diamond({ id }: { id: string }) {
  return (
    <g>
      <defs>
        <linearGradient id={`${id}-dia`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.6" stopColor="#9cc9ff" />
          <stop offset="1" stopColor="#3b48d6" />
        </linearGradient>
      </defs>
      <path d="M86 26 H114 L124 38 L100 62 L76 38 Z" fill={`url(#${id}-dia)`} stroke="#1e1b6b" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M76 38 H124 M86 26 L92 38 L100 26 L108 38 L114 26 M92 38 L100 62 L108 38" stroke="rgb(255 255 255 / 0.7)" strokeWidth="0.8" fill="none" />
    </g>
  );
}

function Sparkles({ points }: { points: [number, number, number][] }) {
  return (
    <g fill="#fff">
      {points.map(([x, y, r]) => (
        <path
          key={`${x}-${y}`}
          d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r}Z`}
        />
      ))}
    </g>
  );
}

// ---------- centre icons ----------

function Clapper({ p }: { p: Palette }) {
  return (
    <g>
      <g transform="rotate(-14 74 86)">
        <rect x="72" y="74" width="58" height="12" rx="2" fill="#fff" stroke={p.deep} strokeWidth="1.6" />
        {[0, 1, 2, 3].map((i) => (
          <path key={i} d={`M${78 + i * 13} 74 L${86 + i * 13} 74 L${80 + i * 13} 86 L${72 + i * 13} 86 Z`} fill="#1f1f1f" />
        ))}
      </g>
      <rect x="72" y="90" width="58" height="12" rx="1.5" fill="#fff" stroke={p.deep} strokeWidth="1.6" />
      {[0, 1, 2, 3].map((i) => (
        <path key={i} d={`M${78 + i * 13} 90 L${86 + i * 13} 90 L${80 + i * 13} 102 L${72 + i * 13} 102 Z`} fill="#1f1f1f" />
      ))}
      <rect x="72" y="102" width="58" height="32" rx="2" fill="#262626" stroke={p.deep} strokeWidth="1.6" />
      <path d="M78 112 H124 M78 120 H112 M78 128 H118" stroke={p.light} strokeWidth="2" strokeLinecap="round" opacity="0.8" />
    </g>
  );
}

function Manga({ p }: { p: Palette }) {
  return (
    <g>
      {Array.from({ length: 9 }, (_, i) => {
        const a = ((-160 + i * 17.5) * Math.PI) / 180;
        return (
          <path
            key={i}
            d={`M${100 + Math.cos(a) * 30} ${96 + Math.sin(a) * 30} L${100 + Math.cos(a) * 46} ${96 + Math.sin(a) * 46}`}
            stroke={p.light}
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.85"
          />
        );
      })}
      <path d="M100 96 C88 88 74 88 64 92 V132 C74 128 88 128 100 136 Z" fill="#fff" stroke={p.deep} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M100 96 C112 88 126 88 136 92 V132 C126 128 112 128 100 136 Z" fill="#f4f4f4" stroke={p.deep} strokeWidth="1.8" strokeLinejoin="round" />
      <rect x="70" y="98" width="12" height="14" fill={p.dark} opacity="0.85" />
      <rect x="84" y="98" width="11" height="14" fill="none" stroke={p.dark} strokeWidth="1.2" />
      <rect x="70" y="115" width="25" height="10" fill="none" stroke={p.dark} strokeWidth="1.2" />
      <rect x="105" y="98" width="25" height="12" fill="none" stroke={p.dark} strokeWidth="1.2" />
      <rect x="105" y="113" width="11" height="12" fill={p.dark} opacity="0.85" />
      <rect x="118" y="113" width="12" height="12" fill="none" stroke={p.dark} strokeWidth="1.2" />
    </g>
  );
}

function Katanas({ p }: { p: Palette }) {
  // One sword drawn from bottom-left to top-right, then mirrored.
  const sword = (
    <g>
      {/* blade with a lighter cutting edge */}
      <path
        d="M76 126 L134 61 Q140 56 144 54 Q143 60 139 66 L84 134 Z"
        fill="#eef4ff"
        stroke={p.deep}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M80 130 L139 61" stroke="#9fb3cf" strokeWidth="2" />
      {/* guard */}
      <ellipse cx="80" cy="130" rx="9" ry="3.6" transform="rotate(-48 80 130)" fill="#e2b33d" stroke={p.deep} strokeWidth="1.3" />
      {/* wrapped handle */}
      <path d="M61 151 L76 133 L82 138 L67 156 Z" fill="#1d1d2b" stroke={p.deep} strokeWidth="1.3" strokeLinejoin="round" />
      {[0, 1, 2, 3].map((i) => (
        <path
          key={i}
          d={`M${65 + i * 3.7} ${149 - i * 4.4} l3.2 2.8 M${68 + i * 3.7} ${146 - i * 4.4} l-0.6 5`}
          stroke="#f5f5f5"
          strokeWidth="1"
        />
      ))}
      <circle cx="63" cy="154.5" r="2.4" fill="#e2b33d" stroke={p.deep} strokeWidth="0.8" />
    </g>
  );
  return (
    <g>
      {/* rising sun behind the swords */}
      <circle cx="100" cy="100" r="25" fill="#e0312b" stroke={p.deep} strokeWidth="1.5" />
      <circle cx="100" cy="100" r="25" fill="none" stroke="#ff8a7a" strokeWidth="1.2" transform="translate(-1 -1)" opacity="0.7" />
      {sword}
      <g transform={`translate(${CX * 2} 0) scale(-1 1)`}>{sword}</g>
    </g>
  );
}

function Television({ p }: { p: Palette }) {
  return (
    <g>
      <path d="M88 80 L76 62 M112 80 L124 62" stroke={p.deep} strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="76" cy="62" r="3" fill={p.light} stroke={p.deep} strokeWidth="1.2" />
      <circle cx="124" cy="62" r="3" fill={p.light} stroke={p.deep} strokeWidth="1.2" />
      <path d="M84 132 L80 140 M116 132 L120 140" stroke={p.deep} strokeWidth="3" strokeLinecap="round" />
      <rect x="66" y="80" width="68" height="54" rx="9" fill="#f3efe6" stroke={p.deep} strokeWidth="1.8" />
      <rect x="72" y="86" width="44" height="42" rx="7" fill="#1d2433" stroke={p.deep} strokeWidth="1.4" />
      <path d="M77 92 Q86 88 98 90 L80 112 Z" fill="#ffffff" opacity="0.25" />
      <path d="M86 100 L100 108 L86 116 Z" fill={p.light} />
      <circle cx="125" cy="93" r="3.6" fill={p.mid} stroke={p.deep} strokeWidth="1" />
      <circle cx="125" cy="104" r="3.6" fill={p.mid} stroke={p.deep} strokeWidth="1" />
      <path d="M121 114 H129 M121 118 H129 M121 122 H129" stroke={p.dark} strokeWidth="1.4" strokeLinecap="round" />
    </g>
  );
}

function Trophy({ p }: { p: Palette }) {
  return (
    <g>
      <path
        d="M78 82 C64 82 62 104 82 108 M122 82 C136 82 138 104 118 108"
        fill="none"
        stroke={p.deep}
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M78 82 C64 82 62 104 82 108 M122 82 C136 82 138 104 118 108"
        fill="none"
        stroke={p.light}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path d="M76 76 H124 V90 C124 108 112 118 100 118 C88 118 76 108 76 90 Z" fill={`url(#trophy-${p.mid.slice(1)})`} stroke={p.deep} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M100 84 L103.5 92 L112 92.5 L105.5 98 L107.5 106 L100 101.5 L92.5 106 L94.5 98 L88 92.5 L96.5 92 Z" fill="#fffbe6" stroke={p.dark} strokeWidth="0.8" />
      <path d="M95 118 H105 L107 128 H93 Z" fill={p.mid} stroke={p.deep} strokeWidth="1.4" />
      <rect x="84" y="128" width="32" height="8" rx="2" fill={p.dark} stroke={p.deep} strokeWidth="1.4" />
      <rect x="88" y="130.5" width="24" height="3" rx="1" fill={p.light} opacity="0.6" />
      <defs>
        <linearGradient id={`trophy-${p.mid.slice(1)}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.5" stopColor={p.light} />
          <stop offset="1" stopColor={p.mid} />
        </linearGradient>
      </defs>
    </g>
  );
}

function Webtoon({ p }: { p: Palette }) {
  // A phone showing a vertical comic strip, the way manhwa are read.
  return (
    <g>
      <rect x="78" y="66" width="44" height="76" rx="8" fill="#1d1d2b" stroke={p.deep} strokeWidth="1.8" />
      <rect x="82" y="74" width="36" height="60" rx="2" fill="#f7f3ea" />
      <rect x="85" y="77" width="30" height="16" rx="1.5" fill={p.light} stroke={p.dark} strokeWidth="1" />
      <circle cx="93" cy="85" r="4" fill={p.mid} />
      <rect x="85" y="96" width="30" height="20" rx="1.5" fill="#fff" stroke={p.dark} strokeWidth="1" />
      <path d="M89 112 L95 102 L101 112 Z" fill={p.dark} opacity="0.8" />
      <ellipse cx="108" cy="103" rx="5" ry="3.4" fill="#fff" stroke={p.dark} strokeWidth="0.9" />
      <rect x="85" y="119" width="30" height="12" rx="1.5" fill={p.light} stroke={p.dark} strokeWidth="1" />
      <rect x="94" y="69" width="12" height="2.2" rx="1.1" fill="#3a3a4a" />
      {/* scroll arrow */}
      <path d="M131 92 V124 M126 118 L131 125 L136 118" stroke={p.light} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function Books({ p }: { p: Palette }) {
  // A stack of hardcovers.
  const book = (y: number, x: number, w: number, cover: string, tilt = 0) => (
    <g transform={`rotate(${tilt} 100 ${y + 8})`}>
      <rect x={x} y={y} width={w} height="16" rx="2.5" fill={cover} stroke={p.deep} strokeWidth="1.5" />
      <rect x={x + w - 9} y={y + 2.5} width="6" height="11" rx="1" fill="#f7f3ea" stroke={p.deep} strokeWidth="0.8" />
      <path d={`M${x + 6} ${y + 5} H${x + w - 16} M${x + 6} ${y + 11} H${x + w - 22}`} stroke="#fff" strokeOpacity="0.55" strokeWidth="1.4" strokeLinecap="round" />
    </g>
  );
  return (
    <g>
      {book(124, 66, 70, "#7c2d12")}
      {book(108, 72, 62, p.dark, -3)}
      {book(92, 68, 66, "#1e3a8a", 2)}
      {book(76, 76, 54, p.mid, -4)}
    </g>
  );
}


function ComicBurst({ p }: { p: Palette }) {
  // A "POW!" burst, the way comics draw an impact.
  const spikes = 12;
  const points = Array.from({ length: spikes * 2 }, (_, i) => {
    const a = (i * Math.PI) / spikes - Math.PI / 2;
    const r = i % 2 ? 22 : 36;
    return `${(100 + Math.cos(a) * r * 1.08).toFixed(1)},${(106 + Math.sin(a) * r).toFixed(1)}`;
  }).join(" ");
  const inner = Array.from({ length: spikes * 2 }, (_, i) => {
    const a = (i * Math.PI) / spikes - Math.PI / 2 + 0.12;
    const r = i % 2 ? 15 : 26;
    return `${(100 + Math.cos(a) * r * 1.08).toFixed(1)},${(106 + Math.sin(a) * r).toFixed(1)}`;
  }).join(" ");
  return (
    <g>
      <polygon points={points} fill="#ef4444" stroke={p.deep} strokeWidth="2" strokeLinejoin="round" />
      <polygon points={inner} fill="#fde047" stroke={p.deep} strokeWidth="1.2" strokeLinejoin="round" />
      <text x="100" y="113" textAnchor="middle" fontSize="19" fontWeight="900" fontFamily="Impact, Arial Black, sans-serif" fill="#1f1f1f" transform="rotate(-8 100 106)">POW!</text>
    </g>
  );
}

function VisualNovel({ p }: { p: Palette }) {
  // A game screen: a character above a dialogue box.
  return (
    <g>
      <rect x="64" y="72" width="72" height="66" rx="6" fill="#1e1b4b" stroke={p.deep} strokeWidth="1.8" />
      <circle cx="100" cy="92" r="11" fill={p.light} />
      <path d="M80 118 C82 104 118 104 120 118 Z" fill={p.mid} />
      <rect x="69" y="113" width="62" height="20" rx="4" fill="#fff" fillOpacity="0.92" stroke={p.deep} strokeWidth="1.2" />
      <path d="M75 120 H113 M75 126 H103" stroke="#1e1b4b" strokeWidth="2" strokeLinecap="round" />
      <path d="M121 127 l4 3 l-4 3 Z" fill="#ec4899" />
    </g>
  );
}

function Vinyl({ p }: { p: Palette }) {
  // A record with a note.
  return (
    <g>
      <circle cx="96" cy="110" r="32" fill="#111" stroke={p.deep} strokeWidth="2" />
      {[26, 21, 16].map((r) => (
        <circle key={r} cx="96" cy="110" r={r} fill="none" stroke="#fff" strokeOpacity="0.14" strokeWidth="1.2" />
      ))}
      <circle cx="96" cy="110" r="10" fill={p.mid} />
      <circle cx="96" cy="110" r="2.5" fill={p.deep} />
      <path d="M86 92 A22 22 0 0 1 112 96" stroke="#fff" strokeOpacity="0.35" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M126 74 V100" stroke={p.light} strokeWidth="3" strokeLinecap="round" />
      <path d="M126 74 Q136 76 138 86" stroke={p.light} strokeWidth="3" fill="none" strokeLinecap="round" />
      <ellipse cx="121" cy="101" rx="6" ry="4.5" fill={p.light} transform="rotate(-20 121 101)" />
    </g>
  );
}

// Some icons are drawn small; scale them to fill the medallion evenly.
const ICON_SCALE: Record<MediaType | "overall", number> = {
  overall: 1.3,
  anime: 1,
  manga: 1.05,
  manhwa: 1,
  movie: 1.05,
  tv: 1.15,
  book: 1,
  comic: 1.05,
  vn: 1,
  music: 1,
};

// The icon shows what the rank is for; the frame shows how high it is.
const ICONS: Record<MediaType | "overall", (props: { p: Palette }) => React.ReactNode> = {
  overall: Trophy,
  anime: Katanas,
  manga: Manga,
  manhwa: Webtoon,
  movie: Clapper,
  tv: Television,
  book: Books,
  comic: ComicBurst,
  vn: VisualNovel,
  music: Vinyl,
};

// ---------- the emblem ----------

export default function RankBadge({
  rank,
  category,
  size = "md",
}: {
  rank: Rank;
  category?: MediaType; // leave out for the overall rank
  size?: keyof typeof SIZES;
}) {
  const id = `rk${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const tier = rank.tier;
  const p = PALETTES[tier];
  const px = SIZES[size];
  const Icon = ICONS[category ?? "overall"];
  const override = IMAGE_OVERRIDES[`${category ?? "overall"}-${tier}`];
  const winged = tier === "Platinum" || tier === "Diamond" || tier === "Legend";

  if (override) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={override} alt={rank.name} width={px} height={px} className="shrink-0 object-contain" />;
  }

  return (
    <svg viewBox="0 0 200 200" width={px} height={px} role="img" aria-label={rank.name} className="shrink-0">
      <title>{rank.name}</title>
      <defs>
        <linearGradient id={`${id}-frame`} x1="0.2" y1="0" x2="0.8" y2="1">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.45" stopColor={p.mid} />
          <stop offset="1" stopColor={p.dark} />
        </linearGradient>
        <linearGradient id={`${id}-bevel`} x1="0.8" y1="1" x2="0.2" y2="0">
          <stop offset="0" stopColor={p.light} />
          <stop offset="0.5" stopColor={p.mid} />
          <stop offset="1" stopColor={p.dark} />
        </linearGradient>
        <radialGradient id={`${id}-field`} cx="0.5" cy="0.42" r="0.62">
          <stop offset="0" stopColor={p.glow} />
          <stop offset="0.65" stopColor={p.dark} />
          <stop offset="1" stopColor={p.deep} />
        </radialGradient>
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-ribbon`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.mid} />
          <stop offset="1" stopColor={p.dark} />
        </linearGradient>
        <radialGradient id={`${id}-rivet`} cx="0.35" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#fff" />
          <stop offset="0.5" stopColor={p.mid} />
          <stop offset="1" stopColor={p.deep} />
        </radialGradient>
        <filter id={`${id}-shadow`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2.5" stdDeviation="2" floodColor="#000" floodOpacity="0.55" />
        </filter>
        <clipPath id={`${id}-clip`}>
          <polygon points={hex(52)} />
        </clipPath>
      </defs>

      {/* Ornaments behind the medallion */}
      {tier === "Legend" && <Halo />}
      {tier === "Master" && <Flames id={id} />}
      {tier === "Legend" && <Wings id={id} palette={GOLD} layers={3} />}
      {tier === "Platinum" && <Wings id={id} palette={PALETTES.Silver} layers={2} />}
      {tier === "Diamond" && <CrystalWings id={id} palette={p} />}
      {tier === "Master" && <Horns id={id} />}
      {tier === "Silver" && <Blades palette={p} />}
      {(tier === "Gold" || tier === "Master") && (
        <Laurel id={id} palette={GOLD} rise={tier === "Gold" ? 0 : 6} />
      )}

      {/* Medallion (smaller on winged tiers so the wings show) */}
      <g transform={winged ? `translate(${CX} ${CY}) scale(0.84) translate(${-CX} ${-CY})` : undefined}>
      <ellipse cx={CX} cy={CY + 66} rx="44" ry="6" fill="#000" opacity="0.35" />
      <polygon points={hex(66)} fill={`url(#${id}-frame)`} stroke={p.deep} strokeWidth="2.5" strokeLinejoin="round" />
      <polygon points={hex(59)} fill={`url(#${id}-bevel)`} stroke={p.deep} strokeOpacity="0.6" strokeWidth="1" strokeLinejoin="round" />
      <polygon points={hex(53)} fill={`url(#${id}-field)`} stroke={p.deep} strokeWidth="2" strokeLinejoin="round" />

      {/* Light rays and a soft vignette inside the field */}
      <g clipPath={`url(#${id}-clip)`}>
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2;
          const d = (ang: number) => `${CX + Math.cos(ang) * 80} ${CY - 6 + Math.sin(ang) * 80}`;
          return <path key={i} d={`M${CX} ${CY - 6} L${d(a - 0.09)} L${d(a + 0.09)} Z`} fill={p.light} opacity="0.07" />;
        })}
        <polygon points={hex(53)} fill="none" stroke="#000" strokeOpacity="0.45" strokeWidth="6" />
      </g>

      {/* Rivets on the frame corners */}
      {hexVertices(62.5).map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="2.8" fill={`url(#${id}-rivet)`} stroke={p.deep} strokeWidth="0.6" />
      ))}

      {/* Gloss on the upper frame */}
      <polygon
        points={hex(66)}
        fill={`url(#${id}-shine)`}
        transform={`translate(${CX} 60) scale(0.92 0.42) translate(${-CX} -60)`}
        opacity="0.6"
      />

      <g
        filter={`url(#${id}-shadow)`}
        transform={`translate(${CX} ${CY - 4}) scale(${ICON_SCALE[category ?? "overall"]}) translate(${-CX} ${-CY})`}
      >
        <Icon p={p} />
      </g>

      </g>

      {/* Toppers */}
      {tier === "Silver" && <TopGem color="#93c5fd" y={36} />}
      {tier === "Gold" && <TopGem color="#ef4444" y={36} />}
      {tier === "Platinum" && <TopGem color="#5eead4" y={36} />}
      {tier === "Diamond" && <Diamond id={id} />}
      {tier === "Legend" && <Crown id={id} y={26} />}
      {(tier === "Diamond" || tier === "Legend") && (
        <Sparkles
          points={[
            [30, 40, 7],
            [172, 52, 6],
            [168, 160, 7],
            [34, 158, 5],
          ]}
        />
      )}

      {/* Division ribbon */}
      <g filter={`url(#${id}-shadow)`}>
        <path d="M58 150 L48 150 L54 160 L48 170 L70 170 Z" fill={p.dark} stroke={p.deep} strokeWidth="1" />
        <path d="M142 150 L152 150 L146 160 L152 170 L130 170 Z" fill={p.dark} stroke={p.deep} strokeWidth="1" />
        <path d="M60 146 H140 L136 166 H64 Z" fill={`url(#${id}-ribbon)`} stroke={p.deep} strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M62 148.5 H138" stroke="rgb(255 255 255 / 0.45)" strokeWidth="1" />
        <text
          x={CX}
          y="161.5"
          textAnchor="middle"
          fontSize="15"
          fontWeight="900"
          letterSpacing="2"
          fill="#fff"
          stroke={p.deep}
          strokeWidth="2.5"
          paintOrder="stroke"
          // Plain fonts as the attribute so exported images (rank cards) work;
          // the .rank-label CSS rule switches to the app font on screen.
          fontFamily="'Helvetica Neue', Helvetica, Arial, sans-serif"
          className="rank-label"
        >
          {rank.division ?? "LEGEND"}
        </text>
      </g>
    </svg>
  );
}

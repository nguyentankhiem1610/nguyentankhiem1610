// Draws the header: a pixel robot running back and forth over a contribution grid.
// Edit the text or colours below, then run: node scripts/bot.mjs
import { writeFileSync } from "node:fs";

const NAME = "Nguyễn Tấn Khiêm";
const TAGLINE = "IT student at UEH University · Web developer";
const SAY_RIGHT = "Hi there!";
const SAY_LEFT = "Xin chào!";

const themes = {
  dark: { text: "#f0f6fc", muted: "#9198a1", cell: "#1c222b", trail: ["#ff6b8b", "#b8405f", "#6e2a40"],
    p: "#ff6b8b", h: "#e14a6d", d: "#10151d", s: "#c3ccd8", e: "#7ff0dc", g: "#8b96a5", y: "#7ff0dc", w: "#ffd9e1" },
  light: { text: "#1f2328", muted: "#59636e", cell: "#ebeef2", trail: ["#f0517a", "#f78fa9", "#fcc9d6"],
    p: "#f0517a", h: "#cf3a62", d: "#262c36", s: "#262c36", e: "#8ff5e2", g: "#6c7785", y: "#12a594", w: "#ffe3ea" },
};

const body = [
  ".......yy.......",
  ".......gg.......",
  "..pppppppppppp..",
  ".pppppppppppppp.",
  ".ppddddddddddpp.",
  "gppdddeeddeedppg",
  "gppdddeeddeedppg",
  ".ppddddddddddpp.",
  ".pppppppppppppp.",
  "....gggggggg....",
  "..hhhhhhhhhhhh..",
  "g.hhhhhwwhhhhh.g",
  "g.hhhhhwwhhhhh.g",
  "..hhhhhhhhhhhh..",
];
const legsA = ["...gg......gg...", "..gg........gg..", "..sss......sss.."];
const legsB = [".....gg..gg.....", ".....gg..gg.....", "....sss..sss...."];

const W = 860, H = 236, PX = 4, BOT = 16 * PX;
const STEP = 15, SIZE = 12, COLS = Math.floor((W + 3) / STEP), GROUND = 188;
const T = 18, RUN = 44; // seconds per lap, percent of the lap spent on each crossing
const TRAVEL = W - BOT;

const pixels = (rows, y0, c, only) =>
  rows.flatMap((row, y) =>
    [...row.matchAll(/(.)\1*/g)]
      .filter(([, k]) => k !== "." && (only ? only === k : k !== "e"))
      .map((m) => `<rect x="${m.index * PX}" y="${(y + y0) * PX}" width="${m[0].length * PX}" height="${PX}" fill="${c[m[1]]}"/>`)
  ).join("");

const bubble = (cls, x, tail, text, c) =>
  `<g class="${cls}"><rect x="${x}" y="122" width="104" height="30" rx="8" fill="${c.cell}"/><path d="${tail}" fill="${c.cell}"/>` +
  `<text x="${x + 52}" y="142" text-anchor="middle" font-size="14" fill="${c.text}">${text}</text></g>`;

function draw(c) {
  const f = (n) => +n.toFixed(2);
  let keys = "", cells = "";
  for (let i = 0; i < COLS; i++) {
    const share = Math.min(1, Math.max(0, (i * STEP + SIZE / 2 - BOT / 2) / TRAVEL));
    const go = share * RUN, back = 50 + (1 - share) * RUN, fade = 6;
    // Cells under the robot while it rests at either end stay lit until it leaves.
    const frames = share === 0 ? [[0, 1], [fade, 0], [back - 0.2, 0], [back, 1], [100, 1]]
      : share === 1 ? [[0, 0], [go - 0.2, 0], [go, 1], [50, 1], [50 + fade, 0], [100, 0]]
      : [[0, 0], [Math.max(0, go - 0.2), 0], [go, 1], [Math.min(go + fade, back - 0.4), 0], [back - 0.2, 0], [back, 1], [back + fade, 0], [100, 0]];
    keys += `@keyframes c${i}{${frames.map(([at, o]) => `${f(at)}%{opacity:${o}}`).join("")}}`;
    for (let r = 0; r < 3; r++) {
      const pos = `x="${i * STEP}" y="${GROUND + r * STEP}" width="${SIZE}" height="${SIZE}" rx="2.5"`;
      cells += `<rect ${pos} fill="${c.cell}"/>`;
      if (r === 0 || (i * 7 + r * 5) % (r + 2) === 0)
        cells += `<rect ${pos} fill="${c.trail[(r + ((i * 5) % 3 === 0 ? 1 : 0)) % 3]}" class="t" style="animation-name:c${i};animation-delay:${r * 0.12}s"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t">
<title id="t">${NAME}. ${TAGLINE}. A small pixel robot runs back and forth.</title>
<style>
text{font-family:ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,"DejaVu Sans Mono",monospace}
.t{opacity:0;animation:${T}s linear infinite}
.run{animation:run ${T}s linear infinite}
.turn{transform-origin:${BOT / 2}px 0;animation:turn ${T}s step-end infinite}
.bob{animation:bob .36s step-end infinite}
.a{animation:a .36s step-end infinite}.b{animation:b .36s step-end infinite}
.eyes{transform-origin:0 24px;animation:blink 3.7s step-end infinite}
.sr{opacity:0;animation:sr ${T}s linear infinite}.sl{opacity:0;animation:sl ${T}s linear infinite}
@keyframes run{0%{transform:translateX(0)}${RUN}%,50%{transform:translateX(${TRAVEL}px)}${50 + RUN}%,100%{transform:translateX(0)}}
@keyframes turn{0%{transform:scaleX(1)}49%{transform:scaleX(-1)}99%{transform:scaleX(1)}}
@keyframes bob{0%{transform:translateY(0)}50%{transform:translateY(-${PX}px)}}
@keyframes a{0%{opacity:1}50%{opacity:0}}
@keyframes b{0%{opacity:0}50%{opacity:1}}
@keyframes blink{0%{transform:scaleY(1)}95%{transform:scaleY(.15)}}
@keyframes sr{0%,43%{opacity:0}44%,49%{opacity:1}50%,100%{opacity:0}}
@keyframes sl{0%,93%{opacity:0}94%,99%{opacity:1}100%{opacity:0}}
${keys}
@media (prefers-reduced-motion:reduce){*{animation:none!important}.run{transform:translateX(${TRAVEL / 2}px)}.b{opacity:0}}
</style>
<text x="0" y="42" font-size="36" font-weight="700" fill="${c.text}">${NAME}</text>
<text x="1" y="74" font-size="17" fill="${c.muted}">${TAGLINE}</text>
${cells}
${bubble("sr", W - BOT - 116, `M${W - BOT - 13} 131l8 6-8 6z`, SAY_RIGHT, c)}
${bubble("sl", BOT + 12, `M${BOT + 13} 131l-8 6 8 6z`, SAY_LEFT, c)}
<g transform="translate(0 ${GROUND - 17 * PX})"><g class="run" shape-rendering="crispEdges"><g class="turn">
<g class="bob">${pixels(body, 0, c)}<g class="eyes">${pixels(body, 0, c, "e")}</g></g>
<g class="a">${pixels(legsA, 14, c)}</g><g class="b">${pixels(legsB, 14, c)}</g>
</g></g></g>
</svg>
`;
}

for (const [name, c] of Object.entries(themes)) writeFileSync(new URL(`../assets/bot-${name}.svg`, import.meta.url), draw(c));

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import WebP from "node-webpmux";

const ASSETS = path.resolve(import.meta.dirname, "..", "assets");
const W = 720;
const H = 132;
// Soft loop ~8s — subtle like the site fog drift, not a flashy shimmer
const FRAMES = 24;
const DELAY_MS = 120;
// Shared simple chrome — GitHub-like subtle rounding (~6px)
const CARD_RADIUS = 6;
const BTN_RADIUS = 6;
const FONT = "Segoe UI, Arial, sans-serif";

const THEMES = [
  {
    out: "steam-page-tools-button",
    accent: "#3dcae8",
    accentInk: "#d4f6ff",
    ink: "#ebeff2",
    inkDim: "#7a838c",
    line: "rgba(255,255,255,0.09)",
    title: "Steam Page Tools",
    subtitle: "CHROME + FIREFOX",
    iconFile: "steam-icon-src.png",
    fill: "#0c0e10",
    vertStops: [
      ["0%", "#101418"],
      ["40%", "#0c0e10"],
      ["100%", "#070809"],
    ],
    hall: "rgba(48,72,78,0.30)",
    fogA: "rgba(61,202,232,0.055)",
    fogB: "rgba(90,130,140,0.07)",
  },
  {
    out: "hollowrun-button",
    accent: "#078ff2",
    accentInk: "#d7efff",
    ink: "#e8ecef",
    inkDim: "#818b96",
    line: "rgba(255,255,255,0.1)",
    title: "HollowRun",
    subtitle: "WINDOWS DESKTOP APP",
    iconFile: "hollowrun-icon-src.svg",
    fill: "#010203",
    vertStops: [
      ["0%", "#040608"],
      ["42%", "#010203"],
      ["100%", "#000000"],
    ],
    hall: "rgba(40,52,62,0.36)",
    fogA: "rgba(255,255,255,0.035)",
    fogB: "rgba(120,150,170,0.06)",
  },
];

function escapeXml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

async function iconDataUri(file) {
  const buf = fs.readFileSync(path.join(ASSETS, file));
  if (file.endsWith(".svg")) {
    return `data:image/svg+xml;base64,${buf.toString("base64")}`;
  }
  const png = await sharp(buf)
    .resize(80, 80, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}

/** Ease in-out for a gentle back-and-forth drift (matches site alternate drift). */
function drift(t, amp) {
  // t in [0,1) full cycle; smooth ping-pong
  const s = (1 - Math.cos(t * Math.PI * 2)) / 2; // 0→1→0
  const c = Math.sin(t * Math.PI * 2); // -1→1→-1
  return { x: c * amp, y: (s - 0.5) * amp * 0.45 };
}

function frameSvg(theme, iconUri, frameIndex) {
  const t = frameIndex / FRAMES;
  const a = drift(t, 28);
  const b = drift((t + 0.37) % 1, 22);
  const hall = drift((t + 0.18) % 1, 16);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
  width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="vert" x1="0" y1="0" x2="0" y2="1">
      ${theme.vertStops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("\n      ")}
    </linearGradient>
    <radialGradient id="fogGradA" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${theme.fogA}"/>
      <stop offset="100%" stop-color="${theme.fogA}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="fogGradB" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${theme.fogB}"/>
      <stop offset="100%" stop-color="${theme.fogB}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="hallGrad" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${theme.hall}"/>
      <stop offset="100%" stop-color="${theme.hall}" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="card">
      <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="${CARD_RADIUS}" ry="${CARD_RADIUS}"/>
    </clipPath>
  </defs>

  <g clip-path="url(#card)">
    <rect width="${W}" height="${H}" fill="${theme.fill}"/>
    <rect width="${W}" height="${H}" fill="url(#vert)"/>

    <!-- hall light (top soft wash) -->
    <ellipse cx="${W * 0.5 + hall.x}" cy="${-H * 0.1 + hall.y}"
      rx="${W * 0.58}" ry="${H * 1.05}" fill="url(#hallGrad)"/>

    <!-- fog A (left) -->
    <ellipse cx="${W * 0.18 + a.x}" cy="${H * 0.48 + a.y}"
      rx="${W * 0.38}" ry="${H * 0.85}" fill="url(#fogGradA)"/>

    <!-- fog B (right) -->
    <ellipse cx="${W * 0.82 + b.x}" cy="${H * 0.62 + b.y}"
      rx="${W * 0.32}" ry="${H * 0.7}" fill="url(#fogGradB)"/>
  </g>

  <rect x="0.75" y="0.75" width="${W - 1.5}" height="${H - 1.5}" rx="${CARD_RADIUS}" ry="${CARD_RADIUS}"
    fill="none" stroke="${theme.line}" stroke-width="1"/>

  <image x="26" y="26" width="80" height="80" href="${iconUri}" xlink:href="${iconUri}"/>

  <text x="124" y="58" font-family="${FONT}"
    font-size="28" font-weight="600" fill="${theme.ink}">${escapeXml(theme.title)}</text>
  <text x="124" y="86" font-family="${FONT}"
    font-size="12.5" font-weight="500" letter-spacing="1.5" fill="${theme.inkDim}">${escapeXml(theme.subtitle)}</text>

  <g transform="translate(556,46)">
    <rect width="138" height="40" rx="${BTN_RADIUS}" ry="${BTN_RADIUS}"
      fill="${theme.accent}" fill-opacity="0.12"
      stroke="${theme.accent}" stroke-opacity="0.55" stroke-width="1.25"/>
    <text x="18" y="26" font-family="${FONT}"
      font-size="12" font-weight="500" letter-spacing="0.8" fill="${theme.accentInk}">DOWNLOAD</text>
    <g transform="translate(100,11)" fill="none" stroke="${theme.accent}" stroke-width="1.8"
      stroke-linecap="round" stroke-linejoin="round">
      <path d="M8 3v10"/>
      <path d="M4 9l4 4 4-4"/>
      <path d="M3 15h10"/>
    </g>
  </g>
</svg>`;
}

async function renderPng(theme, iconUri, i) {
  const svg = Buffer.from(frameSvg(theme, iconUri, i));
  return sharp(svg, { density: 192 }).resize(W, H, { fit: "fill" }).png().toBuffer();
}

async function build(theme) {
  console.log(`Building ${theme.out}…`);
  const iconUri = await iconDataUri(theme.iconFile);
  const pngFrames = [];
  for (let i = 0; i < FRAMES; i++) {
    process.stdout.write(`\r  frame ${i + 1}/${FRAMES}`);
    pngFrames.push(await renderPng(theme, iconUri, i));
  }
  process.stdout.write("\n");

  // Keep a crisp static PNG fallback
  await sharp(pngFrames[0]).png().toFile(path.join(ASSETS, `${theme.out}.png`));

  await WebP.Image.initLib();
  const frames = [];
  for (const png of pngFrames) {
    const webpBuf = await sharp(png)
      .webp({ quality: 94, alphaQuality: 100, effort: 4 })
      .toBuffer();
    frames.push(await WebP.Image.generateFrame({ buffer: webpBuf, delay: DELAY_MS }));
  }
  await WebP.Image.save(path.join(ASSETS, `${theme.out}.webp`), {
    width: W,
    height: H,
    loops: 0,
    bgColor: [0, 0, 0, 0],
    frames,
  });

  const size = fs.statSync(path.join(ASSETS, `${theme.out}.webp`)).size;
  console.log(`  wrote ${theme.out}.webp (${(size / 1024).toFixed(0)} KB) + .png`);
}

async function main() {
  for (const theme of THEMES) await build(theme);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

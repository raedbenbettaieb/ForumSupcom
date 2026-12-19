// Canvas-drawn textures for the campus: the vector logo and the sponsor banner in the hall.
import * as THREE from "three";

const canvasTexture = (w, h) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { canvas, ctx: canvas.getContext("2d"), tex };
};

export const loadImage = (src) => new Promise((resolve) => {
  if (!src) return resolve(null);
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => resolve(null);
  img.src = src;
});

// Draw an image into a box, cropping (cover) or letterboxing (contain).
export const drawFit = (ctx, img, x, y, w, h, mode) => {
  const ir = img.width / img.height, br = w / h;
  const scale = (mode === "cover") === ir > br ? h / img.height : w / img.width;
  const dw = img.width * scale, dh = img.height * scale;
  if (mode === "cover") {
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    ctx.restore();
  } else {
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }
};

// The vector logo rasterised large, so it stays sharp up close. Resolves once drawn.
export function logoTexture(url) {
  const { ctx, tex, canvas } = canvasTexture(2048, 2048);
  const ready = loadImage(url).then((img) => {
    if (img) { ctx.drawImage(img, 0, 0, canvas.width, canvas.height); tex.needsUpdate = true; }
  });
  return { tex, ready };
}

// ---------- Sponsor banner ----------
// The banner hung across the hall, like the printed one over the real entrance: forum name,
// compass and slogan on top, a row of white sponsor logos underneath. It is redrawn for the
// tier being visited (or all sponsors) and to spotlight one chosen sponsor.
// Two layouts: a wide strip (like the printed one) for landscape screens, and a squarer
// panel with the logos in a grid for portrait phones, where a thin strip would be tiny.
export const BANNER_WIDE = 5, BANNER_TALL = 2.6;
export const DISPLAY_FONT = '"League Spartan", "Etna", "Archivo", sans-serif';
export const BODY_FONT = '"Etna", "Archivo", system-ui, sans-serif';

// The logo as a white shape, whatever its own colours (as on the printed banner). In a
// coloured logo, white parts (letters inside an emblem, highlights) are knocked out so
// they stay readable as holes instead of melting into one white blob; a logo that is
// already white (`keepWhite`) is used as it is.
const whiteSilhouette = (img, keepWhite) => {
  const s = 640 / Math.max(img.width, img.height);
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * s));
  c.height = Math.max(1, Math.round(img.height * s));
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0, c.width, c.height);
  if (!keepWhite) {
    try {
      const data = g.getImageData(0, 0, c.width, c.height), px = data.data;
      for (let i = 0; i < px.length; i += 4) {
        // Whiteness = the weakest channel: 1 for white, low for any real colour or dark ink.
        const w = Math.min(px[i], px[i + 1], px[i + 2]) / 255;
        const keep = 1 - THREE.MathUtils.smoothstep(w, 0.78, 0.96);
        px[i + 3] = Math.round(px[i + 3] * keep);
      }
      g.putImageData(data, 0, 0);
    } catch { /* cross-origin image: plain silhouette */ }
  }
  g.globalCompositeOperation = "source-in";
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  return trimToInk(c);
};

// The part of a canvas that is actually drawn (alpha above a threshold), with a small margin.
const trimToInk = (c) => {
  const g = c.getContext("2d");
  let px;
  try { px = g.getImageData(0, 0, c.width, c.height).data; } catch { return c; }
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      if (px[(y * c.width + x) * 4 + 3] > 24) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0 || (x1 - x0 > c.width * 0.9 && y1 - y0 > c.height * 0.9)) return c;
  const m = 2, w = x1 - x0 + 1 + m * 2, h = y1 - y0 + 1 + m * 2;
  const out = document.createElement("canvas");
  out.width = w; out.height = h;
  out.getContext("2d").drawImage(c, x0 - m, y0 - m, w, h, 0, 0, w, h);
  return out;
};

// Largest font size (down from `size`) at which the text fits in `maxWidth`.
const fitFont = (ctx, text, weight, size, maxWidth, family) => {
  for (let s = size; s > 20; s -= 4) {
    ctx.font = `${weight} ${s}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) return s;
  }
  return 20;
};

export const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

export function sponsorBanner({ sponsors, tiers, logoUrl, title, slogan }) {
  // One canvas tall enough for either layout: the GPU keeps a texture's size from its
  // first upload, so the canvas never changes size. Each layout is drawn at the top and
  // the texture's repeat/offset map just that part onto the panel.
  const W = 4000, H_MAX = Math.round(W / BANNER_TALL);
  const { ctx, tex, canvas } = canvasTexture(W, H_MAX);
  let compass = null, school = null, logos = [], icons = {};
  let loaded = false, want = [null, null, BANNER_WIDE];

  const paint = (tierKey, focus, aspect) => {
    const H = Math.round(W / aspect);
    ctx.clearRect(0, 0, W, canvas.height);
    tex.repeat.set(1, H / H_MAX);
    tex.offset.set(0, 1 - H / H_MAX);
    // Cobalt panel with a soft glow behind the compass, and a light rim.
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, "#1a4c95"); bg.addColorStop(1, "#082a6b");
    ctx.fillStyle = bg;
    roundRect(ctx, 0, 0, W, H, 36); ctx.fill();
    const glow = ctx.createRadialGradient(W / 2, 250, 0, W / 2, 250, 1100);
    glow.addColorStop(0, "rgba(143, 208, 255, 0.28)"); glow.addColorStop(1, "rgba(143, 208, 255, 0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
    ctx.lineWidth = 10; ctx.strokeStyle = "rgba(169, 208, 255, 0.55)";
    roundRect(ctx, 5, 5, W - 10, H - 10, 32); ctx.stroke();

    // Top row: forum name · compass · slogan, with the school's logo in the corner.
    const rowY = 245;
    ctx.fillStyle = "#fff"; ctx.textBaseline = "middle";
    const name = String(title).toUpperCase();
    ctx.textAlign = "right";
    ctx.font = `800 ${fitFont(ctx, name, 800, 190, 1280, DISPLAY_FONT)}px ${DISPLAY_FONT}`;
    ctx.fillText(name, 1740, rowY + 12);
    if (compass) drawFit(ctx, compass, W / 2 - 190, rowY - 190, 380, 380, "contain");
    const line = String(slogan).toUpperCase();
    ctx.textAlign = "left";
    ctx.font = `700 ${fitFont(ctx, line, 700, 120, 1300, DISPLAY_FONT)}px ${DISPLAY_FONT}`;
    ctx.fillText(line, 2260, rowY + 8);
    if (school) drawFit(ctx, school, W - 330, 38, 250, 104, "contain");

    // Divider, then the tier's name over its logos (or every sponsor between tiers).
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.fillRect(170, 462, W - 340, 3);
    const tier = tiers.find((t) => t.key === tierKey) ?? null;
    const members = sponsors.map((s, i) => i).filter((i) => !tierKey || sponsors[i].tier === tierKey);
    ctx.textAlign = "center"; ctx.fillStyle = "#d7e8ff";
    ctx.font = `600 38px ${BODY_FONT}`;
    const label = tier ? `${tier.label} sponsors`.toUpperCase() : "OUR SPONSORS";
    const labelW = ctx.measureText(label).width;
    const icon = tier && icons[tier.key];
    const iconW = icon ? 54 : 0;
    ctx.fillText(label, W / 2 + iconW / 2 + 6, 507);
    if (icon) drawFit(ctx, icon, W / 2 - labelW / 2 - iconW / 2 - 10, 480, 54, 54, "contain");

    // Logos: one row on the wide strip, a grid on the tall panel; evenly spaced white
    // logos, the chosen one lit and the others held back.
    const n = members.length;
    if (n) {
      const top = 540, areaH = H - 56 - top;
      const cols = aspect >= BANNER_WIDE - 0.01 || n <= 4 ? n : n <= 8 ? 4 : 5;
      const rows = Math.ceil(n / cols);
      const tall = aspect < BANNER_WIDE - 0.01;
      const cellW = Math.min(tall ? 1000 : 640, (W - 260) / cols), cellH = areaH / rows;
      const x0 = W / 2 - (cellW * cols) / 2;
      // Logo size: a single row on the strip stays modest; the tall panel has room for more.
      const maxH = Math.min(cellH - 40, tall ? (rows === 1 ? 300 : 230) : n > 8 ? 120 : 150);
      const maxW = Math.min(cellW - 90, tall ? 760 : 520);
      members.forEach((i, k) => {
        const logo = logos[i];
        if (!logo) return;
        const col = k % cols, row = Math.floor(k / cols);
        // Centre a short last row.
        const inRow = Math.min(cols, n - row * cols);
        const cx = x0 + (cols - inRow) * cellW / 2 + cellW * col, cy = top + cellH * row;
        const chosen = focus === i, dim = focus !== null && !chosen;
        ctx.save();
        ctx.globalAlpha = dim ? 0.3 : 1;
        if (chosen) {
          ctx.shadowColor = "rgba(143, 208, 255, 0.95)"; ctx.shadowBlur = 48;
          ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
          roundRect(ctx, cx + 16, cy + 8, cellW - 32, cellH - 16, 24); ctx.fill();
        }
        drawFit(ctx, logo, cx + (cellW - maxW) / 2, cy + (cellH - maxH) / 2, maxW, maxH, "contain");
        ctx.restore();
      });
    }
    tex.needsUpdate = true;
  };

  const fonts = document.fonts?.load ? [document.fonts.load(`800 100px ${DISPLAY_FONT}`), document.fonts.load(`600 40px ${BODY_FONT}`)] : [];
  const ready = Promise.all([
    loadImage(logoUrl),
    loadImage("/LOGO_SUPCOM_light.png"),
    Promise.all(sponsors.map((s) => loadImage(s.logo))),
    Promise.all(tiers.map((t) => loadImage(t.icon))),
    ...fonts.map((p) => p.catch(() => null)),
  ]).then(([c, s, imgs, tierIcons]) => {
    compass = c; school = s;
    logos = imgs.map((img, i) => (img ? whiteSilhouette(img, sponsors[i].dark) : null));
    tiers.forEach((t, i) => { if (tierIcons[i]) icons[t.key] = tierIcons[i]; });
    loaded = true;
    paint(...want);
  });

  return {
    tex,
    ready,
    // Show one tier's logos (null = all), spotlight one sponsor index (null = none),
    // in the wide or the tall layout (BANNER_WIDE / BANNER_TALL).
    draw(tierKey = null, focus = null, aspect = BANNER_WIDE) {
      want = [tierKey, focus, aspect];
      if (loaded) paint(tierKey, focus, aspect);
    },
  };
}

// The sign on a sponsor's stand: the logo on a white plate (or the navy one for white
// logos) with the company's name beneath. Resolves to the texture once the logo is drawn.
export function standPlate({ name, logo, dark }) {
  const W = 512, H = 300;
  const { ctx, tex } = canvasTexture(W, H);
  const paint = (img) => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = dark ? "#0b2a63" : "#ffffff";
    roundRect(ctx, 0, 0, W, H, 28); ctx.fill();
    ctx.lineWidth = 6; ctx.strokeStyle = dark ? "rgba(169, 208, 255, 0.7)" : "rgba(11, 42, 99, 0.18)";
    roundRect(ctx, 3, 3, W - 6, H - 6, 26); ctx.stroke();
    if (img) drawFit(ctx, img, 44, 30, W - 88, 168, "contain");
    ctx.fillStyle = dark ? "#ffffff" : "#0b2a63";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const label = String(name).toUpperCase();
    ctx.font = `600 ${fitFont(ctx, label, 600, 34, W - 60, BODY_FONT)}px ${BODY_FONT}`;
    ctx.fillText(label, W / 2, 248);
    tex.needsUpdate = true;
  };
  paint(null);
  const ready = loadImage(logo).then((img) => paint(img));
  return { tex, ready };
}

// The real SUP'COM campus (El Ghazala), modelled from photos and drawn at night:
// two white polygonal wings with tall vertical glazing, a deep crown band, columns and
// a rooftop dome; a two-storey glass hall; a white central block with the Arabic name;
// the white entrance arch with the SUP'COM logo; the roundabout, palms and lamps.
// Brand accents (blue LED strips) are passed back to the caller as line segments.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const FLOOR = 3.25;
export const WING_H = 13;          // wing height to the top of the crown band
const CROWN = 1.8;                 // crown band height
export const HALL_H = 7.3;
export const HALL_BACK = -14;      // glass hall: back wall (front door at z = 2); deep enough for the stands to clear the wing doors         // glass hall: two storeys and a fascia
const BLOCK_H = 4.6;               // central white block above the hall roof
const WING_R = 10.5, WING_X = 19.5;

// ---------- Textures ----------
function canvasTexture(w, h, draw, { color = true, repeat = true } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const tex = new THREE.CanvasTexture(canvas);
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

const WHITE = "#e9ebee";
const GLASS_TOP = "#5f95ad", GLASS_BOTTOM = "#2f5f78";

// Wing facade: 4 facets side by side (so lit windows vary). Each facet is white render
// with a tall glass strip (first floor to the crown) and a glazed ground-floor opening.
function wingFacadeTextures(rand) {
  const W = 1024, H = 1024, FW = W / 4;
  const vy = (y) => H - (y / WING_H) * H; // metres -> canvas y (canvas is top-down)
  const strips = [];
  for (let f = 0; f < 4; f++) {
    const x0 = f * FW + FW * 0.28, x1 = f * FW + FW * 0.72;
    strips.push({ x: x0, w: x1 - x0, y: vy(WING_H - CROWN - 0.3), h: vy(FLOOR + 0.2) - vy(WING_H - CROWN - 0.3), rows: 9, cols: 4 });
    strips.push({ x: x0, w: x1 - x0, y: vy(2.8), h: vy(0.05) - vy(2.8), rows: 2, cols: 3, door: true });
  }
  const panes = [];
  for (const s of strips) {
    for (let r = 0; r < s.rows; r++) for (let c = 0; c < s.cols; c++) {
      panes.push({ x: s.x + (c * s.w) / s.cols, y: s.y + (r * s.h) / s.rows, w: s.w / s.cols, h: s.h / s.rows, door: s.door });
    }
  }
  const map = canvasTexture(W, H, (g) => {
    g.fillStyle = WHITE;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = `rgba(110,115,125,${0.02 + rand() * 0.04})`;
      g.fillRect(rand() * W, rand() * H, 2 + rand() * 5, 2 + rand() * 5);
    }
    for (const s of strips) { // recess shadow around each strip
      g.fillStyle = "rgba(60,68,80,0.35)";
      g.fillRect(s.x - 6, s.y - 6, s.w + 12, s.h + 12);
    }
    for (const p of panes) {
      const grad = g.createLinearGradient(0, p.y, 0, p.y + p.h);
      grad.addColorStop(0, GLASS_TOP);
      grad.addColorStop(1, GLASS_BOTTOM);
      g.fillStyle = grad;
      g.fillRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);
    }
    g.fillStyle = "#b9c1ca";
    for (const p of panes) g.strokeRect(p.x, p.y, p.w, p.h);
  });
  const orm = canvasTexture(W, H, (g) => {
    g.fillStyle = "rgb(255,215,0)"; // render: rough
    g.fillRect(0, 0, W, H);
    g.fillStyle = "rgb(255,12,235)"; // glass: smooth, reflective
    for (const p of panes) g.fillRect(p.x + 2, p.y + 2, p.w - 4, p.h - 4);
  }, { color: false });
  const emissive = canvasTexture(W, H, (g) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, W, H);
    for (const p of panes) {
      if (rand() > (p.door ? 0.6 : 0.3)) continue;
      const k = 0.3 + rand() * 0.6, warm = rand() < 0.3;
      g.fillStyle = warm ? `rgba(255,214,165,${k})` : `rgba(205,226,255,${k})`;
      g.fillRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8);
    }
  });
  return { map, orm, emissive };
}

// Hall curtain wall: a grid of blue-green panes, a white band at the first floor and a
// dark-blue fascia on top. One tile covers 12 m of wall and the hall's full height.
function hallFacadeTextures(rand) {
  const W = 1024, H = 512;
  const vy = (y) => H - (y / HALL_H) * H;
  const cols = 10, paneW = W / cols;
  const bands = [[0.1, 3.0, 2], [3.6, 6.4, 3]]; // [y0, y1, rows] glass between bands
  const panes = [];
  for (const [y0, y1, rows] of bands) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const top = vy(y1) + (r * (vy(y0) - vy(y1))) / rows;
    panes.push({ x: c * paneW, y: top, w: paneW, h: (vy(y0) - vy(y1)) / rows });
  }
  const map = canvasTexture(W, H, (g) => {
    g.fillStyle = WHITE;
    g.fillRect(0, 0, W, H);
    for (const p of panes) {
      const grad = g.createLinearGradient(0, p.y, 0, p.y + p.h);
      grad.addColorStop(0, GLASS_TOP);
      grad.addColorStop(1, GLASS_BOTTOM);
      g.fillStyle = grad;
      g.fillRect(p.x + 3, p.y + 2, p.w - 6, p.h - 4);
    }
    g.fillStyle = "#1e3f9a"; // blue fascia at the top
    g.fillRect(0, 0, W, vy(6.75));
  });
  const orm = canvasTexture(W, H, (g) => {
    g.fillStyle = "rgb(255,215,0)";
    g.fillRect(0, 0, W, H);
    g.fillStyle = "rgb(255,12,235)";
    for (const p of panes) g.fillRect(p.x + 3, p.y + 2, p.w - 6, p.h - 4);
    g.fillStyle = "rgb(255,120,40)"; // fascia: painted metal
    g.fillRect(0, 0, W, vy(6.75));
  }, { color: false });
  const emissive = canvasTexture(W, H, (g) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, W, H);
    for (const p of panes) {
      if (rand() > 0.45) continue;
      const k = 0.3 + rand() * 0.55;
      g.fillStyle = rand() < 0.3 ? `rgba(255,214,165,${k})` : `rgba(205,226,255,${k})`;
      g.fillRect(p.x + 5, p.y + 4, p.w - 10, p.h - 8);
    }
  });
  return { map, orm, emissive };
}

function grooveTexture() { // crown band: white panels with horizontal grooves
  return canvasTexture(64, 256, (g, W, H) => {
    g.fillStyle = WHITE;
    g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(90,98,110,0.45)";
    for (let y = 40; y < H; y += 54) g.fillRect(0, y, W, 4);
  });
}

function pavingTexture(rand) { // 8 m of staggered 1 x 0.5 m slabs
  return canvasTexture(1024, 1024, (g, W, H) => {
    const sw = W / 8, sh = H / 16;
    for (let row = 0; row < 16; row++) {
      const off = (row % 2) * sw * 0.5;
      for (let col = -1; col < 9; col++) {
        const v = 120 + Math.floor(rand() * 24);
        g.fillStyle = `rgb(${v + 6},${v},${v - 6})`;
        g.fillRect(col * sw + off, row * sh, sw, sh);
      }
    }
    g.strokeStyle = "rgba(40,36,34,0.8)";
    g.lineWidth = 3;
    for (let row = 0; row <= 16; row++) { g.beginPath(); g.moveTo(0, row * sh); g.lineTo(W, row * sh); g.stroke(); }
    for (let row = 0; row < 16; row++) {
      const off = (row % 2) * sw * 0.5;
      for (let col = 0; col <= 8; col++) { const x = (col * sw + off) % W; g.beginPath(); g.moveTo(x, row * sh); g.lineTo(x, (row + 1) * sh); g.stroke(); }
    }
  });
}

function asphaltTexture(rand) {
  return canvasTexture(512, 512, (g, W, H) => {
    g.fillStyle = "#4a4d53";
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 9000; i++) {
      const v = 40 + Math.floor(rand() * 50);
      g.fillStyle = `rgba(${v},${v},${v + 4},0.5)`;
      g.fillRect(rand() * W, rand() * H, 2, 2);
    }
  });
}

function kerbTexture() { // red and white kerb stones
  return canvasTexture(256, 32, (g) => {
    for (let i = 0; i < 4; i++) {
      g.fillStyle = i % 2 ? "#e8e6e2" : "#b8232c";
      g.fillRect(i * 64, 0, 64, 32);
    }
  });
}

function frondTexture() { // feathered palm frond with transparent background
  return canvasTexture(256, 64, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    g.strokeStyle = "#3f6e3a";
    g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
    g.lineWidth = 2;
    for (let x = 6; x < W - 4; x += 5) {
      const len = (H / 2 - 2) * Math.sin((x / W) * Math.PI) ** 0.6;
      g.strokeStyle = x % 10 ? "#4d8044" : "#3a6a35";
      g.beginPath(); g.moveTo(x, H / 2); g.lineTo(x + 7, H / 2 - len); g.stroke();
      g.beginPath(); g.moveTo(x, H / 2); g.lineTo(x + 7, H / 2 + len); g.stroke();
    }
  }, { repeat: false });
}

// Channel-letter sign (blue letters standing on the roof, as on the real building):
// a darker extrusion under bright faces, sized to fill the texture, redrawn once the
// Arabic font has loaded. Returns the texture and its width/height ratio.
const SIGN_FONT = '"Noto Kufi Arabic", "Segoe UI", Tahoma, sans-serif';
function channelLetters(text) {
  const W = 4096, H = 512;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  const draw = () => {
    const g = canvas.getContext("2d");
    g.clearRect(0, 0, W, H);
    g.direction = "rtl";
    g.textAlign = "center";
    g.textBaseline = "middle";
    let size = 360;
    g.font = `800 ${size}px ${SIGN_FONT}`;
    const fit = (W * 0.94) / g.measureText(text).width;
    if (fit < 1) { size = Math.floor(size * fit); g.font = `800 ${size}px ${SIGN_FONT}`; }
    const x = W / 2, y = H / 2 + size * 0.06;
    // Soft night halo behind the letters.
    g.shadowColor = "rgba(70,130,255,0.85)"; g.shadowBlur = 40;
    g.fillStyle = "#14328f"; g.fillText(text, x, y + 14);
    g.shadowBlur = 0;
    // Extrusion: the letters' sides, stepping down in darker blue.
    for (let d = 14; d > 0; d -= 2) { g.fillStyle = d > 7 ? "#14328f" : "#1a3fae"; g.fillText(text, x, y + d); }
    // Faces: bright royal blue with a light top edge.
    const grad = g.createLinearGradient(0, y - size * 0.5, 0, y + size * 0.5);
    grad.addColorStop(0, "#6a98ff"); grad.addColorStop(0.35, "#3d6cff"); grad.addColorStop(1, "#2a52e0");
    g.fillStyle = grad; g.fillText(text, x, y);
    tex.needsUpdate = true;
  };
  draw();
  document.fonts?.load(`800 120px ${SIGN_FONT}`, text).then(draw, () => {});
  return { tex, aspect: W / H };
}

function radialTexture(inner, outer) {
  return canvasTexture(256, 256, (g) => {
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, inner);
    grad.addColorStop(1, outer);
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
  }, { repeat: false });
}

function ceilingTexture() {
  return canvasTexture(256, 256, (g) => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#e9f1ff";
    for (let y = 24; y < 256; y += 128) for (let x = 24; x < 256; x += 128) g.fillRect(x, y, 80, 24);
  });
}

// ---------- Geometry helpers ----------
class MeshBuilder {
  constructor() { this.pos = []; this.uv = []; }
  tri(a, b, c, ua = [0, 0], ub = [0, 0], uc = [0, 0]) {
    this.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    this.uv.push(...ua, ...ub, ...uc);
  }
  quad(p00, p10, p11, p01, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    this.tri(p00, p10, p11, uv[0], uv[1], uv[2]);
    this.tri(p00, p11, p01, uv[0], uv[2], uv[3]);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    return g;
  }
}

const ngon = (cx, cz, r, n, startDeg, sx = 1) => Array.from({ length: n }, (_, k) => {
  const a = THREE.MathUtils.degToRad(startDeg + (k * 360) / n);
  return V(cx + r * Math.cos(a) * sx, 0, cz + r * Math.sin(a));
});

// Openings along the camera's walking route (main door, hall to each wing).
const PASSAGES = [
  { c: V(0, 0, 2), half: 1.6, y1: 3.6 },
  // Hall side walls and the wing facets facing them: two aligned, wide openings
  // (common gap z -2.5 .. 1.8, centred on the walking route at z = -0.35).
  { c: V(9.6, 0, -0.8), half: 2.6, y1: 6.2 },
  { c: V(-9.6, 0, -0.8), half: 2.6, y1: 6.2 },
  { c: V(9.358, 0, 0), half: 2.5, y1: 6.2 },
  { c: V(-9.358, 0, 0), half: 2.5, y1: 6.2 },
];
function holeFor(a, b) {
  const ab = b.clone().sub(a).setY(0), len = ab.length();
  for (const p of PASSAGES) {
    const ap = p.c.clone().sub(a).setY(0);
    const t = ap.dot(ab) / (len * len);
    const dist = ap.clone().sub(ab.clone().multiplyScalar(t)).length();
    if (dist < 0.3 && t > 0 && t < 1) {
      const dt = p.half / len;
      return { t0: Math.max(0, t - dt), t1: Math.min(1, t + dt), y1: p.y1 };
    }
  }
  return null;
}

// Wall from ground point a to b, facing away from `center`. uvOf(t, y) maps to texture.
function wall(builder, a, b, y0, y1, center, uvOf) {
  const d = b.clone().sub(a);
  const n = V(-d.z, 0, d.x);
  if (n.dot(a.clone().add(b).multiplyScalar(0.5).sub(center)) < 0) [a, b] = [b, a];
  const P = (t, y) => V(a.x + (b.x - a.x) * t, y, a.z + (b.z - a.z) * t);
  const rect = (t0, t1, ya, yb) => {
    if (t1 - t0 < 1e-4 || yb - ya < 1e-4) return;
    builder.quad(P(t0, ya), P(t1, ya), P(t1, yb), P(t0, yb), [uvOf(t0, ya, a, b), uvOf(t1, ya, a, b), uvOf(t1, yb, a, b), uvOf(t0, yb, a, b)]);
  };
  const hole = holeFor(a, b);
  if (!hole) return rect(0, 1, y0, y1);
  const hy1 = Math.min(y1, hole.y1);
  rect(0, hole.t0, y0, y1);
  rect(hole.t1, 1, y0, y1);
  rect(hole.t0, hole.t1, hy1, y1);
}

// ---------- The building ----------
export function buildCampus({ scene, clipping, envMap, rand, ledSegments }) {
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const add = (geo, mat, parent = scene) => {
    const m = new THREE.Mesh(geo, mat);
    keep(geo);
    parent.add(m);
    return m;
  };
  const led = (a, b) => ledSegments.push(a.x, a.y, a.z, b.x, b.y, b.z);
  const std = (opts) => keep(new THREE.MeshStandardMaterial({ clippingPlanes: clipping, ...opts }));

  const wingTex = wingFacadeTextures(rand);
  const hallTex = hallFacadeTextures(rand);
  [...Object.values(wingTex), ...Object.values(hallTex)].forEach(keep);
  const facadeMat = (t) => std({
    map: t.map, roughnessMap: t.orm, metalnessMap: t.orm, emissiveMap: t.emissive,
    emissive: 0xffffff, emissiveIntensity: 1, envMap, envMapIntensity: 1.1,
  });
  // One material per part, so a section can light up its own part of the building.
  const zoneMats = {
    west: facadeMat(wingTex),
    east: facadeMat(wingTex),
    hall: facadeMat(hallTex),
    rotunda: std({ color: 0xe9ebee, roughness: 0.85, emissive: 0x0b1d44, emissiveIntensity: 1 }),
  };
  const interiorMat = std({ color: 0x1a2130, roughness: 0.9, side: THREE.BackSide });
  const grooves = keep(grooveTexture());
  const crownMat = std({ map: grooves, roughness: 0.8, side: THREE.DoubleSide });
  const whiteMat = std({ color: 0xe9ebee, roughness: 0.82, side: THREE.DoubleSide });
  const roofMat = std({ color: 0x8d9198, roughness: 0.95, side: THREE.DoubleSide });
  const solarMat = std({ color: 0x1b2e5e, metalness: 0.6, roughness: 0.25, envMap });
  const floorMat = std({ color: 0x2b313c, roughness: 0.25, envMap, envMapIntensity: 0.6 });
  const ceilingTex = keep(ceilingTexture());
  ceilingTex.repeat.set(6, 6);
  const ceilingMat = std({ color: 0xd8dde6, roughness: 0.9, emissive: 0xffffff, emissiveMap: ceilingTex, emissiveIntensity: 0.9, side: THREE.DoubleSide });

  const facades = { west: new MeshBuilder(), east: new MeshBuilder(), hall: new MeshBuilder(), rotunda: new MeshBuilder() };
  const crowns = new MeshBuilder(), roofs = new MeshBuilder();
  const roofFan = (poly, y) => {
    const c = poly.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(poly.length);
    poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length]; roofs.tri(V(c.x, y, c.z), V(a.x, y, a.z), V(b.x, y, b.z)); });
  };
  const edgeLed = (poly, y) => poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length]; led(V(a.x, y, a.z), V(b.x, y, b.z)); });

  // Wings.
  for (const side of [-1, 1]) {
    const zone = side < 0 ? "west" : "east", cx = side * WING_X;
    const poly = ngon(cx, 0, WING_R, 12, 15);
    const center = V(cx, 0, 0);
    poly.forEach((a, k) => {
      const b = poly[(k + 1) % poly.length];
      // Each facet shows one quarter of the 4-facet texture: u = (k % 4 + t) / 4.
      wall(facades[zone], a, b, 0, WING_H - CROWN, center, (t, y, pa) => [((k % 4) + (pa === a ? t : 1 - t)) / 4, y / WING_H]);
    });
    // Crown band: a deeper ring that overhangs the walls, with a soffit underneath.
    const crown = ngon(cx, 0, WING_R + 0.6, 12, 15);
    crown.forEach((a, k) => {
      const b = crown[(k + 1) % crown.length];
      crowns.quad(V(a.x, WING_H - CROWN, a.z), V(b.x, WING_H - CROWN, b.z), V(b.x, WING_H, b.z), V(a.x, WING_H, a.z),
        [[0, 0], [2, 0], [2, 1], [0, 1]]);
      const ia = poly[k], ib = poly[(k + 1) % poly.length];
      roofs.quad(V(ia.x, WING_H - CROWN, ia.z), V(ib.x, WING_H - CROWN, ib.z), V(b.x, WING_H - CROWN, b.z), V(a.x, WING_H - CROWN, a.z));
    });
    roofFan(crown, WING_H - 0.4);
    edgeLed(crown, WING_H + 0.03);
    // Round columns under the crown on the front facets.
    crown.forEach((p) => {
      if (p.z < 2) return;
      add(new THREE.CylinderGeometry(0.34, 0.34, WING_H - CROWN, 16), whiteMat).position.set(p.x, (WING_H - CROWN) / 2, p.z);
    });
    // Roof: raised drum with a small white dome, and solar panels at the back.
    const drum = add(new THREE.CylinderGeometry(4.2, 4.2, 1.2, 24), whiteMat);
    drum.position.set(cx, WING_H + 0.2, -1);
    const dome = add(new THREE.SphereGeometry(2, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), whiteMat);
    dome.position.set(cx, WING_H + 0.8, -1);
    for (let i = 0; i < 5; i++) {
      const panel = add(new THREE.BoxGeometry(1.8, 0.06, 1.1), solarMat);
      panel.position.set(cx - 4 + i * 2, WING_H - 0.1, -7.2);
      panel.rotation.x = -0.35;
    }
    // Interior: polished floor and the amphitheatre ceiling.
    add(new THREE.CylinderGeometry(10.3, 10.3, 0.04, 12, 1, false, THREE.MathUtils.degToRad(15)), floorMat).position.set(cx, 0.03, 0);
    add(new THREE.CylinderGeometry(10.3, 10.3, 0.35, 12, 1, false, THREE.MathUtils.degToRad(15)), ceilingMat).position.set(cx, FLOOR * 3, 0);
  }

  // Glass hall between the wings (u in 12 m tiles along each wall, v over the full height).
  const hallPoly = [V(-9.6, 0, 2), V(9.6, 0, 2), V(9.6, 0, HALL_BACK), V(-9.6, 0, HALL_BACK)];
  const hallMidZ = (2 + HALL_BACK) / 2, hallLen = 2 - HALL_BACK;
  hallPoly.forEach((a, k) => {
    const b = hallPoly[(k + 1) % 4];
    const len = a.distanceTo(b);
    wall(facades.hall, a, b, 0, HALL_H, V(0, 0, hallMidZ), (t, y, pa) => [((pa === a ? t : 1 - t) * len) / 12, y / HALL_H]);
  });
  roofFan(hallPoly, HALL_H);
  edgeLed(hallPoly, HALL_H + 0.03);
  add(new THREE.BoxGeometry(19.1, 0.04, hallLen - 0.1), floorMat).position.set(0, 0.03, hallMidZ);
  add(new THREE.BoxGeometry(19.1, 0.35, hallLen - 0.1), ceilingMat).position.set(0, HALL_H - 0.3, hallMidZ);

  // Central white block on the hall roof, carrying the Arabic name.
  const rotZ = -4, rotY0 = HALL_H, rotY1 = HALL_H + BLOCK_H;
  const blockPoly = ngon(0, rotZ, 6, 8, 22.5, 1.35);
  blockPoly.forEach((a, k) => {
    const b = blockPoly[(k + 1) % 8];
    wall(facades.rotunda, a, b, rotY0, rotY1, V(0, 0, rotZ), () => [0, 0]);
  });
  roofFan(blockPoly, rotY1);
  edgeLed(blockPoly, rotY1 + 0.03);

  Object.entries(facades).forEach(([zone, b]) => {
    const geo = b.geometry();
    add(geo, zoneMats[zone]);
    scene.add(new THREE.Mesh(geo, interiorMat)); // inside face of the same walls
  });
  add(crowns.geometry(), crownMat);
  add(roofs.geometry(), roofMat);

  // Arabic name in blue letters standing on the block's front edge.
  const frontZ = rotZ + 6 * Math.sin(THREE.MathUtils.degToRad(67.5));
  {
    const { tex, aspect } = channelLetters("المدرسة العليا للمواصلات بتونس");
    keep(tex);
    const mat = keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, clippingPlanes: clipping }));
    const h = 1.9;
    const sign = add(new THREE.PlaneGeometry(h * aspect, h), mat);
    sign.position.set(0, rotY1 + h / 2 - 0.05, frontZ + 0.05);
  }

  // Entrance: door frame, the wide white arch with the SUP'COM logo, and steps.
  const doorZ = 2.04;
  const frameMat = std({ color: 0xc9d2dc, metalness: 0.85, roughness: 0.28, envMap });
  for (const [x, y, w, h] of [[-1.66, 1.8, 0.12, 3.72], [1.66, 1.8, 0.12, 3.72], [0, 3.66, 3.44, 0.12]]) {
    add(new THREE.BoxGeometry(w, h, 0.18), frameMat).position.set(x, y, doorZ);
  }
  const ARCH = { rx: 9, ry: 6.4, t: 1.0, z: 3.2, d: 1.6 };
  {
    const { rx, ry, t } = ARCH;
    const shape = new THREE.Shape();
    shape.moveTo(rx, 0);
    shape.absellipse(0, 0, rx, ry, 0, Math.PI, false);
    shape.lineTo(-(rx - t), 0);
    shape.absellipse(0, 0, rx - t, ry - t, Math.PI, 0, true);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: ARCH.d, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 72 });
    add(geo, whiteMat).position.set(0, 0, ARCH.z);
    for (let i = 0; i < 60; i++) { // LED along the arch's front edge
      const a0 = (i / 60) * Math.PI, a1 = ((i + 1) / 60) * Math.PI;
      led(V(rx * Math.cos(a0), ry * Math.sin(a0), ARCH.z + ARCH.d + 0.08), V(rx * Math.cos(a1), ry * Math.sin(a1), ARCH.z + ARCH.d + 0.08));
    }
  }
  const logoMat = keep(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, clippingPlanes: clipping }));
  // The light version (white "SUP", red "COM"): at night the band reads as dark blue, and
  // the navy letters of the standard logo would disappear on it.
  new THREE.TextureLoader().load("/LOGO_SUPCOM_light.png", (tex) => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    keep(tex);
    logoMat.map = tex;
    logoMat.needsUpdate = true;
  });
  // Sized to sit wholly on the white band of the arch (1 m thick, and curving down to
  // each side): any wider and the top of the letters runs off the band's upper edge.
  const LOGO_W = 1.95, LOGO_H = LOGO_W / (776 / 321);
  const logoPos = V(0, ARCH.ry - ARCH.t / 2 - 0.04, ARCH.z + ARCH.d + 0.1);
  add(new THREE.PlaneGeometry(LOGO_W, LOGO_H), logoMat).position.copy(logoPos);
  // Invisible, slightly larger click area over the logo: it leads to registration.
  const archLogo = new THREE.Mesh(keep(new THREE.PlaneGeometry(3.2, 1.4)), keep(new THREE.MeshBasicMaterial({ visible: false })));
  archLogo.position.copy(logoPos);
  scene.add(archLogo);
  for (let s = 1; s <= 3; s++) {
    add(new THREE.BoxGeometry(9 - s * 0.6, 0.14, 0.8), whiteMat).position.set(0, s * 0.14 - 0.07, doorZ + 2.6 - s * 0.8 + 0.4);
  }

  // Amphitheatres on the ground floor of the wings (east = gallery, west = teaser).
  const AMPHI = { screenX: 27, screenY: 4.3, w: 11, h: 6.2, stageX: 25.5 };
  // Upholstery as in the real amphitheatres: red on the right (east), blue on the left (west).
  const fabric = { 1: 0x9e1b26, [-1]: 0x24418a };
  const treadMat = keep(new THREE.MeshStandardMaterial({ color: 0x3a3f49, roughness: 0.92, side: THREE.DoubleSide }));
  const riserMat = keep(new THREE.MeshStandardMaterial({ color: 0x23272f, roughness: 0.9, side: THREE.DoubleSide }));
  const stageMat = keep(new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.55 }));
  const bezelMat = keep(new THREE.MeshStandardMaterial({ color: 0x05070b, roughness: 0.4 }));
  const seatFrameMat = keep(new THREE.MeshStandardMaterial({ color: 0x1b1d22, metalness: 0.4, roughness: 0.5 }));

  // One auditorium seat (front faces +z): padded cushion, reclined back with a rounded
  // top, armrests on a steel frame and a pedestal. Upholstery and frame are separate
  // geometries so they can be drawn as two instanced meshes per room.
  const part = (geo, x, y, z, rx = 0) => { geo.rotateX(rx); geo.translate(x, y, z); return geo; };
  const upholsteryGeo = keep(mergeGeometries([
    part(new THREE.BoxGeometry(0.5, 0.1, 0.46, 1, 1, 1), 0, 0.46, 0.04),                 // cushion
    part(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 10).rotateZ(Math.PI / 2), 0, 0.46, 0.27), // rounded cushion edge
    part(new THREE.BoxGeometry(0.5, 0.58, 0.09), 0, 0.82, -0.2, -0.17),                 // backrest
    part(new THREE.CylinderGeometry(0.045, 0.045, 0.5, 10).rotateZ(Math.PI / 2), 0, 1.11, -0.25), // rounded top
  ]));
  const frameGeo = keep(mergeGeometries([
    part(new THREE.BoxGeometry(0.05, 0.05, 0.46), -0.28, 0.66, 0.02),   // armrests
    part(new THREE.BoxGeometry(0.05, 0.05, 0.46), 0.28, 0.66, 0.02),
    part(new THREE.BoxGeometry(0.04, 0.24, 0.04), -0.28, 0.53, 0.2),    // arm posts
    part(new THREE.BoxGeometry(0.04, 0.24, 0.04), 0.28, 0.53, 0.2),
    part(new THREE.BoxGeometry(0.06, 0.4, 0.3), 0, 0.2, -0.05),         // pedestal
  ]));

  const SEAT_W = 0.58, ROW_D = 1.05, STEP = 0.42, AISLES = [-0.36, 0, 0.36];
  for (const side of [1, -1]) {
    const wingX = side * WING_X;
    const P = (R, a, y) => V(side * (AMPHI.stageX - R * Math.cos(a)), y, R * Math.sin(a));
    const inside = (p) => Math.hypot(p.x - wingX, p.z) < 10.1;
    const treads = new MeshBuilder(), risers = new MeshBuilder();
    const N = 48;
    const seatPlaces = [];
    for (let row = 0; row < 9; row++) {
      const R = 4.6 + row * ROW_D, Ro = R + ROW_D, y = 0.42 + row * STEP;
      for (let i = 0; i < N; i++) {
        const a0 = -0.8 + (1.6 * i) / N, a1 = -0.8 + (1.6 * (i + 1)) / N;
        if (!inside(P(Ro, a0, 0)) || !inside(P(Ro, a1, 0))) continue;
        treads.quad(P(R, a0, y), P(R, a1, y), P(Ro, a1, y), P(Ro, a0, y));
        risers.quad(P(R, a0, y - STEP), P(R, a1, y - STEP), P(R, a1, y), P(R, a0, y));
      }
      // Seats along the row, centred on the tread, leaving aisles free.
      const Rs = R + ROW_D * 0.55, da = SEAT_W / Rs, aisleHalf = 0.6 / Rs;
      for (let a = -0.8 + da / 2; a <= 0.8 - da / 2; a += da) {
        if (AISLES.some((x) => Math.abs(a - x) < aisleHalf)) continue;
        const p = P(Rs, a, y);
        if (!inside(P(Rs + 0.4, a, 0))) continue;
        seatPlaces.push(p);
      }
    }
    add(treads.geometry(), treadMat);
    add(risers.geometry(), riserMat);

    // Seats face the stage centre.
    const stage = V(side * AMPHI.stageX, 0, 0);
    const fabricMat = keep(new THREE.MeshStandardMaterial({ color: fabric[side], roughness: 0.9 }));
    const cushions = new THREE.InstancedMesh(upholsteryGeo, fabricMat, seatPlaces.length);
    const frames = new THREE.InstancedMesh(frameGeo, seatFrameMat, seatPlaces.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), one = V(1, 1, 1), up = V(0, 1, 0);
    seatPlaces.forEach((p, i) => {
      q.setFromAxisAngle(up, Math.atan2(stage.x - p.x, stage.z - p.z));
      m.compose(p, q, one);
      cushions.setMatrixAt(i, m);
      frames.setMatrixAt(i, m);
    });
    scene.add(cushions, frames);

    add(new THREE.CylinderGeometry(3.4, 3.4, 0.6, 40, 1, false, side > 0 ? Math.PI : 0, Math.PI), stageMat).position.set(side * AMPHI.stageX, 0.3, 0);
    add(new THREE.BoxGeometry(0.2, AMPHI.h + 0.5, AMPHI.w + 0.5), bezelMat).position.set(side * (AMPHI.screenX + 0.15), AMPHI.screenY, 0);
  }

  // Architectural uplighting: cool blue washes on the wing facades.
  for (const side of [-1, 1]) {
    // Soft and from further out, so the glass doesn't glint hard as the view moves.
    const spot = new THREE.SpotLight(0x6aa4ff, 170, 70, 0.75, 1, 1.6);
    spot.position.set(side * WING_X, 0.4, 26);
    spot.target.position.set(side * WING_X, 8, 8);
    scene.add(spot, spot.target);
  }

  return {
    zoneMats, AMPHI, hallH: HALL_H, hallBack: HALL_BACK, rotZ, rotY0, rotY1, doorZ, signTop: rotY1 + 1.9, archLogo,
    dispose() { disposables.forEach((d) => d.dispose()); },
  };
}

// ---------- Grounds: roads, roundabout, palms, lamps, flags ----------
export const ROUNDABOUT = { x: 0, z: 34, r: 9 };

export function buildGrounds({ scene, envMap, rand, fadeMats, ledSegments }) {
  const disposables = [];
  const keep = (x) => { disposables.push(x); return x; };
  const add = (geo, mat) => { const m = new THREE.Mesh(keep(geo), mat); scene.add(m); return m; };
  // Ground layers sit millimetres apart; drawing them in a fixed order without depth
  // writes stops them flickering against each other when the camera moves.
  const flat = (geo, mat, y, x = 0, z = 0, order = 0) => {
    const m = add(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = order; return m;
  };

  // Wet paving everywhere (over the mirror), asphalt roads on top.
  const paving = keep(pavingTexture(rand));
  paving.repeat.set(75, 75);
  const pavingMat = keep(new THREE.MeshStandardMaterial({ map: paving, roughness: 0.3, envMap, envMapIntensity: 0.4, transparent: true, opacity: 0.86, depthWrite: false }));
  flat(new THREE.PlaneGeometry(600, 600), pavingMat, 0.005, 0, 0, -6);
  const asphalt = keep(asphaltTexture(rand));
  const roadMat = keep(new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.55, envMap, envMapIntensity: 0.3, transparent: true, opacity: 0.92, depthWrite: false }));
  asphalt.repeat.set(8, 8);
  const { x: rx, z: rz, r } = ROUNDABOUT;
  flat(new THREE.RingGeometry(r + 0.3, r + 8, 64), roadMat, 0.008, rx, rz, -5);    // ring road
  flat(new THREE.PlaneGeometry(90, 7), roadMat, 0.008, 0, 16, -5);                  // drive along the front
  flat(new THREE.PlaneGeometry(9, 120), roadMat, 0.008, 0, rz + r + 7 + 60, -5);    // approach road
  fadeMats.push(pavingMat, roadMat);
  // Dashed centre line on the approach road.
  const dashMat = keep(new THREE.MeshBasicMaterial({ color: 0xd9dde3, transparent: true, depthWrite: false }));
  for (let z = rz + r + 10; z < rz + 130; z += 6) flat(new THREE.PlaneGeometry(0.15, 2.4), dashMat, 0.012, 0, z, -4);

  // Roundabout: grass, red and white kerb, a clipped shrub, and the brand LED ring.
  flat(new THREE.CircleGeometry(r, 64), keep(new THREE.MeshStandardMaterial({ color: 0x24402a, roughness: 1 })), 0.02, rx, rz);
  const kerbTex = keep(kerbTexture());
  kerbTex.repeat.set(40, 1);
  const kerb = add(new THREE.CylinderGeometry(r + 0.15, r + 0.15, 0.16, 96, 1, true), keep(new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.7, side: THREE.DoubleSide })));
  kerb.position.set(rx, 0.08, rz);
  for (let i = 0; i < 120; i++) {
    const a0 = (i / 120) * Math.PI * 2, a1 = ((i + 1) / 120) * Math.PI * 2;
    ledSegments.push(rx + (r - 0.3) * Math.cos(a0), 0.06, rz + (r - 0.3) * Math.sin(a0), rx + (r - 0.3) * Math.cos(a1), 0.06, rz + (r - 0.3) * Math.sin(a1));
  }
  const shrubMat = keep(new THREE.MeshStandardMaterial({ color: 0x6f7a3a, roughness: 0.95 }));
  [[1.4, 1.2, 0.6], [1.1, 1.0, 1.6], [0.8, 0.8, 2.5]].forEach(([rad, h, y]) => {
    const tier = add(new THREE.SphereGeometry(rad, 16, 10), shrubMat);
    tier.position.set(rx, y, rz);
    tier.scale.set(1, h / rad, 1);
  });

  // Palm trees (instanced): trunk and a crown of drooping fronds.
  const palms = [];
  for (const sx of [-1, 1]) {
    // Only beside and behind the wings, so nothing stands between the home view and the building.
    for (const [x, z] of [[36, 9], [42, 4], [46, 14], [38, -14], [30, -16]]) palms.push([sx * x, z + rand() * 2, 7 + rand() * 3]);
  }
  const trunkGeo = keep(new THREE.CylinderGeometry(0.2, 0.3, 1, 7, 1).translate(0, 0.5, 0));
  const frondTex = keep(frondTexture());
  const frondParts = [];
  for (let i = 0; i < 14; i++) {
    const g = new THREE.PlaneGeometry(0.42, 0.1, 10, 1).translate(0.21, 0, 0);
    const pos = g.attributes.position;
    for (let k = 0; k < pos.count; k++) { const x = pos.getX(k); pos.setZ(k, pos.getY(k)); pos.setY(k, 0.08 * x - 0.55 * x * x); pos.setX(k, x); }
    g.rotateZ(0.25 + (i % 2) * 0.25);
    g.rotateY((i / 14) * Math.PI * 2 + rand() * 0.2);
    frondParts.push(g);
  }
  const crownGeo = keep(mergeGeometries(frondParts).translate(0, 1, 0));
  frondParts.forEach((g) => g.dispose());
  const trunkMat = keep(new THREE.MeshStandardMaterial({ color: 0x5c4c3c, roughness: 1 }));
  const frondMat = keep(new THREE.MeshStandardMaterial({ map: frondTex, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }));
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palms.length);
  const crowns = new THREE.InstancedMesh(crownGeo, frondMat, palms.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  palms.forEach(([x, z, h], i) => {
    q.setFromEuler(new THREE.Euler((rand() - 0.5) * 0.08, rand() * Math.PI * 2, (rand() - 0.5) * 0.08));
    s.set(1, h, 1);
    trunks.setMatrixAt(i, m.compose(V(x, 0, z), q, s));
    s.setScalar(h * 0.95);
    crowns.setMatrixAt(i, m.compose(V(x, h - h * 0.95 * 1, z), q, s));
  });
  scene.add(trunks, crowns);

  // White lamp posts with three globes, and soft pools of light.
  const poleMat = keep(new THREE.MeshStandardMaterial({ color: 0xe6e8eb, roughness: 0.6 }));
  const globeMat = keep(new THREE.MeshBasicMaterial({ color: 0xfff1d8, transparent: true, opacity: 1 }));
  const poolMat = keep(new THREE.MeshBasicMaterial({ map: keep(radialTexture("rgba(255,226,180,1)", "rgba(255,226,180,0)")), transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
  fadeMats.push(globeMat, poolMat);
  const poleGeo = keep(new THREE.CylinderGeometry(0.07, 0.1, 4.4, 8));
  const armGeo = keep(new THREE.BoxGeometry(1.4, 0.06, 0.06));
  const globeGeo = keep(new THREE.SphereGeometry(0.28, 16, 12));
  const poolGeo = keep(new THREE.PlaneGeometry(10, 10));
  const lamps = [];
  for (const sx of [-1, 1]) {
    for (const x of [9, 22, 36]) lamps.push([sx * x, 13]);
    lamps.push([sx * 6, rz + r + 10]);
  }
  lamps.forEach(([x, z]) => {
    const pole = new THREE.Mesh(poleGeo, poleMat); pole.position.set(x, 2.2, z);
    const arm = new THREE.Mesh(armGeo, poleMat); arm.position.set(x, 4.25, z);
    scene.add(pole, arm);
    for (const dx of [-0.65, 0, 0.65]) {
      const g = new THREE.Mesh(globeGeo, globeMat); g.position.set(x + dx, dx === 0 ? 4.75 : 4.5, z); scene.add(g);
    }
    const pool = new THREE.Mesh(poolGeo, poolMat); pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.04, z); pool.renderOrder = -2; scene.add(pool);
  });

  // Flagpoles with the Tunisian flag by the entrance.
  const flagTex = keep(canvasTexture(192, 128, (g) => {
    g.fillStyle = "#e70013"; g.fillRect(0, 0, 192, 128);
    g.fillStyle = "#fff"; g.beginPath(); g.arc(96, 64, 32, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#e70013"; g.beginPath(); g.arc(102, 64, 22, 0, Math.PI * 2); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.arc(108, 64, 18, 0, Math.PI * 2); g.fill();
  }, { repeat: false }));
  const flagMat = keep(new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.8, side: THREE.DoubleSide }));
  const flagPoleGeo = keep(new THREE.CylinderGeometry(0.05, 0.06, 8, 8));
  const flagGeo = keep(new THREE.PlaneGeometry(1.2, 0.8, 8, 1));
  [11, 12.6].forEach((x) => {
    const pole = new THREE.Mesh(flagPoleGeo, poleMat); pole.position.set(x, 4, 12);
    const flag = new THREE.Mesh(flagGeo, flagMat); flag.position.set(x + 0.6, 7.5, 12);
    scene.add(pole, flag);
  });

  return { dispose() { disposables.forEach((d) => d.dispose()); } };
}

// The sponsor banner across the back of the glass hall, facing the front door: a gently
// curved panel like the printed one in the real building, wrapped around the spot where
// visitors stand to look at it, with an LED edge top and bottom. It sizes itself to the
// lens, so the whole banner (every logo) is in view on wide screens and on phones alike.
import * as THREE from "three";
import { BANNER_TALL, BANNER_WIDE, sponsorBanner } from "./textures";

const SEGMENTS = 48;
const MIN_WIDTH = 4.5;

export function createHallBanner({ scene, sponsors, tiers, logoUrl, title, slogan, center, radius, width: maxWidth, y, ledMaterial }) {
  const { tex, ready, draw } = sponsorBanner({ sponsors, tiers, logoUrl, title, slogan });

  // A plane bent into an arc of `radius` around `center`, its middle straight ahead (-z).
  const geo = new THREE.PlaneGeometry(1, 1, SEGMENTS, 1);
  const bend = (x) => { const a = x / radius; return [Math.sin(a) * radius, -Math.cos(a) * radius]; };
  // LED strips along the top and bottom edges, slightly in front of the panel.
  const ledGeo = new THREE.BufferGeometry();
  const ledPos = new Float32Array(SEGMENTS * 2 * 6);
  ledGeo.setAttribute("position", new THREE.BufferAttribute(ledPos, 3));
  let width = 0, aspect = BANNER_WIDE, tier = null, focus = null;
  const shape = (w) => {
    width = w;
    const h = w / aspect;
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const col = i % (SEGMENTS + 1), row = Math.floor(i / (SEGMENTS + 1));
      const [bx, bz] = bend(-w / 2 + (w * col) / SEGMENTS);
      pos.setXYZ(i, bx, row === 0 ? h / 2 : -h / 2, bz);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    let k = 0;
    for (const edge of [-h / 2 - 0.06, h / 2 + 0.06]) {
      for (let s = 0; s < SEGMENTS; s++) {
        const [ax, az] = bend(-w / 2 + (w * s) / SEGMENTS);
        const [bx, bz] = bend(-w / 2 + (w * (s + 1)) / SEGMENTS);
        ledPos.set([ax * 0.995, edge, az * 0.995, bx * 0.995, edge, bz * 0.995], k);
        k += 6;
      }
    }
    ledGeo.attributes.position.needsUpdate = true;
    ledGeo.computeBoundingSphere();
  };
  shape(maxWidth);

  // Unlit and outside the tone mapping, so the brand blue and the white logos print true.
  const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(center.x, y, center.z);
  mesh.renderOrder = 7;
  scene.add(mesh);
  if (ledMaterial) {
    const led = new THREE.LineSegments(ledGeo, ledMaterial);
    led.position.copy(mesh.position);
    scene.add(led);
  }

  return {
    ready,
    // Fit the banner to the lens: as wide as the horizontal field of view (radians) shows
    // from `dist` metres away (the camera's distance to it) with a margin, never wider than
    // the real banner, never smaller than legible; and on a portrait screen the tall
    // layout, so it isn't a thin strip.
    fit(hfov, portrait, dist = radius) {
      const want = portrait ? BANNER_TALL : BANNER_WIDE;
      const w = THREE.MathUtils.clamp(hfov * 0.9 * dist, MIN_WIDTH, maxWidth);
      if (want === aspect && Math.abs(w - width) < 0.05) return;
      if (want !== aspect) { aspect = want; draw(tier, focus, aspect); }
      shape(w);
    },
    // Show the logos of one sponsorship tier (null = all sponsors).
    setTier(key) {
      if (key === tier) return;
      tier = key; focus = null;
      draw(tier, focus, aspect);
    },
    // Spotlight one sponsor (index into `sponsors`) or none (null).
    focus(index) {
      if (index === focus) return;
      focus = index;
      draw(tier, focus, aspect);
    },
    dispose() { tex.dispose(); geo.dispose(); ledGeo.dispose(); mat.dispose(); },
  };
}

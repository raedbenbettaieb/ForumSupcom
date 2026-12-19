// The sponsors' stands in the glass hall: one small tent per company, as at the real
// forum. They line three sides of the hall, every tent facing the middle: the top tiers
// under the banner on the back wall, the next tiers along the east and west walls. Tents
// wear their tier's colour (canopy, back wall, light pool) and carry the company's logo
// and name on a sign over the counter.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { standPlate } from "./textures";

const TENT_W = 1.2, TENT_D = 1.1, POST_H = 2.15, PITCH = 1.5;
const PLATE_Y = 1.68;
const UP = new THREE.Vector3(0, 1, 0);

// Which wall each sponsor stands at. The top tier, when it is one or two companies, has
// the middle of the back wall under the banner, on a podium; when the second tier is a
// pair, it flanks them there (one each side). The other tiers follow in rank order along
// the east wall then the west wall: a tier goes to the first wall with room for all of it
// (two tiers can share a wall), or to the one with most room when none has.
function assignRows(sponsors, tiers, rows) {
  const row = new Array(sponsors.length).fill(0);
  const used = rows.map(() => 0);
  const order = [...tiers.map((t) => t.key), null];
  let rank = 0;
  for (const key of order) {
    const members = sponsors.map((s, i) => i).filter((i) => (sponsors[i].tier ?? null) === key);
    if (!members.length) continue;
    let r;
    if (rank === 0 && members.length <= 2) { r = 0; rows[0].premium = key; rows[0].cap = members.length; }
    else if (rank === 1 && rows[0].premium && members.length === 2) { r = 0; rows[0].cap += 2; rows[0].flank = key; }
    else {
      const open = rows.map((rw, k) => (k === 0 && rows[0].premium ? -1 : rw.cap - used[k]));
      r = open.findIndex((free) => free >= members.length);
      if (r < 0) r = open.reduce((best, free, k, all) => (free > all[best] ? k : best), 0);
    }
    rank++;
    members.forEach((i) => (row[i] = r));
    used[r] += members.length;
  }
  return row;
}

// `hall`: { backZ, halfW, doorZ, wingDoorZ } of the glass hall (wingDoorZ: where the openings to the
// wings start along the side walls; the stands stay behind that line); `bannerTop`/`bannerZ`: the banner.
export function createStands({ scene, sponsors, tiers, hall, floorY = 0.05, clipping, bannerTop, bannerZ }) {
  const group = new THREE.Group();
  group.position.y = floorY;
  scene.add(group);
  // Side walls: tent centres between the back corner and the wing doors.
  const sideX = hall.halfW - 0.6 - TENT_D / 2;
  const sideNear = hall.wingDoorZ - 0.2 - TENT_W / 2, sideFar = hall.backZ + 0.8 + TENT_W / 2;
  const sideZ = (sideNear + sideFar) / 2, sideLen = sideNear - sideFar + PITCH;
  const rows = [
    { origin: new THREE.Vector3(0, 0, hall.backZ + 0.9 + TENT_D / 2), facing: new THREE.Vector3(0, 0, 1), cap: 5, maxLen: 8.5, banner: true, dMax: hall.doorZ - 0.4 - (hall.backZ + 0.9 + TENT_D / 2) },
    { origin: new THREE.Vector3(sideX, 0, sideZ), facing: new THREE.Vector3(-1, 0, 0), cap: 6, maxLen: sideLen, dMax: 13 },
    { origin: new THREE.Vector3(-sideX, 0, sideZ), facing: new THREE.Vector3(1, 0, 0), cap: 6, maxLen: sideLen, dMax: 13 },
  ];
  rows.forEach((r) => { r.along = UP.clone().cross(r.facing); r.rotY = Math.atan2(r.facing.x, r.facing.z); r.members = []; });
  const rowOf = assignRows(sponsors, tiers, rows);
  rowOf.forEach((r, i) => rows[r].members.push(i));
  const tierOf = (s) => tiers.find((t) => t.key === s.tier) ?? null;

  // Shared geometry: one tent, facing +z, built once and reused by every stand.
  const parts = [];
  const cone = new THREE.ConeGeometry(((TENT_W + 0.2) / 2) / Math.SQRT1_2, 0.62, 4);
  cone.rotateY(Math.PI / 4); cone.translate(0, POST_H + 0.12 + 0.31, 0);
  parts.push(cone);
  const valance = new THREE.BoxGeometry(TENT_W + 0.2, 0.22, TENT_D + 0.2);
  valance.translate(0, POST_H + 0.01, 0);
  parts.push(valance);
  const back = new THREE.BoxGeometry(TENT_W, POST_H - 0.3, 0.04);
  back.translate(0, (POST_H - 0.3) / 2 + 0.15, -TENT_D / 2 + 0.02);
  parts.push(back);
  const tierGeo = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  const counterGeo = new THREE.BoxGeometry(0.95, 0.85, 0.42);
  counterGeo.translate(0, 0.425, TENT_D / 2 - 0.3);
  const plateGeo = new THREE.PlaneGeometry(1.0, 0.585);
  const poolGeo = new THREE.CircleGeometry(1.05, 40);
  poolGeo.rotateX(-Math.PI / 2);
  const beamGeo = new THREE.ConeGeometry(1.15, 3.6, 32, 1, true);
  const postGeo = new THREE.CylinderGeometry(0.03, 0.03, POST_H, 8);
  const podiumGeo = new THREE.CylinderGeometry(1.75, 1.9, 0.16, 48);

  const counterMat = new THREE.MeshStandardMaterial({ color: 0xe8eef6, roughness: 0.5, metalness: 0.1, clippingPlanes: clipping });
  const postMat = new THREE.MeshStandardMaterial({ color: 0xcfd8e3, roughness: 0.35, metalness: 0.6, clippingPlanes: clipping });
  const posts = new THREE.InstancedMesh(postGeo, postMat, sponsors.length * 4);
  group.add(posts);

  const stands = sponsors.map(() => null);
  const GAP = 0.5; // between two tiers sharing a wall
  const PREMIUM_SCALE = 1.35, PREMIUM_LIFT = 0.16;
  rows.forEach((row) => {
    const n = row.members.length;
    if (!n) return;
    let offsets;
    if (row.premium) {
      // Back wall: the top tier in the middle, the flanking pair one each side of it,
      // in their data order (first = left).
      const top = row.members.filter((i) => sponsors[i].tier === row.premium);
      const sides = row.members.filter((i) => sponsors[i].tier !== row.premium);
      const topPitch = TENT_W * PREMIUM_SCALE + 0.5;
      const topOffsets = top.map((_, k) => (k - (top.length - 1) / 2) * topPitch);
      const edge = (top.length * topPitch) / 2 + TENT_W / 2 + 0.9; // clearance to the side stands
      const sideOffsets = sides.map((_, k) => (k === 0 ? -edge : edge));
      row.members = [...sides.slice(0, 1), ...top, ...sides.slice(1)];
      offsets = [...sideOffsets.slice(0, 1), ...topOffsets, ...sideOffsets.slice(1)];
    } else {
      const groups = new Set(row.members.map((i) => sponsors[i].tier ?? null)).size;
      const pitch = Math.min(PITCH, (row.maxLen - GAP * (groups - 1)) / n);
      // Offsets along the wall: tiers in order, a gap where the tier changes, centred.
      offsets = [];
      row.members.forEach((i, k) => {
        const prev = k ? sponsors[row.members[k - 1]].tier ?? null : undefined;
        offsets.push(k === 0 ? 0 : offsets[k - 1] + pitch + ((sponsors[i].tier ?? null) !== prev ? GAP : 0));
      });
      const span = offsets[n - 1];
      offsets = offsets.map((o) => o - span / 2);
    }
    row.members.forEach((i, k) => {
      const s = sponsors[i];
      const tier = tierOf(s);
      const color = new THREE.Color(tier?.color ?? 0x8fd0ff);
      const offset = offsets[k];
      const premium = row.premium && s.tier === row.premium;
      const scale = premium ? PREMIUM_SCALE : 1, lift = premium ? PREMIUM_LIFT : 0;
      const tent = new THREE.Group();
      tent.position.copy(row.origin).addScaledVector(row.along, offset).setY(lift);
      tent.rotation.y = row.rotY;
      tent.scale.setScalar(scale);
      if (premium) {
        const podium = new THREE.Mesh(podiumGeo, counterMat);
        podium.position.copy(tent.position).setY(lift / 2);
        group.add(podium);
      }
      const tierMat = new THREE.MeshStandardMaterial({
        color: color.clone().multiplyScalar(0.55), emissive: color, emissiveIntensity: 0.3, roughness: 0.6, clippingPlanes: clipping,
      });
      const { tex, ready } = standPlate(s);
      const plateMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, fog: false, clippingPlanes: clipping });
      const plate = new THREE.Mesh(plateGeo, plateMat);
      plate.position.set(0, PLATE_Y, TENT_D / 2 + 0.03);
      plate.renderOrder = 7;
      const poolMat = new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
      });
      const pool = new THREE.Mesh(poolGeo, poolMat);
      pool.position.y = 0.012;
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xbfe0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = POST_H + 0.6 + 1.8;
      beam.renderOrder = 8;
      tent.add(new THREE.Mesh(tierGeo, tierMat), new THREE.Mesh(counterGeo, counterMat), plate, pool, beam);
      group.add(tent);
      tent.updateMatrix();
      // Posts at the four corners, in the shared instanced mesh.
      const m = new THREE.Matrix4(), local = new THREE.Matrix4();
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], c) => {
        local.makeTranslation(sx * (TENT_W / 2 - 0.04), POST_H / 2, sz * (TENT_D / 2 - 0.04));
        m.copy(tent.matrix).multiply(local);
        posts.setMatrixAt(i * 4 + c, m);
      });
      stands[i] = { row, offset, scale, tier: s.tier ?? null, position: tent.position.clone(), tierMat, plateMat, poolMat, beamMat, lit: 0.6, want: 0.6, focused: 0, ready, tex };
    });
  });
  posts.instanceMatrix.needsUpdate = true;

  let tierKey = null, focus = null;
  const wanted = () => stands.forEach((st, i) => {
    st.want = focus === i ? 1 : focus !== null ? 0.25 : tierKey === null || st.tier === tierKey ? 0.78 : 0.18;
  });
  wanted();

  return {
    ready: Promise.all(stands.map((s) => s.ready)),
    // Where the camera stands to see one tier's stands (null = the back wall): facing
    // their wall, as close as the row's width allows on this lens, and for the back wall
    // far enough back to keep the banner above them in view; never further than the wall
    // behind the camera allows.
    frame(key, vfov, aspect) {
      const members = stands.filter((s) => s.tier === key);
      const list = members.length ? members : rows[0].members.map((i) => stands[i]);
      const row = list[0].row;
      const offsets = list.map((s) => s.offset);
      const oMin = Math.min(...offsets), oMax = Math.max(...offsets);
      const mid = row.origin.clone().addScaledVector(row.along, (oMin + oMax) / 2);
      const halfChord = (oMax - oMin) / 2 + (TENT_W / 2) * list[0].scale + 0.45;
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
      // The section title sits over the top of the screen and the logo chips over the
      // bottom, so the stands (and the banner) must fit the middle band of the view.
      const bandV = (vfov / 2) * 0.55, bandH = (hfov / 2) * 0.85;
      const top = row.banner ? bannerTop : floorY + (POST_H + 0.75) * list[0].scale, bottom = floorY + 0.2;
      const topDist = (d) => d + (row.banner ? mid.z - bannerZ : 0);
      const at = (d) => {
        const y = floorY + 1.9 + 0.1 * d;
        const aTop = Math.atan2(top - y, topDist(d)), aBottom = Math.atan2(bottom - y, d);
        // Aim a touch lower on the back wall, so the title over the view clears the banner.
        const pitch = (aTop + aBottom) / 2 - (row.banner ? 0.03 : 0);
        const pos = mid.clone().addScaledVector(row.facing, d).setY(y);
        const target = mid.clone().setY(y + Math.tan(pitch) * d);
        return { pos, target, fitsV: (aTop - aBottom) / 2 <= bandV, fitsH: Math.atan(halfChord / d) <= bandH };
      };
      for (let d = 3.2; d <= row.dMax; d += 0.25) {
        const f = at(d);
        if (f.fitsV && f.fitsH) return { pos: f.pos, target: f.target };
      }
      const f = at(row.dMax);
      return { pos: f.pos, target: f.target };
    },
    // The sign of one stand (what the camera turns to when a sponsor is chosen).
    plateAt(index) {
      const st = stands[index];
      return st.position.clone().addScaledVector(st.row.facing, (TENT_D / 2) * st.scale).setY(floorY + st.position.y + PLATE_Y * st.scale);
    },
    setTier(key) { if (key !== tierKey) { tierKey = key; wanted(); } },
    focus(index) { if (index !== focus) { focus = index; wanted(); } },
    update(dt) {
      const k = Math.min(1, dt * 2.5);
      stands.forEach((st, i) => {
        st.lit += (st.want - st.lit) * k;
        st.focused += ((focus === i ? 1 : 0) - st.focused) * k;
        st.tierMat.emissiveIntensity = 0.12 + 0.55 * st.lit;
        st.poolMat.opacity = 0.03 + 0.3 * st.lit + 0.3 * st.focused;
        st.beamMat.opacity = 0.16 * st.focused;
        st.plateMat.color.setScalar(0.4 + 0.6 * st.lit);
      });
    },
    dispose() {
      [tierGeo, counterGeo, plateGeo, poolGeo, beamGeo, postGeo, podiumGeo].forEach((g) => g.dispose());
      [counterMat, postMat].forEach((m) => m.dispose());
      stands.forEach((st) => { st.tex.dispose(); [st.tierMat, st.plateMat, st.poolMat, st.beamMat].forEach((m) => m.dispose()); });
      scene.remove(group);
    },
  };
}

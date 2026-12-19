// Holographic 3D model of the SUP'COM campus, rendered with plain three.js.
// It is the 3D world of the whole forum site (see CampusBackground.jsx): every section
// has its own camera view, and some sections walk into the building.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { logoTexture } from "./textures";
import { createHallBanner } from "./hallBanner";
import { createStands } from "./stands";
import { createGlassEnvironment, createGlassMaterial } from "./glass";
import { buildCampus, buildGrounds } from "./building";
import { getTeaserVideo } from "./teaserVideo";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createCampusScene(canvas, { logoUrl, forumName, slogan, sponsors, sponsorTiers, teaserSrc, onArrive, onLogoClick }) {
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const coarsePointer = matchMedia("(pointer: coarse)").matches;
  const size = () => ({ w: canvas.clientWidth || innerWidth, h: canvas.clientHeight || innerHeight });

  // ---------- Renderer, scene, camera ----------
  // Quality tiers, stepped down automatically when frames run slow. Every device starts
  // sharp (phones are 2-3x density screens, so 1x looks blurry); slow devices give up the
  // floor reflection before resolution, and never go below 1x.
  const DPR = Math.min(devicePixelRatio || 1, 2);
  const TIERS = [
    { pixelRatio: DPR, mirror: 0.35 },
    { pixelRatio: Math.min(DPR, 1.5), mirror: 0.3 },
    { pixelRatio: Math.min(DPR, 1.5), mirror: 0 },
    { pixelRatio: 1, mirror: 0 },
  ];
  let tier = 0;

  // No MSAA: the scene renders into the composer's target (which ignores it) and bloom softens edges.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(TIERS[tier].pixelRatio);
  renderer.setSize(size().w, size().h, false);
  renderer.localClippingEnabled = true;

  const scene = new THREE.Scene();
  // Fog and the sky's horizon share one colour so the floor melts into the sky.
  const HORIZON = 0x16468f, HORIZON_GLOW = 0x5596ff;
  scene.fog = new THREE.FogExp2(HORIZON, 0.009);

  // Near plane at 0.3 m (the camera never gets closer): 3x the depth precision of 0.1,
  // which keeps distant surfaces from flickering.
  const camera = new THREE.PerspectiveCamera(38, size().w / size().h, 0.3, 1500);
  camera.position.set(0, 3, 130);

  // Drag to look around on desktop. Zoom stays off because the wheel moves between forum sections.
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 10, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enableZoom = false;
  controls.enablePan = false;
  // Drag-to-look is wanted on the home view with a mouse; it is switched off while the
  // camera travels (a drag would otherwise stop the walk half-way, even inside a wall).
  let controlsWanted = !coarsePointer;
  controls.enabled = false;
  controls.minPolarAngle = 0.5;
  controls.maxPolarAngle = Math.PI / 2 + 0.15; // the façade view looks slightly upward

  // Night lighting: cool sky fill from above, dark ground bounce, and a moonlight key
  // that puts specular highlights on the glass.
  scene.add(new THREE.HemisphereLight(0x4f7fd6, 0x071228, 0.6));
  const key = new THREE.DirectionalLight(0xa9ccff, 0.9);
  key.position.set(-30, 45, 60);
  scene.add(key);
  const glassEnv = createGlassEnvironment(renderer);

  // Scan plane that "builds" the campus upward during the intro.
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), reduceMotion ? 1000 : 0);
  const clipping = [clip];

  // Seeded random so the lit windows are the same on every visit.
  let seed = 1998;
  const rand = () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // ---------- Materials ----------
  const lineMat = (color, opacity, clipped = true) => new THREE.LineBasicMaterial({
    color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false,
    clippingPlanes: clipped ? clipping : null,
  });
  // Brand accents: blue LED strips on the building, an LED ring on the roundabout kerb.
  const mats = {
    led: lineMat(0x8fd0ff, 0.95),
    envBright: lineMat(0x5fb0ff, 0.85, false),
  };
  const segs = { led: [], envBright: [] };
  const envFade = [mats.envBright]; // faded in during intro

  // ---------- The campus, modelled on the real SUP'COM (see building.js) ----------
  const campus = buildCampus({ scene, clipping, envMap: glassEnv.texture, rand, ledSegments: segs.led });
  const { AMPHI, zoneMats, rotZ, doorZ, hallBack, archLogo } = campus;

  // The SUP'COM logo on the arch is a link to registration: pointer cursor on hover,
  // a click (not a drag) opens the Register section.
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let logoHover = false, downAt = null;
  const hitsLogo = (e) => {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObject(archLogo, false).length > 0;
  };
  const onPointerMove = (e) => {
    const over = hitsLogo(e);
    if (over !== logoHover) { logoHover = over; canvas.style.cursor = over ? "pointer" : ""; }
  };
  const onPointerDown = (e) => { downAt = [e.clientX, e.clientY]; };
  const onPointerUp = (e) => {
    if (!downAt) return;
    const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
    downAt = null;
    if (moved < 6 && hitsLogo(e)) onLogoClick?.();
  };
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);

  // Top of the central block: the logo is projected from here.
  const roofTop = V(0, campus.signTop, rotZ);

  // Two sliding glass leaves: they open when the camera walks into the building.
  const doorGlass = createGlassMaterial({ envMap: glassEnv.texture, clippingPlanes: clipping, opacity: 0.3, tint: 0x5d8fb0 });
  const doorEdgeMat = new THREE.LineBasicMaterial({ color: 0xaab4bf });
  const doorLeaves = [-1, 1].map((side) => {
    const geo = new THREE.PlaneGeometry(1.56, 3.5);
    const leaf = new THREE.Group();
    leaf.add(new THREE.Mesh(geo, doorGlass), new THREE.LineSegments(new THREE.EdgesGeometry(geo), doorEdgeMat));
    leaf.position.set(side * 0.8, 1.78, doorZ + 0.12);
    leaf.userData.side = side;
    scene.add(leaf);
    return leaf;
  });
  let doorOpen = 0;

  // ---------- Ground ----------
  const mirrorSize = () => {
    const k = TIERS[tier].mirror * TIERS[tier].pixelRatio;
    return [Math.max(1, Math.round(size().w * k)), Math.max(1, Math.round(size().h * k))];
  };
  // Mirror under semi-transparent paving and roads: wet ground that reflects the building.
  const mirror = new Reflector(new THREE.PlaneGeometry(4000, 4000), {
    clipBias: 0.003,
    textureWidth: mirrorSize()[0],
    textureHeight: mirrorSize()[1],
    color: 0x3a4660,
  });
  mirror.rotation.x = -Math.PI / 2;
  let mirrorOn = TIERS[tier].mirror > 0; // allowed by the quality tier
  mirror.visible = mirrorOn;
  // The base ground layers are drawn first and record no depth: the paving and roads sit
  // only millimetres above them, and from far away (high views) the depth test can't tell
  // them apart, which made whole layers vanish on alternate frames.
  mirror.material.depthWrite = false;
  mirror.renderOrder = -10;
  scene.add(mirror);
  // Plain dark floor, seen when the reflection is switched off on slow devices.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshBasicMaterial({ color: 0x0a2457, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  floor.renderOrder = -11;
  scene.add(floor);
  // The reflection ignores fog, so this veil fades the floor into the horizon colour with distance.
  const floorFade = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: {
      color: { value: new THREE.Color(HORIZON) }, glow: { value: new THREE.Color(HORIZON_GLOW) },
      near: { value: 100 }, far: { value: 320 },
    },
    vertexShader: "varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    // Far away the floor takes on the horizon band's glow, so floor and sky meet without a line.
    fragmentShader: "uniform vec3 color, glow; uniform float near, far; varying vec3 vW; void main(){ float d = distance(vW, cameraPosition); vec3 c = color + glow * 0.16 * smoothstep(far, far * 4.0, d); gl_FragColor = vec4(c, smoothstep(near, far, d)); }",
  }));
  floorFade.rotation.x = -Math.PI / 2;
  floorFade.position.y = 0.012;
  floorFade.renderOrder = -3; // after paving and roads, before light pools
  scene.add(floorFade);

  // Roads, roundabout, palms, lamps, flags and the town around the campus.
  const grounds = buildGrounds({ scene, envMap: glassEnv.texture, rand, fadeMats: envFade, ledSegments: segs.envBright });
  const envTargets = envFade.map((m) => m.opacity);

  // ---------- Sponsor banner across the back of the hall ----------
  // Visitors see it from just inside the front door; the banner curves around that spot,
  // so it reads the same from edge to edge. Like the printed one, it shows every sponsor.
  const HALL_STAND = V(0, 2.6, 0.8);
  const BANNER_R = HALL_STAND.z - (hallBack + 0.5); // on the back wall
  const hallBanner = createHallBanner({
    scene, sponsors, tiers: sponsorTiers, logoUrl, title: forumName, slogan,
    center: HALL_STAND, radius: BANNER_R, width: 11.5, y: 5.4, ledMaterial: mats.led,
  });
  // The sponsors' stands: a tent per company along the walls of the hall, under the banner.
  const stands = createStands({
    scene, sponsors, tiers: sponsorTiers, clipping,
    hall: { backZ: hallBack, halfW: 9.6, doorZ, wingDoorZ: -3.4 }, bannerTop: 6.6, bannerZ: HALL_STAND.z - BANNER_R,
  });
  // A cool-white ceiling light so the stands read inside the dark hall.
  const hallLight = new THREE.PointLight(0xd6e6ff, 40, 24, 1.7);
  hallLight.position.set(0, 6.4, (doorZ + hallBack) / 2);
  scene.add(hallLight);
  // Horizontal field of view of the camera right now (the vertical one is what three.js keeps).
  const horizontalFov = () => 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);

  // Merge the LED lines into two draw calls.
  Object.keys(segs).forEach((cat) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(segs[cat], 3));
    scene.add(new THREE.LineSegments(g, mats[cat]));
  });

  // ---------- Forum logo, projected from the rotunda roof ----------
  // Overlay scene: drawn in its own pass after the bloom, so the glow cannot wash out true
  // colours (logo, sponsor plates). Being outside the main scene also keeps
  // these out of the floor reflection.
  const overlay = new THREE.Scene();
  const LOGO_SIZE = 16, logoY = roofTop.y + 1.6 + LOGO_SIZE / 2;
  const NO_REFLECT = 1;
  camera.layers.enable(NO_REFLECT);
  const { tex: logoTex, ready: logoReady } = logoTexture(logoUrl);
  const logoMat = new THREE.MeshBasicMaterial({
    map: logoTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(LOGO_SIZE, LOGO_SIZE), logoMat);
  logo.position.set(0, logoY, rotZ);
  overlay.add(logo);

  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x2f86ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
  });
  const beamH = logoY - LOGO_SIZE * 0.32 - roofTop.y;
  const beam = new THREE.Mesh(new THREE.ConeGeometry(LOGO_SIZE * 0.36, beamH, 40, 1, true), beamMat);
  beam.rotation.x = Math.PI; // apex on the roof, opening upward
  beam.position.set(0, roofTop.y + beamH / 2, rotZ);
  beam.layers.set(NO_REFLECT);
  scene.add(beam);

  // ---------- Amphitheatre screens ----------
  // East: gallery photos, two planes so they can crossfade. West: the teaser video.
  const screenGeo = new THREE.PlaneGeometry(AMPHI.w, AMPHI.h);
  const makeScreen = (side, inset) => {
    const m = new THREE.Mesh(screenGeo, new THREE.MeshBasicMaterial({
      color: 0xd2deee, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false,
    }));
    m.rotation.y = -side * (Math.PI / 2); // faces the seats, towards the middle of the campus
    m.position.set(side * (AMPHI.screenX - inset), AMPHI.screenY, 0);
    m.renderOrder = 7;
    scene.add(m);
    return m;
  };
  const screenA = makeScreen(1, 0.05), screenB = makeScreen(1, 0.08);
  const teaserScreen = makeScreen(-1, 0.05);
  let teaserOn = 0;
  const photoLoader = new THREE.TextureLoader();
  const photoCache = new Map();
  const PHOTO_CACHE_MAX = 4;
  let wantedPhoto = null, photoFade = 1, screenOn = 0;
  // Show the whole picture, centred on the screen (like CSS object-fit: contain): the
  // plane takes the picture's shape inside the screen area; the black bezel frames the rest.
  const containScale = (iw, ih) => {
    const ia = iw / ih, sa = AMPHI.w / AMPHI.h;
    return ia > sa ? [1, sa / ia] : [ia / sa, 1];
  };
  const setScreenMap = (mesh, map) => {
    mesh.material.map = map;
    mesh.material.needsUpdate = true;
    const img = map?.image;
    const w = img?.videoWidth || img?.width, h = img?.videoHeight || img?.height;
    if (w && h) { const [sx, sy] = containScale(w, h); mesh.scale.set(sx, sy, 1); }
  };
  function showPhoto(url) {
    wantedPhoto = url;
    const ready = (tex) => {
      if (wantedPhoto !== url || screenA.material.map === tex) return;
      setScreenMap(screenB, tex);
      photoFade = 0;
    };
    if (photoCache.has(url)) {
      const tex = photoCache.get(url);
      photoCache.delete(url); photoCache.set(url, tex); // most recently used last
      ready(tex);
      return;
    }
    photoLoader.load(url, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      // Seen face-on at one size: no mip chain (a third less memory per picture).
      tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
      photoCache.set(url, tex);
      // Keep the few latest pictures on the graphics card, free the older ones (a phone
      // would otherwise hold every photo of the slideshow at once).
      for (const [key, old] of photoCache) {
        if (photoCache.size <= PHOTO_CACHE_MAX) break;
        if (old === screenA.material.map || old === screenB.material.map || key === wantedPhoto) continue;
        photoCache.delete(key); old.dispose();
      }
      ready(tex);
    });
  }
  let videoTex = null;
  // The teaser (23 MB) is only fetched the first time someone opens the Teaser section.
  let teaserVideo = null, teaserAutoplay = false;
  function showVideo(on) {
    if (!teaserSrc) return;
    if (on) {
      teaserVideo ??= getTeaserVideo(teaserSrc);
      if (!videoTex) {
        videoTex = new THREE.VideoTexture(teaserVideo);
        videoTex.colorSpace = THREE.SRGBColorSpace;
        teaserVideo.addEventListener("loadedmetadata", () => setScreenMap(teaserScreen, videoTex), { once: true });
      }
      if (teaserScreen.material.map !== videoTex) setScreenMap(teaserScreen, videoTex);
      teaserAutoplay = true; // starts when the camera reaches the seats (see the loop)
    } else {
      teaserAutoplay = false;
      teaserVideo?.pause();
    }
  }

  // ---------- Atmosphere ----------
  // Sky: deep navy overhead, a glowing horizon band, a soft halo behind the campus, and stars.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      time: { value: 0 },
      top: { value: new THREE.Color(0x061c4e) },
      upper: { value: new THREE.Color(0x0d3279) },
      horizon: { value: new THREE.Color(HORIZON) },
      glow: { value: new THREE.Color(HORIZON_GLOW) },
    },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      uniform float time; uniform vec3 top, upper, horizon, glow; varying vec3 vP;
      float hash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main(){
        float h = vP.y;
        vec3 c = h <= 0.0 ? horizon : mix(horizon, upper, smoothstep(0.0, 0.18, h));
        c = mix(c, top, smoothstep(0.18, 0.75, h));
        // Thin bright band on the horizon line.
        c += glow * 0.16 * exp(-abs(h) * 45.0);
        // Halo behind the building (the campus faces +z, so behind is -z).
        float halo = max(dot(vP, normalize(vec3(0.0, 0.12, -1.0))), 0.0);
        c += glow * (0.1 * pow(halo, 18.0) + 0.035 * pow(halo, 4.0)) * smoothstep(0.0, 0.08, h);
        // Stars in the upper sky, gently twinkling.
        vec3 p = vP * 260.0; vec3 id = floor(p);
        float r = hash(id);
        float d = length(fract(p) - 0.5);
        float star = step(0.992, r) * smoothstep(0.22, 0.0, d) * smoothstep(0.06, 0.35, h);
        star *= 0.55 + 0.45 * sin(time * (1.0 + r * 3.0) + r * 40.0);
        c += vec3(0.75, 0.85, 1.0) * star;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  scene.add(sky);

  const PCOUNT = 700;
  const pPos = new Float32Array(PCOUNT * 3);
  for (let i = 0; i < PCOUNT; i++) {
    pPos[i * 3] = -90 + rand() * 180; pPos[i * 3 + 1] = rand() * 45; pPos[i * 3 + 2] = -70 + rand() * 100;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  scene.add(new THREE.Points(pGeo, new THREE.PointsMaterial({
    color: 0x4f9dff, size: 0.16, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false,
  })));

  // Scan sheet shown while the campus builds up.
  const scan = new THREE.Group();
  {
    const w = 34, d = 15;
    const loop = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints([V(-w, 0, -d), V(w, 0, -d), V(w, 0, d), V(-w, 0, d)]),
      lineMat(0xbfe2ff, 1, false),
    );
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w * 2, d * 2), new THREE.MeshBasicMaterial({
      color: 0x2f86ff, transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    sheet.rotation.x = -Math.PI / 2;
    scan.add(loop, sheet);
    scan.visible = !reduceMotion;
    scene.add(scan);
  }

  // ---------- Post-processing ----------
  // Multisampling where the screen isn't already dense (below 1.75x), so thin bright lines
  // (LED strips, lamp poles) don't shimmer when the view moves.
  const msaa = renderer.capabilities.isWebGL2 && DPR < 1.75 ? 4 : 0;
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: msaa }));
  composer.setPixelRatio(TIERS[tier].pixelRatio);
  composer.setSize(size().w, size().h);
  composer.addPass(new RenderPass(scene, camera));
  // Glow is soft by nature, so it is computed at half resolution.
  const bloomSize = () => [size().w * TIERS[tier].pixelRatio * 0.5, size().h * TIERS[tier].pixelRatio * 0.5];
  const bloom = new UnrealBloomPass(new THREE.Vector2(...bloomSize()), 0.7, 0.45, 0.62);
  composer.addPass(bloom);
  const overlayPass = new RenderPass(overlay, camera);
  overlayPass.clear = false;
  composer.addPass(overlayPass);
  bloom.setSize(...bloomSize()); // addPass resets passes to full resolution
  composer.addPass(new OutputPass());

  // ---------- Camera views ----------
  // `place` says where the camera stands: outside, in the glass hall (sponsor banner), in
  // the east wing (amphitheatre) or in the west wing (speaker hall). `zone` lights up that
  // part of the building.
  const FACADE = { pos: V(0, 6, 84), target: V(0, 11, 0) };
  // Standing behind the back row, aimed at the screen centre: the picture sits in the
  // middle of the view, clear of the section title above and the controls below.
  const AMPHI_VIEW = { pos: V(10.4, 6.4, 0), target: V(AMPHI.screenX, AMPHI.screenY, 0), place: "east" };
  const WEST_AMPHI_VIEW = { pos: V(-10.4, 6.4, 0), target: V(-AMPHI.screenX, AMPHI.screenY, 0), place: "west" };
  const VIEWS = {
    home: FACADE,
    about: { pos: V(-46, 18, 64), target: V(-4, 9, 0), zone: "rotunda" },
    gallery: AMPHI_VIEW,
    teaser: WEST_AMPHI_VIEW,
    speakers: { pos: V(-50, 14, 38), target: V(-16, 8, 0), zone: "west" },
    workshops: { pos: V(50, 14, 38), target: V(16, 8, 0), zone: "east" },
    program: { pos: V(-30, 26, 70), target: V(0, 6, 0), zone: "hall" },
    venue: { pos: V(0, 95, 82), target: V(0, 0, 6) },
    register: { pos: V(0, 4.5, 34), target: V(0, 5, 2), zone: "hall" },
  };
  // Narrow screens: widen the lens and pull back a little. Phones show the heart of the
  // campus (hall, arch, logo) up close rather than the whole site tiny in the distance,
  // so the pull-back is capped; the fog thins by the same factor.
  let sectionKey = "home", place = "out", tween = null, lookTween = null;
  // The sponsors' view depends on the tier being visited: the camera stands in front of
  // that tier's stands in the hall. `sponsorView` is the one it stands at (or walks to).
  let currentTier = null, sponsorView = null;
  const BASE_FOV = 38, PORTRAIT_FOV = 52, ROOM_PORTRAIT_FOV = 72, HALL_FOV = 56, FOG = 0.009;
  const fit = () => {
    const { w, h } = size(); const a = w / h;
    if (a >= 1.35) return 1;
    const lens = Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2)) / Math.tan(THREE.MathUtils.degToRad(PORTRAIT_FOV / 2));
    return Math.min(a < 1 ? 1.15 : 1.6, (1.35 / a) * lens);
  };
  // Lens wanted right now: wider inside the amphitheatres on a portrait screen, so the
  // whole screen fits without moving the camera through the back wall.
  const isPortrait = () => size().w / size().h < 1;
  const roomFov = () => (isPortrait() ? ROOM_PORTRAIT_FOV : place === "hall" ? HALL_FOV : BASE_FOV);
  const wantedFov = () => (place !== "out" && !tween ? roomFov() : isPortrait() ? PORTRAIT_FOV : BASE_FOV);
  // The camera's spot in front of the current tier's stands, for the lens the hall gets.
  const sponsorFrame = () => {
    const lens = isPortrait() ? ROOM_PORTRAIT_FOV : HALL_FOV;
    const f = stands.frame(currentTier, THREE.MathUtils.degToRad(lens), size().w / size().h);
    return { pos: f.pos, target: f.target, place: "hall" };
  };
  const viewOf = (key) => (key === "sponsors" ? (sponsorView = sponsorFrame()) : VIEWS[key]);
  // Seen from far away (narrow screens), the lines pack together and the glow piles up.
  let baseBloom = 0.7;
  const applyLens = () => {
    const { w, h } = size();
    camera.fov = wantedFov();
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    scene.fog.density = FOG / fit();
    floorFade.material.uniforms.near.value = 100 * fit();
    floorFade.material.uniforms.far.value = 320 * fit();
    baseBloom = fit() > 1.5 ? 0.5 : 0.7;
  };
  applyLens();
  const fitted = (v) => {
    if (v.noFit || v.place) return v.pos.clone(); // inside a room: never pull back through a wall
    const k = fit();
    const p = v.target.clone().add(v.pos.clone().sub(v.target).multiplyScalar(k));
    p.y = Math.max(p.y, Math.min(v.pos.y, 4)); // pulling back must never sink below the floor
    // Outside, rise a little as well, so the horizon (and its glow) stays above the
    // building's base instead of cutting across it.
    if (!v.place) p.y = Math.max(p.y, v.pos.y + (k - 1) * 8);
    return p;
  };

  // Walking routes through the front door and the hall into either wing.
  const WAY = {
    porch: V(0, 3.2, 15), door: V(0, 3, 4.5), hall: V(0, 3, -2),
    // Through the middle of the openings between the hall and each wing.
    eastHall: V(6.2, 3.2, -0.6), east: V(9.5, 3.4, -0.35),
    westHall: V(-6.2, 3.2, -0.6), west: V(-9.5, 3.4, -0.35),
  };
  // Which part of the building a point is in (for a walk interrupted by a new choice).
  const placeAt = (p) => {
    if (Math.abs(p.x) < 9.6 && p.z > hallBack && p.z < doorZ && p.y < 7.3) return "hall";
    for (const [side, name] of [[1, "east"], [-1, "west"]]) {
      if (Math.hypot(p.x - side * 19.5, p.z) < 10.5 && p.y < 13) return name;
    }
    return "out";
  };
  const ROUTES = {
    "out>east": ["porch", "door", "hall", "eastHall", "east"],
    "out>west": ["porch", "door", "hall", "westHall", "west"],
    "east>out": ["east", "eastHall", "hall", "door", "porch"],
    "west>out": ["west", "westHall", "hall", "door", "porch"],
    "east>west": ["east", "eastHall", "westHall", "west"],
    "west>east": ["west", "westHall", "eastHall", "east"],
    // The sponsors' spot is just inside the door: in through it, or across from a wing.
    "out>hall": ["porch", "door"],
    "hall>out": ["door", "porch"],
    "hall>east": ["eastHall", "east"],
    "hall>west": ["westHall", "west"],
    "east>hall": ["east", "eastHall"],
    "west>hall": ["west", "westHall"],
  };

  // Go to a view: walk the route through the building when the destination is in another
  // part of it, walk straight when it is in the same room, fly like a drone outside. A
  // destination the camera already stands at only turns the view and counts as arrived.
  function travel(view) {
    const dest = fitted(view);
    const nextPlace = view.place || "out";
    // A click in the middle of a walk starts the new route from wherever the camera
    // really is, not from where the interrupted walk was heading.
    const from = tween ? placeAt(camera.position) : place;
    const route = ROUTES[`${from}>${nextPlace}`];
    place = nextPlace;
    let started;
    if (route) started = flyPath([camera.position.clone(), ...route.map((k) => WAY[k]), dest], view.target, route.includes("door"));
    else if (from === "hall" && nextPlace === "hall") started = flyPan(dest, view.target);
    else if (from !== "out" || nextPlace !== "out") started = flyPath([camera.position.clone(), dest], view.target, false);
    else { flyDrone(dest, view.target, 2.2); started = true; }
    if (!started) { controls.target.copy(view.target); onArrive?.(sectionKey); }
  }

  const clock = new THREE.Clock(false);
  const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  // Follow a spline through several points, looking ahead along the way.
  // Walk along a spline through several points. The view is steered by heading and pitch
  // (not by a moving aim point, which whips past the camera on a U-turn): it starts from
  // the current view, turns to face the way it walks, stays level, then turns to the
  // destination's view. Headings are precomputed, unwrapped and smoothed.
  const SAMPLES = 160;
  const headingOf = (d) => Math.atan2(d.x, d.z);
  const pitchOf = (d) => Math.atan2(d.y, Math.hypot(d.x, d.z));
  const unwrapNear = (a, ref) => a + Math.round((ref - a) / (Math.PI * 2)) * Math.PI * 2;
  const smoothstep = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function flyPath(points, finalTarget, door) {
    const pts = points.filter((p, i) => i === 0 || p.distanceTo(points[i - 1]) > 0.5);
    if (pts.length < 2) return false;
    const path = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const d0 = controls.target.clone().sub(camera.position);
    const d1 = finalTarget.clone().sub(pts[pts.length - 1]);
    // Heading of travel along the path, unwrapped into one continuous curve.
    const walk = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const h = headingOf(path.getTangentAt(i / SAMPLES));
      walk.push(i ? unwrapNear(h, walk[i - 1]) : h);
    }
    const yaw0 = unwrapNear(headingOf(d0), walk[0]);
    const yaw1 = unwrapNear(headingOf(d1), walk[SAMPLES]);
    const pitch0 = pitchOf(d0), pitch1 = pitchOf(d1), cruise = -0.04;
    let yaw = [], pitch = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const e = i / SAMPLES, leave = smoothstep(0, 0.3, e), arrive = smoothstep(0.65, 1, e);
      yaw.push(THREE.MathUtils.lerp(THREE.MathUtils.lerp(yaw0, walk[i], leave), yaw1, arrive));
      pitch.push(THREE.MathUtils.lerp(THREE.MathUtils.lerp(pitch0, cruise, leave), pitch1, arrive));
    }
    // Light smoothing so corners in the route don't snap the view.
    const smooth = (arr) => arr.map((_, i) => {
      let sum = 0, n = 0;
      for (let k = -6; k <= 6; k++) { const j = i + k; if (j >= 0 && j <= SAMPLES) { sum += arr[j]; n++; } }
      return i === 0 || i === SAMPLES ? arr[i] : sum / n;
    });
    yaw = smooth(yaw); pitch = smooth(pitch);
    const turn = Math.abs(yaw[SAMPLES] - yaw[0]) + Math.abs(walk[SAMPLES] - walk[0]);
    tween = {
      path, yaw, pitch, finalTarget: finalTarget.clone(),
      start: clock.elapsedTime,
      // Long enough to walk at an easy pace and turn without whipping.
      dur: reduceMotion ? 0.001 : THREE.MathUtils.clamp(Math.max(path.getLength() / 12, turn / 1.4), 2.4, 6),
      door,
    };
    lookTween = null;
    return true;
  }
  // Moving between spots in the same room (one tier's stands to the next): glide straight
  // there while the view slides from what it was looking at to the new view, so the
  // stands stay in sight the whole way instead of the camera turning to face its path.
  function flyPan(dest, finalTarget) {
    const start = camera.position.clone();
    if (start.distanceTo(dest) < 0.5 && controls.target.distanceTo(finalTarget) < 0.5) return false;
    // A slight bow towards the middle of the room keeps the glide clear of the stands.
    const mid = start.clone().lerp(dest, 0.5);
    mid.x *= 0.6; mid.z = THREE.MathUtils.lerp(mid.z, (doorZ + hallBack) / 2, 0.3); mid.y += 0.25;
    const path = new THREE.CatmullRomCurve3([start, mid, dest], false, "centripetal");
    const t0 = controls.target.clone(), t1 = finalTarget.clone();
    const yaw = [], pitch = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const e = i / SAMPLES;
      const pos = path.getPointAt(e);
      const d = t0.clone().lerp(t1, smoothstep(0, 1, e)).sub(pos);
      const h = headingOf(d);
      yaw.push(i ? unwrapNear(h, yaw[i - 1]) : h);
      pitch.push(pitchOf(d));
    }
    const turn = Math.abs(yaw[SAMPLES] - yaw[0]);
    tween = {
      path, yaw, pitch, finalTarget: t1, start: clock.elapsedTime,
      dur: reduceMotion ? 0.001 : THREE.MathUtils.clamp(Math.max(path.getLength() / 4, turn / 0.8), 2.2, 3.6),
    };
    lookTween = null;
    return true;
  }
  // Outside moves fly like a drone: a smooth curve around the building (never through it),
  // rising a little on the way, while the view turns gradually from where it was looking
  // to the destination's view.
  const CAMPUS_CENTER = V(0, 0, -2);
  function flyDrone(dest, finalTarget, minDur) {
    const start = camera.position.clone();
    const polar = (p) => ({ r: Math.hypot(p.x - CAMPUS_CENTER.x, p.z - CAMPUS_CENTER.z), a: Math.atan2(p.x - CAMPUS_CENTER.x, p.z - CAMPUS_CENTER.z), y: p.y });
    const p0 = polar(start), p1 = polar(dest);
    const a1 = unwrapNear(p1.a, p0.a);
    const span = start.distanceTo(dest);
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const e = i / 12, arc = Math.sin(Math.PI * e);
      const a = THREE.MathUtils.lerp(p0.a, a1, e);
      // Keep clear of the building while circling it.
      const r = Math.max(THREE.MathUtils.lerp(p0.r, p1.r, e), Math.abs(a1 - p0.a) > 0.4 ? 34 * arc : 0);
      const y = THREE.MathUtils.lerp(p0.y, p1.y, e) + arc * Math.min(9, span * 0.08);
      pts.push(V(CAMPUS_CENTER.x + Math.sin(a) * r, y, CAMPUS_CENTER.z + Math.cos(a) * r));
    }
    pts[0] = start; pts[12] = dest.clone();
    const path = new THREE.CatmullRomCurve3(pts, false, "centripetal");
    const d0 = controls.target.clone().sub(start), d1 = finalTarget.clone().sub(dest);
    const yaw0 = headingOf(d0), yaw1 = unwrapNear(headingOf(d1), yaw0);
    const pitch0 = pitchOf(d0), pitch1 = pitchOf(d1);
    const yaw = [], pitch = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const k = smoothstep(0, 1, i / SAMPLES);
      yaw.push(THREE.MathUtils.lerp(yaw0, yaw1, k));
      pitch.push(THREE.MathUtils.lerp(pitch0, pitch1, k));
    }
    const turn = Math.abs(yaw1 - yaw0);
    tween = {
      path, yaw, pitch, finalTarget: finalTarget.clone(), start: clock.elapsedTime,
      dur: reduceMotion ? 0.001 : THREE.MathUtils.clamp(Math.max(minDur, path.getLength() / 30, turn / 1.2), minDur, 5.5),
    };
  }
  const lookFromAngles = (pos, yawAngle, pitchAngle) => pos.clone().add(new THREE.Vector3(
    Math.sin(yawAngle) * Math.cos(pitchAngle), Math.sin(pitchAngle), Math.cos(yawAngle) * Math.cos(pitchAngle),
  ).multiplyScalar(10));
  // (Controls are disabled while the camera travels, so a drag can never cut a walk short.)

  // ---------- Loop ----------
  const INTRO = reduceMotion ? 0 : 3.6;
  let introDone = reduceMotion;
  let running = false, raf = 0;
  if (reduceMotion) { camera.position.copy(fitted(FACADE)); controls.target.copy(FACADE.target); }
  else flyDrone(fitted(FACADE), FACADE.target, 4.4);

  // Frame pacing: behind section content the dimmed campus renders at half rate.
  let frameCount = 0, slowTime = 0, sampled = 0, slowStreak = 0, dragging = false;
  controls.addEventListener("start", () => (dragging = true));
  controls.addEventListener("end", () => (dragging = false));
  let avgBeforeStep = null, qualityLocked = false;
  function adaptQuality(rawDt) {
    if (!introDone || tier === TIERS.length - 1) return;
    slowTime += rawDt; sampled++;
    if (sampled < 90) return;
    const avg = slowTime / sampled;
    slowTime = 0; sampled = 0;
    // A change of quality is visible, so it needs two slow windows in a row and a still camera.
    // A step that did not make frames noticeably shorter means the device is capped (a
    // phone saving power runs at 30 fps whatever is drawn): stop lowering the picture.
    if (avgBeforeStep !== null) {
      if (avg > avgBeforeStep * 0.9) qualityLocked = true;
      avgBeforeStep = null;
    }
    if (qualityLocked) return;
    slowStreak = avg > 1 / 45 ? slowStreak + 1 : 0;
    if (slowStreak >= 2 && !tween && !dragging) { slowStreak = 0; avgBeforeStep = avg; tier++; applyQuality(); }
  }

  function frame() {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const animated = sectionKey === "home" || sectionKey === "teaser";
    const fullRate = animated || tween || lookTween;
    if (!fullRate && (frameCount++ & 1)) return;
    const rawDt = clock.getDelta();
    if (fullRate) adaptQuality(rawDt);
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;

    if (!introDone) {
      const k = Math.min(1, t / INTRO), h = ease(k) * 26 - 1;
      clip.constant = h;
      scan.position.y = Math.max(0, h);
      scan.children.forEach((c) => (c.material.opacity = (c.isMesh ? 0.07 : 1) * (1 - Math.pow(k, 3))));
      const env = Math.min(1, t / 1.6);
      envFade.forEach((m, i) => (m.opacity = envTargets[i] * env));
      if (k === 1) { introDone = true; clip.constant = 1000; scan.visible = false; }
    }

    if (tween) {
      const k = Math.min(1, (t - tween.start) / tween.dur), e = ease(k);
      camera.position.copy(tween.path.getPointAt(e));
      const f = e * SAMPLES, i = Math.min(SAMPLES - 1, Math.floor(f)), r = f - i;
      controls.target.copy(lookFromAngles(camera.position,
        THREE.MathUtils.lerp(tween.yaw[i], tween.yaw[i + 1], r), THREE.MathUtils.lerp(tween.pitch[i], tween.pitch[i + 1], r)));
      if (k === 1) {
        // Hand the view back with the real target (the building), so dragging orbits
        // around SUP'COM rather than around a point just in front of the camera.
        controls.target.copy(tween.finalTarget);
        tween = null;
        onArrive?.(sectionKey);
      }
    } else if (lookTween) {
      // Turning on the spot (towards a chosen stand, or back to the row).
      const k = Math.min(1, (t - lookTween.start) / lookTween.dur);
      controls.target.lerpVectors(lookTween.from, lookTween.to, ease(k));
      if (k === 1) lookTween = null;
    }
    stands.update(dt);
    const moving = Boolean(tween);
    controls.enabled = controlsWanted && !moving;
    // The floor reflection renders the whole scene a second time. Inside the building an
    // opaque floor hides it, so it is skipped there (the plain dark ground stands in).
    mirror.visible = mirrorOn && (place === "out" || moving);
    // Ease the lens towards the one this view wants (wider inside rooms on phones).
    const fov = wantedFov();
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov += (fov - camera.fov) * Math.min(1, dt * 4);
      camera.updateProjectionMatrix();
    }
    const arriving = !tween || (t - tween.start) / tween.dur > 0.7;
    hallBanner.fit(horizontalFov(), isPortrait(), Math.hypot(camera.position.x, camera.position.z - (HALL_STAND.z - BANNER_R)));

    // Doors stay open while the camera is inside or walking through them.
    const doorWant = place !== "out" || tween?.door ? 1 : 0;
    doorOpen += (doorWant - doorOpen) * Math.min(1, dt * 3);
    doorLeaves.forEach((leaf) => (leaf.position.x = leaf.userData.side * (0.8 + 1.5 * doorOpen)));

    // Amphitheatre screen.
    const atGallery = place === "east" && arriving && sectionKey === "gallery";
    const atTeaser = place === "west" && arriving && sectionKey === "teaser";
    if (atTeaser && teaserAutoplay) { teaserAutoplay = false; teaserVideo?.play().catch(() => {}); }
    const atBanner = place === "hall" && arriving && sectionKey === "sponsors";
    const onScreen = atGallery || atTeaser || atBanner; // bright pictures: ease the glow
    screenOn += ((atGallery ? 1 : 0) - screenOn) * Math.min(1, dt * 2.5);
    teaserOn += ((atTeaser ? 1 : 0) - teaserOn) * Math.min(1, dt * 2.5);
    teaserScreen.material.opacity = teaserScreen.material.map ? teaserOn : 0;
    if (photoFade < 1) {
      photoFade = Math.min(1, photoFade + dt * 2.5);
      if (photoFade === 1) setScreenMap(screenA, screenB.material.map);
    }
    screenA.material.opacity = screenA.material.map ? screenOn : 0;
    screenB.material.opacity = photoFade < 1 ? photoFade * screenOn : 0;
    // Bright pictures would bloom into a haze, so the glow eases off on the screen.
    bloom.strength += ((onScreen ? 0.3 : baseBloom) - bloom.strength) * Math.min(1, dt * 3);

    // Lit windows: dim from inside a wing; the zone of the current section glows outside.
    const zoneLit = place === "out" && !moving ? VIEWS[sectionKey]?.zone : null;
    for (const [zone, mat] of Object.entries(zoneMats)) {
      const want = place !== "out" ? 0.5 : zone === zoneLit ? 2.4 : 1;
      mat.emissiveIntensity += (want - mat.emissiveIntensity) * Math.min(1, dt * 2.5);
    }

    // Drag-to-look only on the home view; elsewhere the camera simply faces its target
    // (OrbitControls would clamp level or upward views and nudge the camera).
    if (controls.enabled && !tween) {
      // The ground is the limit: the lowest allowed angle keeps the camera 1.5 m above it,
      // whatever its distance from the target.
      const dist = camera.position.distanceTo(controls.target);
      const lowest = Math.acos(THREE.MathUtils.clamp((1.5 - controls.target.y) / dist, -1, 1));
      controls.maxPolarAngle = Math.min(Math.PI / 2 + 0.15, lowest);
      controls.update();
    }
    else camera.lookAt(controls.target);

    // Logo materialises once the building is up, then floats.
    const show = introDone ? 1 : Math.max(0, (t - INTRO * 0.75) / (INTRO * 0.25));
    logoMat.opacity += (show - logoMat.opacity) * 0.08;
    beamMat.opacity = logoMat.opacity * 0.07;
    if (!reduceMotion) {
      logo.position.y = logoY + Math.sin(t * 0.9) * 0.35;
      logo.rotation.y = Math.sin(t * 0.35) * 0.22;
    }

    if (!reduceMotion) sky.material.uniforms.time.value = t;
    if (!reduceMotion) {
      for (let i = 1; i < pPos.length; i += 3) { pPos[i] += dt * 0.5; if (pPos[i] > 45) pPos[i] = 0; }
      pGeo.attributes.position.needsUpdate = true;
    }

    composer.render();
  }

  function start() {
    if (running) return;
    running = true;
    raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }

  function applyQuality() {
    const { w, h } = size();
    const q = TIERS[tier];
    renderer.setPixelRatio(q.pixelRatio);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(q.pixelRatio);
    composer.setSize(w, h);
    bloom.setSize(...bloomSize());
    mirrorOn = q.mirror > 0;
    mirror.visible = mirrorOn;
    if (mirrorOn) mirror.getRenderTarget().setSize(...mirrorSize());
  }

  function onResize() {
    const { w, h } = size();
    applyLens();
    // Keep the current view framed after a resize or rotation.
    if (!tween && (introDone || sectionKey !== "home")) {
      const view = viewOf(sectionKey);
      camera.position.copy(fitted(view));
      controls.target.copy(view.target);
    }
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.setSize(...bloomSize());
    if (mirrorOn) mirror.getRenderTarget().setSize(...mirrorSize());
  }
  addEventListener("resize", onResize);

  // Ready once the logo and the sponsor banner are drawn and the shaders compiled.
  const ready = Promise.all([logoReady, hallBanner.ready, stands.ready]).then(() => {
    renderer.compile(scene, camera);
    renderer.compile(overlay, camera);
  });

  return {
    ready,
    // Start the intro and the render loop (after the loading screen).
    begin() {
      if (running) return;
      clock.start();
      if (tween) tween.start = 0;
      start();
    },
    // Travel to the view of a forum section, walking through the building when needed.
    setSection(key) {
      if (key === sectionKey || !(VIEWS[key] || key === "sponsors")) return;
      const prevKey = sectionKey;
      sectionKey = key;
      onArrive?.(null); // travelling; reported again on arrival
      controlsWanted = key === "home" && !coarsePointer;
      if (key === "teaser") showVideo(true);
      else if (prevKey === "teaser") showVideo(false);
      travel(viewOf(key));
    },
    showPhoto,
    // Spotlight one sponsor (index into `sponsors`, or null): its stand lights up, its
    // logo on the banner too, and the camera turns to the stand (back to the row on null).
    focusSponsor(index) {
      hallBanner.focus(index);
      stands.focus(index);
      if (sectionKey !== "sponsors" || place !== "hall" || tween) return;
      const to = index === null ? sponsorView?.target : stands.plateAt(index);
      if (to) lookTween = { from: controls.target.clone(), to: to.clone(), start: clock.elapsedTime, dur: reduceMotion ? 0.001 : 0.8 };
    },
    // Visit one sponsorship tier (null = none): its stands light up and, on the sponsors
    // pages, the camera walks over to stand in front of them.
    setSponsorTier(key) {
      currentTier = key;
      stands.setTier(key);
      if (sectionKey !== "sponsors") return;
      const next = sponsorFrame();
      if (sponsorView && next.pos.distanceTo(sponsorView.pos) < 0.3 && next.target.distanceTo(sponsorView.target) < 0.3) return;
      sponsorView = next;
      onArrive?.(null);
      travel(next);
    },
    dispose() {
      stop();
      removeEventListener("resize", onResize);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      if (teaserVideo) teaserVideo.pause();
      videoTex?.dispose();
      controls.dispose();
      composer.dispose();
      campus.dispose();
      grounds.dispose();
      glassEnv.dispose();
      mirror.dispose();
      photoCache.forEach((tex) => tex.dispose());
      hallBanner.dispose();
      stands.dispose();
      [scene, overlay].forEach((root) => root.traverse((o) => {
        o.geometry?.dispose();
        const m = o.material;
        if (m) (Array.isArray(m) ? m : [m]).forEach((mm) => { mm.map?.dispose(); mm.dispose(); });
      }));
      renderer.dispose();
    },
  };
}

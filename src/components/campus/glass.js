// Realistic architectural glass for the campus: a tinted physical material that
// reflects a pre-rendered night environment, more strongly at grazing angles.
import * as THREE from "three";

// A small night scene (sky gradient, horizon glow, soft light panels) rendered once
// into a prefiltered environment map. The glass reflects it; nothing else sees it.
export function createGlassEnvironment(renderer) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `
      varying vec3 vP;
      void main(){
        float h = vP.y;
        vec3 sky = mix(vec3(0.03, 0.09, 0.26), vec3(0.005, 0.015, 0.05), smoothstep(0.0, 0.8, h));
        vec3 ground = vec3(0.01, 0.03, 0.09);
        vec3 c = h > 0.0 ? sky : ground;
        c += vec3(0.2, 0.45, 1.0) * 0.9 * exp(-abs(h) * 14.0); // horizon glow
        gl_FragColor = vec4(c, 1.0);
      }`,
  })));
  // Soft light panels: they give the glass long, believable highlights.
  const panel = (w, h, color, intensity, pos) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide,
    }));
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(30, 4, 0x9fd4ff, 2.2, [0, 18, 30]);   // high, in front: the sky light over the forecourt
  panel(6, 26, 0x5fa8ff, 1.4, [-32, 6, 10]);  // tall side panels
  panel(6, 26, 0x5fa8ff, 1.4, [32, 6, 10]);
  panel(40, 2, 0xffffff, 1.6, [0, 2, -36]);   // bright strip behind (city glow)

  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(env, 0.03);
  pmrem.dispose();
  env.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return target; // target.texture is the envMap
}

// Tinted glass. Body stays see-through; reflections and grazing angles turn opaque,
// like real windows (a Fresnel term raises alpha where the glass reflects most).
export function createGlassMaterial({ envMap, clippingPlanes, opacity = 0.22, tint = 0x2b6e8f }) {
  const mat = new THREE.MeshPhysicalMaterial({
    color: tint,
    metalness: 0.05,
    roughness: 0.04,
    envMap,
    envMapIntensity: 1.35,
    ior: 1.5,
    specularIntensity: 1,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    emissive: 0x06204f,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
    clippingPlanes,
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      float glassFresnel = pow(1.0 - saturate(abs(dot(normal, geometryViewDir))), 3.0);
      float glassShine = max(max(outgoingLight.r, outgoingLight.g), outgoingLight.b);
      diffuseColor.a = clamp(diffuseColor.a + glassFresnel * 0.55 + glassShine * 0.35, 0.0, 0.92);
      #include <opaque_fragment>
      `,
    );
  };
  return mat;
}

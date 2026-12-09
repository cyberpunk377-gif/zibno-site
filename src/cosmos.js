// The galaxy behind every page: a live WebGL spiral galaxy the camera flies through as you scroll.
// Pure enhancement: if WebGL is missing or fails, the painted .sky fallback stays and every page still works.
//
//   scene   ~110k stars in four arms with differential rotation, a bulge, a black hole with an accretion
//           disk, drifting nebula clouds and a far star sphere
//   camera  follows a spline through the galaxy keyed to scroll progress, with pointer parallax
//   post    bloom, gravitational lensing around the black hole and the pointer, a shockwave on click,
//           a hyperspace streak when you scroll fast (and on arrival), chromatic edges, grain, vignette
import * as THREE from 'three';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;
const small = Math.min(screen.width, screen.height) < 820;
const lite = coarse || small;
const home = !!document.querySelector('main.home');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function start() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: true });
  } catch { return; }
  if (!renderer.capabilities.isWebGL2) { renderer.dispose(); return; }
  const canvas = renderer.domElement;
  canvas.id = 'cosmos';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  renderer.autoClear = true;
  renderer.setClearColor(0x020108, 1);

  const DPR = Math.min(devicePixelRatio || 1, lite ? 1.25 : 1.6);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.02, 400);

  // deterministic random so the galaxy is the same on every page load
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  // ------------------------------------------------------------------ star shader (shared by galaxy + sky)
  const starMat = (spin, bright) => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPix: { value: 1 }, uSpin: { value: spin }, uBright: { value: bright } },
    vertexShader: /* glsl */ `
      attribute vec3 color; attribute float size; attribute float seed;
      uniform float uTime, uPix, uSpin;
      varying vec3 vColor;
      void main() {
        vec3 p = position;
        float r = length(p.xz);
        // inner stars lap faster than outer ones, so the arms slowly wind
        float a = uSpin * uTime / (0.5 + r * 0.85);
        float c = cos(a), s = sin(a);
        p.xz = mat2(c, s, -s, c) * p.xz;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float tw = 0.72 + 0.28 * sin(uTime * (1.2 + fract(seed * 7.0) * 2.5) + seed * 61.0);
        float px = size * uPix / max(0.05, -mv.z);
        // sub-pixel stars keep their light by getting dimmer instead of vanishing
        vColor = color * tw * clamp(px * px, 0.08, 1.0) * smoothstep(0.03, 0.5, -mv.z);
        gl_PointSize = clamp(px, 1.0, 90.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uBright; varying vec3 vColor;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0;
        float a = exp(-d * d * 5.0) + 0.35 * exp(-d * 14.0);
        if (a < 0.01) discard;
        gl_FragColor = vec4(vColor * a * uBright, 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  });

  // ------------------------------------------------------------------ the galaxy
  const R = 11, ARMS = 4;
  const N = lite ? 42000 : 115000;
  const DISK = lite ? 3500 : 9000;
  const total = N + DISK;
  const pos = new Float32Array(total * 3), col = new Float32Array(total * 3), size = new Float32Array(total), sd = new Float32Array(total);
  const C = {
    core: new THREE.Color('#ffdcae'), warm: new THREE.Color('#ff9f6b'), violet: new THREE.Color('#7b63ff'),
    blue: new THREE.Color('#4d8dff'), cyan: new THREE.Color('#62f0ff'), pink: new THREE.Color('#ff4fd2'), white: new THREE.Color('#e9f2ff'),
  };
  const tmp = new THREE.Color();
  for (let i = 0; i < N; i++) {
    let x, y, z, r;
    const bulge = rnd() < 0.16;
    if (bulge) {
      r = Math.abs(gauss()) * 1.35;
      const th = rnd() * Math.PI * 2, ph = Math.acos(2 * rnd() - 1);
      x = r * Math.sin(ph) * Math.cos(th); z = r * Math.sin(ph) * Math.sin(th); y = r * Math.cos(ph) * 0.55;
      tmp.copy(C.core).lerp(C.warm, clamp(r / 2.2, 0, 1) * 0.6);
      size[i] = 0.7 + rnd() * 0.9;
    } else {
      r = 0.6 + Math.pow(rnd(), 1.45) * R;
      const arm = i % ARMS;
      // stars cluster on the arm ridge; spread grows with radius
      const spread = Math.pow(rnd(), 2.6) * (0.35 + r * 0.16) * (rnd() < 0.5 ? -1 : 1);
      const ang = (arm / ARMS) * Math.PI * 2 + r * 0.42 + spread / Math.max(r, 1);
      const off = gauss() * 0.12 * (0.4 + r * 0.06);
      x = Math.cos(ang) * r + off; z = Math.sin(ang) * r + gauss() * 0.12 * (0.4 + r * 0.06);
      y = gauss() * 0.14 * (1.15 - r / R * 0.6);
      const t = clamp(r / R, 0, 1);
      tmp.copy(C.core).lerp(C.violet, clamp(t * 1.9, 0, 1)).lerp(C.cyan, clamp((t - 0.45) * 1.8, 0, 1));
      const ridge = Math.abs(spread) < 0.22;
      if (ridge && rnd() < 0.22) tmp.lerp(C.pink, 0.85);                 // star-forming knots on the arm ridge
      else if (rnd() < 0.18) tmp.lerp(C.blue, 0.6);
      size[i] = 0.6 + rnd() * 0.9;
      if (rnd() < 0.025) { tmp.copy(C.white); size[i] = 2.2 + rnd() * 2.4; } // bright young giants
    }
    pos.set([x, y, z], i * 3);
    col.set([tmp.r, tmp.g, tmp.b], i * 3);
    sd[i] = rnd();
  }
  // accretion disk around the black hole: thin, hot, fast
  for (let j = 0; j < DISK; j++) {
    const i = N + j;
    const r = 0.2 + Math.pow(rnd(), 1.6) * 0.75;
    const a = rnd() * Math.PI * 2;
    pos.set([Math.cos(a) * r, gauss() * 0.008, Math.sin(a) * r], i * 3);
    tmp.copy(C.white).lerp(C.warm, clamp((r - 0.2) / 0.6, 0, 1)).lerp(C.pink, clamp((r - 0.6) / 0.4, 0, 1) * 0.6);
    col.set([tmp.r * 1.6, tmp.g * 1.5, tmp.b * 1.4], i * 3);
    size[i] = 0.35 + rnd() * 0.5;
    sd[i] = rnd();
  }
  const gGeo = new THREE.BufferGeometry();
  gGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  gGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  gGeo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  gGeo.setAttribute('seed', new THREE.BufferAttribute(sd, 1));
  const galaxyMat = starMat(0.32, lite ? 1.15 : 0.95);
  const galaxy = new THREE.Points(gGeo, galaxyMat);
  galaxy.frustumCulled = false;
  const tilt = new THREE.Group();
  tilt.rotation.set(0.12, 0, -0.08);
  tilt.add(galaxy);
  scene.add(tilt);

  // the event horizon: a black sphere that hides the stars behind it
  const hole = new THREE.Mesh(new THREE.SphereGeometry(0.15, 32, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  hole.renderOrder = -1;
  tilt.add(hole);

  // warm core glow
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,236,200,1)'); gr.addColorStop(0.12, 'rgba(255,170,120,.55)');
    gr.addColorStop(0.4, 'rgba(160,90,255,.14)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  })();
  const coreGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.85 }));
  coreGlow.scale.setScalar(7.5);
  tilt.add(coreGlow);

  let skyMat;
  // ------------------------------------------------------------------ far star sphere
  {
    const M = lite ? 3500 : 8000;
    const p = new Float32Array(M * 3), c = new Float32Array(M * 3), s = new Float32Array(M), e = new Float32Array(M);
    for (let i = 0; i < M; i++) {
      const th = rnd() * Math.PI * 2, ph = Math.acos(2 * rnd() - 1), r = 90 + rnd() * 60;
      p.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph), r * Math.sin(ph) * Math.sin(th)], i * 3);
      tmp.copy(C.white).lerp(rnd() < 0.5 ? C.blue : C.warm, rnd() * 0.5);
      c.set([tmp.r, tmp.g, tmp.b], i * 3);
      s[i] = (rnd() < 0.04 ? 14 : 4) + rnd() * 6;
      e[i] = rnd();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(s, 1));
    geo.setAttribute('seed', new THREE.BufferAttribute(e, 1));
    skyMat = starMat(0, 0.9);
    const sky = new THREE.Points(geo, skyMat);
    sky.frustumCulled = false;
    scene.add(sky);
  }

  // ------------------------------------------------------------------ nebula clouds (camera-facing fbm billboards)
  const nebMat = (a, b, k) => new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uA: { value: new THREE.Color(a) }, uB: { value: new THREE.Color(b) }, uK: { value: k } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform float uTime, uK; uniform vec3 uA, uB; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n(p); p = p * 2.03 + 17.1; a *= 0.5; } return v; }
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float fall = smoothstep(1.0, 0.15, length(p));
        vec2 q = vUv * 3.0 + uK * 10.0;
        float w = fbm(q + vec2(fbm(q + uTime * 0.012), fbm(q - uTime * 0.01)) * 1.6);
        float d = pow(clamp(w * 1.25 - 0.3, 0.0, 1.0), 2.2) * fall;
        vec3 c = mix(uA, uB, smoothstep(0.35, 0.8, w));
        gl_FragColor = vec4(c * d * 0.55, 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  });
  const nebulae = [];
  const NEB = [
    ['#ff2fb3', '#6b3cff', [-14, 3, -18], 26], ['#18d7ff', '#3a2bff', [16, -2, -10], 24], ['#8a3cff', '#ff6a9b', [4, 6, 16], 22],
    ['#2cffd2', '#245bff', [-18, -4, 10], 20], ['#ff8a3c', '#ff2f8a', [0, -6, -26], 30], ['#5f7bff', '#d24bff', [20, 5, 18], 22],
  ].slice(0, lite ? 4 : 6);
  NEB.forEach(([a, b, p, s], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), nebMat(a, b, i * 0.37 + 0.1));
    m.position.set(...p);
    nebulae.push(m);
    scene.add(m);
  });

  // ------------------------------------------------------------------ post-processing
  const rtOpts = { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const rtScene = new THREE.WebGLRenderTarget(4, 4, { ...rtOpts, depthBuffer: true });
  const rtA = new THREE.WebGLRenderTarget(4, 4, rtOpts), rtB = new THREE.WebGLRenderTarget(4, 4, rtOpts);
  const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsGeo = new THREE.PlaneGeometry(2, 2);
  const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const pass = (fragmentShader, uniforms) => {
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat));
    return { mat, s };
  };
  const bright = pass(/* glsl */ `
    uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(t, vUv + px * vec2(-1.0,-1.0)).rgb + texture2D(t, vUv + px * vec2(1.0,-1.0)).rgb
             + texture2D(t, vUv + px * vec2(-1.0, 1.0)).rgb + texture2D(t, vUv + px * vec2(1.0, 1.0)).rgb;
      c *= 0.25;
      float l = max(c.r, max(c.g, c.b));
      gl_FragColor = vec4(c * smoothstep(0.18, 0.9, l), 1.0);
    }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  const blur = pass(/* glsl */ `
    uniform sampler2D t; uniform vec2 dir; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(t, vUv).rgb * 0.227;
      c += (texture2D(t, vUv + dir * 1.385).rgb + texture2D(t, vUv - dir * 1.385).rgb) * 0.316;
      c += (texture2D(t, vUv + dir * 3.231).rgb + texture2D(t, vUv - dir * 3.231).rgb) * 0.070;
      gl_FragColor = vec4(c, 1.0);
    }`, { t: { value: null }, dir: { value: new THREE.Vector2() } });
  const final = pass(/* glsl */ `
    uniform sampler2D tScene, tBloom; uniform float uAspect, uWarp, uTime, uFade;
    uniform vec3 uHole, uPtr; uniform vec4 uShock; varying vec2 vUv;
    // bend the uv toward a mass: deflection falls off as 1/r, with a hard dark core for the black hole
    vec2 lens(vec2 uv, vec3 L, out float dark) {
      vec2 d = uv - L.xy; d.x *= uAspect;
      float r = length(d) + 1e-4;
      vec2 off = d / r * (L.z / r) * 0.0016;
      off.x /= uAspect;
      dark = smoothstep(L.z * 0.0042 + 0.001, L.z * 0.0028, r);
      return uv - off;
    }
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 uv = vUv;
      float dk1, dk2;
      uv = lens(uv, uHole, dk1);
      uv = lens(uv, uPtr, dk2);
      // click shockwave: a ring that pushes the image outward as it expands
      if (uShock.w > 0.0) {
        vec2 d = uv - uShock.xy; d.x *= uAspect;
        float r = length(d), k = uShock.z;
        float ring = exp(-pow((r - k) * 18.0, 2.0)) * uShock.w;
        vec2 n = d / max(r, 1e-4); n.x /= uAspect;
        uv -= n * ring * 0.035;
      }
      vec2 toC = uv - 0.5;
      float edge = dot(toC, toC);
      vec3 col;
      if (uWarp > 0.002) {
        // hyperspace: streak the stars along lines from the centre
        col = vec3(0.0);
        for (int i = 0; i < 12; i++) {
          float f = float(i) / 11.0;
          col += texture2D(tScene, 0.5 + toC * (1.0 - uWarp * 0.22 * f)).rgb;
        }
        col /= 12.0;
        col *= 1.0 + uWarp * 0.8;
      } else {
        float ca = edge * 0.006;
        col = vec3(texture2D(tScene, uv + toC * ca).r, texture2D(tScene, uv).g, texture2D(tScene, uv - toC * ca).b);
      }
      col += texture2D(tBloom, uv).rgb * 1.35;
      col *= 1.0 - max(dk1, dk2 * 0.0);
      // filmic roll-off so the core glows instead of clipping
      col = 1.0 - exp(-col * 1.25);
      col = pow(col, vec3(0.92));
      col *= 1.0 - smoothstep(0.18, 0.75, edge) * 0.55;
      col += (hash(vUv * 931.7 + fract(uTime)) - 0.5) * 0.022;
      gl_FragColor = vec4(col * uFade, 1.0);
    }`, {
    tScene: { value: rtScene.texture }, tBloom: { value: rtA.texture }, uAspect: { value: 1 }, uWarp: { value: 0 }, uTime: { value: 0 }, uFade: { value: 0 },
    uHole: { value: new THREE.Vector3(0.5, 0.5, 0) }, uPtr: { value: new THREE.Vector3(0.5, 0.5, 0) }, uShock: { value: new THREE.Vector4(0, 0, 0, 0) },
  });

  let W = 1, H = 1;
  const resize = () => {
    W = innerWidth; H = innerHeight;
    renderer.setPixelRatio(DPR);
    renderer.setSize(W, H, false);
    const w = Math.round(W * DPR), h = Math.round(H * DPR);
    rtScene.setSize(w, h);
    rtA.setSize(w >> 2, h >> 2); rtB.setSize(w >> 2, h >> 2);
    bright.mat.uniforms.px.value.set(1 / w, 1 / h);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    // star size in pixels per world unit at distance 1
    const pix = (h * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
    galaxyMat.uniforms.uPix.value = pix * 0.028;
    skyMat.uniforms.uPix.value = pix * 0.028;
    final.mat.uniforms.uAspect.value = W / H;
  };
  addEventListener('resize', resize);
  resize();

  // ------------------------------------------------------------------ the flight path
  const portrait = () => W / H < 0.9;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // home: a long tour (above → along the arms → through the core → underneath → the whole spiral from far above)
  const HOME_POS = [V(-2.6, 7, 12.5), V(9, 3.2, 8), V(4.2, 0.7, 2.4), V(-2.6, 0.25, -1.8), V(-9, -3.5, 5), V(-4, 11, 13), V(0.5, 26, 3)];
  const HOME_TGT = [V(-4.6, -0.6, 0), V(0, 0, 0), V(0, 0, 0), V(1.5, 0, 1), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
  // other pages: a calm drift along one side of the galaxy
  const DOC_POS = [V(-12, 6, 10), V(-6, 4.5, 13), V(2, 5, 13), V(9, 4, 9)];
  const DOC_TGT = [V(-2, 0, -2), V(0, 0, 0), V(2, 0, 0), V(2, 0, -1)];
  const pathPos = new THREE.CatmullRomCurve3(home ? HOME_POS : DOC_POS, false, 'centripetal');
  const pathTgt = new THREE.CatmullRomCurve3(home ? HOME_TGT : DOC_TGT, false, 'centripetal');

  // ------------------------------------------------------------------ input
  const ptr = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, on: 0, ton: 0 };
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine) {
    addEventListener('pointermove', (e) => { ptr.tx = e.clientX / W; ptr.ty = 1 - e.clientY / H; ptr.ton = 1; }, { passive: true });
    document.addEventListener('pointerleave', () => { ptr.ton = 0; });
  }
  const shock = { x: 0, y: 0, t: 9 };
  addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('a, button, input, label, textarea, select')) return;
    shock.x = e.clientX / W; shock.y = 1 - e.clientY / H; shock.t = 0;
  }, { passive: true });

  const docP = () => clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight), 0, 1);
  let p = docP(), pv = 0, warp = reduced ? 0 : 1.4, fade = 0;
  const t0 = performance.now();
  let last = t0, running = true, frames = 0;
  const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3(), hv = new THREE.Vector3();

  const render = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - t0) / 1000;
    frames++;

    // scroll progress, smoothed; scroll speed drives the warp
    const target = docP();
    const np = p + (target - p) * (reduced ? 1 : 1 - Math.exp(-dt * 3.2));
    pv = pv * 0.85 + Math.abs(np - p) / Math.max(dt, 1e-3) * 0.15;
    p = np;
    warp = Math.max(warp * Math.exp(-dt * 2.2), clamp((pv - 0.05) * 1.6, 0, 0.9));
    if (reduced) warp = 0;
    fade = Math.min(1, fade + dt * 0.9);

    ptr.x += (ptr.tx - ptr.x) * (1 - Math.exp(-dt * 6));
    ptr.y += (ptr.ty - ptr.y) * (1 - Math.exp(-dt * 6));
    ptr.on += (ptr.ton - ptr.on) * (1 - Math.exp(-dt * 3));

    // camera on its path + pointer parallax (touch screens get a slow idle sway)
    const u = home ? p : 0.15 + p * 0.7;
    pathPos.getPointAt(clamp(u, 0, 1), camPos);
    pathTgt.getPointAt(clamp(u, 0, 1), camTgt);
    // phones: centre the galaxy and push the black hole down behind the solar system, away from the text
    if (home && portrait()) { camPos.multiplyScalar(1.3); camTgt.x *= 0.15; camTgt.y += 6 * clamp(1 - u * 5, 0, 1); }
    const mx = fine ? (ptr.x - 0.5) * ptr.on : Math.sin(t * 0.21) * 0.3, my = fine ? (ptr.y - 0.5) * ptr.on : Math.cos(t * 0.17) * 0.2;
    right.subVectors(camTgt, camPos).cross(up).normalize();
    camPos.addScaledVector(right, mx * 1.4).addScaledVector(up, my * 0.9);
    camera.position.copy(camPos);
    camera.lookAt(camTgt);
    // arrival: start wide and settle
    camera.fov = 58 + warp * 14;
    camera.updateProjectionMatrix();

    galaxyMat.uniforms.uTime.value = t;
    skyMat.uniforms.uTime.value = t;
    for (const n of nebulae) { n.quaternion.copy(camera.quaternion); n.material.uniforms.uTime.value = t; }
    coreGlow.material.opacity = 0.85;

    // black hole on screen: lens strength grows as the camera gets close
    hole.getWorldPosition(hv);
    const dist = hv.distanceTo(camera.position);
    hv.project(camera);
    const inFront = hv.z < 1 && Math.abs(hv.x) < 1.6 && Math.abs(hv.y) < 1.6;
    final.mat.uniforms.uHole.value.set(hv.x * 0.5 + 0.5, hv.y * 0.5 + 0.5, inFront ? clamp(9 / dist, 0, 9) : 0);
    final.mat.uniforms.uPtr.value.set(ptr.x, ptr.y, fine ? 0.8 * ptr.on : 0);
    shock.t += dt;
    final.mat.uniforms.uShock.value.set(shock.x, shock.y, shock.t * 0.55, shock.t < 1.4 ? (1 - shock.t / 1.4) : 0);
    final.mat.uniforms.uWarp.value = warp;
    final.mat.uniforms.uTime.value = t;
    final.mat.uniforms.uFade.value = fade * (2 - fade);

    renderer.setRenderTarget(rtScene); renderer.render(scene, camera);
    bright.mat.uniforms.t.value = rtScene.texture; renderer.setRenderTarget(rtA); renderer.render(bright.s, fsCam);
    for (let k = 0; k < 2; k++) {
      blur.mat.uniforms.t.value = rtA.texture; blur.mat.uniforms.dir.value.set((k + 1) / rtA.width, 0); renderer.setRenderTarget(rtB); renderer.render(blur.s, fsCam);
      blur.mat.uniforms.t.value = rtB.texture; blur.mat.uniforms.dir.value.set(0, (k + 1) / rtA.height); renderer.setRenderTarget(rtA); renderer.render(blur.s, fsCam);
    }
    renderer.setRenderTarget(null); renderer.render(final.s, fsCam);
    // the page UI listens for these (hero parallax, etc.)
    document.documentElement.style.setProperty('--warp', warp.toFixed(3));
  };

  const loop = (now) => {
    if (!running) return;
    render(now);
    if (reduced) { running = false; return; }
    requestAnimationFrame(loop);
  };
  document.documentElement.classList.add('has-cosmos');
  requestAnimationFrame(loop);
  // reduced motion: one still frame, redrawn only when the page scrolls or resizes
  if (reduced) {
    const once = () => { if (!running) { running = true; requestAnimationFrame(loop); } };
    addEventListener('scroll', once, { passive: true });
    addEventListener('resize', once);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) running = false;
    else if (!running && !reduced) { running = true; last = performance.now(); requestAnimationFrame(loop); }
  });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); running = false; canvas.remove(); document.documentElement.classList.remove('has-cosmos'); });
  window.__cosmos = { frames: () => frames, warp: () => warp };
}

start();

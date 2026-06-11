/* ============================================================
   Ava Mercer — Portfolio
   Hero scene: aurora field + drifting particles (Three.js)
   ============================================================ */
import * as THREE from 'three';

const canvas = document.getElementById('gl');
if (canvas) init();

function init() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = window.matchMedia('(pointer: coarse)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    return; // CSS gradient fallback stays visible
  }

  const dprCap = coarse ? 1.5 : 1.75;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  /* ---------- Aurora plane ---------- */
  const uniforms = {
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uMouse: { value: new THREE.Vector2(0.5, 0.5) },
  };

  const aurora = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        precision highp float;
        uniform float uTime;
        uniform vec2 uRes;
        uniform vec2 uMouse;
        varying vec2 vUv;

        // Simplex 3D noise — Ashima Arts / Stefan Gustavson (MIT)
        vec4 permute(vec4 x){ return mod(((x*34.0)+1.0)*x, 289.0); }
        vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
        float snoise(vec3 v){
          const vec2 C = vec2(1.0/6.0, 1.0/3.0);
          const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
          vec3 i  = floor(v + dot(v, C.yyy));
          vec3 x0 = v - i + dot(i, C.xxx);
          vec3 g = step(x0.yzx, x0.xyz);
          vec3 l = 1.0 - g;
          vec3 i1 = min(g.xyz, l.zxy);
          vec3 i2 = max(g.xyz, l.zxy);
          vec3 x1 = x0 - i1 + 1.0 * C.xxx;
          vec3 x2 = x0 - i2 + 2.0 * C.xxx;
          vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
          i = mod(i, 289.0);
          vec4 p = permute(permute(permute(
                    i.z + vec4(0.0, i1.z, i2.z, 1.0))
                  + i.y + vec4(0.0, i1.y, i2.y, 1.0))
                  + i.x + vec4(0.0, i1.x, i2.x, 1.0));
          float n_ = 1.0/7.0;
          vec3 ns = n_ * D.wyz - D.xzx;
          vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
          vec4 x_ = floor(j * ns.z);
          vec4 y_ = floor(j - 7.0 * x_);
          vec4 x = x_ * ns.x + ns.yyyy;
          vec4 y = y_ * ns.x + ns.yyyy;
          vec4 h = 1.0 - abs(x) - abs(y);
          vec4 b0 = vec4(x.xy, y.xy);
          vec4 b1 = vec4(x.zw, y.zw);
          vec4 s0 = floor(b0) * 2.0 + 1.0;
          vec4 s1 = floor(b1) * 2.0 + 1.0;
          vec4 sh = -step(h, vec4(0.0));
          vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
          vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
          vec3 p0 = vec3(a0.xy, h.x);
          vec3 p1 = vec3(a0.zw, h.y);
          vec3 p2 = vec3(a1.xy, h.z);
          vec3 p3 = vec3(a1.zw, h.w);
          vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
          p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
          vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
          m = m * m;
          return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
        }

        float fbm(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * snoise(p);
            p = p * 2.02 + vec3(7.3);
            a *= 0.5;
          }
          return v * 0.5 + 0.5;
        }

        void main() {
          float aspect = uRes.x / max(uRes.y, 1.0);
          vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
          vec2 m = (uMouse - 0.5) * vec2(aspect, 1.0);

          // Pull the field gently toward the cursor.
          float md = length(p - m);
          vec2 q = p + (m - p) * exp(-md * 2.6) * 0.45;

          float t = uTime * 0.055;
          float n1 = fbm(vec3(q * 1.35, t));
          float n2 = fbm(vec3(q * 2.1 + n1 * 1.25, t * 1.4 + 7.0));

          vec3 base   = vec3(0.043, 0.043, 0.059);  // #0b0b0f
          vec3 indigo = vec3(0.184, 0.145, 0.788);  // #2f25c9
          vec3 violet = vec3(0.486, 0.361, 1.000);  // #7c5cff
          vec3 lime   = vec3(0.776, 0.949, 0.306);  // #c6f24e

          vec3 col = base;
          col = mix(col, indigo, smoothstep(0.22, 0.78, n1) * 0.85);
          col = mix(col, violet, smoothstep(0.5, 0.95, n2) * 0.7);
          col += lime * pow(smoothstep(0.55, 0.95, n2) * smoothstep(0.35, 0.8, n1), 4.0) * 0.5;

          // Vignette to keep edges quiet under the type.
          col *= smoothstep(1.35, 0.3, length(p));

          // Fine grain to kill banding.
          float g = fract(sin(dot(vUv * uRes + uTime, vec2(12.9898, 78.233))) * 43758.5453);
          col += (g - 0.5) * 0.028;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  scene.add(aurora);

  /* ---------- Drifting particles ---------- */
  const COUNT = coarse ? 90 : 150;
  const positions = new Float32Array(COUNT * 3);
  const seeds = new Float32Array(COUNT * 3); // size, speed, phase
  const tints = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    positions[i * 3] = (Math.random() * 2 - 1);
    positions[i * 3 + 1] = (Math.random() * 2 - 1);
    positions[i * 3 + 2] = 0;
    seeds[i * 3] = 1 + Math.random() * 2.4;        // size px
    seeds[i * 3 + 1] = 0.012 + Math.random() * .03; // rise speed
    seeds[i * 3 + 2] = Math.random() * Math.PI * 2; // sway phase
    tints[i] = Math.random() < 0.14 ? 1 : 0;        // a few lime sparks
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  pGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  pGeo.setAttribute('aTint', new THREE.BufferAttribute(tints, 1));

  const pUniforms = {
    uTime: uniforms.uTime,
    uDpr: { value: 1 },
  };
  const points = new THREE.Points(
    pGeo,
    new THREE.ShaderMaterial({
      uniforms: pUniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aSeed;
        attribute float aTint;
        uniform float uTime;
        uniform float uDpr;
        varying float vAlpha;
        varying float vTint;
        void main() {
          vec3 pos = position;
          pos.y = mod(pos.y + uTime * aSeed.y + 1.0, 2.0) - 1.0;
          pos.x += sin(uTime * 0.18 + aSeed.z) * 0.045;
          vAlpha = 0.25 + 0.45 * sin(uTime * 0.5 + aSeed.z * 3.0) * 0.5 + 0.225;
          vTint = aTint;
          gl_Position = vec4(pos.xy, 0.0, 1.0);
          gl_PointSize = aSeed.x * uDpr;
        }
      `,
      fragmentShader: /* glsl */ `
        precision mediump float;
        varying float vAlpha;
        varying float vTint;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.12, d) * vAlpha;
          vec3 col = mix(vec3(0.93, 0.91, 0.89), vec3(0.776, 0.949, 0.306), vTint);
          gl_FragColor = vec4(col, a * 0.55);
        }
      `,
    })
  );
  scene.add(points);

  /* ---------- Sizing ---------- */
  const setSize = () => {
    const w = canvas.clientWidth || canvas.parentElement.clientWidth;
    const h = canvas.clientHeight || canvas.parentElement.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w, h);
    pUniforms.uDpr.value = dpr;
  };
  setSize();
  let resizeT;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => { setSize(); if (!running) renderer.render(scene, camera); }, 150);
  });

  /* ---------- Pointer ---------- */
  const target = { x: 0.5, y: 0.5 };
  if (!coarse) {
    window.addEventListener('pointermove', (e) => {
      target.x = e.clientX / window.innerWidth;
      target.y = 1 - e.clientY / window.innerHeight;
    }, { passive: true });
  }

  /* ---------- Render loop ---------- */
  let last = performance.now();
  let elapsed = 0;
  let running = false;
  let raf = null;
  let visible = true;

  const frame = () => {
    raf = null;
    if (!running) return;
    const now = performance.now();
    elapsed += Math.min((now - last) / 1000, 0.05);
    last = now;
    uniforms.uTime.value = elapsed;
    // Autonomous drift when there is no fine pointer.
    if (coarse) {
      target.x = 0.5 + Math.sin(elapsed * 0.12) * 0.25;
      target.y = 0.5 + Math.cos(elapsed * 0.1) * 0.2;
    }
    const mv = uniforms.uMouse.value;
    mv.x += (target.x - mv.x) * 0.05;
    mv.y += (target.y - mv.y) * 0.05;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  };
  const play = () => {
    if (running || reduceMotion) return;
    running = true;
    last = performance.now(); // don't count time spent paused
    if (!raf) raf = requestAnimationFrame(frame);
  };
  const stop = () => { running = false; };

  // First frame + fade-in.
  uniforms.uTime.value = reduceMotion ? 12 : 0;
  renderer.render(scene, camera);
  canvas.classList.add('is-on');

  if (!reduceMotion) {
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      visible && !document.hidden ? play() : stop();
    });
    io.observe(canvas);
    document.addEventListener('visibilitychange', () => {
      document.hidden || !visible ? stop() : play();
    });
    play();
  }
}

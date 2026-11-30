import * as THREE from 'three';

/**
 * Scroll bridge centers between the 6 rooms where the camera executes
 * a smooth 6-DOF glide through Royal Maroon & Obsidian space.
 */
const WARP_BRIDGES = [0.1535, 0.2835, 0.6235, 0.7835, 0.9025];

/**
 * Procedural Domain-Warped Royal Maroon x Obsidian Silk-Velvet Cosmos Shader.
 * Blends deep obsidian black (#040203 - #080305) with living, flowing ribbons of
 * imperial maroon / burgundy (#2B040B - #640A1B) and subtle champagne-gold (#C9A96E)
 * silk highlights — rich, dynamic, seamless, and dithered (zero circular polka-dots).
 */
const COSMIC_VELVET_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

const COSMIC_VELVET_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uScroll;
  uniform float uAspect;
  uniform vec2 uMouse;

  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float sum = 0.0;
    float amp = 0.52;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      sum += amp * valueNoise(p);
      p = rot * p * 2.03 + vec2(1.7, 9.2);
      amp *= 0.5;
    }
    return sum;
  }

  float interleavedGradientNoise(vec2 pixel) {
    return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    vec2 centered = (vUv - 0.5) * vec2(max(uAspect, 0.85), 1.0);
    vec2 parallax = uMouse * 0.04 + vec2(0.0, -uScroll * 0.85);
    vec2 p = centered * 1.65 + parallax;

    // Slow organic domain-warped velvet currents
    float t = uTime * 0.048;
    vec2 q = vec2(
      fbm(p + vec2(0.0, 0.0) + t * 0.7),
      fbm(p + vec2(5.2, 1.3) - t * 0.55)
    );
    vec2 r = vec2(
      fbm(p + 1.85 * q + vec2(1.7, 9.2) + t * 0.45),
      fbm(p + 1.85 * q + vec2(8.3, 2.8) - t * 0.38)
    );
    float silk = fbm(p + 1.65 * r);

    // Diagonal sweeping theatrical drapery wave so maroon flows gracefully across obsidian
    float diagonalSweep = 0.5 + 0.5 * sin((centered.x * 1.35 - centered.y * 1.15) * 2.2 + silk * 3.4 - uScroll * 2.4);
    float maroonMask = smoothstep(0.28, 0.86, silk * 0.72 + diagonalSweep * 0.42);
    float crimsonCrest = pow(smoothstep(0.58, 0.96, silk * 0.68 + diagonalSweep * 0.44), 2.1);
    float goldVeil = pow(smoothstep(0.74, 0.99, silk * diagonalSweep * 1.35), 2.6);

    // Rich Luxury Palette: Deep Obsidian Black <-> Imperial Maroon <-> Velvet Ruby + Whisper of Champagne Gold
    vec3 deepObsidian = vec3(0.018, 0.008, 0.013);   // #050203
    vec3 noirWine     = vec3(0.082, 0.013, 0.030);   // #150308
    vec3 royalMaroon  = vec3(0.255, 0.028, 0.076);   // #410713
    vec3 velvetRuby   = vec3(0.415, 0.048, 0.118);   // #6A0C1E
    vec3 champagne    = vec3(0.788, 0.663, 0.431);   // #C9A96E

    vec3 col = mix(deepObsidian, noirWine, smoothstep(0.08, 0.55, silk));
    col = mix(col, royalMaroon, maroonMask * 0.84);
    col = mix(col, velvetRuby, crimsonCrest * 0.52);
    col += champagne * (goldVeil * 0.065);

    // Sleek dark obsidian perimeter framing so edges feel deep and theatrical
    float edgeX = smoothstep(0.0, 0.20, vUv.x) * smoothstep(0.0, 0.20, 1.0 - vUv.x);
    float edgeY = smoothstep(0.0, 0.22, vUv.y) * smoothstep(0.0, 0.22, 1.0 - vUv.y);
    float stageFrame = mix(0.38, 1.0, edgeX * edgeY);
    col *= stageFrame;

    // 16-bit IGN dithering eliminates all 8-bit gradient banding
    float dither = (
      interleavedGradientNoise(gl_FragCoord.xy) -
      interleavedGradientNoise(gl_FragCoord.xy + vec2(5.588238, 3.141592))
    ) * (1.35 / 255.0);

    gl_FragColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
  }
`;

const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aScale;
  attribute float aTwinklePhase;
  attribute float aTwinkleSpeed;
  attribute float aGlint;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uWarp;

  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlint;

  void main() {
    vColor = color;
    vGlint = aGlint;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = -mvPosition.z;

    float nearFade = smoothstep(3.8, 14.5, dist);
    float farFade = 1.0 - smoothstep(128.0, 215.0, dist);

    // Organic dual-wave celestial shimmer
    float waveA = 0.62 + 0.38 * sin(uTime * aTwinkleSpeed + aTwinklePhase);
    float waveB = 0.86 + 0.14 * cos(uTime * (aTwinkleSpeed * 0.53) + aTwinklePhase * 1.71);
    float twinkle = waveA * waveB;

    vAlpha = nearFade * farFade * twinkle * (0.88 + uWarp * 0.12);

    // Micro-stars cap around 2.8px; diamond glint stars reach up to 5.4px for crisp 4-ray sparkle
    float maxPx = mix(2.85, 5.4, aGlint);
    float perspectiveSize = aScale * (44.0 / max(dist, 11.5));
    float clampedCssPx = clamp(perspectiveSize * (1.0 + uWarp * 0.18), 1.2, maxPx);

    gl_PointSize = clampedCssPx * uPixelRatio;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vGlint;

  void main() {
    vec2 uv = (gl_PointCoord - vec2(0.5)) * 2.0;
    float d = length(uv);
    if (d > 1.0) discard;

    // Crisp optical pinpoint core
    float core = pow(smoothstep(1.0, 0.06, d), 1.55);

    // Delicate 4-point jewelry diamond starlight rays on hero stars (zero blurry round blob)
    float rayH = exp(-abs(uv.y) * 11.5) * exp(-abs(uv.x) * 2.4);
    float rayV = exp(-abs(uv.x) * 11.5) * exp(-abs(uv.y) * 2.4);
    float diamondCross = (rayH + rayV) * 0.62;

    float shape = mix(core, max(core * 0.92, diamondCross), vGlint);
    float alpha = shape * vAlpha;
    if (alpha < 0.012) discard;

    gl_FragColor = vec4(vColor, min(1.0, alpha));
  }
`;

export class SpaceEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.scrollProgress = 0;
    this.smoothProgress = 0;
    this.scrollVelocity = 0;
    this.smoothVelocity = 0;
    this.mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
    this.isDisposed = false;
    this.isPaused = false;
    this.rafId = 0;
    this.starLayers = [];
    this.backdropUniforms = null;
    this.prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.initScene();
    this.initCosmicVelvetBackdrop();
    this.initLuxuryStarfield();
    this.bindEvents();
    this.animate();
  }

  initScene() {
    this.scene = new THREE.Scene();

    const width = window.innerWidth || 1280;
    const height = window.innerHeight || 720;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);

    this.camera = new THREE.PerspectiveCamera(54, width / height, 0.1, 260);
    this.camera.position.set(0, 0, 30);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setClearColor(0x060204, 1);
  }

  initCosmicVelvetBackdrop() {
    const width = window.innerWidth || 1280;
    const height = window.innerHeight || 720;

    this.backdropUniforms = {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uAspect: { value: width / Math.max(1, height) },
      uMouse: { value: new THREE.Vector2(0, 0) },
    };

    const geo = new THREE.PlaneGeometry(2, 2);
    const mat = new THREE.ShaderMaterial({
      vertexShader: COSMIC_VELVET_VERTEX_SHADER,
      fragmentShader: COSMIC_VELVET_FRAGMENT_SHADER,
      uniforms: this.backdropUniforms,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(geo, mat);
    quad.frustumCulled = false;
    quad.renderOrder = -10;
    this.scene.add(quad);
  }

  initLuxuryStarfield() {
    const isMobile = window.innerWidth < 768;
    const pixelRatio = this.renderer.getPixelRatio();

    // Couture Starlight Palette: Ivory Diamond, Warm Champagne Gold, Rose-Gold Silk, Silver Mist, Ruby Spark
    const diamondWhite  = new THREE.Color(0xfaf6f2);
    const pureStarlight = new THREE.Color(0xffffff);
    const champagneGold = new THREE.Color(0xdfc292);
    const antiqueGold   = new THREE.Color(0xc9a96e);
    const roseChampagne = new THREE.Color(0xf2cfd6);
    const rubyGlint     = new THREE.Color(0xd13b56);
    const silverMist    = new THREE.Color(0xc4c9d6);

    const createLayer = ({
      count,
      spreadXY,
      depthSpan,
      minScale,
      maxScale,
      glintChance,
      driftFactor,
    }) => {
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const scales = new Float32Array(count);
      const phases = new Float32Array(count);
      const speeds = new Float32Array(count);
      const glints = new Float32Array(count);

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        positions[i3] = (Math.random() - 0.5) * spreadXY;
        positions[i3 + 1] = (Math.random() - 0.5) * spreadXY * 0.82;
        positions[i3 + 2] = 42 - Math.random() * depthSpan;

        const pick = Math.random();
        let c;
        if (pick < 0.28) {
          c = diamondWhite;
        } else if (pick < 0.46) {
          c = pureStarlight;
        } else if (pick < 0.66) {
          c = champagneGold;
        } else if (pick < 0.79) {
          c = antiqueGold;
        } else if (pick < 0.89) {
          c = roseChampagne;
        } else if (pick < 0.95) {
          c = silverMist;
        } else {
          c = rubyGlint;
        }

        colors[i3] = c.r;
        colors[i3 + 1] = c.g;
        colors[i3 + 2] = c.b;

        const isGlint = Math.random() < glintChance ? 1 : 0;
        glints[i] = isGlint;
        const baseScale = minScale + Math.pow(Math.random(), 1.35) * (maxScale - minScale);
        scales[i] = isGlint ? baseScale * 1.65 : baseScale;
        phases[i] = Math.random() * Math.PI * 2;
        speeds[i] = this.prefersReduced ? 0 : 0.75 + Math.random() * 1.85;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
      geo.setAttribute('aTwinklePhase', new THREE.BufferAttribute(phases, 1));
      geo.setAttribute('aTwinkleSpeed', new THREE.BufferAttribute(speeds, 1));
      geo.setAttribute('aGlint', new THREE.BufferAttribute(glints, 1));

      const mat = new THREE.ShaderMaterial({
        vertexShader: STAR_VERTEX_SHADER,
        fragmentShader: STAR_FRAGMENT_SHADER,
        vertexColors: true,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: pixelRatio },
          uWarp: { value: 0 },
        },
      });

      const pts = new THREE.Points(geo, mat);
      pts.renderOrder = 1;
      this.scene.add(pts);
      const layer = { pts, mat, driftFactor };
      this.starLayers.push(layer);
      return layer;
    };

    // 1. Deep cosmos shimmering star canopy
    createLayer({
      count: isMobile ? 950 : 1850,
      spreadXY: 190,
      depthSpan: 225,
      minScale: 0.95,
      maxScale: 1.75,
      glintChance: 0.04,
      driftFactor: 0.005,
    });

    // 2. Mid-space luminous champagne & diamond glint constellation stars
    createLayer({
      count: isMobile ? 320 : 640,
      spreadXY: 132,
      depthSpan: 195,
      minScale: 1.45,
      maxScale: 2.55,
      glintChance: 0.18,
      driftFactor: -0.008,
    });

    // 3. Foreground floating golden-maroon celestial stardust
    createLayer({
      count: isMobile ? 95 : 190,
      spreadXY: 84,
      depthSpan: 170,
      minScale: 1.8,
      maxScale: 2.9,
      glintChance: 0.26,
      driftFactor: 0.012,
    });
  }

  setScroll(progress, velocity = 0) {
    this.scrollProgress = Math.max(0, Math.min(1, Number(progress) || 0));
    this.scrollVelocity = Number(velocity) || 0;
  }

  computeBridgeWarp(p) {
    if (this.prefersReduced) return 0;
    let maxPulse = 0;
    for (let i = 0; i < WARP_BRIDGES.length; i++) {
      const dist = (p - WARP_BRIDGES[i]) / 0.018;
      const pulse = Math.exp(-dist * dist);
      if (pulse > maxPulse) maxPulse = pulse;
    }
    return maxPulse;
  }

  bindEvents() {
    this.onResize = () => {
      if (this.isDisposed) return;
      const w = window.innerWidth || 1280;
      const h = window.innerHeight || 720;
      const pr = Math.min(window.devicePixelRatio || 1, 1.75);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(pr);
      if (this.backdropUniforms) {
        this.backdropUniforms.uAspect.value = w / Math.max(1, h);
      }
      for (let i = 0; i < this.starLayers.length; i++) {
        this.starLayers[i].mat.uniforms.uPixelRatio.value = pr;
      }
    };

    this.onMouseMove = (e) => {
      this.mouse.targetX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      this.mouse.targetY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };

    this.onVisibility = () => {
      this.isPaused = document.hidden;
      if (!this.isPaused && !this.isDisposed && !this.rafId) {
        this.animate();
      }
    };

    window.addEventListener('resize', this.onResize, { passive: true });
    window.addEventListener('mousemove', this.onMouseMove, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibility);
  }

  animate() {
    if (this.isDisposed || this.isPaused) {
      this.rafId = 0;
      return;
    }
    this.rafId = requestAnimationFrame(() => this.animate());

    const nowSec = performance.now() * 0.001;

    this.mouse.x += (this.mouse.targetX - this.mouse.x) * 0.045;
    this.mouse.y += (this.mouse.targetY - this.mouse.y) * 0.045;
    this.smoothProgress += (this.scrollProgress - this.smoothProgress) * 0.085;
    this.smoothVelocity += (this.scrollVelocity - this.smoothVelocity) * 0.08;

    const p = this.smoothProgress;
    const warp = this.computeBridgeWarp(p);
    const velNorm = Math.max(-1, Math.min(1, this.smoothVelocity * 0.018));

    // Curved 6-DOF spline flight through Royal Maroon & Obsidian space
    const orbitalX = this.prefersReduced ? 0 : Math.sin(p * Math.PI * 3.0) * 3.2;
    const orbitalY = this.prefersReduced ? 0 : Math.cos(p * Math.PI * 2.5) * 1.8 - 1.8;
    const targetZ = 30 - p * 112;

    this.camera.position.x = orbitalX + this.mouse.x * 1.25;
    this.camera.position.y = orbitalY - this.mouse.y * 0.85;
    this.camera.position.z = targetZ;

    const lookAheadX = orbitalX * 0.45 + this.mouse.x * 0.38;
    const lookAheadY = orbitalY * 0.45 - this.mouse.y * 0.28;
    this.camera.lookAt(lookAheadX, lookAheadY, targetZ - 26);

    if (!this.prefersReduced) {
      const bankRoll =
        Math.cos(p * Math.PI * 3.0) * 0.03 * (0.35 + warp * 1.35) + velNorm * 0.022;
      this.camera.rotation.z = bankRoll;

      const targetFov = 54 + warp * 12 + Math.abs(velNorm) * 4.0;
      if (Math.abs(this.camera.fov - targetFov) > 0.02) {
        this.camera.fov += (targetFov - this.camera.fov) * 0.14;
        this.camera.updateProjectionMatrix();
      }
    }

    if (this.backdropUniforms) {
      this.backdropUniforms.uTime.value = this.prefersReduced ? 0 : nowSec;
      this.backdropUniforms.uScroll.value = p;
      this.backdropUniforms.uMouse.value.set(this.mouse.x, this.mouse.y);
    }

    for (let i = 0; i < this.starLayers.length; i++) {
      const layer = this.starLayers[i];
      const scrollTwist = i === 0 ? 0.3 : i === 1 ? 0.48 : -0.38;
      layer.pts.rotation.z = (this.prefersReduced ? 0 : nowSec * layer.driftFactor) + p * scrollTwist;
      layer.mat.uniforms.uTime.value = nowSec;
      layer.mat.uniforms.uWarp.value = warp;
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this.isDisposed) return;
    this.isDisposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('visibilitychange', this.onVisibility);

    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
    this.renderer.dispose();
  }
}

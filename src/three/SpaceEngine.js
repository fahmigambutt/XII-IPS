import * as THREE from 'three';

/**
 * Scroll bridge centers between the 6 rooms where the camera executes
 * a smooth 6-DOF glide through minimalist Luxury Obsidian space.
 */
const WARP_BRIDGES = [0.1535, 0.2835, 0.6235, 0.7835, 0.9025];

/**
 * Fullscreen Luxury Obsidian Black backdrop (#040405 <-> #0A0A0C) with a subtle
 * dark perimeter vignette and 16-bit Interleaved Gradient Noise (IGN) dithering
 * so dark obsidian transitions are 100% seamless with zero 8-bit Mach-band rings
 * and zero circular glow orbs.
 */
const OBSIDIAN_BG_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

const OBSIDIAN_BG_FRAGMENT_SHADER = /* glsl */ `
  precision highp float;
  varying vec2 vUv;

  float interleavedGradientNoise(vec2 pixel) {
    return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    // Pure perimeter-only edge vignette: flat across the central stage (zero circular center orb),
    // darkening smoothly only along the outer viewport margins into #040405.
    float edgeX = smoothstep(0.0, 0.24, vUv.x) * smoothstep(0.0, 0.24, 1.0 - vUv.x);
    float edgeY = smoothstep(0.0, 0.26, vUv.y) * smoothstep(0.0, 0.26, 1.0 - vUv.y);
    float stageMask = edgeX * edgeY;

    // Seamless vertical obsidian depth (#08080A .. #0A0A0C interior -> #040405 edges)
    vec3 edgeObsidian = vec3(4.0 / 255.0, 4.0 / 255.0, 5.0 / 255.0);
    vec3 midObsidian = vec3(9.0 / 255.0, 9.0 / 255.0, 11.0 / 255.0);
    vec3 topObsidian = vec3(6.5 / 255.0, 6.5 / 255.0, 8.0 / 255.0);
    vec3 baseTone = mix(topObsidian, midObsidian, sin(vUv.y * 3.14159265));
    vec3 col = mix(edgeObsidian, baseTone, stageMask);

    // High-precision triangular IGN dither eliminates 8-bit banding steps completely
    float dither = (
      interleavedGradientNoise(gl_FragCoord.xy) -
      interleavedGradientNoise(gl_FragCoord.xy + vec2(5.588238, 3.141592))
    ) * (1.25 / 255.0);

    gl_FragColor = vec4(clamp(col + dither, 0.0, 1.0), 1.0);
  }
`;

const MICRO_STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aScale;
  attribute float aTwinklePhase;
  attribute float aTwinkleSpeed;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uWarp;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = color;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = -mvPosition.z;

    // Fade stars cleanly near the lens and in the far abyss so points never bloat into orbs
    float nearFade = smoothstep(4.0, 14.0, dist);
    float farFade = 1.0 - smoothstep(125.0, 210.0, dist);

    // Gentle, organic dual-harmonic per-star twinkling
    float primaryWave = 0.68 + 0.32 * sin(uTime * aTwinkleSpeed + aTwinklePhase);
    float secondaryWave = 0.90 + 0.10 * cos(uTime * (aTwinkleSpeed * 0.47) + aTwinklePhase * 1.63);
    float twinkle = primaryWave * secondaryWave;

    vAlpha = nearFade * farFade * twinkle * (0.90 + uWarp * 0.10);

    // Strict crisp micro-star cap (1.25px to 2.75px CSS equivalent) — never an orb or glow blob
    float perspectiveSize = aScale * (42.0 / max(dist, 12.0));
    float clampedCssPx = clamp(perspectiveSize * (1.0 + uWarp * 0.15), 1.25, 2.75);

    gl_PointSize = clampedCssPx * uPixelRatio;
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const MICRO_STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 centered = gl_PointCoord - vec2(0.5);
    float d = length(centered) * 2.0;
    if (d > 1.0) discard;

    // Razor-sharp optical pinpoint core with crisp anti-aliased edge — zero fog halo
    float core = pow(smoothstep(1.0, 0.08, d), 1.45);
    float alpha = core * vAlpha;
    if (alpha < 0.015) discard;

    gl_FragColor = vec4(vColor, alpha);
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
    this.prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.initScene();
    this.initObsidianBackdrop();
    this.initMicroStarfield();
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
    this.renderer.setClearColor(0x040405, 1);
  }

  initObsidianBackdrop() {
    const geo = new THREE.PlaneGeometry(2, 2);
    const mat = new THREE.ShaderMaterial({
      vertexShader: OBSIDIAN_BG_VERTEX_SHADER,
      fragmentShader: OBSIDIAN_BG_FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(geo, mat);
    quad.frustumCulled = false;
    quad.renderOrder = -10;
    this.scene.add(quad);
  }

  initMicroStarfield() {
    const isMobile = window.innerWidth < 768;
    const pixelRatio = this.renderer.getPixelRatio();

    // Minimalist Luxury Obsidian starfield palette:
    // ~58% crisp white, ~34% muted silver, ~8% sparse understated warm champagne-gold (#C9A96E)
    const crispWhite = new THREE.Color(0xf8f9fb);
    const pureWhite = new THREE.Color(0xffffff);
    const mutedSilver = new THREE.Color(0xa6adba);
    const slateSilver = new THREE.Color(0x858c9a);
    const champagneGold = new THREE.Color(0xc9a96e);

    const createLayer = ({ count, spreadXY, depthSpan, minScale, maxScale, driftFactor }) => {
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const scales = new Float32Array(count);
      const phases = new Float32Array(count);
      const speeds = new Float32Array(count);

      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        positions[i3] = (Math.random() - 0.5) * spreadXY;
        positions[i3 + 1] = (Math.random() - 0.5) * spreadXY * 0.8;
        positions[i3 + 2] = 42 - Math.random() * depthSpan;

        const pick = Math.random();
        let c;
        if (pick < 0.34) {
          c = crispWhite;
        } else if (pick < 0.58) {
          c = pureWhite;
        } else if (pick < 0.80) {
          c = mutedSilver;
        } else if (pick < 0.925) {
          c = slateSilver;
        } else {
          // Sparse (~7.5%) understated warm champagne-gold (#C9A96E)
          c = champagneGold;
        }

        colors[i3] = c.r;
        colors[i3 + 1] = c.g;
        colors[i3 + 2] = c.b;

        scales[i] = minScale + Math.pow(Math.random(), 1.45) * (maxScale - minScale);
        phases[i] = Math.random() * Math.PI * 2;
        speeds[i] = this.prefersReduced ? 0 : 0.65 + Math.random() * 1.55;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
      geo.setAttribute('aTwinklePhase', new THREE.BufferAttribute(phases, 1));
      geo.setAttribute('aTwinkleSpeed', new THREE.BufferAttribute(speeds, 1));

      const mat = new THREE.ShaderMaterial({
        vertexShader: MICRO_STAR_VERTEX_SHADER,
        fragmentShader: MICRO_STAR_FRAGMENT_SHADER,
        vertexColors: true,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.NormalBlending,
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

    // 1. Deep razor-sharp micro-stars
    createLayer({
      count: isMobile ? 820 : 1650,
      spreadXY: 185,
      depthSpan: 225,
      minScale: 0.95,
      maxScale: 1.65,
      driftFactor: 0.0045,
    });

    // 2. Sparse mid-depth crisp stars for subtle 3D parallax depth
    createLayer({
      count: isMobile ? 220 : 450,
      spreadXY: 125,
      depthSpan: 195,
      minScale: 1.35,
      maxScale: 2.25,
      driftFactor: -0.007,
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
    this.smoothProgress += (this.scrollProgress - this.smoothProgress) * 0.09;
    this.smoothVelocity += (this.scrollVelocity - this.smoothVelocity) * 0.08;

    const p = this.smoothProgress;
    const warp = this.computeBridgeWarp(p);
    const velNorm = Math.max(-1, Math.min(1, this.smoothVelocity * 0.018));

    // Smooth 6-DOF spline flight through pure obsidian space
    const orbitalX = this.prefersReduced ? 0 : Math.sin(p * Math.PI * 3.0) * 3.1;
    const orbitalY = this.prefersReduced ? 0 : Math.cos(p * Math.PI * 2.5) * 1.7 - 1.7;
    const targetZ = 30 - p * 112;

    this.camera.position.x = orbitalX + this.mouse.x * 1.15;
    this.camera.position.y = orbitalY - this.mouse.y * 0.78;
    this.camera.position.z = targetZ;

    const lookAheadX = orbitalX * 0.45 + this.mouse.x * 0.35;
    const lookAheadY = orbitalY * 0.45 - this.mouse.y * 0.25;
    this.camera.lookAt(lookAheadX, lookAheadY, targetZ - 26);

    if (!this.prefersReduced) {
      const bankRoll =
        Math.cos(p * Math.PI * 3.0) * 0.028 * (0.35 + warp * 1.3) + velNorm * 0.02;
      this.camera.rotation.z = bankRoll;

      const targetFov = 54 + warp * 11 + Math.abs(velNorm) * 3.8;
      if (Math.abs(this.camera.fov - targetFov) > 0.02) {
        this.camera.fov += (targetFov - this.camera.fov) * 0.14;
        this.camera.updateProjectionMatrix();
      }
    }

    for (let i = 0; i < this.starLayers.length; i++) {
      const layer = this.starLayers[i];
      layer.pts.rotation.z = nowSec * layer.driftFactor + p * (i === 0 ? 0.28 : 0.42);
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

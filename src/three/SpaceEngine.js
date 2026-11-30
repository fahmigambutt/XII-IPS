import * as THREE from 'three';

/**
 * Scroll bridge centers between the 6 rooms where the camera executes
 * a 6-DOF Hyper-Glide Warp through pure outer space (zero floor grid).
 */
const WARP_BRIDGES = [0.1535, 0.2835, 0.6235, 0.7835, 0.9025];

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
    this.nebulaTexture = null;
    this.starTexture = null;
    this.prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    this.initScene();
    this.initStarfieldLayers();
    this.initCosmicNebulas();
    this.bindEvents();
    this.animate();
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x050304, 0.011);

    const width = window.innerWidth || 1280;
    const height = window.innerHeight || 720;

    this.camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 280);
    this.camera.position.set(0, 0, 30);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setClearColor(0x050304, 1);
  }

  initStarfieldLayers() {
    const isMobile = window.innerWidth < 768;

    const starCanvas = document.createElement('canvas');
    starCanvas.width = 64;
    starCanvas.height = 64;
    const sctx = starCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.22, 'rgba(255, 247, 235, 0.88)');
      grad.addColorStop(0.58, 'rgba(214, 185, 140, 0.22)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 64, 64);
    }
    this.starTexture = new THREE.CanvasTexture(starCanvas);

    const gold = new THREE.Color(0xd6b98c);
    const crimson = new THREE.Color(0xb8182e);
    const ivory = new THREE.Color(0xf4efea);
    const coolSilver = new THREE.Color(0xd8dce8);

    const createLayer = (count, spreadXY, depthSpan, size, opacity) => {
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        positions[i3] = (Math.random() - 0.5) * spreadXY;
        positions[i3 + 1] = (Math.random() - 0.5) * spreadXY * 0.78;
        positions[i3 + 2] = 45 - Math.random() * depthSpan;

        const pick = Math.random();
        const c =
          pick < 0.48
            ? ivory
            : pick < 0.76
              ? gold
              : pick < 0.9
                ? coolSilver
                : crimson;
        colors[i3] = c.r;
        colors[i3 + 1] = c.g;
        colors[i3 + 2] = c.b;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mat = new THREE.PointsMaterial({
        size,
        map: this.starTexture,
        vertexColors: true,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const pts = new THREE.Points(geo, mat);
      this.scene.add(pts);
      return { pts, mat, baseSize: size, baseOpacity: opacity };
    };

    // 1. Deep cosmos pinprick starfield (thousands of crisp distant stars)
    this.deepStars = createLayer(isMobile ? 1100 : 2400, 175, 220, isMobile ? 0.24 : 0.2, 0.78);
    // 2. Mid-space luminous champagne & ivory stars
    this.midStars = createLayer(isMobile ? 450 : 950, 115, 185, isMobile ? 0.42 : 0.36, 0.9);
    // 3. Near-camera floating celestial bokeh dust
    this.nearDust = createLayer(isMobile ? 140 : 280, 68, 165, isMobile ? 0.72 : 0.64, 0.62);
  }

  initCosmicNebulas() {
    const texCanvas = document.createElement('canvas');
    texCanvas.width = 256;
    texCanvas.height = 256;
    const ctx = texCanvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(128, 128, 2, 128, 128, 128);
      grad.addColorStop(0, 'rgba(158, 17, 36, 0.28)');
      grad.addColorStop(0.38, 'rgba(92, 7, 17, 0.13)');
      grad.addColorStop(0.7, 'rgba(214, 185, 140, 0.03)');
      grad.addColorStop(1, 'rgba(5, 3, 4, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    }

    this.nebulaTexture = new THREE.CanvasTexture(texCanvas);
    const baseMaterial = new THREE.SpriteMaterial({
      map: this.nebulaTexture,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });

    this.nebulas = [];
    const coords = [
      [-12, 4, 4, 54],
      [14, -5, -24, 64],
      [-10, 6, -56, 72],
      [12, -3, -88, 68],
      [-6, 2, -118, 74],
    ];
    coords.forEach(([x, y, z, scale]) => {
      const sprite = new THREE.Sprite(baseMaterial.clone());
      sprite.position.set(x, y, z);
      sprite.scale.set(scale, scale, 1);
      this.scene.add(sprite);
      this.nebulas.push(sprite);
    });
    baseMaterial.dispose();
  }

  setScroll(progress, velocity = 0) {
    this.scrollProgress = Math.max(0, Math.min(1, Number(progress) || 0));
    this.scrollVelocity = Number(velocity) || 0;
  }

  /**
   * Computes Gaussian warp intensity [0..1] whenever scrolling across any of the 5 room bridges,
   * creating a breathtaking hyper-glide camera transition between rooms.
   */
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
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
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

    // Curved 6-DOF spline flight through pure outer space (zero floor!)
    const orbitalX = this.prefersReduced ? 0 : Math.sin(p * Math.PI * 3.0) * 3.4;
    const orbitalY = this.prefersReduced ? 0 : Math.cos(p * Math.PI * 2.5) * 1.9 - 1.9;
    const targetZ = 30 - p * 112;

    this.camera.position.x = orbitalX + this.mouse.x * 1.35;
    this.camera.position.y = orbitalY - this.mouse.y * 0.9;
    this.camera.position.z = targetZ;

    const lookAheadX = orbitalX * 0.45 + this.mouse.x * 0.4;
    const lookAheadY = orbitalY * 0.45 - this.mouse.y * 0.3;
    this.camera.lookAt(lookAheadX, lookAheadY, targetZ - 26);

    // Subtle cinematic banking roll + hyper-glide FOV breath during room transitions
    if (!this.prefersReduced) {
      const bankRoll =
        Math.cos(p * Math.PI * 3.0) * 0.032 * (0.35 + warp * 1.4) + velNorm * 0.024;
      this.camera.rotation.z = bankRoll;

      const targetFov = 56 + warp * 13 + Math.abs(velNorm) * 4.5;
      if (Math.abs(this.camera.fov - targetFov) > 0.02) {
        this.camera.fov += (targetFov - this.camera.fov) * 0.14;
        this.camera.updateProjectionMatrix();
      }
    }

    // Starfield celestial drift & warp luminosity boost
    this.deepStars.pts.rotation.z = nowSec * 0.008 + p * 0.35;
    this.midStars.pts.rotation.z = -nowSec * 0.012 + p * 0.55;
    this.nearDust.pts.rotation.z = nowSec * 0.018 - p * 0.45;

    this.midStars.mat.size = this.midStars.baseSize * (1 + warp * 0.55);
    this.nearDust.mat.opacity = Math.min(1, this.nearDust.baseOpacity + warp * 0.28);

    this.nebulas.forEach((n, idx) => {
      n.position.x += Math.sin(nowSec * 0.22 + idx * 1.5) * 0.004;
      n.position.y += Math.cos(nowSec * 0.18 + idx * 1.1) * 0.003;
    });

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
        mats.forEach((m) => {
          if (m.map) m.map.dispose();
          m.dispose();
        });
      }
    });
    this.nebulaTexture?.dispose();
    this.starTexture?.dispose();
    this.renderer.dispose();
  }
}

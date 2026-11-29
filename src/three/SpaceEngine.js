import * as THREE from 'three';

const FLOOR_VERTEX_SHADER = `
  varying vec2 vWorldXZ;
  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldXZ = worldPos.xz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FLOOR_FRAGMENT_SHADER = `
  varying vec2 vWorldXZ;
  uniform vec2 uCameraXZ;
  uniform float uTime;

  void main() {
    vec2 rel = vWorldXZ - uCameraXZ;
    float dist = length(rel);

    // Smooth radial & horizon attenuation so there is NEVER a visible rectangular cut-off
    float radialFade = smoothstep(58.0, 6.0, dist);

    // Delicate architectural grid lines with anti-aliased width
    vec2 gridCoord = vWorldXZ * 0.28;
    vec2 gridDist = abs(fract(gridCoord - 0.5) - 0.5) / fwidth(gridCoord);
    float line = 1.0 - min(min(gridDist.x, gridDist.y), 1.0);

    // Subtle warm crimson-gold floor reflection glow ahead of the lens
    float centerGlow = exp(- (rel.x * rel.x) * 0.012) * exp(- ((rel.y + 18.0) * (rel.y + 18.0)) * 0.0035);
    float pulse = 0.88 + 0.12 * sin(uTime * 0.6);

    vec3 lineCol = mix(vec3(0.28, 0.03, 0.06), vec3(0.84, 0.72, 0.55), 0.35);
    vec3 glowCol = vec3(0.42, 0.04, 0.09) * centerGlow * pulse;

    vec3 finalCol = glowCol + lineCol * line * 0.22;
    float alpha = radialFade * (line * 0.22 + centerGlow * 0.34);

    gl_FragColor = vec4(finalCol, alpha);
  }
`;

export class SpaceEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.scrollProgress = 0;
    this.smoothProgress = 0;
    this.scrollVelocity = 0;
    this.mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
    this.isDisposed = false;
    this.isPaused = false;
    this.rafId = 0;
    this.nebulaTexture = null;
    this.starTexture = null;

    this.initScene();
    this.initStars();
    this.initCrimsonNebula();
    this.initSeamlessReflectiveFloor();
    this.bindEvents();
    this.animate();
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x050304, 0.016);

    const width = window.innerWidth || 1280;
    const height = window.innerHeight || 720;

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 220);
    this.camera.position.set(0, 0, 22);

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

  initStars() {
    const isMobile = window.innerWidth < 768;
    const count = isMobile ? 850 : 1850;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const gold = new THREE.Color(0xd6b98c);
    const crimson = new THREE.Color(0x9e1124);
    const ivory = new THREE.Color(0xf4efea);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * 96;
      positions[i3 + 1] = (Math.random() - 0.5) * 70;
      positions[i3 + 2] = 36 - Math.random() * 145;

      const pick = Math.random();
      const c = pick < 0.58 ? ivory : pick < 0.88 ? gold : crimson;
      colors[i3] = c.r;
      colors[i3 + 1] = c.g;
      colors[i3 + 2] = c.b;
    }

    const starCanvas = document.createElement('canvas');
    starCanvas.width = 64;
    starCanvas.height = 64;
    const sctx = starCanvas.getContext('2d');
    if (sctx) {
      const grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.25, 'rgba(255, 246, 232, 0.82)');
      grad.addColorStop(0.62, 'rgba(214, 185, 140, 0.18)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 64, 64);
    }
    this.starTexture = new THREE.CanvasTexture(starCanvas);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: isMobile ? 0.34 : 0.3,
      map: this.starTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.84,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.stars = new THREE.Points(geometry, material);
    this.scene.add(this.stars);
  }

  initCrimsonNebula() {
    const texCanvas = document.createElement('canvas');
    texCanvas.width = 256;
    texCanvas.height = 256;
    const ctx = texCanvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
      grad.addColorStop(0, 'rgba(158, 17, 36, 0.34)');
      grad.addColorStop(0.42, 'rgba(92, 7, 17, 0.14)');
      grad.addColorStop(0.75, 'rgba(42, 4, 10, 0.04)');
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
      [-9, 3.5, -6, 44],
      [11, -2.5, -26, 52],
      [-6, 2, -48, 58],
      [8, -1.5, -70, 56],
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

  initSeamlessReflectiveFloor() {
    const geo = new THREE.PlaneGeometry(240, 240, 1, 1);
    geo.rotateX(-Math.PI / 2);
    this.floorMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uCameraXZ: { value: new THREE.Vector2(0, 22) },
        uTime: { value: 0 },
      },
      vertexShader: FLOOR_VERTEX_SHADER,
      fragmentShader: FLOOR_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.floorMesh = new THREE.Mesh(geo, this.floorMaterial);
    this.floorMesh.position.y = -11.5;
    this.scene.add(this.floorMesh);
  }

  setScroll(progress, velocity = 0) {
    this.scrollProgress = Math.max(0, Math.min(1, Number(progress) || 0));
    this.scrollVelocity = Number(velocity) || 0;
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

    // Silky critically-damped interpolation for pointer & scroll flight
    this.mouse.x += (this.mouse.targetX - this.mouse.x) * 0.045;
    this.mouse.y += (this.mouse.targetY - this.mouse.y) * 0.045;
    this.smoothProgress += (this.scrollProgress - this.smoothProgress) * 0.075;

    const targetZ = 22 - this.smoothProgress * 58;
    this.camera.position.z = targetZ;
    this.camera.position.x = this.mouse.x * 1.15;
    this.camera.position.y = -this.mouse.y * 0.7;
    this.camera.lookAt(this.mouse.x * 0.35, -this.mouse.y * 0.25, this.camera.position.z - 22);

    // Keep floor centered beneath the camera so it never runs out of geometry
    if (this.floorMesh && this.floorMaterial) {
      this.floorMesh.position.z = this.camera.position.z - 24;
      this.floorMaterial.uniforms.uCameraXZ.value.set(
        this.camera.position.x,
        this.camera.position.z,
      );
      this.floorMaterial.uniforms.uTime.value = nowSec;
    }

    const speedBoost = Math.min(Math.abs(this.scrollVelocity) * 0.0015, 0.04);
    this.stars.rotation.z += 0.00028 + speedBoost * 0.1;
    this.stars.rotation.y = Math.sin(nowSec * 0.12) * 0.04;

    this.nebulas.forEach((n, idx) => {
      n.position.x += Math.sin(nowSec * 0.26 + idx * 1.4) * 0.003;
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

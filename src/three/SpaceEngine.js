import * as THREE from 'three';
import { createVelvetShaderMaterial } from './CurtainShader.js';

export class SpaceEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.scrollProgress = 0;
    this.scrollVelocity = 0;
    this.mouse = { x: 0, y: 0, targetX: 0, targetY: 0 };
    this.isDisposed = false;
    this.isPaused = false;
    this.rafId = 0;
    this.nebulaTexture = null;

    this.initScene();
    this.initStars();
    this.initCrimsonNebula();
    this.initReflectiveFloor();
    this.initVelvetAura();
    this.bindEvents();
    this.animate();
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x050304, 0.018);

    const width = window.innerWidth || 1280;
    const height = window.innerHeight || 720;

    this.camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 200);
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
    const count = isMobile ? 900 : 2000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    const gold = new THREE.Color(0xd6b98c);
    const crimson = new THREE.Color(0x9e1124);
    const ivory = new THREE.Color(0xf4efea);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      positions[i3] = (Math.random() - 0.5) * 95;
      positions[i3 + 1] = (Math.random() - 0.5) * 72;
      positions[i3 + 2] = (Math.random() - 0.5) * 150;

      const pick = Math.random();
      const c = pick < 0.64 ? ivory : pick < 0.88 ? gold : crimson;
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
      grad.addColorStop(0.28, 'rgba(255, 248, 236, 0.85)');
      grad.addColorStop(0.65, 'rgba(214, 185, 140, 0.22)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, 64, 64);
    }
    this.starTexture = new THREE.CanvasTexture(starCanvas);

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const material = new THREE.PointsMaterial({
      size: isMobile ? 0.36 : 0.32,
      map: this.starTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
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
      const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 128);
      grad.addColorStop(0, 'rgba(158, 17, 36, 0.45)');
      grad.addColorStop(0.45, 'rgba(92, 7, 17, 0.18)');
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
      [-10, 4, -18, 38],
      [12, -3, -34, 46],
      [0, 1, -54, 56],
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

  initReflectiveFloor() {
    const grid = new THREE.GridHelper(130, 44, 0x5c0711, 0x1a0b0e);
    grid.position.y = -11.5;
    if (Array.isArray(grid.material)) {
      grid.material.forEach((m) => {
        m.transparent = true;
        m.opacity = 0.26;
      });
    } else {
      grid.material.transparent = true;
      grid.material.opacity = 0.26;
    }
    this.floorGrid = grid;
    this.scene.add(grid);
  }

  initVelvetAura() {
    const geo = new THREE.PlaneGeometry(36, 20, 24, 12);
    this.velvetMaterial = createVelvetShaderMaterial();
    this.velvetBackdrop = new THREE.Mesh(geo, this.velvetMaterial);
    this.velvetBackdrop.position.set(0, 0, 8);
    this.scene.add(this.velvetBackdrop);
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

    this.mouse.x += (this.mouse.targetX - this.mouse.x) * 0.05;
    this.mouse.y += (this.mouse.targetY - this.mouse.y) * 0.05;

    const targetZ = 22 - this.scrollProgress * 56;
    this.camera.position.z += (targetZ - this.camera.position.z) * 0.08;
    this.camera.position.x = this.mouse.x * 1.35;
    this.camera.position.y = -this.mouse.y * 0.85;
    this.camera.lookAt(0, 0, this.camera.position.z - 20);

    const speedBoost = Math.min(Math.abs(this.scrollVelocity) * 0.002, 0.06);
    this.stars.rotation.z += 0.00038 + speedBoost * 0.14;
    this.stars.rotation.y += 0.00018;

    if (this.velvetMaterial) {
      this.velvetMaterial.uniforms.uTime.value = nowSec;
      this.velvetMaterial.uniforms.uOpen.value = Math.min(1, this.scrollProgress * 6);
      this.velvetMaterial.uniforms.uOpacity.value = Math.max(0, 0.22 - this.scrollProgress * 1.1);
      this.velvetBackdrop.visible = this.scrollProgress < 0.22;
    }

    this.nebulas.forEach((n, idx) => {
      n.position.x += Math.sin(nowSec * 0.3 + idx) * 0.004;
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
    this.renderer.dispose();
  }
}

import { gsap } from 'gsap';
import './css-book.css';

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// An alternate renderer for the same bound book and canvas page artwork.
// Perspective, double-sided leaves and the cover hinge work without WebGL.
export class CSSBookRig {
  constructor(host, textures, options = {}) {
    Object.assign(this, { host, textures, ...options });
    this.state = 'LOADING'; this.spread = 2; this.currentEditorialPage = 2;
    this.view = { zoom: 1, panX: 0, panY: 0, focus: -1 };
    this.openAmount = { value: 0 }; this.flip = { value: 0 };
    this.events = []; this.touchPoints = new Map(); this.renderCount = 0;
    this.canvas = document.createElement('div');
    this.canvas.className = 'css-book-scene'; this.canvas.tabIndex = 0;
    this.canvas.setAttribute('role', 'img');
    this.canvas.setAttribute('aria-label', 'Buku kenangan 3D. Ketuk sampul untuk membuka; geser untuk membalik halaman.');
    this.canvas.innerHTML = '<div class="css-book-volume"><div class="css-book-board css-book-back"></div><div class="css-book-edge"></div><div class="css-book-spine"></div><div class="css-book-page css-book-left"><canvas></canvas></div><div class="css-book-page css-book-right"><canvas></canvas></div><div class="css-book-cover"><div class="css-book-face css-book-front"><canvas></canvas></div><div class="css-book-face css-book-inside"><canvas></canvas></div></div><div class="css-book-leaf" hidden><div class="css-book-face css-book-leaf-front"><canvas></canvas></div><div class="css-book-face css-book-leaf-back"><canvas></canvas></div></div></div>';
    this.volume = this.canvas.querySelector('.css-book-volume');
    this.cover = this.canvas.querySelector('.css-book-cover');
    this.leaf = this.canvas.querySelector('.css-book-leaf');
    this.left = this.canvas.querySelector('.css-book-left canvas');
    this.right = this.canvas.querySelector('.css-book-right canvas');
    this.front = this.canvas.querySelector('.css-book-front canvas');
    this.inside = this.canvas.querySelector('.css-book-inside canvas');
    this.leafFront = this.canvas.querySelector('.css-book-leaf-front canvas');
    this.leafBack = this.canvas.querySelector('.css-book-leaf-back canvas');
    host.append(this.canvas); host.classList.add('css-book-host');
    this.listen(this.canvas, 'pointerdown', (e) => this.pointerDown(e));
    this.listen(this.canvas, 'pointermove', (e) => this.pointerMove(e));
    this.listen(this.canvas, 'pointerup', (e) => this.pointerUp(e));
    this.listen(this.canvas, 'pointercancel', () => this.cancelDrag());
    this.listen(this.canvas, 'lostpointercapture', () => this.cancelDrag());
    this.listen(this.canvas, 'contextmenu', (e) => e.preventDefault());
    this.listen(this.canvas, 'wheel', (e) => this.wheel(e), { passive: false });
    this.listen(window, 'blur', () => this.cancelDrag());
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host); this.resize();
  }
  listen(element, type, callback, options) {
    element.addEventListener(type, callback, options);
    this.events.push(() => element.removeEventListener(type, callback, options));
  }
  setState(state) { if (!this.disposed) { this.state = state; this.onState?.(state); } }
  paint(canvas, texture, page) {
    if (this.disposed) return;
    const image = texture?.image;
    if (!image?.width || !image.height) throw new Error('Gambar halaman buku belum siap.');
    canvas.width = image.width; canvas.height = image.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Browser belum dapat menggambar halaman buku.');
    context.drawImage(image, 0, 0); canvas.dataset.page = String(page);
    canvas.setAttribute('aria-label', page === 1 ? 'Sampul buku XII IPS' : `Halaman ${page}`);
  }
  async init() {
    const [cover, inside] = await Promise.all([this.textures.cover(), this.textures.endpaper()]);
    if (this.disposed) return;
    this.paint(this.front, cover, 1); this.paint(this.inside, inside, 0);
    await this.setPages(2);
    this.setState('CLOSED_IDLE'); this.renderPose();
  }
  async setPages(base) {
    this.textures.pinPages([base, base + 1]);
    const pages = await Promise.all([this.textures.page(base), base < 12 ? this.textures.page(base + 1) : this.textures.endpaper()]);
    if (this.disposed) return;
    this.paint(this.left, pages[0], base); this.paint(this.right, pages[1], base < 12 ? base + 1 : 0);
  }
  tween(target, values) {
    return new Promise((resolve) => {
      gsap.to(target, { ...values, onUpdate: () => this.renderPose(), onComplete: resolve, onInterrupt: resolve });
    });
  }
  async open() {
    if (this.disposed || this.state !== 'CLOSED_IDLE') return;
    this.currentEditorialPage = 2; this.spread = 2; this.resetView(false);
    this.setState('OPENING'); this.onTurn?.();
    await this.tween(this.openAmount, { value: 1, duration: this.reducedMotion ? .01 : .85, ease: 'power2.inOut' });
    if (this.disposed) return;
    this.setState('READING'); this.onPage?.(2); this.renderPose();
  }
  async close() {
    if (this.disposed || this.state !== 'READING') return;
    this.setState('CLOSING'); this.cancelDrag(); this.resetView(false); this.onTurn?.();
    await this.tween(this.openAmount, { value: 0, duration: this.reducedMotion ? .01 : .75, ease: 'power2.inOut' });
    if (this.disposed) return;
    this.spread = 2; this.currentEditorialPage = 2; this.view.focus = -1;
    await this.setPages(2); this.onPage?.(2); this.setState('CLOSED_IDLE'); this.renderPose();
  }
  async goTo(page) {
    if (this.disposed || this.state !== 'READING') return;
    page = clamp(Number(page), 2, 12);
    if (!Number.isInteger(page) || page === this.currentEditorialPage) return;
    const base = 2 + 2 * Math.floor((page - 2) / 2);
    if (base === this.spread) {
      this.setState('FOCUSING');
      await this.tween(this.view, { focus: page % 2 ? 1 : -1, duration: this.reducedMotion ? .01 : .32, ease: 'power2.inOut' });
    } else {
      this.setState('PREPARING');
      const forward = base > this.spread;
      const frontPage = forward ? this.spread + 1 : base + 1;
      const backPage = forward ? base : this.spread;
      this.textures.pinPages([this.spread, this.spread + 1, base, base + 1]);
      const faces = await Promise.all([this.textures.page(frontPage), this.textures.page(backPage)]);
      if (this.disposed) return;
      this.paint(this.leafFront, faces[0], frontPage); this.paint(this.leafBack, faces[1], backPage);
      if (forward) this.paint(this.right, base < 12 ? await this.textures.page(base + 1) : await this.textures.endpaper(), base < 12 ? base + 1 : 0);
      else this.paint(this.left, await this.textures.page(base), base);
      this.leaf.hidden = false; this.flip.value = forward ? 0 : 1;
      this.setState('SETTLING'); this.onTurn?.();
      await Promise.all([
        this.tween(this.flip, { value: forward ? 1 : 0, duration: this.reducedMotion ? .01 : .65, ease: 'power2.inOut' }),
        this.tween(this.view, { focus: page % 2 ? 1 : -1, duration: this.reducedMotion ? .01 : .65, ease: 'power2.inOut' }),
      ]);
      if (this.disposed) return;
      this.spread = base; await this.setPages(base); this.leaf.hidden = true;
    }
    if (this.disposed) return;
    this.currentEditorialPage = page; this.setState('READING'); this.onPage?.(page); this.renderPose();
  }
  next() { return this.goTo(Math.min(12, this.isMobile ? this.currentEditorialPage + 1 : this.spread + 2)); }
  previous() { return this.goTo(Math.max(2, this.isMobile ? this.currentEditorialPage - 1 : this.spread - 2)); }
  resize() {
    if (this.disposed) return;
    const rect = this.host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this.width = rect.width; this.height = rect.height;
    const mobile = rect.width < 760;
    if (this.isMobile !== mobile) { this.isMobile = mobile; this.view.focus = this.currentEditorialPage % 2 ? 1 : -1; }
    this.renderPose();
  }
  renderPose() {
    if (this.disposed || this.paused || !this.width) return;
    const p = this.openAmount.value, w = this.width, h = this.height, mobile = this.isMobile;
    const closedTop = mobile ? (h < 700 ? 185 : 205) : 115;
    const closedBottom = mobile ? 158 : 110;
    const openTop = mobile ? 139 : 135, openBottom = mobile ? (this.currentEditorialPage === 11 ? 214 : 180) : 145;
    const closedHeight = Math.max(100, Math.min((h - closedTop - closedBottom) * .93, w * (mobile ? .84 : .30) * 1.25));
    const openHeight = Math.max(100, Math.min((h - openTop - openBottom) * .96, w * (mobile ? .91 : .43) * 1.25));
    this.pageHeight = closedHeight * (1 - p) + openHeight * p;
    this.pageWidth = this.pageHeight / 1.25;
    const centerY = (closedTop + h - closedBottom) / 2 * (1 - p) + (openTop + h - openBottom) / 2 * p;
    const zoom = 1 + (this.view.zoom - 1) * p;
    const focus = -.5 * this.pageWidth * ((1 - p) + (mobile ? this.view.focus * p : 0)) * zoom;
    const centerX = w * ((mobile ? .5 : .715) * (1 - p) + .5 * p);
    this.volume.style.width = `${this.pageWidth * 2}px`; this.volume.style.height = `${this.pageHeight}px`;
    this.volume.style.left = `${centerX}px`; this.volume.style.top = `${centerY}px`;
    this.volume.style.transform = `translate3d(calc(-50% + ${focus + this.view.panX * p}px),calc(-50% + ${this.view.panY * p}px),0) scale(${zoom}) rotateX(${6 - p * 3}deg) rotateZ(${-4 * (1 - p)}deg)`;
    this.cover.style.transform = `translateZ(${8 - p * 15}px) rotateY(${-180 * p}deg)`;
    this.cover.style.pointerEvents = p > .95 ? 'none' : '';
    this.leaf.style.transform = `translateZ(12px) rotateY(${-180 * this.flip.value}deg)`;
    this.volume.classList.toggle('is-open', p > .001); this.renderCount++;
  }
  pointerDown(event) {
    if (this.paused || this.disposed) return;
    if (event.pointerType === 'touch') this.touchPoints.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.touchPoints.size === 2 && this.state === 'READING') {
      const [a, b] = [...this.touchPoints.values()];
      this.pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom: this.view.zoom, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, panX: this.view.panX, panY: this.view.panY };
      this.press = null; this.canvas.setPointerCapture?.(event.pointerId); return;
    }
    const face = event.target.closest('canvas[data-page]');
    if (!face || !['READING', 'CLOSED_IDLE'].includes(this.state)) return;
    this.press = { x: event.clientX, y: event.clientY, face, pan: event.button === 2 || (event.shiftKey && this.view.zoom > 1), panX: this.view.panX, panY: this.view.panY };
    this.canvas.setPointerCapture?.(event.pointerId);
  }
  pointerMove(event) {
    if (this.touchPoints.has(event.pointerId)) this.touchPoints.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.pinch && this.touchPoints.size === 2) {
      const [a, b] = [...this.touchPoints.values()];
      this.view.zoom = clamp(this.pinch.zoom * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(1, this.pinch.distance), 1, 2.6);
      this.view.panX = clamp(this.pinch.panX + (a.x + b.x) / 2 - this.pinch.x, -this.pageWidth, this.pageWidth);
      this.view.panY = clamp(this.pinch.panY + (a.y + b.y) / 2 - this.pinch.y, -this.pageHeight, this.pageHeight);
      this.renderPose();
    } else if (this.press?.pan) {
      this.view.panX = clamp(this.press.panX + event.clientX - this.press.x, -this.pageWidth, this.pageWidth);
      this.view.panY = clamp(this.press.panY + event.clientY - this.press.y, -this.pageHeight, this.pageHeight);
      this.renderPose();
    }
  }
  pointerUp(event) {
    const press = this.press; this.press = null;
    this.touchPoints.delete(event.pointerId);
    if (this.pinch) { if (this.touchPoints.size < 2) this.pinch = null; return; }
    if (this.canvas.hasPointerCapture?.(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
    if (!press || press.pan || this.paused) return;
    const dx = event.clientX - press.x, dy = event.clientY - press.y;
    if (this.state === 'CLOSED_IDLE' && Math.hypot(dx, dy) < 18) { this.open(); return; }
    if (this.state !== 'READING') return;
    if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(dy) * 1.2) { dx < 0 ? this.next() : this.previous(); return; }
    if (Math.hypot(dx, dy) < 14) {
      const rect = press.face.getBoundingClientRect();
      this.onAction?.(Number(press.face.dataset.page), { x: clamp((event.clientX - rect.left) / rect.width, 0, 1), y: 1 - clamp((event.clientY - rect.top) / rect.height, 0, 1) });
    }
  }
  cancelDrag() { this.press = this.pinch = null; this.touchPoints.clear(); }
  wheel(event) {
    if (this.state !== 'READING' || this.paused) return;
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) { this.zoomBy(event.deltaY < 0 ? .12 : -.12); return; }
    this.wheelTravel = (this.wheelTravel || 0) + event.deltaY;
    if (Math.abs(this.wheelTravel) > 65) { const forward = this.wheelTravel > 0; this.wheelTravel = 0; forward ? this.next() : this.previous(); }
  }
  zoomBy(amount) {
    if (this.state !== 'READING') return;
    gsap.killTweensOf(this.view);
    return this.tween(this.view, { zoom: clamp(this.view.zoom + amount, 1, 2.6), duration: this.reducedMotion ? .01 : .2, ease: 'power2.out' });
  }
  resetView(animated = true) {
    gsap.killTweensOf(this.view);
    const values = { zoom: 1, panX: 0, panY: 0, focus: this.currentEditorialPage % 2 ? 1 : -1 };
    if (animated) return this.tween(this.view, { ...values, duration: this.reducedMotion ? .01 : .2, ease: 'power2.out' });
    Object.assign(this.view, values); this.renderPose();
  }
  pause(value) { this.paused = value; if (value) this.cancelDrag(); else this.resize(); }
  applySettings() { this.renderPose(); }
  invalidate() { this.renderPose(); }
  async refresh() { this.paint(this.front, await this.textures.cover(), 1); await this.setPages(this.spread); this.renderPose(); }
  metrics() { return { renderer: 'css-3d', quality: 'lite', renderCount: this.renderCount, textures: this.textures.cache.size, averageFpsWhileRendering: null }; }
  dispose() {
    if (this.disposed) return;
    this.disposed = true; this.cancelDrag(); this.resizeObserver?.disconnect(); this.events.forEach((remove) => remove());
    [this.view, this.flip, this.openAmount].forEach((target) => gsap.killTweensOf(target));
    this.canvas.remove(); this.host.classList.remove('css-book-host');
  }
}

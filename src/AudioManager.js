export class AudioManager {
  constructor(settings = {}) {
    this.enabled = false;
    this.ctx = null;
    this.music = null;
    this.updateSettings(settings);
  }

  updateSettings(settings = {}) {
    this.allowed = settings.audioEnabled !== false;
    this.volume = Math.max(0, Math.min(1, Number(settings.volume ?? 0.2)));
    this.url = settings.audioUrl || '';
    if (!this.allowed) this.stop();
    if (this.music) {
      this.music.volume = this.volume;
      if (this.url && !this.music.src.endsWith(this.url)) this.music.src = this.url;
      if (!this.url) {
        this.music.pause();
        this.music = null;
      }
    }
  }

  async toggle() {
    if (!this.allowed) return false;
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.stop();
      return false;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx ||= new AudioCtx();
        if (this.ctx.state === 'suspended') await this.ctx.resume();
      }
    } catch {
      /* Web Audio optional */
    }
    if (this.url) {
      this.music ||= new Audio(this.url);
      this.music.loop = true;
      this.music.volume = this.volume;
      await this.music.play().catch(() => {});
    } else {
      this.tick();
    }
    return this.enabled;
  }

  /** Subtle film-projector / shutter click on user-initiated transitions when enabled. */
  tick() {
    if (!this.enabled || !this.allowed || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(72, now + 0.045);
      gain.gain.setValueAtTime(Math.max(0.015, this.volume * 0.08), now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    } catch {
      /* noop */
    }
  }

  pauseForVideo(paused) {
    if (!this.music || !this.enabled) return;
    if (paused) this.music.pause();
    else this.music.play().catch(() => {});
  }

  stop() {
    this.enabled = false;
    this.music?.pause();
  }

  dispose() {
    this.stop();
    if (this.music) {
      this.music.removeAttribute('src');
      this.music = null;
    }
    this.ctx?.close?.().catch(() => {});
    this.ctx = null;
  }
}

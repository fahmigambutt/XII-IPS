import { selectPlayableReel } from '../data/selectors.js';
import {
  ICONS,
  escapeHTML as esc,
  formatDateID,
  safeAudioURL,
  safeImageURL,
  safePosition,
  safeVideoURL,
} from '../utils/dom.js';

/**
 * Renders and mounts the Memory Cinema screening experience.
 * Supports authentic video playback AND curated photo-reel slideshow with user-controlled duration,
 * scrubbing, captions, fullscreen, loading/error states, and strictly opt-in audio (never autoplays sound).
 */
export function renderMemoryCinemaMarkup(content, memories) {
  const reel = selectPlayableReel(memories);
  if (!reel.combined.length) {
    return `
      <section class="af-cinema-empty" data-reveal-section aria-labelledby="cinema-empty-title">
        <div class="af-cinema-frame af-cinema-frame--empty">
          <div class="af-cinema-bars" aria-hidden="true"></div>
          <span class="af-kicker">MEMORY CINEMA · STANDBY</span>
          <h2 id="cinema-empty-title" class="af-serif">Ruang Pemutaran Dokumentasi</h2>
          <p>Belum ada foto atau video dokumentasi asli yang diunggah ke arsip. Begitu dokumentasi ditambahkan melalui Ruang Pengelola, pemutar sinematik dengan timeline, kontrol durasi, teks keterangan, dan mode layar penuh akan aktif otomatis tanpa media palsu.</p>
          <div class="af-hero-actions">
            <a href="#people" class="af-btn af-btn--primary">Lihat 32 Anggota Kelas ${ICONS.arrowRight}</a>
            <a href="#admin" class="af-btn af-btn--ghost">Buka Ruang Pengelola</a>
          </div>
        </div>
      </section>
    `;
  }

  const hasVideos = reel.videos.length > 0;
  const hasPhotos = reel.photos.length > 0;
  const hasSoundtrack = Boolean(safeAudioURL(content?.settings?.audioUrl));
  const defaultDuration = Number(content?.settings?.slideSeconds) || 5;

  return `
    <section class="af-cinema" data-cinema-root aria-label="Memory Cinema Player">
      <div class="af-cinema-head">
        <div>
          <span class="af-kicker">MEMORY CINEMA · SCREENING ROOM</span>
          <h2 class="af-serif af-section-title">Pemutaran Dokumentasi Kelas</h2>
        </div>
        <div class="af-cinema-modes" role="tablist" aria-label="Mode pemutaran">
          <button type="button" role="tab" class="af-chip is-active" data-cinema-mode="combined" aria-selected="true">Semua (${reel.combined.length})</button>
          ${hasVideos ? `<button type="button" role="tab" class="af-chip" data-cinema-mode="videos" aria-selected="false">Video (${reel.videos.length})</button>` : ''}
          ${hasPhotos ? `<button type="button" role="tab" class="af-chip" data-cinema-mode="photos" aria-selected="false">Slideshow Foto (${reel.photos.length})</button>` : ''}
        </div>
      </div>

      <div class="af-cinema-stage" data-cinema-stage>
        <div class="af-cinema-viewport" data-cinema-viewport></div>
        <div class="af-cinema-loading" data-cinema-loading hidden role="status">Memuat media…</div>
        <div class="af-cinema-error" data-cinema-error hidden role="alert">
          <p>Media ini belum dapat diputar atau format tidak didukung browser.</p>
          <button type="button" class="af-btn af-btn--ghost" data-cinema-next>Lewati ke frame berikutnya ${ICONS.arrowRight}</button>
        </div>

        <div class="af-cinema-caption" data-cinema-caption>
          <span class="af-mono" data-cinema-counter>01 / 01</span>
          <strong data-cinema-title></strong>
          <p data-cinema-sub></p>
        </div>

        <div class="af-cinema-controls">
          <div class="af-cinema-timeline">
            <label class="sr-only" for="cinema-seek">Posisi waktu pemutaran</label>
            <input id="cinema-seek" type="range" min="0" max="100" step="0.5" value="0" data-cinema-seek />
            <span class="af-mono" data-cinema-time>00:00</span>
          </div>

          <div class="af-cinema-bar">
            <div class="af-cinema-left">
              <button type="button" class="af-icon-btn" data-cinema-prev aria-label="Dokumentasi sebelumnya">${ICONS.arrowLeft}</button>
              <button type="button" class="af-btn af-btn--primary af-cinema-play" data-cinema-toggle aria-label="Putar dokumentasi">
                ${ICONS.play} <span data-cinema-play-label>Putar</span>
              </button>
              <button type="button" class="af-icon-btn" data-cinema-next aria-label="Dokumentasi berikutnya">${ICONS.arrowRight}</button>
            </div>

            <div class="af-cinema-right">
              <label class="af-cinema-select" title="Durasi tiap foto pada slideshow">
                <span class="af-mono">SLIDE</span>
                <select data-cinema-duration aria-label="Durasi slide foto">
                  ${[3, 5, 8, 12]
                    .map((sec) => `<option value="${sec}" ${sec === defaultDuration ? 'selected' : ''}>${sec} dtk</option>`)
                    .join('')}
                </select>
              </label>

              <button type="button" class="af-chip is-active" data-cinema-captions-toggle aria-pressed="true">Caption</button>

              <div class="af-cinema-audio-group">
                <button type="button" class="af-icon-btn" data-cinema-mute aria-label="Aktifkan suara" title="${hasSoundtrack ? 'Suara video / musik latar' : 'Suara video'}">
                  ${ICONS.soundOff}
                </button>
                <label class="sr-only" for="cinema-vol">Volume suara</label>
                <input id="cinema-vol" class="af-cinema-vol" type="range" min="0" max="1" step="0.05" value="${Number(content?.settings?.volume ?? 0.5)}" data-cinema-volume />
              </div>

              <button type="button" class="af-icon-btn" data-cinema-fullscreen aria-label="Layar penuh">${ICONS.expand}</button>
            </div>
          </div>
        </div>
      </div>

      <div class="af-cinema-strip" data-cinema-strip role="list" aria-label="Daftar putar dokumentasi"></div>
    </section>
  `;
}

export function mountMemoryCinema(container, { content, memories, autoplaySlideshow = false } = {}) {
  const root = container.querySelector('[data-cinema-root]');
  if (!root) return () => {};

  const reelMap = selectPlayableReel(memories);
  let mode = 'combined';
  let playlist = reelMap.combined;
  let index = 0;
  let playing = false;
  let muted = true; // Never autoplay audio
  let volume = Math.max(0, Math.min(1, Number(content?.settings?.volume ?? 0.5)));
  let slideDurationMs = (Number(content?.settings?.slideSeconds) || 5) * 1000;
  let slideElapsedMs = 0;
  let rafId = 0;
  let lastTick = 0;
  let captionsVisible = true;

  const stage = root.querySelector('[data-cinema-stage]');
  const viewport = root.querySelector('[data-cinema-viewport]');
  const loadingEl = root.querySelector('[data-cinema-loading]');
  const errorEl = root.querySelector('[data-cinema-error]');
  const captionBox = root.querySelector('[data-cinema-caption]');
  const counterEl = root.querySelector('[data-cinema-counter]');
  const titleEl = root.querySelector('[data-cinema-title]');
  const subEl = root.querySelector('[data-cinema-sub]');
  const seekEl = root.querySelector('[data-cinema-seek]');
  const timeEl = root.querySelector('[data-cinema-time]');
  const toggleBtn = root.querySelector('[data-cinema-toggle]');
  const muteBtn = root.querySelector('[data-cinema-mute]');
  const stripEl = root.querySelector('[data-cinema-strip]');

  const soundtrackUrl = safeAudioURL(content?.settings?.audioUrl);
  const bgAudio = soundtrackUrl ? new Audio(soundtrackUrl) : null;
  if (bgAudio) {
    bgAudio.loop = true;
    bgAudio.volume = volume;
  }

  const fmtSeconds = (sec) => {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };

  const stopTimer = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const syncPlayButton = () => {
    if (!toggleBtn) return;
    toggleBtn.innerHTML = `${playing ? ICONS.pause : ICONS.play} <span>${playing ? 'Jeda' : 'Putar'}</span>`;
    toggleBtn.setAttribute('aria-label', playing ? 'Jeda pemutaran' : 'Putar dokumentasi');
  };

  const syncAudioState = () => {
    if (muteBtn) {
      muteBtn.innerHTML = muted ? ICONS.soundOff : ICONS.soundOn;
      muteBtn.setAttribute('aria-label', muted ? 'Aktifkan suara' : 'Bisukan suara');
    }
    const activeVideo = viewport.querySelector('video');
    if (activeVideo) {
      activeVideo.muted = muted;
      activeVideo.volume = volume;
    }
    if (bgAudio) {
      bgAudio.volume = volume;
      if (!muted && playing && !activeVideo) bgAudio.play().catch(() => {});
      else bgAudio.pause();
    }
  };

  const renderStrip = () => {
    stripEl.innerHTML = playlist
      .map((item, i) => {
        const thumb = safeImageURL(item.thumb || item.photo);
        return `
          <button
            type="button"
            role="listitem"
            class="af-cinema-thumb ${i === index ? 'is-active' : ''}"
            data-cinema-jump="${i}"
            aria-label="Putar ${esc(item.displayTitle)}"
          >
            <div class="af-cinema-thumb-media">
              ${thumb ? `<img src="${esc(thumb)}" alt="" loading="lazy" style="object-position:${safePosition(item.position)}"/>` : `<span class="af-mono">${item.type.toUpperCase()}</span>`}
            </div>
            <span class="af-cinema-thumb-title">${esc(item.displayTitle)}</span>
          </button>
        `;
      })
      .join('');
  };

  const stepSlide = (now) => {
    rafId = 0;
    if (!playing) return;
    const item = playlist[index];
    if (!item || (item.type === 'video' && safeVideoURL(item.video))) return;
    const dt = lastTick ? Math.min(100, now - lastTick) : 16;
    lastTick = now;
    slideElapsedMs += dt;
    const pct = Math.min(100, (slideElapsedMs / slideDurationMs) * 100);
    seekEl.value = String(pct);
    timeEl.textContent = `${fmtSeconds(slideElapsedMs / 1000)} / ${fmtSeconds(slideDurationMs / 1000)}`;
    if (slideElapsedMs >= slideDurationMs) {
      goTo((index + 1) % playlist.length, true);
      return;
    }
    rafId = requestAnimationFrame(stepSlide);
  };

  function loadCurrent() {
    stopTimer();
    const oldVideo = viewport.querySelector('video');
    if (oldVideo) {
      oldVideo.pause();
      oldVideo.removeAttribute('src');
    }
    errorEl.hidden = true;
    loadingEl.hidden = true;
    slideElapsedMs = 0;
    lastTick = 0;
    seekEl.value = '0';

    const item = playlist[index];
    if (!item) return;

    counterEl.textContent = `${String(index + 1).padStart(2, '0')} / ${String(playlist.length).padStart(2, '0')}`;
    titleEl.textContent = item.displayTitle;
    const metaParts = [item.categoryMeta?.label, formatDateID(item.date), item.caption !== item.displayTitle ? item.caption : ''].filter(Boolean);
    subEl.textContent = metaParts.join(' · ');

    const videoUrl = safeVideoURL(item.video);
    const photoUrl = safeImageURL(item.photo || item.thumb);

    if (videoUrl) {
      loadingEl.hidden = false;
      viewport.innerHTML = `
        <video
          class="af-cinema-media"
          playsinline
          preload="metadata"
          ${photoUrl ? `poster="${esc(photoUrl)}"` : ''}
          src="${esc(videoUrl)}"
        ></video>
      `;
      const video = viewport.querySelector('video');
      video.muted = muted;
      video.volume = volume;
      video.addEventListener('loadedmetadata', () => {
        loadingEl.hidden = true;
        timeEl.textContent = `00:00 / ${fmtSeconds(video.duration)}`;
      });
      video.addEventListener('canplay', () => {
        loadingEl.hidden = true;
      });
      video.addEventListener('timeupdate', () => {
        if (video.duration > 0) {
          seekEl.value = String((video.currentTime / video.duration) * 100);
          timeEl.textContent = `${fmtSeconds(video.currentTime)} / ${fmtSeconds(video.duration)}`;
        }
      });
      video.addEventListener('ended', () => {
        if (playlist.length > 1) goTo((index + 1) % playlist.length, true);
        else { playing = false; syncPlayButton(); syncAudioState(); }
      });
      video.addEventListener('error', () => {
        loadingEl.hidden = true;
        errorEl.hidden = false;
      });
      if (playing) {
        video.play().catch(() => {
          playing = false;
          syncPlayButton();
        });
      }
    } else if (photoUrl) {
      viewport.innerHTML = `
        <img
          class="af-cinema-media af-cinema-photo"
          src="${esc(photoUrl)}"
          alt="${esc(item.alt || item.displayTitle)}"
          style="object-position: ${safePosition(item.position)}"
        />
      `;
      timeEl.textContent = `00:00 / ${fmtSeconds(slideDurationMs / 1000)}`;
      if (playing) {
        lastTick = performance.now();
        rafId = requestAnimationFrame(stepSlide);
      }
    }

    stripEl.querySelectorAll('[data-cinema-jump]').forEach((btn, i) => {
      btn.classList.toggle('is-active', i === index);
    });
    syncAudioState();
  }

  function goTo(nextIndex, keepPlaying = playing) {
    if (!playlist.length) return;
    index = ((nextIndex % playlist.length) + playlist.length) % playlist.length;
    playing = keepPlaying;
    syncPlayButton();
    loadCurrent();
  }

  const onClick = async (event) => {
    const modeBtn = event.target.closest('[data-cinema-mode]');
    if (modeBtn) {
      const nextMode = modeBtn.dataset.cinemaMode;
      if (reelMap[nextMode]?.length) {
        mode = nextMode;
        playlist = reelMap[mode];
        index = 0;
        root.querySelectorAll('[data-cinema-mode]').forEach((b) => {
          const active = b.dataset.cinemaMode === mode;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        renderStrip();
        loadCurrent();
      }
      return;
    }

    if (event.target.closest('[data-cinema-toggle]')) {
      playing = !playing;
      syncPlayButton();
      const video = viewport.querySelector('video');
      if (video) {
        if (playing) await video.play().catch(() => { playing = false; syncPlayButton(); });
        else video.pause();
      } else if (playing) {
        lastTick = performance.now();
        rafId = requestAnimationFrame(stepSlide);
      } else {
        stopTimer();
      }
      syncAudioState();
      return;
    }

    if (event.target.closest('[data-cinema-prev]')) {
      goTo(index - 1, playing);
      return;
    }
    if (event.target.closest('[data-cinema-next]')) {
      goTo(index + 1, playing);
      return;
    }
    const jumpBtn = event.target.closest('[data-cinema-jump]');
    if (jumpBtn) {
      goTo(Number(jumpBtn.dataset.cinemaJump), true);
      return;
    }
    if (event.target.closest('[data-cinema-mute]')) {
      muted = !muted;
      syncAudioState();
      return;
    }
    const capBtn = event.target.closest('[data-cinema-captions-toggle]');
    if (capBtn) {
      captionsVisible = !captionsVisible;
      capBtn.classList.toggle('is-active', captionsVisible);
      capBtn.setAttribute('aria-pressed', String(captionsVisible));
      captionBox.hidden = !captionsVisible;
      return;
    }
    if (event.target.closest('[data-cinema-fullscreen]')) {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await stage.requestFullscreen();
      } catch {
        /* ignore unsupported fullscreen */
      }
    }
  };

  const onInput = (event) => {
    if (event.target.matches('[data-cinema-seek]')) {
      const pct = Number(event.target.value) / 100;
      const video = viewport.querySelector('video');
      if (video && Number.isFinite(video.duration) && video.duration > 0) {
        video.currentTime = pct * video.duration;
      } else {
        slideElapsedMs = pct * slideDurationMs;
        timeEl.textContent = `${fmtSeconds(slideElapsedMs / 1000)} / ${fmtSeconds(slideDurationMs / 1000)}`;
      }
    }
    if (event.target.matches('[data-cinema-volume]')) {
      volume = Number(event.target.value);
      if (volume > 0 && muted) muted = false;
      syncAudioState();
    }
    if (event.target.matches('[data-cinema-duration]')) {
      slideDurationMs = Number(event.target.value) * 1000;
      slideElapsedMs = Math.min(slideElapsedMs, slideDurationMs - 100);
    }
  };

  root.addEventListener('click', onClick);
  root.addEventListener('input', onInput);
  renderStrip();
  playing = Boolean(autoplaySlideshow);
  syncPlayButton();
  loadCurrent();

  return () => {
    stopTimer();
    const v = viewport.querySelector('video');
    if (v) { v.pause(); v.removeAttribute('src'); }
    if (bgAudio) { bgAudio.pause(); bgAudio.removeAttribute('src'); }
    root.removeEventListener('click', onClick);
    root.removeEventListener('input', onInput);
  };
}

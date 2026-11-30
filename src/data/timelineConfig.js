/**
 * Strictly non-overlapping normalized scroll windows [0..1] for all 6 rooms.
 * Every adjacent pair has a pure deep-space camera warp gap (end_k < start_{k+1})
 * so zero remnants of a previous room can ever appear during or after a transition.
 */
export const ROOM_WINDOWS = {
  room1: { start: 0.0, end: 0.145 },
  room2: {
    start: 0.162,
    enterEnd: 0.192,
    exitStart: 0.248,
    end: 0.275,
    focus: 0.215,
  },
  room3: {
    start: 0.292,
    enterEnd: 0.315,
    exitStart: 0.59,
    end: 0.615,
  },
  room4: {
    start: 0.632,
    enterEnd: 0.655,
    exitStart: 0.752,
    end: 0.775,
    focus: 0.66,
  },
  room5: {
    start: 0.792,
    enterEnd: 0.815,
    exitStart: 0.872,
    end: 0.895,
    focus: 0.835,
  },
  room6: {
    start: 0.91,
    curtainStart: 0.954,
    curtainEnd: 0.988,
    end: 1.0,
    focus: 0.998,
  },
};

export const clamp01 = (v) => Math.max(0, Math.min(1, v));

export const rangeProgress = (p, a, b) => clamp01((p - a) / Math.max(0.0001, b - a));

export const easeOutCubic = (t) => 1 - Math.pow(1 - clamp01(t), 3);

export const easeInCubic = (t) => {
  const c = clamp01(t);
  return c * c * c;
};

export const easeInOutCubic = (t) => {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
};

/**
 * Applies a 3D spatial enter / plateau / exit envelope directly to a room DOM node.
 * Returns { visible, enter, exit } so rooms can optimize child updates.
 */
export function applyStageEnvelope(el, p, win, prefersReduced = false) {
  if (!el) return { visible: false, enter: 0, exit: 0 };

  if (p < win.start || p > win.end) {
    if (el.style.visibility !== 'hidden') {
      el.style.visibility = 'hidden';
      el.style.opacity = '0';
      el.style.pointerEvents = 'none';
      el.dataset.interactive = 'false';
    }
    return { visible: false, enter: 0, exit: 0 };
  }

  const enterRaw = rangeProgress(p, win.start, win.enterEnd);
  const exitRaw = rangeProgress(p, win.exitStart, win.end);
  const enter = easeOutCubic(enterRaw);
  const exit = easeInCubic(exitRaw);

  const opacity = clamp01(Math.min(enter, 1 - exit));
  el.style.visibility = opacity > 0.004 ? 'visible' : 'hidden';
  el.style.opacity = opacity.toFixed(4);
  el.style.pointerEvents = 'none';
  el.dataset.interactive = opacity > 0.45 ? 'true' : 'false';

  if (prefersReduced || (enterRaw >= 1 && exitRaw <= 0)) {
    el.style.transform = 'none';
  } else if (enterRaw < 1) {
    const inv = 1 - enter;
    const ty = (inv * 28).toFixed(1);
    const tz = (-inv * 190).toFixed(1);
    const sc = (0.86 + enter * 0.14).toFixed(4);
    el.style.transform = `translate3d(0px, ${ty}px, ${tz}px) scale(${sc})`;
  } else {
    const ty = (-exit * 24).toFixed(1);
    const tz = (exit * 190).toFixed(1);
    const sc = (1 + exit * 0.14).toFixed(4);
    el.style.transform = `translate3d(0px, ${ty}px, ${tz}px) scale(${sc})`;
  }

  return { visible: opacity > 0.004, enter, exit };
}

const VERT_SRC = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAG_SRC = `#version 300 es
precision mediump float;
in vec2 v_uv;
uniform float u_time;
uniform vec2 u_pointer;
uniform vec2 u_res;
uniform float u_motes;
out vec4 outColor;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec2 aspect = vec2(u_res.x / max(u_res.y, 1.0), 1.0);
  vec2 uv = v_uv;
  vec2 p = (uv - u_pointer) * aspect;

  // Anamorphic tungsten projection beam + subtle obsidian depth
  float beam = exp(-length(vec2(p.x * 0.55, p.y * 1.45)) * 2.8);
  float sweep = exp(-abs((uv.y - 0.56) + sin(uv.x * 2.6 + u_time * 0.18) * 0.14) * 5.5);

  vec3 carbon = vec3(0.027, 0.027, 0.031);
  vec3 obsidian = vec3(0.062, 0.066, 0.082);
  vec3 tungsten = vec3(0.831, 0.639, 0.349);

  vec3 col = mix(carbon, obsidian, smoothstep(0.0, 0.9, uv.y));
  col += tungsten * (beam * 0.11 + sweep * 0.055);

  // Subtle archival film dust motes (disabled when particles=false)
  if (u_motes > 0.5) {
    vec2 grid = uv * vec2(26.0, 16.0) + vec2(u_time * 0.08, -u_time * 0.12);
    vec2 id = floor(grid);
    vec2 f = fract(grid) - 0.5;
    float rnd = hash(id);
    if (rnd > 0.86) {
      vec2 offset = vec2(fract(rnd * 13.7) - 0.5, fract(rnd * 29.3) - 0.5) * 0.45;
      float d = length(f - offset);
      float spark = smoothstep(0.09, 0.01, d) * (0.35 + 0.35 * sin(u_time * 1.1 + rnd * 20.0));
      col += tungsten * spark * 0.22;
    }
  }

  outColor = vec4(col, 0.88);
}`;

/**
 * Selective WebGL2 atmospheric projection stage for the Hero section only.
 * Automatically pauses off-screen or in hidden tabs, falls back cleanly to CSS,
 * and explicitly frees shaders, program, and buffers on unmount.
 */
export function mountHeroWebGLStage(canvas, { motion, particles = true } = {}) {
  if (!canvas) return { dispose() {} };
  const stageHost = canvas.closest('[data-hero-stage]') || canvas.parentElement;
  if (!motion || motion.tier === 'reduced' || motion.tier === 'minimal') {
    canvas.hidden = true;
    stageHost?.setAttribute('data-webgl', 'fallback');
    return { dispose() {} };
  }

  let gl;
  try {
    gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
      preserveDrawingBuffer: false,
    });
  } catch {
    gl = null;
  }

  if (!gl) {
    canvas.hidden = true;
    stageHost?.setAttribute('data-webgl', 'fallback');
    return { dispose() {} };
  }

  const compile = (type, src) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  };

  const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
  const program = vs && fs ? gl.createProgram() : null;
  if (!program) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    canvas.hidden = true;
    stageHost?.setAttribute('data-webgl', 'fallback');
    return { dispose() {} };
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    canvas.hidden = true;
    stageHost?.setAttribute('data-webgl', 'fallback');
    return { dispose() {} };
  }

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

  const posLoc = gl.getAttribLocation(program, 'a_pos');
  const uTime = gl.getUniformLocation(program, 'u_time');
  const uPointer = gl.getUniformLocation(program, 'u_pointer');
  const uRes = gl.getUniformLocation(program, 'u_res');
  const uMotes = gl.getUniformLocation(program, 'u_motes');

  let disposed = false;
  let visible = true;
  let rafId = 0;
  let pointerX = 0.62;
  let pointerY = 0.52;
  let targetX = 0.62;
  let targetY = 0.52;
  const startedAt = performance.now();

  const resize = () => {
    if (disposed || !canvas.isConnected) return;
    const dpr = Math.min(window.devicePixelRatio || 1, motion.tier === 'full' ? 1.5 : 1);
    const width = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const height = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
  };

  const render = (now) => {
    rafId = 0;
    if (disposed || !visible || document.hidden) return;
    pointerX += (targetX - pointerX) * 0.05;
    pointerY += (targetY - pointerY) * 0.05;

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(uTime, (now - startedAt) * 0.001);
    gl.uniform2f(uPointer, pointerX, 1.0 - pointerY);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uMotes, particles ? 1.0 : 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    rafId = requestAnimationFrame(render);
  };

  const schedule = () => {
    if (!disposed && visible && !document.hidden && !rafId) {
      rafId = requestAnimationFrame(render);
    }
  };

  const onPointer = (e) => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    targetX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    targetY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
  };

  const onVisibility = () => {
    if (document.hidden && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    } else {
      schedule();
    }
  };

  const onContextLost = (event) => {
    event.preventDefault();
    disposed = true;
    if (rafId) cancelAnimationFrame(rafId);
    canvas.hidden = true;
    stageHost?.setAttribute('data-webgl', 'fallback');
  };

  const observer = new IntersectionObserver(
    (entries) => {
      visible = Boolean(entries[0]?.isIntersecting);
      if (!visible && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else {
        schedule();
      }
    },
    { threshold: 0.05 },
  );

  resize();
  stageHost?.setAttribute('data-webgl', 'active');
  observer.observe(canvas);
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', onPointer, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);
  canvas.addEventListener('webglcontextlost', onContextLost);
  schedule();

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', onVisibility);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      try {
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      } catch {
        /* context already lost */
      }
    },
  };
}

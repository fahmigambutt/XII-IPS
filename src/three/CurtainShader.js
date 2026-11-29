import * as THREE from 'three';

export const CURTAIN_VERTEX_SHADER = `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uOpen;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float pleat = sin(uv.x * 28.0 + uTime * 0.7) * 0.14 * (1.0 - uv.y * 0.35);
    float sway = sin(uv.y * 3.14159) * uOpen * 0.55;
    pos.z += pleat;
    pos.x += sway * sign(pos.x);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const CURTAIN_FRAGMENT_SHADER = `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uOpacity;

  void main() {
    float fold = 0.5 + 0.5 * sin(vUv.x * 34.0 + sin(vUv.y * 4.0 + uTime * 0.4) * 0.6);
    vec3 shadowCol = vec3(0.08, 0.005, 0.015);
    vec3 velvetCol = vec3(0.36, 0.027, 0.067);
    vec3 sheenCol = vec3(0.62, 0.067, 0.14);

    vec3 color = mix(shadowCol, velvetCol, smoothstep(0.12, 0.75, fold));
    color = mix(color, sheenCol, pow(fold, 5.0) * 0.55);

    // Subtle vertical vignette for theatrical stage depth
    float vig = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
    color *= (0.55 + 0.45 * vig);

    gl_FragColor = vec4(color, uOpacity);
  }
`;

export function createVelvetShaderMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpen: { value: 0 },
      uOpacity: { value: 0.22 },
    },
    vertexShader: CURTAIN_VERTEX_SHADER,
    fragmentShader: CURTAIN_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
  });
}

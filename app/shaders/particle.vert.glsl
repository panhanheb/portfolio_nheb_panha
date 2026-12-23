// Organic particle field: blends two formations and moves every particle on the GPU.
// `position` holds formation slot 0 and `aTo` slot 1; uMorph blends them (0 = slot 0).
// three.js adds the matrices, `position` and the GLSL version lines in front of this.

// @import noise

uniform float uTime;          // motion phase: seconds times the speed, summed on the CPU
uniform float uSize;          // particle size in CSS pixels at the camera distance
uniform float uPixelRatio;
uniform float uScale;         // camera distance, times a small viewport factor
uniform float uMorph;
uniform float uMorphStrength;
uniform float uNoiseScale;
uniform float uRadial;
uniform float uFlow;
uniform float uWave;
uniform float uSwirl;
uniform float uBreath;
uniform float uScatter;
uniform vec2 uMouse;          // pointer in clip space, -1 to 1
uniform float uMouseStrength;
uniform float uMouseRadius;
uniform float uMousePush;
uniform float uAspect;

attribute vec3 aTo;
attribute vec4 aSeed;         // x size, y brightness, z phase, w twinkle speed; all in [0, 1)
attribute vec3 aDir;          // unit vector the particle drifts along when the shape disperses

varying float vAlpha;
varying float vBright;

void main() {
  float t = uTime;
  vec3 p = mix(position, aTo, uMorph);

  // Organic deformation: noise pushes the surface in and out along the radius.
  float n = snoise(p * uNoiseScale * 0.45 + vec3(0.0, t * 0.55, t * 0.35));
  p += (p / max(length(p), 1e-4)) * n * uMorphStrength * 0.32 * uRadial;

  // Smoke-like drift through a slow noise flow field.
  vec3 q = p * 0.32 + aSeed.z * 0.15;
  p += vec3(
    snoise(q + vec3(t * 0.21, 0.0, 0.0)),
    snoise(q + vec3(0.0, t * 0.17, 11.3)),
    snoise(q + vec3(23.7, 0.0, t * 0.19))
  ) * uFlow * 0.42 * uMorphStrength;

  // Floating waves.
  p.y += (sin(p.x * 1.25 + t * 2.4) * 0.32 + sin(p.z * 1.7 - t * 1.8) * 0.22) * uWave;

  // A twist around the vertical axis that swings back and forth, so it never winds up.
  float ang = uSwirl * sin(t * 0.35 + length(p.xz) * 0.9) * 0.55;
  float cs = cos(ang);
  float sn = sin(ang);
  p.xz = mat2(cs, -sn, sn, cs) * p.xz;

  // Breathing.
  p *= 1.0 + sin(t * 1.6) * 0.035 * uBreath;

  // Dispersion while the shape changes (and at the start), reconstruction after.
  p += aDir * uScatter * (0.5 + aSeed.z * 1.5);

  vec4 mv = modelViewMatrix * vec4(p, 1.0);

  // Particles move out of the pointer's way, measured on screen.
  vec4 clip = projectionMatrix * mv;
  vec2 d = (clip.xy / clip.w - uMouse) * vec2(uAspect, 1.0);
  float dist = length(d);
  float push = uMouseStrength * (1.0 - smoothstep(0.0, uMouseRadius * 2.0, dist));
  mv.xy += (d / max(dist, 1e-3)) * push * uMousePush * (-mv.z / 6.0);

  gl_Position = projectionMatrix * mv;

  // Size: mostly small, a few larger; smaller with distance.
  float depth = -mv.z;
  float px = uSize * (1.1 + aSeed.x * aSeed.x * aSeed.x * 3.4) * uPixelRatio * (uScale / depth);
  gl_PointSize = clamp(px, 1.0, 16.0 * uPixelRatio);

  // Opacity: per-particle variation, a slow twinkle, dimmer far away, faded right at the camera.
  // Points smaller than a pixel are drawn at one pixel and dimmed to match.
  float twinkle = 0.78 + 0.22 * sin(t * (2.0 + aSeed.w * 4.0) + aSeed.z * 6.2832);
  float fade = (1.0 - smoothstep(6.0, 14.0, depth)) * smoothstep(0.8, 2.2, depth);
  vAlpha = (0.5 + aSeed.y * 0.5) * twinkle * fade * clamp(px, 0.25, 1.0);
  vBright = aSeed.y;
}

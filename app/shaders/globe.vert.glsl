// Particle globe: every particle sits on, or just above, a sphere of radius 1. This moves them on
// the GPU (surface flow, waves, pulses, drifting trains, the opening) and lights them.
// three.js adds the matrices, `position`, `cameraPosition` and the GLSL version lines in front.

// @import noise

uniform float uTime;          // motion time: seconds times the speed, summed on the CPU
uniform float uSize;          // CSS pixels, for a globe about 500 pixels across
uniform float uSizeScale;     // pixel ratio times how large the globe is on screen
uniform float uDistance;      // camera to the globe's center
uniform float uDensity;       // larger particles when fewer are drawn
uniform float uMaxSize;
uniform float uWave;
uniform float uBreath;        // radius factor; the atmosphere uses the same one
uniform float uIntro;         // 0 to 1 while the particles gather
uniform float uDof;
uniform float uFocus;         // distance that is in focus
uniform float uOpacity;
uniform vec3 uLight;          // light direction, world space
uniform vec3 uPulse;          // where the current pulse starts, on the globe
uniform float uPulseCycle;    // 0 to 1 over one pulse
uniform vec3 uLand;           // sRGB components, 0 to 1
uniform vec3 uOcean;
uniform vec3 uHighlight;

attribute vec4 aSeed;         // x size, y brightness, z phase (a train's speed for drifters), w kind
attribute vec3 aAxis;         // orbit axis (drifters, haze) or a surface tangent

varying vec3 vColor;
varying float vAlpha;
varying float vSoft;          // 0 crisp, 1 out of focus

const float PI = 3.14159265;

// Rotates v around the unit axis k by a radians (Rodrigues).
vec3 turn(vec3 v, vec3 k, float a) {
  float c = cos(a);
  float s = sin(a);
  return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
}

void main() {
  float kind = aSeed.w;
  bool ocean = kind < 0.5;
  bool coast = kind > 1.5 && kind < 2.5;
  bool drifter = kind > 2.5 && kind < 3.5;
  bool haze = kind > 3.5;
  bool surface = kind < 2.5;
  float t = uTime;
  float radius = length(position);
  vec3 dir = position / radius;

  if (drifter) {
    // Along its orbit. A train shares aSeed.z, so it keeps together.
    dir = turn(dir, normalize(aAxis), t * (0.05 + aSeed.z * 0.09));
  } else if (haze) {
    dir = turn(dir, normalize(aAxis), t * (0.01 + aSeed.z * 0.025));
  } else {
    // Surface flow: a slow noise current, and a small sway along the particle's tangent.
    vec3 q = dir * 1.6 + vec3(0.0, 0.0, t * 0.06);
    vec3 flow = vec3(snoise(q), snoise(q + vec3(19.1, 7.3, 0.0)), snoise(q + vec3(5.2, 31.7, 0.0)));
    flow -= dir * dot(flow, dir);
    dir = normalize(dir + (flow * 0.01 + aAxis * sin(t * 0.7 + aSeed.z * 6.2832) * 0.0025) * uWave);
  }

  // Waves: a noise swell and two crossing travelling waves lift the surface a little.
  float swell = snoise(dir * 2.3 + vec3(t * 0.05, t * 0.08, 0.0));
  float waves = sin(dot(dir, vec3(0.78, 0.32, 0.54)) * 10.0 - t * 1.05)
              * sin(dot(dir, vec3(-0.35, 0.86, 0.36)) * 7.0 + t * 0.65);
  // A pulse: a ring that runs from uPulse across the globe. It fades in and out, so the next
  // pulse can start somewhere else without a jump.
  float angle = acos(clamp(dot(dir, uPulse), -1.0, 1.0));
  float ring = exp(-pow((angle - uPulseCycle * PI) * 8.0, 2.0)) * sin(uPulseCycle * PI);
  float lift = (swell * 0.01 + waves * 0.005 + ring * 0.02) * uWave;
  if (!surface) lift *= 2.0;
  float r = (radius + lift) * uBreath;

  // Opening: each particle swirls in from further out, some a little before the others.
  float k = clamp(uIntro * 1.6 - (aSeed.x * 0.3 + aSeed.z * 0.3), 0.0, 1.0);
  float e = 1.0 - pow(1.0 - k, 3.0);
  if (e < 1.0) {
    r *= mix(1.5 + aSeed.x * 2.5, 1.0, e);
    dir = turn(dir, vec3(0.0, 1.0, 0.0), (1.0 - e) * (1.2 + aSeed.z * 1.8));
  }

  vec4 world = modelMatrix * vec4(dir * r, 1.0);
  vec4 mv = viewMatrix * world;
  gl_Position = projectionMatrix * mv;
  float depth = -mv.z;

  // Light: a day side, a night side, and a brighter limb.
  vec3 n = normalize(mat3(modelMatrix) * dir);
  float facing = dot(n, normalize(cameraPosition - world.xyz)); // 1 facing us, 0 at the limb, < 0 behind
  float day = smoothstep(-0.3, 0.7, dot(n, uLight));
  float rim = pow(1.0 - abs(facing), 3.0);
  float front = smoothstep(-0.2, 0.15, facing);

  // Twinkle, and now and then a short sparkle.
  float twinkle = 0.75 + 0.25 * sin(t * (1.3 + aSeed.z * 2.4) + aSeed.z * 61.0);
  float sparkle = pow(max(0.0, sin(t * (0.35 + aSeed.x * 0.5) + aSeed.z * 97.0)), 40.0);

  float size;
  float alpha;
  vec3 color;
  if (coast) {
    size = 1.0;
    alpha = 0.7;
    color = mix(uLand, uHighlight, 0.45) * (0.75 + aSeed.y * 0.25);
  } else if (ocean) {
    size = 0.7;
    alpha = 0.14 + aSeed.y * 0.12;
    color = uOcean;
  } else if (surface) {
    size = 0.9;
    alpha = 0.45;
    color = uLand * (0.3 + 0.7 * aSeed.y);
  } else if (drifter) {
    size = 0.85;
    alpha = 0.25 + 0.75 * aSeed.y;
    color = uHighlight;
  } else {
    size = 0.6;
    alpha = 0.07 + aSeed.y * 0.08;
    color = uOcean;
  }

  float light = surface ? 0.12 + 0.88 * day : 0.4 + 0.6 * day;
  float bright = light * twinkle + rim * (surface ? 0.35 : 0.15) + ring * 0.7 * uWave + sparkle * 0.9;
  // Ocean particles brighten toward the limb, so the outline stays round over open water.
  if (ocean) alpha *= 1.0 + rim * 2.5;
  // The far side shows through only faintly: no solid sphere, yet the globe still reads as round.
  alpha *= surface ? mix(0.1, 1.0, front) : mix(0.35, 1.0, front);

  // Size, then depth of field: out-of-focus particles grow, soften and dim.
  float sharp = uSize * size * (0.55 + aSeed.x * aSeed.x * 1.5) * uDensity * uSizeScale * (uDistance / depth);
  float blur = uDof * abs(depth - uFocus) / uFocus * 7.0 * uSizeScale;
  float px = sharp + blur;
  alpha *= pow(sharp / px, 1.2);
  vSoft = clamp(blur / max(px, 1.0) * 1.6, 0.0, 1.0);
  // Below a pixel, fade instead of flickering.
  alpha *= clamp(px, 0.0, 1.0);
  gl_PointSize = clamp(px, 1.0, uMaxSize);

  vColor = color * bright;
  vAlpha = alpha * uOpacity * smoothstep(0.0, 0.35, k);
}

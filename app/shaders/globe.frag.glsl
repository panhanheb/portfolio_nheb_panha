// Particle globe: round particles, crisp in focus and soft discs out of focus. Additive blending,
// so dense coasts glow where particles overlap.

varying vec3 vColor;
varying float vAlpha;
varying float vSoft;

void main() {
  vec2 c = gl_PointCoord * 2.0 - 1.0;
  float d2 = dot(c, c);
  if (d2 > 1.0) discard;
  float crisp = 1.0 - smoothstep(0.45, 1.0, sqrt(d2));
  float soft = (1.0 - d2) * (1.0 - d2);
  gl_FragColor = vec4(vColor, mix(crisp, soft * 0.9, vSoft) * vAlpha);
}

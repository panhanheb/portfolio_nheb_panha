// Atmosphere of the particle globe: a thin band of scattered light along the limb, a soft halo
// outside it, brighter on the lit side, and a faint wash behind that fades out with no edge.

uniform vec3 uGlowColor;      // sRGB components, 0 to 1
uniform float uGlow;          // strength times the fade-in
uniform vec2 uLightView;      // light direction on the screen, normalized

varying vec2 vPos;

void main() {
  float r = length(vPos);
  float limb = 0.5 * pow(smoothstep(0.72, 1.0, r), 2.5);
  float halo = 0.5 * exp(-(r - 1.0) * 7.0);
  float band = r < 1.0 ? limb : halo;
  float lit = 0.35 + 0.65 * smoothstep(-0.8, 0.9, dot(vPos / max(r, 1e-4), uLightView));
  float wash = exp(-r * r * 0.9) * 0.045;
  float alpha = (band * lit + wash) * uGlow;
  if (alpha < 0.002) discard;
  gl_FragColor = vec4(uGlowColor, alpha);
}

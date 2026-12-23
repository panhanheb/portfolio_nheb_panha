// Round, soft-edged particles with a brighter core. With additive blending (the default) dense
// areas glow where particles overlap.

uniform vec3 uColor;          // sRGB components, 0 to 1
uniform vec3 uHighlight;      // what bright particles lean toward: white on dark, the color itself on light
uniform float uOpacity;
uniform float uIntro;         // 0 to 1 while the particles fade in at the start

varying float vAlpha;
varying float vBright;

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0; // 0 at the center, 1 at the edge
  if (d > 1.0) discard;
  // A flat center with a soft rim: tiny points keep their brightness, large ones look like soft discs.
  float body = 1.0 - smoothstep(0.3, 1.0, d);
  float core = 1.0 - smoothstep(0.0, 0.45, d);
  float alpha = (body * 0.85 + core * 0.3) * vAlpha * uOpacity * uIntro;
  // From silver to white: brighter particles and the cores lean toward the highlight.
  vec3 color = mix(uColor * 0.72, uHighlight, vBright * 0.35 + core * 0.25);
  gl_FragColor = vec4(color, alpha);
}

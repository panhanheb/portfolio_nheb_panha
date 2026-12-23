// Atmosphere of the particle globe: a square that always faces the camera, centered on the globe.
// `position` is the square's corner, -1 to 1.

uniform float uRim;           // the globe's outline radius, in world units at its center's depth
uniform float uExtent;        // half the square's size, in outline radii

varying vec2 vPos;            // in outline radii: 1 is the globe's edge

void main() {
  vPos = position.xy * uExtent;
  vec4 center = viewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  gl_Position = projectionMatrix * (center + vec4(vPos * uRim, 0.0, 0.0));
}

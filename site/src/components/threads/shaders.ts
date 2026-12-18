/**
 * "Woven threads": three sheer ribbons of fine lines, one per division, that
 * flow in from the edges and weave together in the middle ("Many minds. One
 * build."). Clean analytic lines: no noise textures, no trails.
 */

export const VERT = /* glsl */ `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

export const strandsFor = (coarse: boolean) => (coarse ? 6 : 9);

export const FRAG = (strands: number) => /* glsl */ `#version 300 es
precision highp float;
uniform vec2 uRes;      // canvas size in px
uniform float uTime;
uniform float uScroll;  // page scroll in viewport heights
uniform float uIntro;   // 0 -> 1 draw-on
uniform vec2 uMouse;    // pointer, centered space (y up, x scaled by aspect)
uniform float uEnergy;  // 0..1, how much the pointer is moving
uniform vec3 uBg;
uniform vec3 uC[3];
in vec2 vUv;
out vec4 outColor;

const int STRANDS = ${strands};

// centerline of strand s (0..1) of ribbon i at x
float ribbonY(float fi, float x, float s, float t) {
  float spread = (1.0 - fi) * 0.2;                              // studio top, ai mid, originals bottom
  float pinch = mix(0.1, 1.0, smoothstep(0.0, 0.95, abs(x)));    // the three meet in the middle
  float conv = 1.0 - 0.55 * smoothstep(0.3, 2.5, uScroll);       // and braid tighter as you scroll
  float y = spread * pinch * conv - 0.04;
  y += 0.07 * sin(x * (2.0 + fi * 0.4) + t * (0.32 + fi * 0.06) + fi * 2.1 + s * 0.9);
  y += 0.022 * sin(x * 4.6 - t * 0.45 + fi * 4.0 + s * 2.2);
  // the strands fan into a sheer band that twists along x
  float width = 0.075 * (0.35 + 0.65 * abs(sin(x * 1.3 + t * 0.25 + fi * 1.7)));
  return y + (s - 0.5) * width * mix(0.5, 1.0, pinch);
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 p = vUv - 0.5;
  p.x *= aspect;
  float px = 1.0 / uRes.y;

  // cursor: a soft lens that parts the threads and lights them up
  vec2 m = p - uMouse;
  float lens = exp(-dot(m, m) / 0.03);
  // (linear falloff with gain < 1: smooth, never folds the lines into knots)
  vec2 q = p - m * lens * (0.3 + 0.4 * uEnergy);

  float t = uTime + uScroll * 1.6;

  // draw-on: threads arrive from the edges and meet in the center
  float edge = aspect * 0.5 + 0.15;
  float front = (1.0 - uIntro) * edge;
  float arrive = smoothstep(front - 0.02, front + 0.18, abs(p.x));

  // keep the reading column calmer
  float calm = mix(0.5, 1.0, smoothstep(0.12, 0.62, abs(p.x) / max(aspect * 0.5, 0.5)));
  float light = (1.0 + lens * (0.8 + 1.6 * uEnergy)) * calm * arrive;

  vec3 col = uBg;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float lines = 0.0, glow = 0.0;
    for (int j = 0; j < STRANDS; j++) {
      float s = float(j) / float(STRANDS - 1);
      float d = abs(q.y - ribbonY(fi, q.x, s, t));
      float core = 0.35 + 0.65 * sin(s * 3.14159);              // middle strands brighter
      lines += smoothstep(1.3 * px, 0.0, d) * core;
      glow += exp(-d * d / 0.0012) * core;
    }
    col += uC[i] * (lines * 0.42 + glow * 0.028) * light;
  }

  // a faint bloom where the three meet
  col += (uC[0] + uC[1] + uC[2]) * 0.018 * exp(-dot(p, p) / 0.12) * arrive;

  col = min(col, vec3(1.0));
  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
  outColor = vec4(col, 1.0);
}`;

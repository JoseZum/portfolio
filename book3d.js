// The codex as an object on a desk. WebGL lights vellum, ink, paint and gold as one surface,
// leaves curl under the hand and fall with weight. The live HTML stays on top, transparent and
// projected onto the page, so reading, links, focus, selection and screen readers are untouched.
import { canvases, collect, draw, prepare } from './paint.js'

const PAGE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aUV;
uniform mat4 uVP;
uniform vec2 uSize;
uniform float uSide, uTop, uLift, uR, uCockle;
uniform vec4 uFold;
uniform vec3 uDip;
out vec3 vPos;
out vec3 vN;
out vec2 vUV;
out float vZ;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// Vellum never lies flat: slow cockles, different on every leaf.
float cockle(vec2 uv) { return noise(uv * vec2(2.2, 2.7) + uSide * 7.3) + .55 * noise(uv * vec2(4.9, 6.1) + 2.1) - .78; }
// A cylinder rolls the leaf over the fold line; beyond it the leaf lies turned over.
vec3 place(vec2 uv, out float z) {
  vec2 p = uv * uSize;
  z = 0.;
  if (uR > 0.) {
    float d = dot(p - uFold.xy, uFold.zw);
    if (d > 0.) {
      float m = 3.14159265 * uR;
      if (d < m) {
        float a = d / uR;
        p += uFold.zw * (uR * sin(a) - d);
        z = uR * (1. - cos(a));
      } else {
        p -= uFold.zw * (2. * d - m);
        z = 2. * uR;
      }
    }
  }
  float g = max(0., 1. - abs(p.x) / uDip.y);
  float y = uTop + uLift + z + cockle(uv) * uCockle - uDip.x * pow(g, uDip.z);
  return vec3(uSide * p.x, y, p.y - .5 * uSize.y);
}
void main() {
  float z, w;
  vec3 P = place(aUV, z);
  vec2 e = vec2(.004, .0034);
  vec3 du = place(aUV + vec2(e.x, 0.), w) - place(aUV - vec2(e.x, 0.), w);
  vec3 dv = place(aUV + vec2(0., e.y), w) - place(aUV - vec2(0., e.y), w);
  vN = normalize(cross(dv, du)) * uSide;
  vPos = P;
  vUV = aUV;
  vZ = z;
  gl_Position = uVP * vec4(P, 1.);
}`

const LIGHT = `
uniform vec3 uCam, uLamp, uLampCol, uCur, uCurCol, uSky, uGround;
uniform float uCurRange, uExposure;
uniform mat4 uShadowVP, uOccVP;
uniform highp sampler2DShadow uShadow;
uniform sampler2D uOcc;
uniform vec2 uOccSpan;
uniform float uShadowOn;
const vec2 DISK[12] = vec2[](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480), vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598));
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
// How far the nearest lifted leaf hangs above P, from a top-down depth map; 0 when none does.
float above(vec3 P) {
  if (uShadowOn < .5) return 0.;
  vec4 c = uOccVP * vec4(P, 1.);
  vec2 uv = c.xy / c.w * .5 + .5;
  if (any(lessThan(uv, vec2(0))) || any(greaterThan(uv, vec2(1)))) return 0.;
  float best = 0.;
  for (int i = 0; i < 6; i++) {
    float d = textureLod(uOcc, uv + DISK[i * 2] * .007, 0.).r;
    best = max(best, d < .9999 ? uOccSpan.x - d * (uOccSpan.x - uOccSpan.y) - P.y : 0.);
  }
  return best;
}
float lampShadow(vec3 P, float gap) {
  if (uShadowOn < .5) return 1.;
  vec4 c = uShadowVP * vec4(P, 1.);
  vec3 s = c.xyz / c.w * .5 + .5;
  if (any(lessThan(s.xy, vec2(0))) || any(greaterThan(s.xy, vec2(1)))) return 1.;
  vec2 texel = 1. / vec2(textureSize(uShadow, 0));
  float radius = 1.5 + gap * .1;
  float sum = 0.;
  for (int i = 0; i < 12; i++) sum += textureLod(uShadow, vec3(s.xy + DISK[i] * texel * radius, s.z - .0015), 0.);
  return sum / 12.;
}
vec3 brdf(vec3 N, vec3 V, vec3 L, vec3 diff, vec3 F0, float r) {
  float NL = dot(N, L);
  if (NL <= 0.) return vec3(0);
  vec3 H = normalize(V + L);
  float NH = max(dot(N, H), 0.), NV = max(dot(N, V), .02), VH = max(dot(V, H), 0.);
  float a = r * r, a2 = a * a;
  float d = NH * NH * (a2 - 1.) + 1.;
  float D = a2 / (3.14159 * d * d);
  float k = (r + 1.) * (r + 1.) / 8.;
  float G = NL / (NL * (1. - k) + k) * NV / (NV * (1. - k) + k);
  vec3 F = F0 + (1. - F0) * pow(1. - VH, 5.);
  return (diff * (1. - F) + 3.14159 * D * G * F / (4. * NV * NL + .001)) * NL;
}
vec3 light(vec3 P, vec3 N, vec3 alb, vec3 F0, float rough, float metal, float ao, float sh) {
  vec3 V = normalize(uCam - P);
  vec3 diff = alb * (1. - metal);
  vec3 c = mix(uGround, uSky, .5 + .5 * N.y) * diff * ao;
  c += brdf(N, V, normalize(uLamp - P), diff, F0, rough) * uLampCol * sh;
  vec3 Lc = uCur - P;
  float dc = length(Lc);
  float att = 1. / (1. + dc * dc / (uCurRange * uCurRange));
  c += brdf(N, V, Lc / dc, diff, F0, rough) * uCurCol * att * att;
  c += F0 * metal * uSky * 2.4 * (1. - rough) * ao;
  return c;
}
vec3 film(vec3 c) {
  c *= uExposure;
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  return pow(clamp(c, 0., 1.), vec3(1. / 2.2));
}
// Normal from a height gradient, with a cotangent frame from screen derivatives.
vec3 bump(vec3 N, vec3 P, vec2 uv, vec2 slope) {
  vec3 dp1 = dFdx(P), dp2 = dFdy(P);
  vec2 duv1 = dFdx(uv), duv2 = dFdy(uv);
  vec3 a = cross(dp2, N), b = cross(N, dp1);
  vec3 T = a * duv1.x + b * duv2.x;
  vec3 B = a * duv1.y + b * duv2.y;
  float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
  return normalize(N - (slope.x * T + slope.y * B) * k);
}`

const PAGE_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec3 vPos;
in vec3 vN;
in vec2 vUV;
in float vZ;
uniform sampler2D uColF, uHgtF, uMatF, uColB, uHgtB, uMatB;
uniform vec2 uSize, uTexel;
uniform float uFlipF, uRelief, uShow;
${LIGHT}
out vec4 outColor;
void main() {
  // Deckled fore-edge, head and tail; the fold side is sewn.
  float edge = min((1. - vUV.x) * uSize.x, min(vUV.y, 1. - vUV.y) * uSize.y);
  float rag = noise(vec2((vUV.y + vUV.x) * uSize.y * .07, vUV.x * 3.1)) * .65 + noise(vec2((vUV.y - vUV.x) * uSize.y * .31, 1.7)) * .35;
  if (edge < .35 + 2.6 * rag) discard;
  vec2 uvF = vec2(mix(vUV.x, 1. - vUV.x, uFlipF), vUV.y);
  vec2 uvB = vec2(1. - uvF.x, vUV.y);
  float f = dot(vN, uCam - vPos) > 0. ? 1. : 0.;
  vec2 uv = mix(uvB, uvF, f);
  vec3 N = vN * (2. * f - 1.);
  vec3 alb = mix(texture(uColB, uvB, -.45).rgb, texture(uColF, uvF, -.45).rgb, f);
  float m = mix(texture(uMatB, uvB).r, texture(uMatF, uvF).r, f);
  vec2 t = max(uTexel, fwidth(uvF) * .75);
  vec2 ox = vec2(t.x, 0), oy = vec2(0, t.y);
  vec2 gF = vec2(texture(uHgtF, uvF + ox).r - texture(uHgtF, uvF - ox).r, texture(uHgtF, uvF + oy).r - texture(uHgtF, uvF - oy).r);
  vec2 gB = vec2(texture(uHgtB, uvB + ox).r - texture(uHgtB, uvB - ox).r, texture(uHgtB, uvB + oy).r - texture(uHgtB, uvB - oy).r);
  vec2 slope = mix(gB, gF, f) / (2. * t * uSize) * uRelief;
  float ink = smoothstep(.18, .3, m) * (1. - smoothstep(.5, .6, m));
  float paint = smoothstep(.5, .6, m) * (1. - smoothstep(.84, .94, m));
  float gold = smoothstep(.84, .97, m);
  N = bump(N, vPos, uv, slope * (1. + ink * .3 + paint * .7 + gold * 1.5));
  // The other side of the same skin shows faintly through it.
  vec3 other = mix(texture(uColF, uvF, 2.).rgb, texture(uColB, uvB, 2.).rgb, f);
  float through = clamp((.34 - dot(other, vec3(.3, .59, .11))) * 2.6, 0., 1.) * (1. - ink - paint - gold);
  alb *= 1. - uShow * through;
  float gap = above(vPos);
  float ao = 1. - .58 * smoothstep(.4, 4., gap) * exp(-gap / (.3 * uSize.x));
  ao *= mix(.6, 1., clamp(smoothstep(0., .1 * uSize.x, abs(vPos.x)) + smoothstep(2., 30., vZ), 0., 1.));
  float sh = lampShadow(vPos, gap) * mix(1., ao, .6);
  vec3 F0 = mix(vec3(.022 + .018 * ink), clamp(alb * 1.35 + .1, 0., 1.), gold);
  float rough = .84 - .34 * ink - .14 * paint - .56 * gold;
  vec3 c = light(vPos, N, alb, F0, rough, gold * .85, ao, sh);
  // Light from behind passes through vellum, carrying the shadow of the other side's ink.
  vec3 L = normalize(uLamp - vPos);
  c += max(0., -dot(N, L)) * .3 * alb * uLampCol * (1. - through * 2.) * uShow * 14.;
  // A satin sheen on the skin at grazing angles.
  vec3 V = normalize(uCam - vPos);
  c += pow(1. - max(dot(N, V), 0.), 4.) * .05 * uLampCol * (1. - ink - gold) * sh;
  outColor = vec4(film(c), 1.);
}`

const SOLID_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUV;
uniform mat4 uVP;
out vec3 vPos;
out vec3 vN;
out vec2 vUV;
void main() {
  vPos = aPos;
  vN = aNormal;
  vUV = aUV;
  gl_Position = uVP * vec4(aPos, 1.);
}`

const SOLID_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec3 vPos;
in vec3 vN;
in vec2 vUV;
uniform int uMode;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform vec4 uBoard;
uniform vec2 uPage;
uniform float uBlock, uTopY, uSoft;
${LIGHT}
out vec4 outColor;
float lum(vec2 uv) { return dot(texture(uTex, uv).rgb, vec3(.3, .59, .11)); }
float sdBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main() {
  vec3 N = normalize(vN);
  vec3 alb;
  float rough = .6, ao = 1.;
  vec3 F0 = vec3(.04);
  if (uMode == 0) {
    // The desk: worn oak, its grain catching the lamp; the book's soft shadow lies on it.
    vec2 uv = vUV;
    alb = texture(uTex, uv).rgb;
    vec2 t = uTexel * 1.5;
    vec2 g = vec2(lum(uv + vec2(t.x, 0)) - lum(uv - vec2(t.x, 0)), lum(uv + vec2(0, t.y)) - lum(uv - vec2(0, t.y)));
    N = bump(N, vPos, uv, g * 7.);
    rough = .45 + .35 * lum(uv);
    vec3 toLamp = normalize(uLamp);
    vec2 offset = -toLamp.xz / max(toLamp.y, .3) * uTopY;
    float d = sdBox(vPos.xz - offset * .8, uBoard.xy, uBoard.z);
    float contact = sdBox(vPos.xz, uBoard.xy, uBoard.z);
    ao = mix(.22, 1., smoothstep(-uSoft * .3, uSoft, d)) * mix(.5, 1., smoothstep(0., uSoft * .3, contact));
  } else if (uMode == 1) {
    // Calf over oak: creases from the hide, two blind fillets, edges rubbed pale by hands.
    vec2 uv = vUV;
    alb = texture(uTex, uv).rgb;
    vec2 t = uTexel * 1.2;
    vec2 g = vec2(lum(uv + vec2(t.x, 0)) - lum(uv - vec2(t.x, 0)), lum(uv + vec2(0, t.y)) - lum(uv - vec2(0, t.y)));
    N = bump(N, vPos, uv, g * 12.);
    float top = step(.5, N.y);
    float inset = -sdBox(vPos.xz, uBoard.xy, uBoard.z);
    vec2 q = abs(vPos.xz) - uBoard.xy;
    float across = step(q.y, q.x);
    vec2 dir = vec2(across * sign(vPos.x), (1. - across) * sign(vPos.z));
    float w = uBoard.w * .07;
    float c1 = uBoard.w * .34, c2 = uBoard.w * .6;
    float f1 = exp(-pow((inset - c1) / w, 2.)), f2 = exp(-pow((inset - c2) / w, 2.));
    float tilt = 1.2 * ((inset - c1) * f1 + (inset - c2) * f2) / (w * w);
    N = normalize(N + top * vec3(dir.x, 0, dir.y) * tilt * .5);
    alb *= 1. - .45 * (f1 + f2) * top;
    float rub = top * (1. - smoothstep(0., uBoard.w * .3, inset)) + (1. - top) * .35;
    alb = mix(alb, alb * 1.8 + vec3(.04, .02, .01), clamp(rub * .5, 0., 1.));
    rough = .5 - .2 * (1. - clamp(lum(uv) * 3., 0., 1.));
  } else {
    // Edges of the gathered leaves, uneven and greyed by handling.
    float layer = vUV.y * uBlock / 1.25;
    float n = noise(vec2(floor(layer), vUV.x * .02)) * .6 + noise(vec2(layer * 2., vUV.x * .5)) * .4;
    float line = smoothstep(.4, .5, fract(layer + noise(vec2(vUV.x * .04, floor(layer))) * .4));
    alb = vec3(.46, .36, .23) * (.72 + .28 * n) * (.86 + .14 * line);
    alb *= mix(.55, 1., smoothstep(0., .45, vUV.y));
    rough = .8;
    N = normalize(N + vec3(0, (n - .5) * .35, 0));
  }
  float gap = above(vPos);
  ao *= 1. - .5 * smoothstep(.4, 4., gap) * exp(-gap / (.3 * uPage.x));
  float sh = lampShadow(vPos, gap);
  vec3 c = light(vPos, N, alb, F0, rough, 0., ao, sh * ao);
  outColor = vec4(film(c), 1.);
}`

const DEPTH_FS = `#version 300 es
precision highp float;
void main() {}`

// Column-major 4x4 helpers.
const M = {
  mul(a, b) {
    const o = new Float32Array(16)
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++) {
        let s = 0
        for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]
        o[c * 4 + r] = s
      }
    return o
  },
  persp(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far)
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0])
  },
  ortho(l, r, b, t, n, f) {
    return new Float32Array([2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1])
  },
  look(eye, at, up) {
    const z = norm(sub(eye, at)), x = norm(cross(up, z)), y = cross(z, x)
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1])
  },
  inv(m) {
    const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10
    const b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30
    const b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32
    const det = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06)
    return new Float32Array([
      (a11 * b11 - a12 * b10 + a13 * b09) * det, (a02 * b10 - a01 * b11 - a03 * b09) * det, (a31 * b05 - a32 * b04 + a33 * b03) * det, (a22 * b04 - a21 * b05 - a23 * b03) * det,
      (a12 * b08 - a10 * b11 - a13 * b07) * det, (a00 * b11 - a02 * b08 + a03 * b07) * det, (a32 * b02 - a30 * b05 - a33 * b01) * det, (a20 * b05 - a22 * b02 + a23 * b01) * det,
      (a10 * b10 - a11 * b08 + a13 * b06) * det, (a01 * b08 - a00 * b10 - a03 * b06) * det, (a30 * b04 - a31 * b02 + a33 * b00) * det, (a21 * b02 - a20 * b04 - a23 * b00) * det,
      (a11 * b07 - a10 * b09 - a12 * b06) * det, (a00 * b09 - a01 * b07 + a02 * b06) * det, (a31 * b01 - a30 * b03 - a32 * b00) * det, (a20 * b03 - a21 * b01 + a22 * b00) * det,
    ])
  },
  apply(m, [x, y, z], w = 1) {
    return [0, 1, 2, 3].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r] * w)
  },
}
const sub = (a, b) => a.map((v, i) => v - b[i])
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0)
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const norm = (a) => a.map((v) => v / Math.hypot(...a))
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

const VEIL = `
.gl .binding, .gl .vellum, .gl .grain, .gl #book::after, .gl #spread::after, .gl .leaf::before, .gl .leaf::after { display: none !important; }
.gl #spread *, .gl #spread *::first-letter, .gl #tools .controls, .gl #tools .controls * {
  color: transparent !important; text-shadow: none !important; border-color: transparent !important;
  background: transparent !important; text-decoration-color: transparent !important;
}
.gl #spread img, .gl #spread svg, .gl #tools .controls svg { opacity: 0 !important; }
.gl #spread input[type='range'] { appearance: none; -webkit-appearance: none; background: transparent; }
.gl #spread input[type='range']::-webkit-slider-thumb { -webkit-appearance: none; width: 3cqw; height: 3cqw; background: transparent; border: 0; }
.gl #spread input[type='range']::-moz-range-thumb { width: 3cqw; height: 3cqw; background: transparent; border: 0; }
.gl ::selection { color: transparent; background: #7d302566; }`

// Small, unexpected life in the illustrations: [seconds, (t, w, h) => motion within the image box].
const ANIMATED = {
  dragon: [3.4, (t, w, h) => new DOMMatrix().translateSelf(w / 2, h / 2).rotateSelf(360 * smooth(0, 1, t)).translateSelf(-w / 2, -h / 2)],
  eclipse: [2.4, (t, w, h) => new DOMMatrix().translateSelf(w / 2, h / 2).rotateSelf(16 * Math.sin(t * Math.PI * 2) * (1 - t)).translateSelf(-w / 2, -h / 2)],
  vessel: [3, (t, w, h) => new DOMMatrix().translateSelf(w / 2, h).rotateSelf(6 * Math.sin(t * Math.PI * 4) * (1 - t)).translateSelf(-w / 2, -h + h * 0.03 * Math.sin(t * Math.PI * 4))],
  piper: [1.1, (t, w, h) => new DOMMatrix().translateSelf(0, -h * 0.1 * Math.abs(Math.sin(t * Math.PI * 2)))],
  listener: [1.5, (t, w, h) => new DOMMatrix().translateSelf(w / 2, h).rotateSelf(-12 * Math.sin(t * Math.PI) ** 2).translateSelf(-w / 2, -h)],
  hare: [0.9, (t, w, h) => new DOMMatrix().translateSelf(w / 2, h).scaleSelf(1, 1 + 0.06 * Math.sin(t * Math.PI)).translateSelf(-w / 2, -h - h * 0.05 * Math.sin(t * Math.PI))],
  falcon: [2, (t, w) => new DOMMatrix().translateSelf(w / 2, 0).scaleSelf(t < 0.5 ? Math.cos(Math.PI * smooth(0.05, 0.4, t)) : -Math.cos(Math.PI * smooth(0.6, 0.95, t)), 1).translateSelf(-w / 2, 0)],
  scribe: [1.6, (t, w, h) => new DOMMatrix().translateSelf(w * 0.45, h).rotateSelf(2.5 * Math.sin(t * Math.PI * 3) * (1 - t)).translateSelf(-w * 0.45, -h)],
}

export function startBook(env) {
  const wide = matchMedia('(min-width: 931px)')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  if (!wide.matches) return null
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' })
  if (!gl) return null
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic')
  const root = document.documentElement
  const { book, spread, tools } = env
  canvas.className = 'desk-gl'
  canvas.setAttribute('aria-hidden', 'true')
  document.body.prepend(canvas)
  const veil = document.createElement('style')
  veil.textContent = VEIL

  // GL plumbing ------------------------------------------------------------------------------
  function program(vs, fs) {
    const p = gl.createProgram()
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ]) {
      const s = gl.createShader(type)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s))
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
    const u = {}
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS)
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, '')
      u[name] = gl.getUniformLocation(p, name)
    }
    return { p, u }
  }
  const pageProg = program(PAGE_VS, PAGE_FS)
  const solidProg = program(SOLID_VS, SOLID_FS)
  const depthProg = program(PAGE_VS, DEPTH_FS)
  document.head.append(veil)
  root.classList.add('gl')

  function texture(w, h, internal, lv) {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texStorage2D(gl.TEXTURE_2D, lv, internal, w, h)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, lv > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
    return t
  }
  const levels = (w, h) => Math.floor(Math.log2(Math.max(w, h))) + 1

  function imageTexture(src) {
    const t = gl.createTexture()
    t.size = [1, 1]
    const img = new Image()
    img.src = src
    t.ready = img.decode().then(() => {
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, img)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT)
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8)
      t.size = [img.naturalWidth, img.naturalHeight]
      t.loaded = true
      wake()
    })
    return t
  }
  const wood = imageTexture('art/wood.webp')
  const leather = imageTexture('art/leather.webp')

  function depthTarget(size, compare) {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size)
    const filter = compare ? gl.LINEAR : gl.NEAREST
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (compare) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL)
    }
    const fb = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0)
    gl.drawBuffers([gl.NONE])
    gl.readBuffer(gl.NONE)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    return { t, fb, size }
  }
  const shadowMap = depthTarget(2048, true)
  const occMap = depthTarget(1024, false)

  // Leaf grid; its shape comes from the vertex shader.
  const GX = 72, GY = 88
  const pageVAO = gl.createVertexArray()
  gl.bindVertexArray(pageVAO)
  {
    const uv = new Float32Array((GX + 1) * (GY + 1) * 2)
    for (let j = 0, k = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) uv.set([i / GX, j / GY], (k++) * 2)
    const idx = new Uint16Array(GX * GY * 6)
    for (let j = 0, k = 0; j < GY; j++)
      for (let i = 0; i < GX; i++) {
        const a = j * (GX + 1) + i, b = a + 1, c = a + GX + 1, d = c + 1
        idx.set([a, c, b, b, c, d], k)
        k += 6
      }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW)
  }
  gl.bindVertexArray(null)

  const meshes = {}
  function mesh(name, quads) {
    const data = []
    const idx = []
    for (const q of quads) {
      const base = data.length / 8
      for (let i = 0; i < 4; i++) data.push(...q.p[i], ...q.n, ...q.uv[i])
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3)
    }
    let m = meshes[name]
    if (!m) {
      m = meshes[name] = { vao: gl.createVertexArray(), vbo: gl.createBuffer(), ibo: gl.createBuffer() }
      gl.bindVertexArray(m.vao)
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo)
      for (const [loc, size, off] of [
        [0, 3, 0],
        [1, 3, 12],
        [2, 2, 24],
      ]) {
        gl.enableVertexAttribArray(loc)
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 32, off)
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo)
    }
    gl.bindVertexArray(m.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, m.vbo)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.ibo)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW)
    gl.bindVertexArray(null)
    m.count = idx.length
  }

  // The object, measured in CSS pixels of the reading layout ---------------------------------
  const L = {}
  function measure() {
    const W = book.offsetWidth, H = book.offsetHeight
    if (W === L.W && H === L.H) return false
    Object.assign(L, { W, H, pw: W / 2, ph: H })
    L.board = 0.013 * H
    L.block = 0.032 * H
    L.top = L.board + L.block
    L.sq = 0.016 * W
    L.dip = [L.block * 0.7, 0.13 * L.pw, 2.4]
    const dipAt = (s) => L.dip[0] * Math.max(0, 1 - Math.abs(s) / L.dip[1]) ** L.dip[2]
    const bx = L.pw + L.sq, bz = L.ph / 2 + L.sq
    L.boardRect = [bx, bz, 0.012 * W, L.sq]
    const tile = 0.46 * W
    const u = (a) => a / tile
    const [x0, x1, y0, y1, z0, z1] = [-bx, bx, 0, L.board, -bz, bz]
    mesh('board', [
      { p: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], n: [0, 1, 0], uv: [[u(x0), u(z1)], [u(x1), u(z1)], [u(x1), u(z0)], [u(x0), u(z0)]] },
      { p: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], n: [0, 0, 1], uv: [[u(x0), 0], [u(x1), 0], [u(x1), u(y1)], [u(x0), u(y1)]] },
      { p: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], n: [0, 0, -1], uv: [[u(x1), 0], [u(x0), 0], [u(x0), u(y1)], [u(x1), u(y1)]] },
      { p: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], n: [1, 0, 0], uv: [[u(z1), 0], [u(z0), 0], [u(z0), u(y1)], [u(z1), u(y1)]] },
      { p: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], n: [-1, 0, 0], uv: [[u(z0), 0], [u(z1), 0], [u(z1), u(y1)], [u(z0), u(y1)]] },
    ])
    const D = 9 * L.pw, k = 2.6 * W
    mesh('desk', [{ p: [[-D, 0, D], [D, 0, D], [D, 0, -D], [-D, 0, -D]], n: [0, 1, 0], uv: [[-D / k, D / k], [D / k, D / k], [D / k, -D / k], [-D / k, -D / k]] }])
    // Head, tail and fore-edge of both gatherings, following the fall of the leaves to the fold.
    const edges = []
    const n = 28
    for (const side of [1, -1]) {
      for (let i = 0; i < n; i++) {
        const s0 = (L.pw * i) / n, s1 = (L.pw * (i + 1)) / n
        const t0 = L.top - dipAt(s0), t1 = L.top - dipAt(s1)
        for (const [z, nz] of [[L.ph / 2, 1], [-L.ph / 2, -1]])
          edges.push({
            p: [[side * s0, L.board, z], [side * s1, L.board, z], [side * s1, t1, z], [side * s0, t0, z]],
            n: [0, 0, nz],
            uv: [[s0, 0], [s1, 0], [s1, (t1 - L.board) / L.block], [s0, (t0 - L.board) / L.block]],
          })
      }
      const x = side * L.pw, yt = L.top - dipAt(L.pw)
      edges.push({ p: [[x, L.board, L.ph / 2], [x, L.board, -L.ph / 2], [x, yt, -L.ph / 2], [x, yt, L.ph / 2]], n: [side, 0, 0], uv: [[L.ph, 0], [0, 0], [0, 1], [L.ph, 1]] })
    }
    mesh('edges', edges)
    return true
  }

  // Camera, lamp and the hand's candle -------------------------------------------------------
  const view = { yaw: 0, pitch: 0, tyaw: 0, tpitch: 0, zoom: 1, tzoom: 1, focus: [0, 0], tfocus: [0, 0] }
  const pointer = { inside: false, hit: null, nx: 0, ny: 0 }
  const candle = { pos: null, target: null, power: 0, tpower: 0 }
  let VP, invVP, eye
  const LAMP = () => [-0.62 * L.W, 2.7 * L.ph, -0.95 * L.ph]
  const LAMP_COL = [1.08, 0.9, 0.68]
  const CANDLE_COL = [0.95, 0.62, 0.32]

  function camera() {
    const aspect = innerWidth / innerHeight
    const fov = (27 * Math.PI) / 180
    const pitch = ((60 + view.pitch) * Math.PI) / 180
    const yaw = (view.yaw * Math.PI) / 180
    const at = [view.focus[0], L.top * 0.6, 0.02 * L.ph + view.focus[1]]
    const dir = [Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)]
    const bx = L.pw + L.sq * 1.6, bz = L.ph / 2 + L.sq * 1.6
    const corners = [[-bx, 0, -bz], [bx, 0, -bz], [bx, 0, bz], [-bx, 0, bz], [-bx, L.top, -bz - 0.05 * L.ph], [bx, L.top, -bz - 0.05 * L.ph]]
    const build = (d) => {
      const e = at.map((v, i) => v + dir[i] * d)
      return [M.mul(M.persp(fov, aspect, d * 0.1, d * 6), M.look(e, at, [0, 1, 0])), e]
    }
    // Fit the book to the window, at rest; leaning in only brings the eye closer.
    let lo = L.W * 0.3, hi = L.W * 12
    const restAt = [0, L.top * 0.6, 0.02 * L.ph]
    const restDir = [0, Math.sin((60 * Math.PI) / 180), Math.cos((60 * Math.PI) / 180)]
    for (let i = 0; i < 28; i++) {
      const mid = (lo + hi) / 2
      const e = restAt.map((v, j) => v + restDir[j] * mid)
      const vp = M.mul(M.persp(fov, aspect, mid * 0.1, mid * 6), M.look(e, restAt, [0, 1, 0]))
      const fits = corners.every((c) => {
        const p = M.apply(vp, c)
        return Math.abs(p[0] / p[3]) < 0.95 && Math.abs(p[1] / p[3]) < 0.9
      })
      if (fits) hi = mid
      else lo = mid
    }
    ;[VP, eye] = build(hi * view.zoom)
    invVP = M.inv(VP)
  }

  function ray(cx, cy) {
    const nx = (cx / innerWidth) * 2 - 1, ny = 1 - (cy / innerHeight) * 2
    const a = M.apply(invVP, [nx, ny, -1]), b = M.apply(invVP, [nx, ny, 1])
    const p0 = a.slice(0, 3).map((v) => v / a[3]), p1 = b.slice(0, 3).map((v) => v / b[3])
    const d = sub(p1, p0)
    const t = (L.top - p0[1]) / d[1]
    return [p0[0] + d[0] * t, L.top, p0[2] + d[2] * t]
  }

  // The reading layout projected onto the page plane, so the DOM lies exactly over the leaves.
  function align() {
    const vw = innerWidth / 2, vh = innerHeight / 2
    const A = (r) => [VP[r], VP[8 + r], VP[r] * (-L.W / 2) + VP[4 + r] * L.top + VP[8 + r] * (-L.H / 2) + VP[12 + r]]
    const c0 = A(0), c1 = A(1), c3 = A(3)
    const hx = c0.map((v, i) => vw * (v + c3[i]))
    const hy = c3.map((v, i) => vh * (v - c1[i]))
    const m = [hx[0], hy[0], 0, c3[0], hx[1], hy[1], 0, c3[1], 0, 0, 1, 0, hx[2], hy[2], 0, c3[2]]
    book.style.transform = `matrix3d(${m.map((v) => +v.toPrecision(9)).join(',')})`
  }

  // Leaves on the GPU ------------------------------------------------------------------------
  let scratch = null
  function newLeafTex(W, H) {
    const hw = Math.ceil(W / 2), hh = Math.ceil(H / 2)
    return { W, H, albedo: texture(W, H, gl.SRGB8_ALPHA8, levels(W, H)), height: texture(W, H, gl.R8, levels(W, H)), mat: texture(hw, hh, gl.R8, levels(hw, hh)) }
  }
  function freeLeafTex(t) {
    if (t) for (const k of ['albedo', 'height', 'mat']) gl.deleteTexture(t[k])
  }
  function upload(tex, r) {
    const [x0, y0, x1, y1] = r
    const put = (t, x, y, w, h, format, src) => {
      gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, x)
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y)
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, w, h, format, gl.UNSIGNED_BYTE, src)
      gl.generateMipmap(gl.TEXTURE_2D)
    }
    put(tex.albedo, x0, y0, x1 - x0, y1 - y0, gl.RGBA, scratch.albedo)
    put(tex.height, x0, y0, x1 - x0, y1 - y0, gl.RED, scratch.height)
    const h0 = Math.floor(x0 / 2), v0 = Math.floor(y0 / 2)
    const h1 = Math.min(scratch.mat.width, Math.ceil(x1 / 2)), v1 = Math.min(scratch.mat.height, Math.ceil(y1 / 2))
    put(tex.mat, h0, v0, h1 - h0, v1 - v0, gl.RED, scratch.mat)
    gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0)
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0)
  }
  const texWidth = () => clamp(Math.round((L.pw * Math.min(2, devicePixelRatio) * 2.6) / 64) * 64, 1280, 2048)
  // Paints one measured leaf into a GPU texture: a new one, or part of the given one.
  function bake(page, side, tex, rect) {
    if (!scratch || scratch.W !== page.W || scratch.H !== page.H) scratch = canvases(page.W, page.H)
    tex ??= newLeafTex(page.W, page.H)
    const r = draw(page, scratch, side, rect)
    if (r) upload(tex, r)
    return tex
  }

  // A spread is one opening: { chapter, lang, verso, recto, pages }.
  const cache = new Map() // chapter -> spread, in the current language
  const pending = new Map()
  let open = null // the spread lying open
  let blank = null
  let turn = null // { sheet, from, to, target, mode: 'drag' | 'fall', complete, auto }
  const kept = (s) => s === open || s === turn?.from || s === turn?.to || s === blank
  function freeSpread(s) {
    if (!s || kept(s) || [...cache.values()].includes(s)) return
    freeLeafTex(s.verso)
    freeLeafTex(s.recto)
  }
  function prune() {
    const c = env.chapter()
    for (const [ch, s] of cache)
      if (Math.abs(ch - c) > 1 || s.lang !== root.lang) {
        cache.delete(ch)
        freeSpread(s)
      }
  }
  function remember(s) {
    const old = cache.get(s.chapter)
    cache.set(s.chapter, s)
    if (old && old !== s) freeSpread(old)
  }

  const controlsIn = (leaf, controls) => {
    const r = leaf.getBoundingClientRect()
    return controls.filter((el) => {
      const b = el.getBoundingClientRect()
      const cx = (b.left + b.right) / 2
      return b.width && cx >= r.left && cx < r.right
    })
  }
  // The live layout as it looks without the veil and the projection, read in one instant.
  function unveiled(fn) {
    veil.disabled = true
    const transform = book.style.transform
    book.style.transform = 'none'
    try {
      return fn()
    } finally {
      book.style.transform = transform
      veil.disabled = false
    }
  }
  function measureLive() {
    const W = texWidth()
    return unveiled(() => {
      const leaves = [...spread.querySelectorAll(':scope > .leaf')]
      const controls = [...tools.querySelectorAll('.controls > *')]
      return leaves.map((leaf) => collect(leaf, controlsIn(leaf, controls), W))
    })
  }
  // Layout is only final once its faces and pictures have arrived.
  const settled = (el) => Promise.all([document.fonts?.ready, ...[...el.querySelectorAll('img')].map((i) => i.decode().catch(() => {}))])
  async function paintLive() {
    await settled(spread)
    const pages = measureLive()
    await Promise.all(pages.map(prepare))
    return { chapter: env.chapter(), lang: root.lang, pages: { verso: pages[0], recto: pages[1] }, verso: bake(pages[0], 'verso'), recto: bake(pages[1], 'recto') }
  }

  // Neighbouring openings are composed offscreen in a closed shadow root and painted from there.
  const pressHost = document.createElement('div')
  pressHost.setAttribute('aria-hidden', 'true')
  pressHost.inert = true
  pressHost.style.cssText = 'position:fixed;left:-400vw;top:0;width:100vw;height:100vh;visibility:hidden;pointer-events:none;contain:strict'
  document.body.append(pressHost)
  const press = pressHost.attachShadow({ mode: 'closed' })
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = 'codex.css'
  const pressReady = new Promise((r) => (link.onload = link.onerror = r))
  const flat = document.createElement('style')
  flat.textContent = '#book{position:absolute;left:0;top:0;margin:0}#book,.leaf{transform:none!important}'
  const pressBook = document.createElement('main')
  pressBook.id = 'book'
  press.append(link, flat, pressBook)
  let pressing = Promise.resolve()
  function paintPress(chapter) {
    const job = pressing.then(async () => {
      await pressReady
      const { spreadHTML, toolsHTML, name } = env.markup(chapter)
      const want = root.lang
      pressBook.dataset.chapter = name
      pressBook.innerHTML = `<div id="spread">${spreadHTML}</div><aside id="tools">${toolsHTML}</aside>`
      if (pressBook.querySelector('#radius')) env.instrument?.(press)
      await settled(pressBook)
      const W = texWidth()
      const leaves = [...pressBook.querySelectorAll('#spread > .leaf')]
      const controls = [...pressBook.querySelectorAll('.controls > *')]
      const pages = leaves.map((leaf) => collect(leaf, controlsIn(leaf, controls), W))
      await Promise.all(pages.map(prepare))
      return { chapter, lang: want, pages: { verso: pages[0], recto: pages[1] }, verso: bake(pages[0], 'verso'), recto: bake(pages[1], 'recto') }
    })
    pressing = job.catch(() => {})
    return job
  }
  function neighbour(ch) {
    if (ch < 0 || ch >= env.count) return null
    const have = cache.get(ch)
    if (have && have.lang === root.lang) return Promise.resolve(have)
    if (!pending.has(ch)) {
      pending.set(
        ch,
        paintPress(ch).then((s) => {
          pending.delete(ch)
          if (s.lang !== root.lang) return freeSpread(s), null
          remember(s)
          wake()
          return s
        }),
      )
    }
    return pending.get(ch)
  }
  function prefetch() {
    const c = env.chapter()
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 120))
    idle(() => {
      const a = neighbour(c + 1)
      if (a) a.then(() => idle(() => neighbour(c - 1)))
      else neighbour(c - 1)
    })
  }

  // Sheets: each visible leaf may curl. Page-local coordinates: s from the fold, v from the head.
  const sheets = {
    right: { side: 1, M: null, V: [0, 0], C0: null, goal: null, peel: 0, tpeel: 0, corner: null },
    left: { side: -1, M: null, V: [0, 0], C0: null, goal: null, peel: 0, tpeel: 0, corner: null },
  }

  function foldOf(sheet) {
    let M = sheet.M, C0 = sheet.C0
    const peeling = !M && sheet.peel > 0.002 && sheet.corner
    if (peeling) {
      C0 = sheet.corner
      const inward = norm([-1, ((L.ph / 2 - C0[1]) / L.ph) * 1.6])
      M = [C0[0] + inward[0] * sheet.peel * 0.3 * L.pw, C0[1] + inward[1] * sheet.peel * 0.3 * L.pw]
    }
    if (!M) return null
    const dx = C0[0] - M[0], dy = C0[1] - M[1]
    const len = Math.hypot(dx, dy)
    if (len < 0.4) return null
    const q = clamp(dx / (2 * L.pw), 0, 1)
    const R = peeling ? L.pw * (0.035 + 0.02 * sheet.peel) : L.pw * (0.004 + 0.24 * Math.sin(Math.PI * q))
    return { F: [(C0[0] + M[0]) / 2, (C0[1] + M[1]) / 2], n: [dx / len, dy / len], R }
  }

  // Inextensible paper: the held point can't get farther from the sewing than it started.
  function constrain(P, C0) {
    for (const anchor of [
      [0, 0],
      [0, L.ph],
    ]) {
      const r = Math.hypot(C0[0] - anchor[0], C0[1] - anchor[1])
      const d = Math.hypot(P[0] - anchor[0], P[1] - anchor[1])
      if (d > r) {
        P[0] = anchor[0] + ((P[0] - anchor[0]) * r) / d
        P[1] = anchor[1] + ((P[1] - anchor[1]) * r) / d
      }
    }
    P[0] = clamp(P[0], -L.pw, L.pw)
    return P
  }

  // What each leaf shows on its two faces, and what lies beneath it.
  function faces() {
    const c = env.chapter()
    const prev = cache.get(c - 1), next = cache.get(c + 1), b = blank
    const out = {
      left: { front: open?.verso, back: prev?.recto ?? b?.recto, base: prev?.verso ?? b?.verso },
      right: { front: open?.recto, back: next?.verso ?? b?.verso, base: next?.recto ?? b?.recto },
    }
    if (turn) {
      const { from } = turn
      const to = turn.to ?? b
      if (turn.sheet === sheets.right) {
        out.right = { front: from.recto, back: to?.verso, base: to?.recto }
        out.left.front = from.verso
      } else {
        out.left = { front: from.verso, back: to?.recto, base: to?.verso }
        out.right.front = from.recto
      }
    }
    return out
  }

  // Hands ------------------------------------------------------------------------------------
  const interactive = 'a, button, input, label, select, textarea, summary, [contenteditable]'
  const local = (hit, side) => [side * hit[0], hit[2] + L.ph / 2]
  function zone(hit) {
    if (!hit) return null
    const sheet = hit[0] >= 0 ? sheets.right : sheets.left
    const [s, v] = local(hit, sheet.side)
    if (v < -0.04 * L.ph || v > 1.04 * L.ph || s > 1.05 * L.pw || s < 0) return null
    const target = env.chapter() + sheet.side
    if (target < 0 || target >= env.count) return null
    const corner = [L.pw, v < L.ph / 2 ? 0 : L.ph]
    const dc = Math.hypot(s - corner[0], v - corner[1])
    return { sheet, s, v, corner, dc, target, grab: s > 0.84 * L.pw || dc < 0.2 * L.pw }
  }

  let drag = null
  function onMove(e) {
    pointer.inside = true
    pointer.nx = (e.clientX / innerWidth) * 2 - 1
    pointer.ny = (e.clientY / innerHeight) * 2 - 1
    if (!VP) return
    pointer.hit = ray(e.clientX, e.clientY)
    candle.target = [pointer.hit[0], L.top + 0.15 * L.pw, pointer.hit[2]]
    candle.tpower = 1
    if (drag) {
      const [s, v] = local(pointer.hit, drag.sheet.side)
      drag.target = constrain([s, v], drag.sheet.C0)
      drag.moved ||= Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6
      const now = performance.now()
      const dt = Math.max(8, now - drag.t)
      drag.vel = [(s - drag.last[0]) / dt, (v - drag.last[1]) / dt]
      drag.last = [s, v]
      drag.t = now
    } else {
      const z = turn ? null : zone(pointer.hit)
      for (const sh of Object.values(sheets)) {
        const near = z && z.sheet === sh && z.dc < 0.26 * L.pw
        sh.tpeel = near ? (1 - z.dc / (0.26 * L.pw)) ** 1.6 : 0
        if (near) sh.corner = z.corner
      }
      book.style.cursor = z?.grab && !e.target.closest?.(interactive) ? 'grab' : ''
      if (z && (z.grab || z.dc < 0.3 * L.pw)) neighbour(z.target)
    }
    wake()
  }
  function onDown(e) {
    if (e.button !== 0 || turn || !VP || !open || e.target.closest?.(interactive)) return
    const z = zone(ray(e.clientX, e.clientY))
    if (!z?.grab) return
    e.preventDefault()
    e.target.setPointerCapture?.(e.pointerId)
    const { sheet, target } = z
    sheet.C0 = [L.pw, clamp(z.v, 0.04 * L.ph, 0.96 * L.ph)]
    sheet.M = [...sheet.C0]
    sheet.V = [0, 0]
    sheet.peel = sheet.tpeel = 0
    drag = { sheet, target: [...sheet.C0], x: e.clientX, y: e.clientY, moved: false, vel: [0, 0], last: [z.s, z.v], t: performance.now(), down: performance.now() }
    turn = { sheet, from: open, to: cache.get(target)?.lang === root.lang ? cache.get(target) : null, target, mode: 'drag' }
    root.dataset.turn = sheet.side > 0 ? 'forward' : 'back'
    neighbour(target)?.then((s) => turn && turn.target === target && s && (turn.to = s))
    book.style.cursor = 'grabbing'
    wake()
  }
  function onUp() {
    if (!drag) return
    const { sheet } = drag
    const tap = !drag.moved && performance.now() - drag.down < 350
    const flick = drag.vel[0] < -0.9
    const over = sheet.M[0] < 0
    drag = null
    book.style.cursor = ''
    fall(tap || flick || over)
  }
  function fall(complete) {
    turn.mode = 'fall'
    turn.complete = complete
    const s = turn.sheet
    s.goal = complete ? [-L.pw, s.C0[1]] : [...s.C0]
    if (complete && s.V[0] > -L.pw * 0.5) s.V = [-L.pw * 1.1, -L.ph * 0.25]
    if (motion.matches) s.M = [...s.goal]
    wake()
  }
  // Turns that come from the keyboard, links or history: the leaf falls by itself.
  function autoTurn(from, to, dir) {
    const sheet = dir > 0 ? sheets.right : sheets.left
    sheet.C0 = [L.pw, 0.84 * L.ph]
    sheet.M = [...sheet.C0]
    sheet.V = [-L.pw * 2.4, -L.ph * 0.55]
    sheet.goal = [-L.pw, sheet.C0[1]]
    sheet.peel = sheet.tpeel = 0
    turn = { sheet, from, to, target: to.chapter, mode: 'fall', complete: true, auto: true }
    root.dataset.turn = dir > 0 ? 'forward' : 'back'
    wake()
  }
  let selfNav = null
  function finishTurn() {
    const t = turn
    const sheet = t.sheet
    sheet.M = sheet.C0 = sheet.goal = null
    sheet.V = [0, 0]
    turn = null
    delete root.dataset.turn
    if (t.complete && t.auto) settle(t.to, t.from)
    else if (t.complete) {
      // The leaf has landed: the reader opens there, with the textures already made.
      selfNav = { spread: t.to }
      env.go(t.target)
    }
    wake()
  }
  function settle(to, from) {
    open = to
    remember(to)
    if (from && from !== to) freeSpread(from)
    prune()
    prefetch()
    startSprites()
  }

  let painting = null
  let lang = root.lang
  async function onRender(e) {
    const { previous, current } = e.detail
    const relang = root.lang !== lang
    lang = root.lang
    if (turn && !selfNav) {
      // A new destination interrupts a turn in flight: land it at once.
      const s = turn.sheet
      if (turn.mode === 'drag') drag = null
      if (s.M) s.M = [...(s.goal || s.C0)]
      finishTurn()
    }
    if (relang) {
      for (const [ch, s] of cache) {
        cache.delete(ch)
        freeSpread(s)
      }
      pending.clear()
    }
    const nav = selfNav
    selfNav = null
    if (nav?.spread && !relang && nav.spread.chapter === current) {
      settle(nav.spread)
      queueLive()
      return
    }
    const job = (painting = paintLive())
    const fresh = await job
    if (painting !== job) return freeLeafTex(fresh.verso), freeLeafTex(fresh.recto)
    painting = null
    const from = open
    if (from && !nav && !relang && previous >= 0 && previous !== current && !motion.matches) autoTurn(from, fresh, Math.sign(current - previous))
    else settle(fresh, from)
    wake()
  }

  // Keep the open spread's textures in step with the live page.
  const dirty = new Set()
  const lastBox = new WeakMap()
  let liveQueued = false
  function queueLive(el) {
    if (el) dirty.add(el)
    else dirty.add(spread)
    if (liveQueued) return
    liveQueued = true
    requestAnimationFrame(async () => {
      liveQueued = false
      const cur = open
      if (!cur || turn || painting || cur.chapter !== env.chapter() || cur.lang !== root.lang) return dirty.clear()
      const els = [...dirty]
      dirty.clear()
      const whole = els.includes(spread)
      const pages = measureLive()
      const regions = { verso: null, recto: null }
      if (!whole)
        unveiled(() => {
          for (const el of els) {
            const side = el.closest('.recto') ? 'recto' : el.closest('.verso') ? 'verso' : el.closest('.controls') ? null : null
            const r = el.getBoundingClientRect()
            for (const [i, name] of [[0, 'verso'], [1, 'recto']]) {
              if (side && side !== name) continue
              const page = pages[i]
              const b = page.box
              const pad = 0.025 * page.W
              const now = [(r.left - b.left) * page.s - pad, (r.top - b.top) * page.s - pad, (r.right - b.left) * page.s + pad, (r.bottom - b.top) * page.s + pad]
              if (now[2] < 0 || now[0] > page.W) continue
              const key = `${name}`
              const before = lastBox.get(el)?.[key] || now
              lastBox.set(el, { ...lastBox.get(el), [key]: now })
              const u = [Math.min(now[0], before[0]), Math.min(now[1], before[1]), Math.max(now[2], before[2]), Math.max(now[3], before[3])]
              const g = regions[name]
              regions[name] = g ? [Math.min(g[0], u[0]), Math.min(g[1], u[1]), Math.max(g[2], u[2]), Math.max(g[3], u[3])] : u
            }
          }
        })
      await Promise.all(pages.map(prepare))
      if (open !== cur || turn) return
      for (const [i, name] of [[0, 'verso'], [1, 'recto']]) {
        const page = pages[i]
        cur.pages[name] = page
        if (page.W !== cur[name].W || page.H !== cur[name].H) {
          freeLeafTex(cur[name])
          cur[name] = bake(page, name)
        } else if (whole) bake(page, name, cur[name])
        else if (regions[name]) bake(page, name, cur[name], regions[name])
      }
      wake()
    })
  }
  new MutationObserver((records) => {
    for (const r of records) {
      const el = r.target.nodeType === 1 ? r.target : r.target.parentElement
      if (!el || el === spread || !spread.contains(el)) continue
      queueLive(el.closest('.transit, .explanation, .diagram, .mail, .works, p, h2, h3') || el)
    }
  }).observe(spread, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-current', 'class', 'd', 'cx', 'cy', 'r', 'value'] })
  const hover = (e) => {
    const el = e.target.closest?.('a, button')
    if (!el || !book.contains(el) || el.closest('.language, .bookmark')) return
    const region = el.closest('.entry, .works a, .diagram button, .controls > *, .links, .mail') || el
    queueLive(region)
    setTimeout(() => queueLive(region), 300)
  }
  for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) book.addEventListener(type, hover)
  spread.addEventListener('input', (e) => queueLive(e.target.closest('.transit') || e.target))

  // Small, unexpected life in the illustrations, painted into the skin like everything else.
  let spriteTimer = null, sprite = null
  function startSprites() {
    clearTimeout(spriteTimer)
    if (sprite) endSprite()
    if (motion.matches) return
    spriteTimer = setTimeout(playSprite, 4500 + Math.random() * 7000)
  }
  function playSprite() {
    if (!open || turn || drag) return startSprites()
    const candidates = []
    for (const side of ['verso', 'recto'])
      for (const op of open.pages[side]?.ops || []) {
        const name = op.k === 'img' && op.src.match(/art\/(\w+)\.webp/)?.[1]
        if (ANIMATED[name]) candidates.push({ op, side, name })
      }
    if (!candidates.length) return startSprites()
    const pick = candidates[Math.floor(Math.random() * candidates.length)]
    sprite = { ...pick, start: performance.now(), base: pick.op.g.m, dur: ANIMATED[pick.name][0] * 1000, spread: open }
    wake()
  }
  function spriteRect(op) {
    const pad = Math.max(op.g.w, op.g.h) * 0.3
    return [op.b[0] - pad, op.b[1] - pad, op.b[2] + pad, op.b[3] + pad]
  }
  function endSprite() {
    const { op, side, spread: s } = sprite
    op.g.m = sprite.base
    sprite = null
    if (s === open && s.pages[side]?.ops.includes(op)) bake(s.pages[side], side, s[side], spriteRect(op))
  }
  function stepSprite(now) {
    if (!sprite) return false
    const { op, side, name, spread: s } = sprite
    if (s !== open || turn || !s.pages[side]?.ops.includes(op)) {
      sprite = null
      startSprites()
      return false
    }
    const t = Math.min(1, (now - sprite.start) / sprite.dur)
    const { g } = op
    const m = new DOMMatrix().translateSelf(g.x, g.y).multiplySelf(ANIMATED[name][1](t, g.w, g.h)).translateSelf(-g.x, -g.y)
    op.g.m = sprite.base ? sprite.base.multiply(m) : m
    bake(s.pages[side], side, s[side], spriteRect(op))
    if (t < 1) return true
    endSprite()
    startSprites()
    return false
  }

  // Frames -----------------------------------------------------------------------------------
  let raf = null, last = performance.now()
  function wake() {
    if (!raf) raf = requestAnimationFrame(frame)
  }
  function resize() {
    const dpr = Math.min(2, devicePixelRatio)
    canvas.width = Math.round(innerWidth * dpr)
    canvas.height = Math.round(innerHeight * dpr)
    if (measure() && open) {
      queueLive()
      for (const [ch, s] of cache) {
        if (s === open) continue
        cache.delete(ch)
        freeSpread(s)
      }
      pending.clear()
      prefetch()
    }
    wake()
  }

  let shadowVP = new Float32Array(16), occVP = new Float32Array(16), occSpan = [1, 0], shadowOn = false
  function setLights(u) {
    gl.uniform3fv(u.uCam, eye)
    gl.uniform3fv(u.uLamp, LAMP())
    gl.uniform3fv(u.uLampCol, LAMP_COL)
    gl.uniform3fv(u.uCur, candle.pos || [0, L.top + 0.2 * L.pw, 0])
    gl.uniform3fv(u.uCurCol, CANDLE_COL.map((c) => c * candle.power))
    gl.uniform1f(u.uCurRange, 0.42 * L.pw)
    gl.uniform3fv(u.uSky, [0.25, 0.21, 0.17])
    gl.uniform3fv(u.uGround, [0.07, 0.05, 0.035])
    gl.uniform1f(u.uExposure, 0.92)
    gl.uniformMatrix4fv(u.uShadowVP, false, shadowVP)
    gl.uniformMatrix4fv(u.uOccVP, false, occVP)
    gl.uniform2fv(u.uOccSpan, occSpan)
    gl.uniform1f(u.uShadowOn, shadowOn ? 1 : 0)
    gl.activeTexture(gl.TEXTURE8)
    gl.bindTexture(gl.TEXTURE_2D, shadowMap.t)
    gl.uniform1i(u.uShadow, 8)
    gl.activeTexture(gl.TEXTURE9)
    gl.bindTexture(gl.TEXTURE_2D, occMap.t)
    gl.uniform1i(u.uOcc, 9)
  }
  function sheetUniforms(u, sheet, fold, lift = 0) {
    gl.uniformMatrix4fv(u.uVP, false, VP)
    gl.uniform2f(u.uSize, L.pw, L.ph)
    gl.uniform1f(u.uSide, sheet.side)
    gl.uniform1f(u.uTop, L.top)
    gl.uniform1f(u.uLift, lift)
    gl.uniform3fv(u.uDip, L.dip)
    gl.uniform1f(u.uCockle, 0.0016 * L.ph)
    if (fold) gl.uniform4f(u.uFold, fold.F[0], fold.F[1], fold.n[0], fold.n[1])
    gl.uniform1f(u.uR, fold ? fold.R : 0)
  }
  function bindLeaf(u, tex, unit, names) {
    for (const [i, k] of ['albedo', 'height', 'mat'].entries()) {
      gl.activeTexture(gl.TEXTURE0 + unit + i)
      gl.bindTexture(gl.TEXTURE_2D, tex[k])
      gl.uniform1i(u[names[i]], unit + i)
    }
  }
  function drawSheet(sheet, front, back, fold, lift = 0, show = 0.07) {
    if (!front) return
    const { u } = pageProg
    sheetUniforms(u, sheet, fold, lift)
    bindLeaf(u, front, 0, ['uColF', 'uHgtF', 'uMatF'])
    bindLeaf(u, back || front, 3, ['uColB', 'uHgtB', 'uMatB'])
    gl.uniform2f(u.uTexel, 1 / front.W, 1 / front.H)
    gl.uniform1f(u.uFlipF, sheet.side > 0 ? 0 : 1)
    gl.uniform1f(u.uRelief, 1.5)
    gl.uniform1f(u.uShow, back ? show : 0)
    gl.bindVertexArray(pageVAO)
    gl.drawElements(gl.TRIANGLES, GX * GY * 6, gl.UNSIGNED_SHORT, 0)
  }
  function drawSolid(name, mode, tex) {
    const m = meshes[name]
    if (!m || (tex && !tex.loaded)) return
    const { u } = solidProg
    gl.uniformMatrix4fv(u.uVP, false, VP)
    gl.uniform1i(u.uMode, mode)
    gl.uniform4fv(u.uBoard, L.boardRect)
    gl.uniform2f(u.uPage, L.pw, L.ph)
    gl.uniform1f(u.uBlock, L.block)
    gl.uniform1f(u.uTopY, L.top)
    gl.uniform1f(u.uSoft, 0.04 * L.W)
    if (tex) {
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.uniform1i(u.uTex, 0)
      gl.uniform2f(u.uTexel, 1 / tex.size[0], 1 / tex.size[1])
    }
    gl.bindVertexArray(m.vao)
    gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0)
  }

  function step(dt, now) {
    let moving = false
    const ease = (k) => 1 - Math.exp(-dt * k)
    // Parallax: the reader's head moves a little with the hand.
    view.tyaw = !motion.matches && pointer.inside && !drag ? pointer.nx * 3.2 : view.tyaw * (drag ? 1 : 0)
    view.tpitch = !motion.matches && pointer.inside && !drag ? -pointer.ny * 2.6 : view.tpitch * (drag ? 1 : 0)
    for (const [k, t] of [
      ['yaw', 'tyaw'],
      ['pitch', 'tpitch'],
      ['zoom', 'tzoom'],
    ]) {
      const d = view[t] - view[k]
      if (Math.abs(d) > 1e-4) {
        view[k] += d * ease(motion.matches ? 80 : 4)
        moving = true
      } else view[k] = view[t]
    }
    for (let i = 0; i < 2; i++) {
      const d = view.tfocus[i] - view.focus[i]
      if (Math.abs(d) > 0.05) {
        view.focus[i] += d * ease(5)
        moving = true
      }
    }
    if (candle.target) {
      candle.pos ??= [...candle.target]
      for (let i = 0; i < 3; i++) candle.pos[i] += (candle.target[i] - candle.pos[i]) * ease(9)
      if (Math.hypot(...sub(candle.target, candle.pos)) > 0.3) moving = true
    }
    const dp = candle.tpower - candle.power
    if (Math.abs(dp) > 0.002) {
      candle.power += dp * ease(3)
      moving = true
    }
    // Corners lift as the hand comes near.
    for (const sh of Object.values(sheets)) {
      const d = sh.tpeel - sh.peel
      if (Math.abs(d) > 0.0005) {
        sh.peel += d * ease(motion.matches ? 80 : 7)
        moving = true
      } else sh.peel = sh.tpeel
    }
    // A held leaf follows the hand with a little lag; a released one falls with weight.
    if (drag) {
      const s = drag.sheet
      const k = ease(16)
      s.M[0] += (drag.target[0] - s.M[0]) * k
      s.M[1] += (drag.target[1] - s.M[1]) * k
      constrain(s.M, s.C0)
      moving = true
    } else if (turn?.mode === 'fall') {
      const s = turn.sheet
      const w = 2 * Math.PI * 1.05, zeta = 0.86
      for (let i = 0; i < 2; i++) {
        s.V[i] += (w * w * (s.goal[i] - s.M[i]) - 2 * zeta * w * s.V[i]) * dt
        s.M[i] += s.V[i] * dt
      }
      if (s.M[0] < -L.pw) {
        s.M[0] = -L.pw
        s.V[0] *= -0.25
      }
      constrain(s.M, s.C0)
      if (Math.hypot(s.M[0] - s.goal[0], s.M[1] - s.goal[1]) < 0.6 && Math.hypot(...s.V) < 8) finishTurn()
      moving = true
    }
    if (stepSprite(now)) moving = true
    return moving
  }

  function frame(now) {
    raf = null
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!L.W) return
    const moving = step(dt, now)
    camera()
    align()
    render()
    if (moving || turn || drag) wake()
  }

  function render() {
    const f = faces()
    const folds = { left: foldOf(sheets.left), right: foldOf(sheets.right) }
    shadowOn = !!(folds.left || folds.right)
    gl.enable(gl.DEPTH_TEST)
    gl.disable(gl.CULL_FACE)
    if (shadowOn) {
      const center = [0, L.top, 0]
      const dir = norm(sub(LAMP(), center))
      const D = 3 * L.W
      const ext = L.W * 0.75
      shadowVP = M.mul(M.ortho(-ext, ext, -ext, ext, D * 0.2, D * 1.8), M.look(center.map((c, i) => c + dir[i] * D), center, [0, 0, -1]))
      const top = L.top + 1.2 * L.pw
      occSpan = [top, 0]
      occVP = M.mul(M.ortho(-L.pw * 1.1, L.pw * 1.1, -L.ph * 0.6, L.ph * 0.6, 0, top), M.look([0, top, 0], [0, 0, 0], [0, 0, -1]))
      gl.useProgram(depthProg.p)
      gl.enable(gl.POLYGON_OFFSET_FILL)
      gl.polygonOffset(2, 4)
      for (const [target, vp] of [
        [shadowMap, shadowVP],
        [occMap, occVP],
      ]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fb)
        gl.viewport(0, 0, target.size, target.size)
        gl.clear(gl.DEPTH_BUFFER_BIT)
        for (const side of ['left', 'right']) {
          if (!folds[side]) continue
          sheetUniforms(depthProg.u, sheets[side], folds[side])
          gl.uniformMatrix4fv(depthProg.u.uVP, false, vp)
          gl.bindVertexArray(pageVAO)
          gl.drawElements(gl.TRIANGLES, GX * GY * 6, gl.UNSIGNED_SHORT, 0)
        }
      }
      gl.disable(gl.POLYGON_OFFSET_FILL)
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    }
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0.03, 0.018, 0.01, 1)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.useProgram(solidProg.p)
    setLights(solidProg.u)
    drawSolid('desk', 0, wood)
    drawSolid('board', 1, leather)
    drawSolid('edges', 2, null)
    gl.useProgram(pageProg.p)
    setLights(pageProg.u)
    for (const side of ['left', 'right']) {
      const sheet = sheets[side]
      if (folds[side]) drawSheet(sheet, f[side].base, null, null, -0.5)
      drawSheet(sheet, f[side].front, f[side].back, folds[side])
    }
  }

  // Wiring -----------------------------------------------------------------------------------
  window.addEventListener('pointermove', onMove, { passive: true })
  window.addEventListener('pointerdown', onDown)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
  document.documentElement.addEventListener('pointerleave', () => {
    pointer.inside = false
    candle.tpower = 0.3
    for (const sh of Object.values(sheets)) sh.tpeel = 0
    wake()
  })
  window.addEventListener('blur', () => drag && onUp())
  // The wheel leans in toward the point under the hand, to read the skin closely.
  window.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || !pointer.hit) return
      e.preventDefault()
      view.tzoom = clamp(view.tzoom * Math.exp(e.deltaY * 0.0012), 0.36, 1)
      const k = ((1 - view.tzoom) / 0.64) * 0.9
      view.tfocus = [pointer.hit[0] * k, pointer.hit[2] * k]
      wake()
    },
    { passive: false },
  )
  window.addEventListener('resize', resize)
  wide.addEventListener('change', () => !wide.matches && location.reload())
  document.addEventListener('codex:render', onRender)
  resize()
  prepare({ ops: [] }).then(() => {
    const W = 1024, H = Math.round((W * L.ph) / L.pw)
    const empty = { ops: [], W, H, s: 1 }
    blank = { verso: bake(empty, 'verso'), recto: bake(empty, 'recto') }
    wake()
  })
  onRender({ detail: { previous: -1, current: env.chapter() } })
  window.__codex = { get open() { return open }, gl, sheets, L, pointer, get turn() { return turn } }
  return { active: true }
}

import { asset } from './assets.js'
// The codex as an object on a desk. WebGL lights vellum, ink, paint and gold as one surface,
// leaves curl under the hand and fall with weight. The live HTML stays on top, transparent and
// projected onto the page, so reading, links, focus, selection and screen readers are untouched.
import { canvases, collect, draw, prepare } from './paint.js'

const NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}`

// Deckled fore-edge, head and tail; the fold side is sewn. The tear lies where edge < the result.
const DECKLE = `
float deckle(vec2 uv, vec2 size, out float edge, out float rag) {
  edge = min((1. - uv.x) * size.x, min(uv.y, 1. - uv.y) * size.y);
  rag = noise(vec2((uv.y + uv.x) * size.y * .07, uv.x * 3.1)) * .65 + noise(vec2((uv.y - uv.x) * size.y * .31, 1.7)) * .35;
  vec2 corner = vec2(1. - uv.x, min(uv.y, 1. - uv.y)) * size;
  float radius = .023 * size.x;
  if (max(corner.x, corner.y) < radius) edge = radius - length(radius - corner);
  return .38 + 3.6 * rag + 1.4 * noise(uv * 248.);
}`

// The cloth and both leaves share the same profile at the sewing.
const RELIEF = `
${NOISE}
uniform vec3 uDip;
uniform float uCockle;
// Vellum never lies flat: slow cockles, different on each side of the sewing.
float cockle(vec2 w, float side) { return noise(w * vec2(2.2, 2.7) + side * 7.3) + .55 * noise(w * vec2(4.9, 6.1) + 2.1) - .78; }
float surface(float x, float v, float side, vec2 size) {
  float g = max(0., 1. - x * size.x / uDip.y);
  float bind = smoothstep(0., .1, x);
  float shoulder = x * exp(-4.6 * x) * .19 - .014 * x * x;
  float ripple = sin(18.*x + 2.5*v + side)*.0019 + .0012*sin(43.*x - 5.*v);
  return size.y * (shoulder + bind * ripple) + cockle(vec2(x,v), side) * uCockle * bind
    - uDip.x * pow(g, uDip.z);
}`

const PAGE_VS = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aUV;
uniform mat4 uVP;
uniform vec2 uSize;
uniform float uSide, uTop, uLift, uR;
uniform vec4 uFold;
out vec3 vPos;
out vec3 vN;
out vec2 vUV;
out float vZ;
// Leaves are drawn twice, depth first: both passes must land on exactly the same depth.
invariant gl_Position;
${RELIEF}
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
  // The gathering swells at the sewing and fans out at the fore-edge. The shape belongs to the
  // side a point lies on once folded, so a leaf that lands lies exactly on the one below it.
  float x = abs(p.x) / uSize.x, v = p.y / uSize.y;
  float side = p.x < 0. ? -uSide : uSide;
  float bind = smoothstep(0., .1, x);
  float slack = 1. - smoothstep(.0, .28 * uSize.x, z);
  float y = uTop + uLift + z + slack * surface(x, v, side, uSize);
  // A common sewing line keeps the two skins joined, including at the head and foot.
  p.y += uSize.y * (.0036 * cos(9.*x) + .001 * sin(37.*x)) * (v-.5) * slack;
  p.x += (p.x < 0. ? -1. : 1.) * bind * slack * uSize.x * .0017 * x*x*sin(16.*v + side);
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
uniform float uCurRange, uExposure, uLampD0;
uniform vec2 uView;
uniform mat4 uShadowVP, uOccVP;
uniform highp sampler2DShadow uShadow;
uniform highp sampler2D uBlockers;
uniform sampler2D uOcc;
uniform vec2 uOccSpan;
uniform float uShadowOn;
const vec2 DISK[12] = vec2[](vec2(-.326,-.406), vec2(-.840,-.074), vec2(-.696,.457), vec2(-.203,.621), vec2(.962,-.195), vec2(.473,-.480), vec2(.519,.767), vec2(.185,-.893), vec2(.507,.064), vec2(.896,.412), vec2(-.322,-.933), vec2(-.792,-.598));
${NOISE}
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
  // Area light. Find the blocker along the lamp ray, including where the curl has
  // moved sideways out of the vertical occlusion map. The penumbra grows with separation.
  float depth = 0., count = 0.;
  for (int i = 0; i < 8; i++) {
    float b = textureLod(uBlockers, s.xy + DISK[i]*.022, 0.).x;
    if (b < s.z - .002) { depth += s.z - b; count += 1.; }
  }
  // No leaf between this point and the lamp: fully lit, and the soft filter can be skipped.
  if (count < .5) return 1.;
  float radius = 1.5 + min(45., max(gap * .105, 835. * depth / max(count, 1.)));
  float angle = 6.283 * fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711,.00584))));
  mat2 rot = mat2(cos(angle), sin(angle), -sin(angle), cos(angle));
  float sum = 0.;
  for (int i = 0; i < 12; i++) {
    vec2 tap = rot * DISK[i] * texel * radius;
    sum += textureLod(uShadow, vec3(s.xy + tap, s.z - .0015), 0.);
    sum += textureLod(uShadow, vec3(s.xy - tap*.62, s.z - .0015), 0.);
  }
  return .085 + .915*sum / 24.;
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
  // A lamp at reading distance, not the sun: the far corner of the spread gets less of it.
  vec3 Ll = uLamp - P;
  float fall = mix(1., uLampD0 * uLampD0 / dot(Ll, Ll), .6);
  c += brdf(N, V, normalize(Ll), diff, F0, rough) * uLampCol * sh * fall;
  vec3 Lc = uCur - P;
  float dc = length(Lc);
  float att = 1. / (1. + dc * dc / (uCurRange * uCurRange));
  c += brdf(N, V, Lc / dc, diff, F0, rough) * uCurCol * att * att;
  c += F0 * metal * uSky * 2.4 * (1. - rough) * ao;
  return c;
}
vec3 film(vec3 c) {
  c *= uExposure;
  // A lens darkens towards its corners, outside the book.
  vec2 q = (gl_FragCoord.xy / uView - .5) * vec2(uView.x / uView.y, 1.);
  c *= 1. - .36 * smoothstep(.42, 1.15, length(q));
  c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  return pow(clamp(c, 0., 1.), vec3(1. / 2.2)) + (hash(gl_FragCoord.xy) - .5) / 170.;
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

// Normalized to the width and height of one leaf. The contact shadow uses
// the same moving centre-line and cut length as the cloth.
const MARKER = `
uniform float uPull;
const float ribbonLength = .153;
float ribbonStart() { return -.017 - .18*uPull; }
float ribbonX(float t) { return -.088 + .015*t - .003*sin(4.*t); }
`

const PAGE_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec3 vPos;
in vec3 vN;
in vec2 vUV;
in float vZ;
// Each face: what was put on it (ink over white, its height over black, its material) and the
// skin it was written on. One grain runs under both, as it did on the canvas, in gamma space.
uniform sampler2D uColF, uHgtF, uMatF, uColB, uHgtB, uMatB, uSkinF, uSkinB, uGrain;
uniform vec2 uSize, uTexel, uGrainScale;
uniform float uFlipF, uRelief, uShow;
${MARKER}
${LIGHT}
${DECKLE}
out vec4 outColor;
vec3 toGamma(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 softLight(vec3 b, float s) {
  vec3 d = mix(((16. * b - 12.) * b + 4.) * b, sqrt(b), step(.25, b));
  return mix(b - (1. - 2. * s) * b * (1. - b), b + (2. * s - 1.) * (d - b), step(.5, s));
}
vec3 overlay(vec3 b, float s) { return mix(2. * b * s, 1. - 2. * (1. - b) * (1. - s), step(.5, b)); }
float overlay(float b, float s) { return mix(2. * b * s, 1. - 2. * (1. - b) * (1. - s), step(.5, b)); }
float grainAt(vec2 uv, vec2 dx, vec2 dy) { return textureGrad(uGrain, uv * uGrainScale, dx * uGrainScale, dy * uGrainScale).r; }
float heightAt(sampler2D hgt, vec2 uv, vec2 dx, vec2 dy) {
  float grain = grainAt(uv, dx, dy);
  float h = max(.2008 + .6 * grain, textureGrad(hgt, uv, dx, dy).r);
  return mix(h, overlay(h, grain), .26);
}
// A quill skips over the hair side: ink, bole and leaf move together, in the face's own space.
vec2 hand(vec2 uv) {
  vec2 p = uv * uSize;
  return vec2(.24 * sin(p.y*.09 + p.x*.028), .44 * sin(p.x*.039 + p.y*.024) + .22*sin(p.x*.131 - p.y*.059)) / uSize;
}
// Colour, height, its slope and material of the face in view, and the ink of the face behind it.
// Gradients are explicit: the face changes from one pixel to the next where the leaf curls over.
// Only the writing is read sharper than the screen asks; finer mips of the rest cost bandwidth.
void face(sampler2D col, sampler2D hgt, sampler2D mat, sampler2D skin, sampler2D behind, vec2 uv, vec2 uvBehind,
    vec2 dx, vec2 dy, vec2 t, out vec3 alb, out vec3 bare, out float h, out vec2 g, out float m, out vec3 other) {
  float grain = grainAt(uv, dx, dy);
  vec3 c = toGamma(textureGrad(skin, uv, dx, dy).rgb);
  c = mix(c, softLight(c, grain), .35);
  bare = toLinear(c);
  c *= toGamma(textureGrad(col, uv, dx * .62, dy * .62).rgb);
  alb = toLinear(mix(c, overlay(c, grain), .24));
  m = textureGrad(mat, uv, dx, dy).r;
  h = heightAt(hgt, uv, dx, dy);
  g = 2. * vec2(heightAt(hgt, uv + vec2(t.x, 0), dx, dy) - h, heightAt(hgt, uv + vec2(0, t.y), dx, dy) - h);
  other = textureGrad(behind, uvBehind, dx * 4., dy * 4.).rgb;
}
void main() {
  // The tear was cut in the depth pass, so only what survived it reaches this shading.
  float edge, rag;
  float torn = deckle(vUV, uSize, edge, rag);
  vec2 uvF = vec2(mix(vUV.x, 1. - vUV.x, uFlipF), vUV.y);
  vec2 uvB = vec2(1. - uvF.x, uvF.y);
  uvF += hand(uvF);
  uvB += hand(uvB);
  float f = dot(vN, uCam - vPos) > 0. ? 1. : 0.;
  vec2 uv = mix(uvB, uvF, f);
  vec3 N = normalize(vN) * (2. * f - 1.);
  vec2 t = max(uTexel, fwidth(uvF) * .75);
  vec2 dxF = dFdx(uvF), dyF = dFdy(uvF), dxB = dFdx(uvB), dyB = dFdy(uvB);
  vec3 alb, bare, other;
  float pores, m;
  vec2 g;
  if (f > .5) face(uColF, uHgtF, uMatF, uSkinF, uColB, uvF, uvB, dxF, dyF, t, alb, bare, pores, g, m, other);
  else face(uColB, uHgtB, uMatB, uSkinB, uColF, uvB, uvF, dxB, dyB, t, alb, bare, pores, g, m, other);
  vec2 slope = g / (2. * t * uSize) * uRelief;
  float ink = smoothstep(.18, .3, m) * (1. - smoothstep(.5, .6, m));
  float paint = smoothstep(.5, .6, m) * (1. - smoothstep(.84, .94, m));
  float gold = smoothstep(.84, .97, m);
  // The quill ran dry and was dipped again: the load of ink varies from word to word, and where
  // it is thin the skin shows through it.
  float load = noise(uv * vec2(46., 23.)) * .65 + noise(uv * vec2(150., 90.)) * .35;
  alb = mix(alb, bare, ink * .15 * smoothstep(.5, .95, load));
  N = bump(N, vPos, uv, slope * (1. - ink * .56 - paint * .23 + gold * .35));
  // The skin darkens near the cut. Coloured washes and writing share its fine pores.
  float damp = noise(uv * 13.7 + 2.) * .7 + noise(uv * 39.) * .3;
  float patina = 1. - smoothstep(-2., (.009+.055*damp*damp)*uSize.x, edge - torn);
  alb *= mix(vec3(1.), vec3(.49,.36,.24), patina*(.68 + rag*.42));
  alb = pow(alb, vec3(1.30,1.27,1.20)) * vec3(.886,.868,.862);
  alb *= 1. + clamp((pores - .50)*.67, -.13, .14) * (1.-smoothstep(.06,.25,m));
  // Faint dry-point ruling, with the prickings just outside the writing frame.
  vec2 rule = vec2(vUV.x*41., vUV.y*26.);
  float lines = abs(fract(rule.y+.07*sin(uv.x*4.)) - .5);
  float ruled = smoothstep(.089,.12,vUV.x)*(1.-smoothstep(.86,.93,vUV.x))
              * smoothstep(.085,.12,vUV.y)*(1.-smoothstep(.81,.89,vUV.y));
  float scores = (1.-smoothstep(.003,.031,lines))*ruled;
  float holes = length(vec2((vUV.x-.959)*19.,lines));
  alb *= 1. - .085 * scores - .4*(1.-smoothstep(.003,.046,holes));
  alb += ink * vec3(.010,.006,.003) * clamp(1.+3.5*(pores-.69),.33,1.5);
  alb *= 1. - .087 * (1. - damp);
  // The other side of the same skin shows faintly through it.
  float through = clamp((.34 - dot(other, vec3(.3, .59, .11))) * 2.6, 0., 1.) * (1. - ink - paint - gold);
  alb *= 1. - uShow * through;
  float gap = above(vPos);
  float ao = 1. - .36 * smoothstep(1.5, 22., gap) * exp(-gap / (.3 * uSize.x));
  float spine = abs(vPos.x) / uSize.x;
  float hollow = .73 * exp(-spine*29.) + .23 * exp(-spine*220.);
  ao *= 1. - hollow * (1. - smoothstep(2., 30., vZ));
  ao *= 1. - .17 * (1.-smoothstep(0., 4., edge-torn));
  // Contact shadow from the strip of cloth tucked into the head.
  vec2 under = vPos.xz / vec2(uSize.x,uSize.y);
  float along = (under.y + .5 - ribbonStart()) / ribbonLength;
  float lateral = abs(under.x - ribbonX(along) - .005);
  float shade = (1.-smoothstep(.013,.041,lateral))*(1.-smoothstep(.91,1.07,along));
  ao *= 1. - .58 * shade * (1.-smoothstep(1., 16., vZ));
  float sh = lampShadow(vPos, gap) * mix(1., ao, .86);
  // Vellum has a satin sheen that rakes across its cockles; the ink sits in it, darker and duller.
  vec3 F0 = mix(vec3(.022 - .006 * ink), clamp(alb * 1.35 + .1, 0., 1.), gold);
  float rough = .74 + .2 * (pores - .5) - .1 * ink - .1 * paint - .39 * gold;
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
uniform highp int uMode;
uniform vec2 uPage;
uniform float uTopY;
${MARKER}
${RELIEF}
out vec3 vPos;
out vec3 vN;
out vec2 vUV;
void main() {
  vPos = aPos;
  vN = aNormal;
  vUV = aUV;
  if (uMode == 3) {
    // Feed the ribbon around the head of the binding, out of the moving leaf's path.
    float x = -ribbonX(aUV.y) - .048*(aUV.x-.5);
    float travel = ribbonLength*aUV.y + .002*(aUV.x-.5) + ribbonStart();
    // Half a roll behind the head, with the tail tucked into the page block.
    float bend = clamp((-.012-travel)/.018, 0., 3.14159);
    float v = max(-.012,travel) - .018*sin(bend);
    float drop = .018*(1.-cos(bend));
    float drape = .0055 + .0018*cos((aUV.x-.5)*5.) + .0015*sin(9.*aUV.y+aUV.x)
      + .008*exp(-pow(abs(v-.002),2.)*2400.) + .011*sin(uPull*3.14159)*aUV.y;
    vPos.x = -x*uPage.x;
    vPos.z = uPage.y*(v-.5);
    vPos.y = uTopY + surface(x,max(v,0.),-1.,uPage) + (drape-drop)*uPage.y;
  }
  gl_Position = uVP * vec4(vPos, 1.);
}`

const SOLID_FS = `#version 300 es
precision highp float;
${MARKER}
precision highp sampler2D;
in vec3 vPos;
in vec3 vN;
in vec2 vUV;
uniform highp int uMode;
uniform sampler2D uTex, uFinish, uFibres;
uniform vec2 uTexel;
uniform vec4 uBoard;
uniform vec2 uPage;
uniform float uTopY, uSoft;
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
    vec2 uv = vUV + vec2(.48, .52);
    alb = texture(uTex, uv).rgb;
    vec3 finish = texture(uFinish, uv).rgb;
    // OpenGL normals have a positive-up green channel. Here V follows the scan down.
    vec2 slope = (finish.rg - .5) * vec2(-1.15, 1.15);
    float l0 = dot(alb, vec3(.3, .59, .11));
    vec2 g = vec2(lum(uv+vec2(uTexel.x,0))-l0,lum(uv+vec2(0,uTexel.y))-l0);
    // The close grain is a single plank from the same scan, stripped of its
    // lighting. It has its own mip chain so the fibres fade at a distance.
    vec2 fine = uv * vec2(6.4,34.6);
    fine.x += .05*sin(.77*fine.y + 9.*uv.x);
    fine.y += .083*sin(5.*fine.x + .7*fine.y);
    float fibre = texture(uFibres, fine).r - .5;
    alb *= 1. + fibre*.76;
    slope.y += .32*fibre;
    N = bump(N, vPos, uv, slope - g*1.2);
    rough = clamp(.35 + .61*finish.b, .35,.91);
    F0 = vec3(.011,.009,.007);
    alb *= vec3(.29,.34,.48);
    vec3 toLamp = normalize(uLamp);
    vec2 offset = -toLamp.xz / max(toLamp.y, .3) * uTopY;
    float d = sdBox(vPos.xz - offset * .8, uBoard.xy, uBoard.z);
    float contact = sdBox(vPos.xz, uBoard.xy, uBoard.z);
    ao = mix(.22, 1., smoothstep(-uSoft * .3, uSoft, d)) * mix(.5, 1., smoothstep(0., uSoft * .3, contact));
  } else if (uMode == 1) {
    // Calf over oak: creases from the hide, two blind fillets, edges rubbed pale by hands.
    vec2 uv = vUV;
    alb = texture(uTex, uv).rgb;
    vec3 finish = texture(uFinish,uv).rgb;
    float l0 = dot(alb,vec3(.3,.59,.11));
    vec2 pore = vec2(lum(uv+vec2(uTexel.x,0))-l0,lum(uv+vec2(0,uTexel.y))-l0);
    N = bump(N,vPos,uv,(finish.rg-.5)*vec2(-1.4,1.4)-pore*.95);
    float top = smoothstep(.2,.93,vN.y);
    float inset = -sdBox(vPos.xz, uBoard.xy, uBoard.z);
    vec2 q = abs(vPos.xz) - uBoard.xy + uBoard.z;
    vec2 dir = normalize(max(q,.0001)) * sign(vPos.xz);
    float edge = inset/uBoard.w;
    float wear = smoothstep(.115,.31,l0);
    float rub = clamp((1.-smoothstep(.01,.26,edge))*(.28+.73*wear)+.18*(1.-top),0.,1.);
    // Oxblood dye settles into pores, the burnished roll exposes honey-coloured skin.
    alb = vec3(.087,.015,.006)*pow(max(.05,l0/.17),1.43);
    alb = mix(alb,vec3(.235,.097,.033)*(.46+2.5*l0),rub);
    F0 = vec3(.023,.017,.012);
    rough = clamp(.35+.49*finish.b-.10*rub,.29,.85);
    // Two blind fillets in the turn-in. A narrow burnished lip catches grazing light.
    vec2 d = (vec2(edge)-vec2(.29,.65))/vec2(.054,.045);
    vec2 f = exp(-d*d);
    float tooling = f.x+f.y;
    N = normalize(N + vec3(dir.x,0.,dir.y)*dot(d,f)*1.25*top);
    alb *= 1.-.68*tooling*top;
    float gilt = top*(.28+.72*wear)*exp(-pow(abs(edge-.378)/.025,2.));
    alb += vec3(.16,.067,.011)*gilt;
    F0 += vec3(.11,.052,.012)*gilt;
    float shadow = sdBox(vPos.xz, vec2(uPage.x, uPage.y*.5), uBoard.z);
    ao = mix(.16,1.,smoothstep(-.1,.85,shadow/uBoard.w))*(.71+.29*smoothstep(.0,.013,vPos.y/uPage.y));
  } else if (uMode == 3) {
    // Woven marker: an abraded herringbone selvedge and loose fibres at the cut end.
    vec2 st = vUV;
    if (st.y*ribbonLength + ribbonStart() < -.066) discard;
    float strand = noise(vec2(st.x*64., st.y*9.));
    float cut = .967 + .024*st.x - .04*abs(sin(st.x*4.)) + .034*strand;
    if (st.y > cut || abs(st.x-.5) > .493-.014*noise(st*37.)) discard;
    float thread = (1.-smoothstep(.008,.032,abs(abs(st.x-.5)-.388)));
    float weft = .5 + .5*sin(st.y*350. + 5.*abs(fract(st.x*8.)-.5));
    float warp = sin(st.x*285. + .9*weft)*smoothstep(0.,.022,.026-fwidth(st.x));
    alb = texture(uTex, st*vec2(.12,.46)).rgb;
    alb = mix(vec3(.155,.010,.0045) + .36*alb,vec3(.5,.23,.045),thread*.82);
    alb *= .47 + strand*.44 + weft*.19 + warp*.13;
    float end = st.y*ribbonLength + ribbonStart();
    ao = .38 + .59*smoothstep(-.036,.008,end);
    F0 = vec3(.018);
    rough = .83;
    N = normalize(cross(dFdy(vPos),dFdx(vPos)));
    if (N.y<0.) N = -N;
  } else {
    // Edges of the gathered leaves, uneven and greyed by handling.
    // Independent stepped gatherings. Sub-leaves and their shadows are resolved in the shader.
    float band = floor(vUV.y);
    float along = vUV.x;
    float tooth = noise(vec2(along*.6, vUV.y*8.));
    float t = fract(vUV.y) + .09*(tooth-.5);
    float n = noise(vec2(along*.031,band*4.3));
    float line = smoothstep(.07,.31,t) * (1. - smoothstep(.74,1.,t));
    float ridge = .23 + .43 * line + .35 * n + .27 * noise(vec2(along*.49,band));
    // Fine splits within a section only resolve in close-up.
    float split = abs(t - .46 - .19*(n-.5));
    float splitMask = 1. - smoothstep(.15,.63,fwidth(vUV.y));
    ridge *= (.83+.28*tooth) * (1.-splitMask*.45*(1.-smoothstep(.018,.13,split)));
    alb = vec3(.66,.449,.228) * ridge * mix(.54,1.,smoothstep(0.,7.,vUV.y));
    ao = .58 + .3 * line;
    F0 = vec3(.009);
    rough = .92;
    N = normalize(N + vec3(0, .25 + n*.28 + .74*t, 0));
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

// The leaves' depth, with their torn edges cut away: later shading then runs once a pixel.
const CUT_FS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform vec2 uSize;
${NOISE}
${DECKLE}
void main() {
  float edge, rag;
  float torn = deckle(vUV, uSize, edge, rag);
  if (edge < torn) discard;
}`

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

// The page stays in the DOM, invisible over its own painting. A piece the editor is moving is the
// exception: the DOM shows it until it is painted where it lands.
const VEIL = `
.gl .binding, .gl .vellum, .gl .grain, .gl #book::after, .gl #spread::after, .gl .leaf::before, .gl .leaf::after { display: none !important; }
.gl #spread :not([data-lifted], [data-lifted] *), .gl #spread :not([data-lifted], [data-lifted] *)::first-letter,
.gl #tools .controls, .gl #tools .controls *, .gl .language *, .gl #transcribe {
  color: transparent !important; text-shadow: none !important; border-color: transparent !important;
  background: transparent !important; text-decoration-color: transparent !important;
}
.gl #spread :is(img, svg):not([data-lifted], [data-lifted] *), .gl #tools .controls svg { opacity: 0 !important; }
.gl #spread [data-lifted] { color: var(--lifted-ink) !important; }
.gl #spread input[type='range'] { appearance: none; -webkit-appearance: none; background: transparent; }
.gl #spread input[type='range']::-webkit-slider-thumb { -webkit-appearance: none; width: 3cqw; height: 3cqw; background: transparent; border: 0; }
.gl #spread input[type='range']::-moz-range-thumb { width: 3cqw; height: 3cqw; background: transparent; border: 0; }
.gl ::selection { background: #7d302566; }
.gl :not([data-lifted], [data-lifted] *)::selection { color: transparent; }
.gl :is([data-lifted], [data-lifted] *)::selection { color: var(--lifted-ink); }`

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

// index.html gives a phone with WebGL 2 the desk's layout. Without a working 3D book, give the
// phone its own width back, so the flat codex stacks its leaves at a readable size.
export function flatten() {
  const root = document.documentElement
  if (!root.hasAttribute('data-phone')) return
  delete root.dataset.phone
  document.querySelector('meta[name=viewport]').content = 'width=device-width, initial-scale=1'
}

export function startBook(env) {
  const wide = matchMedia('(min-width: 931px)')
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  if (!wide.matches) {
    flatten()
    wide.addEventListener('change', () => startBook(env), { once: true })
    return null
  }
  const phone = document.documentElement.hasAttribute('data-phone')
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { antialias: !phone, alpha: false, powerPreference: 'high-performance' })
  if (!gl) return flatten(), null
  // Device pixels per layout pixel. A phone lays out 1000 pixels, so its own density overstates
  // what the canvas needs. WebKit already folds the page scale into devicePixelRatio, Chrome does not.
  const ratio = () => !phone ? devicePixelRatio : Math.min(devicePixelRatio,
    2.5 * (visualViewport?.scale || 1))
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic')
  // Reading GL state stalls the pipeline; ask once.
  const anisoMax = aniso ? Math.min(phone ? 4 : 16, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 0
  const root = document.documentElement
  const editing = () => root.hasAttribute('data-design')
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
  const cutProg = program(PAGE_VS, CUT_FS)
  document.head.append(veil)
  // Keep readable HTML visible while the first opening is painted.
  canvas.hidden = true
  let lost = false
  canvas.addEventListener('webglcontextlost', () => {
    lost = true
    canvas.hidden = true
    book.style.removeProperty('transform')
    root.classList.remove('gl')
    delete root.dataset.turn
    delete root.dataset.lit
    flatten()
  })

  function texture(w, h, internal, lv) {
    const t = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texStorage2D(gl.TEXTURE_2D, lv, internal, w, h)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, lv > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, anisoMax)
    return t
  }
  const levels = (w, h) => Math.floor(Math.log2(Math.max(w, h))) + 1

  // On the web each material first arrives as a quarter-size copy from art/lite, so the book opens
  // within the bytes of its first opening. The full scans start once that opening is on screen and
  // replace the copies between turns. Offline copies already hold every picture.
  const sharpen = []
  const liteFirst = !globalThis.codexResources
  function imageTexture(src, { format = 'srgb', wrap = gl.REPEAT } = {}) {
    const t = gl.createTexture()
    t.size = [1, 1]
    const upload = (img) => {
      gl.bindTexture(gl.TEXTURE_2D, t)
      if (format === 'gray') gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img)
      else gl.texImage2D(gl.TEXTURE_2D, 0, format === 'linear' ? gl.RGBA8 : gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, img)
      gl.generateMipmap(gl.TEXTURE_2D)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap)
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, anisoMax)
      t.size = [img.naturalWidth, img.naturalHeight]
      t.loaded = true
      wake()
    }
    const load = (path) => {
      const img = new Image()
      img.src = asset(path)
      return img.decode().then(() => img)
    }
    let fetching
    const full = () => fetching ||= load(src).then((img) => {
      t.sharp = true
      // A leaf in motion keeps its frames: the sharper scan waits for it to land.
      const apply = () => (turn || drag || busyReading() ? setTimeout(apply, 250) : upload(img))
      apply()
    }, error => {
      // Leaving the book can cancel an outstanding decode. A failed material
      // leaves the readable DOM in place, since materials() stays false.
      if (document.visibilityState !== 'hidden') console.warn('Could not load', src, error)
    })
    if (!liteFirst) t.ready = full()
    else {
      t.ready = load(src.replace(/^art\//, 'art/lite/')).then((img) => t.sharp || upload(img), full)
      sharpen.push(full)
    }
    return t
  }
  const coverMap = (name,format='srgb') => imageTexture('art/'+name+'.webp',{format,wrap:gl.MIRRORED_REPEAT})
  const wood = coverMap('table'), leather = coverMap('binding')
  const woodGrain = coverMap('table-grain','gray')
  const woodFinish = coverMap('table-finish','linear'), hideFinish = coverMap('binding-finish','linear')
  // The scanned skins of both openings and their grain, sampled at full resolution under the ink.
  const skins = {
    verso: imageTexture('art/vellum-verso.webp', { wrap: gl.CLAMP_TO_EDGE }),
    recto: imageTexture('art/vellum-recto.webp', { wrap: gl.CLAMP_TO_EDGE }),
  }
  // One channel: it is read six times a pixel, so a quarter of the bytes matters.
  const grain = imageTexture('art/grain.webp', { format: 'gray' })
  const materials = () => skins.verso.loaded && skins.recto.loaded && grain.loaded &&
    wood.loaded && leather.loaded && woodGrain.loaded && woodFinish.loaded && hideFinish.loaded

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
  const shadowMap = depthTarget(phone ? 1024 : 2048, true)
  const occMap = depthTarget(phone ? 512 : 1024, false)
  const blockerSampler = gl.createSampler()
  gl.samplerParameteri(blockerSampler, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
  gl.samplerParameteri(blockerSampler, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
  gl.samplerParameteri(blockerSampler, gl.TEXTURE_COMPARE_MODE, gl.NONE)
  gl.bindSampler(10, blockerSampler)

  // Leaf grid; its shape comes from the vertex shader. Six device pixels a cell still rounds the
  // tightest curl, while tiny triangles would shade every pixel at their edges twice over.
  const GX = 96, GY = 84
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
      for (let i = 0; i < 4; i++) data.push(...q.p[i], ...(q.normals?.[i] || q.n), ...q.uv[i])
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
    L.board = 0.020 * H
    L.block = 0.062 * H
    L.top = L.board + L.block
    L.sq = .020 * W
    L.dip = [L.block * 0.65, 0.195 * L.pw, 2.15]
    const dipAt = (s) => L.dip[0] * Math.max(0, 1 - Math.abs(s) / L.dip[1]) ** L.dip[2]
    const bx = L.pw + L.sq, bz = L.ph / 2 + L.sq
    L.boardRect = [bx, bz, .033 * W, L.sq]
    // The hide wraps continuously over the turn-in, rolled edge and underside.
    // Join concentric rounded-rectangle rings with matching tangents at the corners.
    const board = [], ring = []
    const radius = L.boardRect[2], bevel = .35 * L.board, tile = .51 * W
    for (let corner=0; corner<4; corner++) {
      const cx = (corner===0 || corner===3 ? 1 : -1)*(bx-radius)
      const cz = (corner<2 ? 1 : -1)*(bz-radius)
      for (let i=0; i<=12; i++) {
        const angle = (corner+i/12)*Math.PI/2
        ring.push([cx,cz,Math.cos(angle),Math.sin(angle)])
      }
    }
    const levels = [[L.sq*1.48, L.board, 0, -L.sq*1.48]]
    for (let i=0;i<=5;i++) {
      const a=i*Math.PI/10
      levels.push([bevel*(1-Math.sin(a)), L.board-bevel+bevel*Math.cos(a),a,bevel*(a-1)])
    }
    for (let i=0;i<=5;i++) {
      const a=Math.PI/2+i*Math.PI/10
      levels.push([bevel*(1-Math.sin(a)),bevel+bevel*Math.cos(a),a,L.board-2*bevel+bevel*(a-1)])
    }
    const vertex = (i,k)=>{
      const [cx,cz,x,z] = ring[i%ring.length]
      const [inset,h,a,roll] = levels[k]
      return {
        p:[cx+(radius-inset)*x,h,cz+(radius-inset)*z],
        n:[x*Math.sin(a),Math.cos(a),z*Math.sin(a)],
        uv:[(cx+(radius+roll)*x)/tile+.57,(cz+(radius+roll)*z)/tile+.43],
      }
    }
    for (let i=0;i<ring.length;i++) for (let j=0;j<levels.length-1;j++) {
      const quad = [vertex(i,j),vertex(i+1,j),vertex(i+1,j+1),vertex(i,j+1)]
      board.push({p:quad.map(v=>v.p),normals:quad.map(v=>v.n),uv:quad.map(v=>v.uv)})
    }
    mesh('board',board)
    const D = 9*L.pw, x = D/(1.84*W), z = x*3456/1920
    mesh('desk', [{ p: [[-D,0,D],[D,0,D],[D,0,-D],[-D,0,-D]], n:[0,1,0], uv:[[-x,z],[x,z],[x,-z],[-x,-z]] }])
    // Head, tail and fore-edge of both gatherings, following the fall of the leaves to the fold.
    const edges = []
    // Thirteen stepped sections per side. Each section has a lip, a recessed cut face and a
    // slightly different reach. Share sampled corners so the silhouette stays closed on zoom.
    const sections = 13
    for (const side of [-1, 1]) {
      const point = (x, v, layer, lip) => {
        const d = layer / sections
        const a = 1.7 * layer + side + v * 3
        const k = .91 - d * d
        const fan = H * (.009 * k + .002 * Math.sin(a) + lip * .0023 + .0013 * Math.sin(22 * x + a))
        const sx = x * L.pw
        const ripple = .0019 * Math.sin(18*x+2.5*v+side) + .0012 * Math.sin(43*x-5*v)
        const curve = .19*x*Math.exp(-4.6*x) - .014*x*x + smooth(0,.1,x)*ripple
        const z = (v-.5) * (H * (1 + .0036 * Math.cos(9*x) + .001*Math.sin(37*x)) + fan * 2)
        const top = L.block - dipAt(sx) + H * (curve - .004)
        return [side*(sx + x*fan), L.board + d*top, z]
      }
      const cut = (x, v, dx, dv, n, normal) => {
        for (let i = 0; i < n; i++) {
          const at = (j, l, rim) => point(x + dx*j/n, v + dv*j/n, l, rim)
          const u = (j) => j*(dx ? L.pw : H)/n
          for (let l = 0; l < sections; l++) {
            const strip = (lo, hi, rim, t, up) => edges.push({
              p: [at(i, lo, rim), at(i+1, lo, rim), at(i+1, hi, 1), at(i, hi, 1)],
              n: up ? [0,1,0] : normal,
              uv: [[u(i),l+t],[u(i+1),l+t],[u(i+1),l+.999],[u(i),l+.999]],
            })
            strip(l,l+1,0,.001,false)
            strip(l+1,l+1,0,.43,true)
          }
        }
      }
      cut(0,0,1,0,44,[0,0,-1])
      cut(0,1,1,0,44,[0,0,1])
      cut(1,0,0,1,40,[side,0,0])
    }
    // The uppermost unprinted leaf catches light through the little nicks in the knife-cut.
    for (const side of [-1,1]) {
      const at = (i,j) => {
        const x = i/88, v = j/14
        const r = .0019*Math.sin(18*x+2.5*v+side) + .0012*Math.sin(43*x-5*v)
        const curve = .19*x*Math.exp(-4.6*x) - .014*x*x + smooth(0,.1,x)*r
        return [side*L.pw*x, L.top - dipAt(x*L.pw) + H*(curve-.0047), (v-.5)*H]
      }
      for (let i=0; i<88; i++) for (let j=0; j<14; j++) {
        if (j && j !== 13 && i < 86) continue
        edges.push({p:[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)], n:[0,1,0],
          uv:[[i,12.6],[i+1,12.6],[i+1,12.6],[i,12.6]]})
      }
    }
    mesh('edges', edges)
    const cloth = []
    for (let i=0;i<14;i++) for (let j=-20;j<56;j++) {
      const uv = [[i,j],[i+1,j],[i+1,j+1],[i,j+1]].map(([x,y])=>[x/14,y/56])
      // SOLID_VS places the ribbon directly from its cloth coordinates.
      cloth.push({p:uv.map(()=>[0,0,0]), n:[0,1,0], uv})
    }
    mesh('marker', cloth)
    return true
  }

  // Camera, lamp and the hand's candle -------------------------------------------------------
  const view = { yaw: 0, pitch: 0, tyaw: 0, tpitch: 0, zoom: 1, tzoom: 1, focus: [0, 0], tfocus: [0, 0] }
  // A phone held upright frames a single leaf: the zoom and centre that fit one, and which one.
  const leafFit = { x: 0, zoom: 0 }
  const leafView = { side: -1, mode: 'leaf' } // 'leaf', 'whole' opening, or 'free' after a pinch
  let handling = false, slide = 0
  const busyReading = () => phone && (handling || Math.abs(view.zoom - view.tzoom) > .002 ||
    Math.hypot(view.focus[0] - view.tfocus[0], view.focus[1] - view.tfocus[1]) > .5)
  const upright = () => phone && innerHeight > innerWidth
  const pointer = { inside: false, hit: null, nx: 0, ny: 0 }
  const candle = { pos: null, target: null, power: 0, tpower: 0 }
  let VP, invVP, eye
  const LAMP = () => [-1.04 * L.W, 2.25 * L.ph, -0.9 * L.ph]
  const LAMP_COL = [1.08, 0.9, 0.72]
  const CANDLE_COL = [0.31, 0.215, 0.127]

  let restDistance, fittedAspect
  function camera() {
    const aspect = innerWidth / innerHeight
    const fov = (21 * Math.PI) / 180
    const pitch = ((69 + view.pitch) * Math.PI) / 180
    const yaw = (view.yaw * Math.PI) / 180
    const at = [view.focus[0], L.top * 0.56, 0.013 * L.ph + view.focus[1]]
    const dir = [Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)]
    const bx = L.pw + L.sq * 1.6, bz = L.ph / 2 + L.sq * 1.6
    const corners = [[-bx, 0, -bz], [bx, 0, -bz], [bx, 0, bz], [-bx, 0, bz], [-bx, L.top, -bz - 0.012 * L.ph], [bx, L.top, -bz - 0.012 * L.ph]]
    const build = (d) => {
      const e = at.map((v, i) => v + dir[i] * d)
      return [M.mul(M.persp(fov, aspect, d * 0.1, d * 6), M.look(e, at, [0, 1, 0])), e]
    }
    // Fit the book to the window, at rest; leaning in only brings the eye closer.
    const restAt = [0, L.top * 0.56, 0.013 * L.ph]
    const restDir = [0, Math.sin((69 * Math.PI) / 180), Math.cos((69 * Math.PI) / 180)]
    const fit = (center, points) => {
      let lo = L.W * 0.1, hi = L.W * 12
      for (let i = 0; i < 28; i++) {
        const mid = (lo + hi) / 2
        const e = center.map((v, j) => v + restDir[j] * mid)
        const vp = M.mul(M.persp(fov, aspect, mid * 0.1, mid * 6), M.look(e, center, [0, 1, 0]))
        const fits = points.every((c) => {
          const p = M.apply(vp, c)
          return Math.abs(p[0] / p[3]) < 0.967 && Math.abs(p[1] / p[3]) < 0.95
        })
        if (fits) hi = mid
        else lo = mid
      }
      return hi
    }
    // Only the viewport and the binding change the fit. Panning and zooming need one projection.
    if (fittedAspect !== aspect) {
      fittedAspect = aspect
      restDistance = fit(restAt, corners)
      if (phone) {
        leafFit.x = bx / 2
        leafFit.zoom = fit([leafFit.x, restAt[1], restAt[2]], corners.map(([x, y, z]) => [Math.max(0, x), y, z])) / restDistance
      }
    }
    ;[VP, eye] = build(restDistance * view.zoom)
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
    // The same projection scaled to w = 1 at the book's corner: WebKit places and hit-tests the
    // page wrongly with the raw, very large homogeneous terms, while Chrome takes either.
    const k = Math.abs(m[15]) > 1e-9 ? m[15] : 1
    book.style.transform = `matrix3d(${m.map((v) => +(v / k).toPrecision(9)).join(',')})`
  }

  // Leaves on the GPU ------------------------------------------------------------------------
  // Canvases to paint on, one set per size: the press and the open spread paint at different sizes.
  const scratches = new Map()
  function newLeafTex(W, H, side) {
    const hw = Math.ceil(W / 2), hh = Math.ceil(H / 2)
    return { W, H, side, albedo: texture(W, H, gl.SRGB8_ALPHA8, levels(W, H)), height: texture(W, H, gl.R8, levels(W, H)), mat: texture(hw, hh, gl.R8, levels(hw, hh)) }
  }
  function freeLeafTex(t) {
    if (t) for (const k of ['albedo', 'height', 'mat']) gl.deleteTexture(t[k])
  }
  function upload(tex, r, scratch) {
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
  // Pressed neighbours are mostly seen as they turn. The open spread is read up close under the
  // light, so it is painted half as fine again: 2688 texels a leaf on a 1080p screen at 125%.
  // On phones the press and the open book share a resolution. A turn never needs a second bake.
  const texWidth = (close = false) => phone ? 1536 :
    clamp(Math.round((L.pw * Math.min(2, ratio()) * (close ? 4 : 2.65)) / 64) * 64, 1408, close ? 3072 : 2048)
  // Paints one measured leaf into a GPU texture: a new one, or part of the given one.
  function bake(page, side, tex, rect) {
    const key = page.W + 'x' + page.H
    let scratch = scratches.get(key)
    if (!scratch) {
      if (scratches.size > 1) scratches.delete(scratches.keys().next().value)
      scratches.set(key, (scratch = canvases(page.W, page.H)))
    }
    tex ??= newLeafTex(page.W, page.H, side)
    const r = draw(page, scratch, rect)
    if (r) upload(tex, r, scratch)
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
    const flat = !root.classList.contains('gl')
    if (flat) root.classList.add('gl')
    veil.disabled = true
    const transform = book.style.transform
    book.style.transform = 'none'
    try {
      return fn()
    } finally {
      book.style.transform = transform
      veil.disabled = false
      if (flat) root.classList.remove('gl')
    }
  }
  function measureLive() {
    const W = texWidth(true)
    return unveiled(() => {
      const leaves = [...spread.querySelectorAll(':scope > .leaf')]
      const controls = [...tools.querySelectorAll('.controls > *, .language button, #transcribe')]
      return leaves.map((leaf) => collect(leaf, controlsIn(leaf, controls), W))
    })
  }
  // Layout is only final once its faces and pictures have arrived.
  const settled = (el) => Promise.all([document.fonts?.ready, ...[...el.querySelectorAll('img')].map((i) => i.decode().catch(() => {}))])
  async function paintLive(revision) {
    await settled(spread)
    if (revision !== layoutId || !wide.matches || lost) return null
    const pages = measureLive()
    await Promise.all(pages.map(prepare))
    if (revision !== layoutId || !wide.matches || lost) return null
    const verso = bake(pages[0], 'verso')
    if (phone) await new Promise(requestAnimationFrame)
    if (revision !== layoutId || !wide.matches || lost) {
      freeLeafTex(verso)
      return null
    }
    return { chapter: env.chapter(), key: env.key(), lang: root.lang, pages: { verso: pages[0], recto: pages[1] }, verso, recto: bake(pages[1], 'recto') }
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
  link.href = asset('codex.css')
  const pressReady = new Promise((r) => (link.onload = link.onerror = r))
  const flat = document.createElement('style')
  // collect() skips the skin, grain and bookmark, so the press does not even lay them out or fetch their scans.
  flat.textContent = '#book{position:absolute;left:0;top:0;margin:0}#book,.leaf{transform:none!important}.vellum,.grain,.bookmark{display:none!important}'
  const pressBook = document.createElement('main')
  pressBook.id = 'book'
  press.append(link, flat, pressBook)
  let pressing = Promise.resolve()
  function paintPress(chapter, revision) {
    const job = pressing.then(async () => {
      const relevant = () => revision === version && wide.matches && !lost && chapter < env.count && Math.abs(chapter - env.chapter()) <= 1
      // Share the frames with touch input. Stop work on a neighbour once it is out of reach.
      const pause = async () => {
        if (!phone) return
        do { await new Promise(requestAnimationFrame) }
        while (relevant() && (turn || busyReading()) && chapter !== env.chapter())
      }
      await pressReady
      if (!relevant()) return null
      // A neighbour that draws the emblems or the TESS readings is pressed once they have arrived.
      await env.ready?.(chapter)
      await pause()
      if (!relevant()) return null
      const { spreadHTML, toolsHTML, name } = env.markup(chapter)
      const want = root.lang, edition = book.dataset.reading
      pressBook.dataset.chapter = name
      pressBook.dataset.reading = book.dataset.reading
      pressBook.innerHTML = `<div id="spread">${spreadHTML}</div><aside id="tools">${toolsHTML}</aside>`
      env.decorate(pressBook.querySelector('#spread'))
      env.instrument(pressBook)()
      await settled(pressBook)
      await pause()
      if (!relevant() || want !== root.lang || edition !== book.dataset.reading) return null
      const W = texWidth()
      const leaves = [...pressBook.querySelectorAll('#spread > .leaf')]
      const controls = [...pressBook.querySelectorAll('.controls > *, .language button, #transcribe')]
      const pages = []
      for (const leaf of leaves) {
        pages.push(collect(leaf, controlsIn(leaf, controls), W))
        await pause()
        if (!relevant()) return null
      }
      await Promise.all(pages.map(prepare))
      await pause()
      if (!relevant()) return null
      const verso = bake(pages[0], 'verso')
      await pause()
      if (!relevant()) {
        freeLeafTex(verso)
        return null
      }
      return { chapter, key: '', lang: want, edition, pages: { verso: pages[0], recto: pages[1] }, verso, recto: bake(pages[1], 'recto') }
    })
    pressing = job.catch(() => {})
    return job
  }
  let version = 0
  function neighbour(ch) {
    if (editing() || ch < 0 || ch >= env.count) return null
    const have = cache.get(ch)
    if (have && !have.key && have.lang === root.lang) return Promise.resolve(have)
    if (!pending.has(ch)) {
      const revision = version
      pending.set(
        ch,
        paintPress(ch, revision).catch(error => {
          console.warn('Could not prepare neighbouring pages', error)
          return null
        }).then((s) => {
          if (revision !== version) return freeSpread(s), null
          pending.delete(ch)
          if (!s) return null
          if (!wide.matches || lost || Math.abs(ch-env.chapter())>1 || s.lang !== root.lang || s.edition !== book.dataset.reading || open?.chapter === ch) return freeSpread(s), null
          remember(s)
          wake()
          return s
        }),
      )
    }
    return pending.get(ch)
  }
  function prefetch() {
    if (editing()) return
    const c = env.chapter()
    // On a phone the press yields between leaves and while the camera is moving.
    const schedule = phone ? idle : later
    schedule(() => {
      if (!wide.matches || lost || c !== env.chapter()) return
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
    const desired = peeling ? L.pw * (0.035 + 0.02 * sheet.peel) : L.pw * (0.004 + 0.24 * Math.sin(Math.PI * q))
    // Centre the bend on the perpendicular bisector, rather than adding half a
    // circumference to the reach of the held corner. Never unsew either end.
    const n = [dx / len, dy / len]
    const mid = [(C0[0] + M[0]) / 2, (C0[1] + M[1]) / 2]
    const room = mid[0]*n[0] + mid[1]*n[1] - Math.max(0, L.ph*n[1])
    const R = Math.max(.25, Math.min(desired, room * 2 / Math.PI, .68 * len))
    return { F: mid.map((v, i) => v - Math.PI * R * .5 * n[i]), n, R }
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

  let ribbonPull = 0
  let drag = null
  function onMove(e) {
    if (editing() || (phone && e.pointerType === 'touch')) return
    pointer.inside = true
    pointer.nx = (e.clientX / innerWidth) * 2 - 1
    pointer.ny = (e.clientY / innerHeight) * 2 - 1
    if (!VP || !wide.matches || lost) return
    pointer.hit = ray(e.clientX, e.clientY)
    candle.target = [pointer.hit[0], L.top + 0.15 * L.pw, pointer.hit[2]]
    // The light and the corners answer the hand directly, so they stay with reduced motion too.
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
    if (editing() || (phone && e.pointerType === 'touch')) return
    if (e.button !== 0 || turn || !VP || !open || e.target.closest?.(interactive)) return
    if (!wide.matches || lost) return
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
    const flick = performance.now() - drag.t < 100 && drag.vel[0] < -0.9
    const over = drag.target[0] < 0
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
    wake()
  }
  // Turns that come from the keyboard, links or history: the leaf falls by itself. A turn is the
  // book's way of changing chapter, so it also plays with reduced motion; parallax and sprites don't.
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
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 120))
  // Work that can wait until a landed leaf has stopped moving and the hand has had its frames.
  const later = (f) => setTimeout(() => idle(f, { timeout: 900 }), 350)
  function finishTurn() {
    const t = turn
    const sheet = t.sheet
    sheet.M = sheet.C0 = sheet.goal = null
    sheet.V = [0, 0]
    turn = null
    delete root.dataset.turn
    if (t.complete && t.auto) {
      settle(t.to, t.from)
      // The leaf came from the press; the live page replaces it once nothing is moving.
      if (dirty.size) later(() => {
        if (open === t.to && dirty.size) queueLive()
      })
    } else if (t.complete) {
      // The leaf has landed and must stay down in this very frame: the reader follows it there.
      if (t.to) {
        open = t.to
        remember(t.to)
      }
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

  let painting = null, layoutId = 0
  let lang = root.lang, reading = book.dataset.reading
  async function onRender(e) {
    if (!wide.matches || lost) return
    const { previous, current } = e.detail
    // The new spread already includes these synchronous changes. Repainting them on landing
    // would collect and upload both pages a second time, often in the middle of the next swipe.
    inkObserver.takeRecords()
    dirty.clear()
    // The page was written anew: anything lifted belonged to the old one.
    lifted.clear()
    const relang = root.lang !== lang || reading !== book.dataset.reading
    reading = book.dataset.reading
    lang = root.lang
    if (turn && !selfNav) {
      // A new destination interrupts a turn in flight: land it at once.
      if (!turn.auto) turn.complete = false
      const s = turn.sheet
      if (turn.mode === 'drag') drag = null
      if (s.M) s.M = [...(s.goal || s.C0)]
      finishTurn()
    }
    if (relang) {
      ++version
      for (const [ch, s] of cache) {
        cache.delete(ch)
        freeSpread(s)
      }
      pending.clear()
    }
    const nav = selfNav
    selfNav = null
    if (!phone && current !== previous) {
      view.tzoom = 1
      view.tfocus = [0, 0]
    }
    if (phone && !relang) {
      const slug = location.hash.slice(1).split('/')[0]
      const detail = env.key() && spread.querySelector('[data-work]') && !spread.querySelector('.project-plate')
      const returning = previous === current + 1 && !env.key()
      leafView.side = e.detail.focusRight || slug === 'contents' || detail || returning ? 1 : -1
      if (leafView.mode !== 'whole') leafView.mode = 'leaf'
      slide = 0
    }
    if (nav?.spread && !relang && nav.spread.chapter === current) {
      ++layoutId
      painting = null
      settle(nav.spread, open)
      // The pressed leaf stays in view until the live page is painted over it, when idle.
      later(() => queueLive())
      return
    }
    const from = open
    const turning = !editing() && from && !nav && !relang && previous >= 0 && previous !== current
    // A neighbour pressed in advance lets the leaf start to fall the moment it is asked to.
    let ready = turning && cache.get(current)
    if (phone && turning && !ready && !env.key() && pending.has(current)) {
      const revision = ++layoutId
      ready = await pending.get(current)
      if (revision !== layoutId) return
    }
    if (ready && ready.key === env.key()) {
      ++layoutId
      painting = null
      autoTurn(from, ready, Math.sign(current - previous))
      if (!phone || spread.querySelector('.transit, .diagram')) dirty.add(spread)
      return
    }
    const job = (painting = paintLive(++layoutId))
    const fresh = await job
    if (!fresh) return
    if (painting !== job) return freeLeafTex(fresh.verso), freeLeafTex(fresh.recto)
    painting = null
    if (turning && open === from) autoTurn(from, fresh, Math.sign(current - previous))
    else settle(fresh, open)
    wake()
  }

  // Keep the open spread's textures in step with the live page.
  const dirty = new Set()
  const lastBox = new WeakMap()
  let liveQueued = false, lastLive = 0
  function queueLive(el) {
    if (!wide.matches || lost) return
    if (el) dirty.add(el)
    else dirty.add(spread)
    if (liveQueued) return
    liveQueued = true
    // The instrument changes the page every frame. Reading the layout means lifting the veil and
    // the projection, so do it at most twenty times a second and leave the frames between alone.
    const wait = Math.max(0, 50 - (performance.now() - lastLive))
    setTimeout(() => requestAnimationFrame(async () => {
      liveQueued = false
      lastLive = performance.now()
      const cur = open
      if (turn?.auto) return
      if (!cur || turn || painting || cur.chapter !== env.chapter() || cur.lang !== root.lang) return dirty.clear(), release()
      const els = [...dirty]
      dirty.clear()
      const whole = els.includes(spread)
      const pages = measureLive()
      const landing = [...lifted].filter((el) => el.dataset.lifted === 'landing')
      const regions = { verso: null, recto: null }
      if (!whole)
        unveiled(() => {
          for (const el of els) {
            const side = el.closest('.recto') ? 'recto' : el.closest('.verso') ? 'verso' : null
            // Where it is now and where it was last painted: a moved piece leaves a place to clean.
            const now = el.getBoundingClientRect()
            const rects = [now, lastBox.get(el) || now]
            lastBox.set(el, now)
            for (const [i, name] of [[0, 'verso'], [1, 'recto']]) {
              if (side && side !== name) continue
              const { box: b, s, W } = pages[i]
              const pad = 0.025 * W
              for (const r of rects) {
                const u = [(r.left - b.left) * s - pad, (r.top - b.top) * s - pad, (r.right - b.left) * s + pad, (r.bottom - b.top) * s + pad]
                if (u[2] < 0 || u[0] > W) continue
                const g = regions[name]
                regions[name] = g ? [Math.min(g[0], u[0]), Math.min(g[1], u[1]), Math.max(g[2], u[2]), Math.max(g[3], u[3])] : u
              }
            }
          }
        })
      await Promise.all(pages.map(prepare))
      if (open !== cur || turn) return release()
      for (const [i, name] of [[0, 'verso'], [1, 'recto']]) {
        const page = pages[i]
        cur.pages[name] = page
        if (page.W !== cur[name].W || page.H !== cur[name].H) {
          freeLeafTex(cur[name])
          cur[name] = bake(page, name)
        } else if (whole) bake(page, name, cur[name])
        else if (regions[name]) bake(page, name, cur[name], regions[name])
      }
      // The painted piece and the DOM one trade places in the same frame: the leaf is drawn first.
      wake()
      requestAnimationFrame(() => release(landing))
    }), wait)
  }
  // The editor lifts a piece while it moves or resizes: the page shows it, the paint leaves it out,
  // and nothing is repainted until it is put down. Then only where it was and where it landed.
  const lifted = new Set()
  function release(els = [...lifted]) {
    for (const el of els) {
      if (el.dataset.lifted === 'moving') continue
      delete el.dataset.lifted
      el.style.removeProperty('--lifted-ink')
      lifted.delete(el)
    }
  }
  document.addEventListener('codex:lift', (e) => {
    const el = e.detail
    if (!el?.isConnected || !wide.matches || lost) return
    if (lifted.has(el)) {
      // Picked up again just as it landed: it may already be painted where it lay.
      if (el.dataset.lifted !== 'moving') queueLive(el)
      el.dataset.lifted = 'moving'
      return
    }
    // Remember its place before it moves, then paint the leaf once without it. Its ink colour is
    // usually inherited, and everything around it is veiled: carry the colour it really has.
    const [rect, ink] = unveiled(() => [el.getBoundingClientRect(), getComputedStyle(el).color])
    lastBox.set(el, rect)
    el.style.setProperty('--lifted-ink', ink)
    el.dataset.lifted = 'moving'
    lifted.add(el)
    queueLive(el)
  })
  const inkObserver = new MutationObserver((records) => {
    for (const r of records) {
      const el = r.target.nodeType === 1 ? r.target : r.target.parentElement
      // A lifted piece is shown by the DOM: its own changes wait until it is put down.
      if (!el || el === spread || !spread.contains(el) || el.closest('[data-lifted]')) continue
      queueLive(el.closest('.transit svg, .transit .control, .transit figcaption, .explanation, .diagram, .mail, .works, p, h2, h3') || el)
    }
  })
  inkObserver.observe(spread, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-pressed', 'aria-current', 'class', 'd', 'cx', 'cy', 'r', 'value'] })
  const hover = (e) => {
    if (editing() || phone) return
    const el = e.target.closest?.('a, button')
    if (!el || !book.contains(el) || el.closest('.language, .bookmark')) return
    const region = el.closest('.entry, .works a, .diagram button, .controls > *, .links, .mail') || el
    queueLive(region)
    setTimeout(() => queueLive(region), 300)
  }
  for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) book.addEventListener(type, hover)
  spread.addEventListener('input', (e) => e.target.closest('[data-lifted]') || queueLive(e.target.closest('.transit .control') || e.target))

  // Small, unexpected life in the illustrations, painted into the skin like everything else.
  let spriteTimer = null, sprite = null
  function startSprites() {
    clearTimeout(spriteTimer)
    if (sprite) endSprite()
    if (phone || editing() || motion.matches || !wide.matches || lost) return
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
    if (lost || !wide.matches) return
    if (!raf) raf = requestAnimationFrame(frame)
  }
  function resize() {
    if (!wide.matches || lost) return
    fittedAspect = null
    if (measure() && open) {
      ++version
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
    gl.uniform3fv(u.uSky, [0.2, 0.2, 0.195])
    gl.uniform3fv(u.uGround, [0.07, 0.05, 0.035])
    gl.uniform1f(u.uExposure, 0.87)
    gl.uniform1f(u.uLampD0, Math.hypot(...sub(LAMP(), [0, L.top, 0])))
    gl.uniform2f(u.uView, canvas.width, canvas.height)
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
    gl.activeTexture(gl.TEXTURE10)
    gl.bindTexture(gl.TEXTURE_2D, shadowMap.t)
    gl.uniform1i(u.uBlockers, 10)
  }
  function sheetUniforms(u, sheet, fold, lift = 0) {
    gl.uniformMatrix4fv(u.uVP, false, VP)
    gl.uniform2f(u.uSize, L.pw, L.ph)
    gl.uniform1f(u.uSide, sheet.side)
    gl.uniform1f(u.uTop, L.top)
    gl.uniform1f(u.uLift, lift)
    gl.uniform3fv(u.uDip, L.dip)
    gl.uniform1f(u.uCockle, 0.0062 * L.ph)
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
  function drawSheet(sheet, front, back, fold, lift = 0, show = 0.135) {
    if (!front) return
    const { u } = pageProg
    sheetUniforms(u, sheet, fold, lift)
    bindLeaf(u, front, 0, ['uColF', 'uHgtF', 'uMatF'])
    bindLeaf(u, back || front, 3, ['uColB', 'uHgtB', 'uMatB'])
    for (const [unit, name, t] of [[11, 'uSkinF', skins[front.side]], [12, 'uSkinB', skins[(back || front).side]], [13, 'uGrain', grain]]) {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, t)
      gl.uniform1i(u[name], unit)
    }
    // The grain tile spans half the leaf's width, as on the skin it was cut from.
    gl.uniform2f(u.uGrainScale, 1 / 0.503, front.H / front.W / 0.503)
    gl.uniform2f(u.uTexel, 1 / front.W, 1 / front.H)
    gl.uniform1f(u.uFlipF, sheet.side > 0 ? 0 : 1)
    gl.uniform1f(u.uRelief, 1.34)
    gl.uniform1f(u.uShow, back ? show : 0)
    gl.uniform1f(u.uPull, ribbonPull)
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
    gl.uniform1f(u.uTopY, L.top)
    gl.uniform1f(u.uPull, ribbonPull)
    gl.uniform3fv(u.uDip, L.dip)
    gl.uniform1f(u.uCockle, .0062 * L.ph)
    gl.uniform1f(u.uSoft, 0.04 * L.W)
    if (mode === 0) {
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, woodGrain)
      gl.uniform1i(u.uFibres, 2)
    }
    if (tex) {
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, mode===0 ? woodFinish : hideFinish)
      gl.uniform1i(u.uFinish,1)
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
    // Parallax: the reader's head moves a little with the hand. A finger on glass is not a head.
    const lean = !motion.matches && pointer.inside && !drag && !phone
    view.tyaw = lean ? pointer.nx * 3.2 : view.tyaw * (drag ? 1 : 0)
    view.tpitch = lean ? -pointer.ny * 2.6 : view.tpitch * (drag ? 1 : 0)
    // Keep the old page framed until the destination is ready to turn into view.
    if (phone && leafView.mode !== 'free' && leafFit.zoom && (turn || (open.chapter === env.chapter() && !painting))) {
      const whole = leafView.mode === 'whole' || !upright()
      view.tzoom = whole ? 1 : leafFit.zoom
      view.tfocus = whole ? [0, 0] : [leafView.side * leafFit.x + slide, 0]
    }
    for (const [k, t] of [
      ['yaw', 'tyaw'],
      ['pitch', 'tpitch'],
      ['zoom', 'tzoom'],
    ]) {
      const d = view[t] - view[k]
      if (Math.abs(d) > 1e-4) {
        view[k] += d * ease(motion.matches ? 80 : phone ? 13 : 4)
        moving = true
      } else view[k] = view[t]
    }
    for (let i = 0; i < 2; i++) {
      const d = view.tfocus[i] - view.focus[i]
      if (Math.abs(d) > 0.05) {
        view.focus[i] += d * ease(phone ? (handling ? 32 : 15) : 5)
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
        sh.peel += d * ease(7)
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
      const w = 2 * Math.PI * (phone ? 2.45 : 1.43), zeta = 0.8
      const steps = Math.ceil(dt * 120)
      const h = dt / steps
      for (let j = 0; j < steps; j++) for (let i = 0; i < 2; i++) {
        s.V[i] += (w * w * (s.goal[i] - s.M[i]) - 2 * zeta * w * s.V[i]) * h
        s.M[i] += s.V[i] * h
      }
      if (s.M[0] < -L.pw) {
        s.M[0] = -L.pw
        s.V[0] *= -0.25
      }
      constrain(s.M, s.C0)
      // Down to a pixel and nearly still: the leaf lies on the one below, so it can be let go.
      if (Math.hypot(s.M[0] - s.goal[0], s.M[1] - s.goal[1]) < 1.2 && Math.hypot(...s.V) < 24) finishTurn()
      moving = true
    }
    // Follow actual travel, including a reversed drag. Clear the gutter early,
    // then let the cloth trail the leaf on the way back down.
    const leaf = turn?.sheet
    const travel = leaf?.M ? Math.hypot(leaf.M[0]-leaf.C0[0], leaf.M[1]-leaf.C0[1]) / L.pw : 0
    const pull = smooth(.012, .57, travel)
    if (pull < ribbonPull - .001) {
      ribbonPull += (pull - ribbonPull) * ease(13)
      moving = true
    } else ribbonPull = pull
    if (stepSprite(now)) moving = true
    return moving
  }

  function frame(now) {
    raf = null
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (!L.W || !open || !wide.matches || lost || !materials()) return
    // Refit before step aims the camera, even when an idle reader rotates the phone.
    if (phone && (canvas.hidden || fittedAspect == null)) camera()
    if (canvas.hidden) {
      if (phone) {
        if (upright() && leafView.mode === 'leaf') {
          view.zoom = view.tzoom = leafFit.zoom
          view.focus = [leafView.side * leafFit.x, 0]
        }
      }
      root.classList.add('gl')
      // unveiled() lends .gl to the flat page while it measures; data-lit marks the book really open.
      root.dataset.lit = ''
      canvas.hidden = false
      // The book is open on its quarter-size materials: now fetch the full scans behind it.
      const scans = sharpen.splice(0)
      if (phone) {
        // Avoid eight simultaneous decodes and texture uploads on the first visible frame.
        const next = () => {
          if (lost || !scans.length) return
          if (turn || busyReading()) return setTimeout(next, 150)
          scans.shift()().then(() => idle(next))
        }
        idle(next)
      } else for (const full of scans) full()
    }
    const moving = step(dt, now)
    // One sample per device pixel, throughout: resampling to the screen softens the ink, and a
    // resolution that changes as a turn starts or ends shows as a jump in focus.
    const scale = Math.min(ratio(), Math.sqrt((phone ? 2200000 : 8300000) / (innerWidth * innerHeight)))
    const width = Math.round(innerWidth * scale), height = Math.round(innerHeight * scale)
    if (width !== canvas.width || height !== canvas.height) {
      canvas.width = width
      canvas.height = height
    }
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
    // Leaves first, depth alone, their edges torn. The costly shading then runs once a pixel even
    // where a turning leaf covers another, and nothing of the desk or boards beneath is shaded.
    const leaves = []
    for (const side of ['left', 'right']) {
      const sheet = sheets[side]
      if (folds[side] && f[side].base) leaves.push([sheet, f[side].base, null, null, -0.5])
      if (f[side].front) leaves.push([sheet, f[side].front, f[side].back, folds[side], 0])
    }
    gl.useProgram(cutProg.p)
    gl.colorMask(false, false, false, false)
    gl.bindVertexArray(pageVAO)
    for (const [sheet, , , fold, lift] of leaves) {
      sheetUniforms(cutProg.u, sheet, fold, lift)
      gl.drawElements(gl.TRIANGLES, GX * GY * 6, gl.UNSIGNED_SHORT, 0)
    }
    gl.colorMask(true, true, true, true)
    gl.depthFunc(gl.EQUAL)
    gl.depthMask(false)
    gl.useProgram(pageProg.p)
    setLights(pageProg.u)
    for (const [sheet, front, back, fold, lift] of leaves) drawSheet(sheet, front, back, fold, lift)
    gl.depthFunc(gl.LESS)
    gl.depthMask(true)
    gl.useProgram(solidProg.p)
    setLights(solidProg.u)
    drawSolid('marker', 3, leather)
    drawSolid('edges', 2, null)
    drawSolid('board', 1, leather)
    drawSolid('desk', 0, wood)
  }

  // Wiring -----------------------------------------------------------------------------------
  window.addEventListener('pointermove', onMove, { passive: true })
  window.addEventListener('pointerdown', onDown)
  // A phone held upright frames one leaf. A swipe moves to the other leaf or turns the page, two
  // fingers zoom toward any spot and one finger then pans, a double tap shows the whole opening.
  // Edge and centre share a recognizer. The desktop corner drag must never steal a pinch.
  if (phone) {
    const fingers = new Map()
    let gesture = null, lastTap = null
    // Dialogs outside the book keep the size they would have on the phone's own layout.
    const dress = () => {
      const s = visualViewport?.scale || 1
      root.style.setProperty('--phone-zoom', 1 / s)
      root.style.setProperty('--phone-w', (visualViewport?.width || innerWidth) * s)
      root.style.setProperty('--phone-h', (visualViewport?.height || innerHeight) * s)
    }
    dress()
    let held = upright()
    window.addEventListener('resize', () => {
      dress()
      // Turning the phone over drops a close-up and frames the leaf, or the opening, again.
      if (held !== upright() && leafView.mode === 'free') leafView.mode = 'leaf'
      held = upright()
    })
    const pan = (dx, dz) => {
      view.focus = view.tfocus = [clamp(view.focus[0] + dx, -L.pw, L.pw), clamp(view.focus[1] + dz, -L.ph / 2, L.ph / 2)]
    }
    const advance = (dir) => {
      if (upright() && leafView.mode === 'leaf' && leafView.side !== dir) {
        leafView.side = dir
        return wake()
      }
      const to = env.chapter() + dir
      if (to >= 0 && to < env.count) env.go(to)
    }
    const zoomed = () => leafView.mode === 'free'
    const settlePinch = () => {
      if (view.zoom > 0.94) leafView.mode = 'whole'
      else if (upright() && Math.abs(view.zoom / leafFit.zoom - 1) < 0.08)
        Object.assign(leafView, { mode: 'leaf', side: view.focus[0] < 0 ? -1 : 1 })
    }
    const cancel = () => {
      if (gesture?.pinch || gesture?.panning) settlePinch()
      fingers.clear()
      gesture = lastTap = null
      handling = false
      slide = 0
      wake()
    }
    window.addEventListener('blur', cancel)
    window.addEventListener('pagehide', cancel)
    window.addEventListener('pointercancel', cancel)
    document.addEventListener('codex:render', cancel)
    const singleTouch = (x, y, link, panning = false) => ({
      x, y, t: performance.now(), moved: 0, link, panning,
    })
    window.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch' || editing() || !VP || lost || !open ||
          e.target.closest?.('dialog, input, select, textarea, [contenteditable]')) return
      handling = true
      fingers.set(e.pointerId, [e.clientX, e.clientY])
      if (fingers.size === 2 && !drag) {
        lastTap = null
        slide = 0
        const [a, b] = [...fingers.values()]
        gesture = { pinch: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])), zoom: view.zoom, at: ray((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }
        view.tzoom = view.zoom
        view.tfocus = [...view.focus]
        leafView.mode = 'free'
      } else if (fingers.size === 1) {
        gesture = singleTouch(e.clientX, e.clientY, e.target.closest?.(interactive))
      }
    })
    window.addEventListener('pointermove', (e) => {
      const last = fingers.get(e.pointerId)
      if (!last) return
      fingers.set(e.pointerId, [e.clientX, e.clientY])
      if (!gesture || drag) return
      if (gesture.pinch) {
        if (fingers.size < 2) return
        const [a, b] = [...fingers.values()]
        const span = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1]))
        view.zoom = view.tzoom = clamp(gesture.zoom * gesture.pinch / span, leafFit.zoom * 0.3, 1)
        camera()
        // The spot first held between the fingers stays between them.
        const now = ray((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        pan(gesture.at[0] - now[0], gesture.at[2] - now[2])
      } else {
        const dx = e.clientX - gesture.x, dy = e.clientY - gesture.y
        gesture.moved = Math.max(gesture.moved, Math.hypot(dx, dy))
        if (zoomed()) {
          camera()
          const p = ray(...last), q = ray(e.clientX, e.clientY)
          pan(p[0] - q[0], p[2] - q[2])
        } else if (upright() && leafView.mode === 'leaf') {
          const across = Math.sign(dx) === leafView.side
          const distance = clamp(dx / innerWidth, -1, 1)
          slide = Math.abs(dx) > Math.abs(dy) ? -distance * leafFit.x * (across ? 2 : .22) : 0
        } else return
      }
      wake()
    }, { passive: true })
    const lift = (e) => {
      if (!fingers.delete(e.pointerId)) return
      handling = fingers.size > 0
      const g = gesture
      if (!g || fingers.size > 1) return
      if (g.pinch && fingers.size === 1) {
        // Keep a remaining finger in control without treating its release as a swipe or tap.
        const [x, y] = fingers.values().next().value
        gesture = singleTouch(x, y, false, true)
        return
      }
      gesture = null
      slide = 0
      wake()
      if (g.panning) return settlePinch()
      if (drag) return
      const dx = e.clientX - g.x, dy = e.clientY - g.y, dt = performance.now() - g.t
      const scale = visualViewport?.scale || 1
      if (Math.max(g.moved, Math.hypot(dx, dy)) * scale < 9 && dt < 320) {
        const now = performance.now()
        // Large, tappable towns also cover the middle of the map. Keep the book's
        // double-tap zoom available there, without combining taps on different towns.
        const town = g.link?.matches?.('[data-station]') ? g.link : null
        if ((!g.link || town) && lastTap && town === lastTap.town && now - lastTap.t < 340 &&
            Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) * scale < 32) {
          lastTap = null
          if (leafView.mode === 'leaf' && upright()) leafView.mode = 'whole'
          else Object.assign(leafView, { mode: 'leaf', side: ray(e.clientX, e.clientY)[0] < 0 ? -1 : 1 })
          return wake()
        }
        if (g.link) {
          lastTap = town ? { t: now, x: e.clientX, y: e.clientY, town } : null
          // Chrome can omit click after a cancelled swipe, even with a complete tap on a link.
          // Only recover internal links and map keys where the finger landed and lifted on the same target.
          const link = g.link
          if (e.isTrusted && link.matches('a[href^="#"], button[data-station]') && link.contains(document.elementFromPoint(e.clientX, e.clientY))) {
            const before = location.href
            // A touch click can arrive after the next paint. Let it win before supplying one.
            const native = () => clearTimeout(fallback)
            const fallback = setTimeout(() => {
              link.removeEventListener('click', native)
              if (link.isConnected && location.href === before && !handling && window.getSelection().isCollapsed) link.click()
            }, 100)
            link.addEventListener('click', native, { once: true })
          }
          return
        }
        const edge = zone(ray(e.clientX, e.clientY))
        if (!zoomed() && edge?.grab && !turn) return advance(edge.sheet.side)
        lastTap = { t: now, x: e.clientX, y: e.clientY, town }
        return
      }
      lastTap = null
      if (zoomed() || Math.abs(dx) < Math.abs(dy) * 1.25) return
      const distance = Math.abs(dx) * scale
      if (distance >= 44 || (distance >= 23 && dt < 230)) advance(dx < 0 ? 1 : -1)
    }
    window.addEventListener('pointerup', lift)
    tools.addEventListener('click', e => {
      const sound = e.target.closest('#sound')
      if (sound) queueLive(sound)
    })
    // iOS keeps its own pinch unless the gesture is refused.
    document.addEventListener('gesturestart', (e) => e.preventDefault())
  }
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', () => {
    if (!drag) return
    drag = null
    book.style.cursor = ''
    fall(false)
  })
  document.documentElement.addEventListener('pointerleave', () => {
    pointer.inside = false
    candle.tpower = 0
    for (const sh of Object.values(sheets)) sh.tpeel = 0
    wake()
  })
  window.addEventListener('blur', () => drag && onUp())
  // The wheel leans in toward the point under the hand, to read the skin closely.
  window.addEventListener(
    'wheel',
    (e) => {
      if (editing() || e.ctrlKey || !pointer.hit || !wide.matches || lost) return
      e.preventDefault()
      view.tzoom = clamp(view.tzoom * Math.exp(e.deltaY * 0.0012), 0.36, 1)
      const k = ((1 - view.tzoom) / 0.64) * 0.9
      view.tfocus = [pointer.hit[0] * k, pointer.hit[2] * k]
      wake()
    },
    { passive: false },
  )
  window.addEventListener('resize', resize)
  wide.addEventListener('change', () => {
    if (wide.matches) {
      resize()
      onRender({ detail: { previous: -1, current: env.chapter() } })
      return
    }
    ++layoutId
    painting = turn = drag = selfNav = null
    clearTimeout(spriteTimer)
    delete root.dataset.turn
    delete root.dataset.lit
    root.classList.remove('gl')
    canvas.hidden = true
    book.style.removeProperty('transform')
    for (const sh of Object.values(sheets)) Object.assign(sh, { M:null, peel:0, tpeel:0 })
  })
  document.addEventListener('codex:render', onRender)
  document.addEventListener('codex:ink', (e) => {
    // One edit may affect the reverse of a cached neighbour, even after an undo.
    ++version
    pending.clear()
    for (const [ch, entry] of cache) {
      if (entry === open) continue
      cache.delete(ch)
      freeSpread(entry)
    }
    // Any edit puts the lifted pieces down. A moved piece names itself: only its places are repainted.
    for (const el of lifted) el.dataset.lifted = 'landing'
    queueLive(e.detail)
    if (!liveQueued) release()
  })
  document.addEventListener('codex:design', () => {
    if (!wide.matches || lost) return
    if (editing()) {
      if (turn) {
        drag = null
        if (!turn.auto) turn.complete = false
        finishTurn()
      }
      clearTimeout(spriteTimer)
      if (sprite) endSprite()
      pointer.inside = false
      pointer.hit = null
      candle.power = candle.tpower = 0
      ribbonPull = 0
      view.zoom = view.tzoom = 1
      view.focus = view.tfocus = [0, 0]
      view.pitch = view.yaw = view.tyaw = view.tpitch = 0
      book.style.cursor = ''
      for (const sheet of Object.values(sheets)) sheet.peel = sheet.tpeel = 0
    } else {
      prefetch()
      startSprites()
    }
    wake()
  })
  resize()
  prepare({ ops: [] }).then(() => {
    const W = 1024, H = Math.round((W * L.ph) / L.pw)
    const empty = { ops: [], W, H, s: 1 }
    blank = { verso: bake(empty, 'verso'), recto: bake(empty, 'recto') }
    wake()
  })
  onRender({ detail: { previous: -1, current: env.chapter() } })
  const allMaterials = [wood, leather, woodGrain, woodFinish, hideFinish, skins.verso, skins.recto, grain]
  window.__codex = { get open() { return open }, gl, sheets, L, pointer, view, leafFit, leafView, get ribbonPull() { return ribbonPull }, get turn() { return turn },
    get sharp() { return allMaterials.every((t) => t.sharp) } }
  return { active: true }
}

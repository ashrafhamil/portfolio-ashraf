export const quadVertex = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const INNER = "2.35";
const OUTER = "8.6";

// The gas of the disk, painted once: around the hole from left to right, outwards from bottom to top.
// Red and green are two different clouds.
export const gasFragment = `#version 300 es
precision highp float;
uniform vec2 uSize;
out vec4 outColor;

float hash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x),
        mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
        mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

float streaks(float r, float angle) {
  vec3 p = vec3(cos(angle) * 1.6, sin(angle) * 1.6, r * 3.2);
  return noise(p) * 0.5 + noise(p * vec3(2.0, 2.0, 2.7) + 7.0) * 0.32
    + noise(p * vec3(3.0, 3.0, 7.0) + 19.0) * 0.18
    // Threads as thin as a hair, so the disk stays crisp when it fills the screen.
    + (noise(p * vec3(3.0, 3.0, 17.0) + 43.0) + noise(p * vec3(5.0, 5.0, 38.0) + 71.0) - 1.0) * 0.2;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  float angle = uv.x * 6.2831853;
  float r = mix(${INNER}, ${OUTER}, uv.y);
  outColor = vec4(streaks(r, angle), streaks(r + 11.0, angle), 0.0, 1.0);
}`;

// Traces light through the curved space around the hole and writes down where it meets the disk:
// x and z of the hit, how much its speed brightens it, how much of it to show. Light can meet the
// disk twice. This is the slow part, and it only has to be done again when the hole moves.
// Lengths are in units of the horizon radius. uHole and uRadius are in pixels.
export const traceFragment = `#version 300 es
precision highp float;
uniform vec2 uHole;
uniform float uRadius, uTilt, uRoll, uFront;
uniform int uSteps;
layout(location = 0) out vec4 outFirst;
layout(location = 1) out vec4 outSecond;

const float CAMERA = 18.0;
const float SPREAD = 0.1417; // tan of the shadow's angular radius at CAMERA
const float OUTER = ${OUTER};

void main() {
  outFirst = outSecond = vec4(0.0);
  vec2 q = (gl_FragCoord.xy - uHole) / uRadius;
  if (dot(q, q) > 17.0) return;
  float cr = cos(uRoll), sr = sin(uRoll);
  q = mat2(cr, -sr, sr, cr) * q;

  float ct = cos(uTilt), st = sin(uTilt);
  vec3 forward = vec3(0.0, -st, -ct);
  vec3 up = vec3(0.0, ct, -st);
  vec3 origin = -forward * CAMERA;
  vec3 dir = normalize(forward + (q.x * vec3(1.0, 0.0, 0.0) + q.y * up) * SPREAD);

  // Space is nearly flat out here, so start at the edge of the disk.
  float mid = -dot(origin, dir);
  float miss = dot(origin, origin) - mid * mid;
  float shell = OUTER + 0.8;
  if (miss > shell * shell) return;
  vec3 p = origin + dir * (mid - sqrt(shell * shell - miss));
  vec3 v = dir;
  vec3 h = cross(p, v);
  float h2 = dot(h, h);

  int crossing = 0;

  for (int i = 0; i < uSteps; i++) {
    float r2 = dot(p, p);
    float r = sqrt(r2);
    if (r < 1.02) break;
    if (r > shell + 0.1 && dot(p, v) > 0.0) break;
    float dt = clamp(0.13 * (r - 0.55), 0.045, 0.9);
    vec3 last = p;
    v += -1.5 * h2 * p / (r2 * r2 * r) * dt;
    p += v * dt;
    if (last.y * p.y < 0.0) {
      vec3 hit = mix(last, p, last.y / (last.y - p.y));
      float far = length(hit.xz);
      vec3 orbit = normalize(vec3(-hit.z, 0.0, hit.x));
      float beam = pow(1.0 - 0.52 * dot(orbit, normalize(v)) * inversesqrt(far * 0.42), 2.6);
      if (crossing == 0) {
        outFirst = vec4(hit.xz, beam, mix(1.0, uFront, smoothstep(-0.45, 0.1, hit.z / far)));
      } else {
        // Images that hug the rim are too thin to resolve. The view pass draws a clean line there.
        outSecond = vec4(hit.xz, beam, smoothstep(1.03, 1.13, length(q)));
        break;
      }
      crossing++;
    }
  }
}`;

// Colours the disk at the places the trace found.
export const diskFragment = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform sampler2D uFirst, uSecond, uGas;
uniform float uTime, uGlow, uHeat;
out vec4 outColor;

const float INNER = ${INNER};
const float OUTER = ${OUTER};

vec3 ramp(float t) {
  vec3 c = mix(vec3(1.0, 0.93, 0.80), vec3(1.0, 0.63, 0.20), smoothstep(0.0, 0.22, t));
  c = mix(c, vec3(1.0, 0.24, 0.10), smoothstep(0.16, 0.45, t));
  c = mix(c, vec3(0.80, 0.06, 0.38), smoothstep(0.38, 0.70, t));
  return mix(c, vec3(0.26, 0.06, 0.72), smoothstep(0.62, 1.0, t));
}

vec4 shade(vec4 hit) {
  float r = length(hit.xy);
  float t = (r - INNER) / (OUTER - INNER);
  // Taken before any return, so neighbouring pixels agree.
  vec2 dx = dFdx(hit.xy), dy = dFdy(hit.xy);
  float lod = clamp(log2(max(sqrt(max(dot(dx, dx), dot(dy, dy))), 0.0001) * 328.0) - 0.8, 0.0, 5.0);
  if (t < 0.0 || t > 1.0) return vec4(0.0);
  float turn = atan(hit.y, hit.x) / 6.2831853;
  float speed = 2.6 / pow(r, 1.5) * 14.0 / 6.2831853;

  // Two overlapping copies fade in and out so the shear never winds up.
  float cycle = uTime / 14.0;
  float a = fract(cycle), b = fract(cycle + 0.5);
  float n = mix(
    textureLod(uGas, vec2(turn - speed * a, t), lod).r,
    textureLod(uGas, vec2(turn - speed * b, t), lod).g,
    abs(a * 2.0 - 1.0));

  float body = smoothstep(0.0, 0.05, t) * pow(1.0 - t, 1.35);
  float gas = smoothstep(0.22, 0.78, n);
  float density = body * mix(0.22, 1.5, gas);

  vec3 hot = mix(vec3(0.92, 0.96, 1.0), vec3(0.16, 0.34, 1.0), smoothstep(0.0, 0.5, t)) * mix(0.3, 1.1, gas * gas);
  vec3 light = mix(ramp(t), hot, uHeat) * density * hit.z * mix(4.3, 1.5, smoothstep(0.0, 0.5, t));
  return vec4(light * uGlow, clamp(density * 1.25, 0.0, 0.96)) * hit.w;
}

void main() {
  ivec2 at = ivec2(gl_FragCoord.xy);
  vec4 near = shade(texelFetch(uFirst, at, 0));
  vec4 far = shade(texelFetch(uSecond, at, 0));
  outColor = near + far * (1.0 - near.a);
}`;

// One spark is a short streak between where it is and where it just was.
export const forgeVertex = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aNow;
layout(location = 1) in vec3 aNext;
uniform vec2 uHole, uSize, uTurn, uFade, uGrain;
uniform float uRadius, uRoll, uTilt, uCrush, uBurst, uScale, uTime;
out vec3 vColor;
out vec3 vShape; // along, across, length

const float FIT = 0.66; // of the shadow

float rand(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

// A logo is a thin slab that sways, not a flat sticker.
vec2 home(vec3 a, float deep) {
  // The outline runs through the whole slab, the filling lies on the front.
  float z = a.z > 0.5 ? 0.5 - max(deep - 0.55, 0.0) * 2.2 : 0.5;
  vec3 p = vec3(a.xy, z * 0.24) * FIT;
  float c = cos(uTurn.x), s = sin(uTurn.x);
  p = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
  c = cos(uTurn.y); s = sin(uTurn.y);
  p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c);
  return p.xy / (1.0 - p.z * 0.22);
}

vec2 place(float crush, float burst, float a, float b, float c) {
  if (burst <= 0.0) {
    vec2 h = home(aNow, a);
    float r = length(h);
    // The side nearest to the middle goes first, the rest is drawn out behind it.
    float k = clamp(crush * 1.55 - r / FIT * 0.38 - b * 0.17, 0.0, 1.0);
    float angle = atan(h.y, h.x) - 4.6 * k * k * (0.6 + 0.4 / (0.35 + r));
    return vec2(cos(angle), sin(angle)) * r * (1.0 + 0.5 * k * (1.0 - k)) * (1.0 - k * k * k);
  }
  vec2 h = home(aNext, a);
  float k = clamp(burst * 1.35 - c * 0.35, 0.0, 1.0);
  float reach = (1.15 + 2.1 * b * b) * (1.0 - exp(-7.0 * k)) * (1.0 - 0.35 * k);
  float angle = atan(h.y, h.x) + (a - 0.5) * 1.6 + 4.4 * (1.0 - k) * (1.0 - k) + 1.6 * (1.0 - k);
  vec2 out_ = vec2(cos(angle), sin(angle)) * reach;
  // Out there the sparks follow the disk.
  float cr = cos(uRoll), sr = sin(uRoll);
  out_ = mat2(cr, -sr, sr, cr) * out_;
  out_.y *= mix(1.0, max(sin(uTilt), 0.3), smoothstep(0.9, 1.5, reach));
  out_ = mat2(cr, sr, -sr, cr) * out_;
  float back = smoothstep(0.38, 0.97, k);
  return mix(out_, h, back * back * (3.0 - 2.0 * back));
}

void main() {
  float id = float(gl_InstanceID);
  float a = rand(id + 1.0), b = rand(id + 71.0), c = rand(id + 331.0);
  float crush = max(uCrush, uFade.y);
  vec2 now = place(crush, uBurst, a, b, c);
  vec2 was = place(max(crush - 0.03, 0.0), uBurst > 0.0 ? max(uBurst - 0.016, 0.0001) : 0.0, a, b, c);
  if (uBurst > 0.0) { now *= 1.0 - uFade.y; was *= 1.0 - uFade.y; }
  float still = uBurst > 0.0 ? smoothstep(0.9, 1.0, clamp(uBurst * 1.35 - c * 0.35, 0.0, 1.0)) : 1.0 - smoothstep(0.0, 0.12, crush);
  was = mix(was, now, still);

  vec2 p = now * uRadius, d = (was - now) * uRadius;
  float len = length(d);
  vec2 along = len > 0.01 ? d / len : vec2(1.0, 0.0);
  float grain = uBurst > 0.0 ? uGrain.y : uGrain.x;
  float edge = uBurst > 0.0 ? aNext.z : aNow.z;
  // The outline of a settled logo keeps the same weight on every screen.
  float width = max(grain * FIT * uRadius * 0.5, 0.55 * uScale) * mix(0.7 + 0.5 * a, 1.0, still);
  width = max(width, uRadius * 0.0068 * edge * still);
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  float pad = width + 0.8;
  float x = mix(-pad, len + pad, corner.x), y = mix(-pad, pad, corner.y);
  vShape = vec3(x, y, len) / width;
  vec2 at = uHole + p + along * x + vec2(-along.y, along.x) * y;
  gl_Position = vec4(at / uSize * 2.0 - 1.0, 0.0, 1.0);

  float r = length(now);
  // Cooled down it is dark glass with a bright outline, lit from above. A band of light passes over it.
  float sweep = exp(-pow((now.x + now.y * 0.5 - mod(uTime * 0.9, 3.4) + 1.7) * 5.0, 2.0));
  float wall = edge * max(a - 0.55, 0.0) * 2.2;
  vec3 calm = mix(
    mix(vec3(0.10, 0.045, 0.03), vec3(0.42, 0.33, 0.27), smoothstep(-0.55, 0.6, now.y)),
    mix(vec3(1.0, 0.68, 0.36), vec3(1.0, 0.97, 0.92), smoothstep(-0.5, 0.35, now.y)), edge);
  calm = mix(calm, vec3(0.85, 0.36, 0.14) * 0.5, smoothstep(0.0, 0.3, wall)) * (0.94 + 0.06 * sin(uTime * 5.0 + a * 60.0));
  calm += vec3(1.0, 0.86, 0.66) * sweep * 0.5 * (1.0 - smoothstep(0.0, 0.3, wall));
  vec3 hot = mix(vec3(1.0, 0.93, 0.8), vec3(1.0, 0.5, 0.18), smoothstep(0.1, 1.0, r));
  hot = mix(hot, vec3(0.95, 0.2, 0.4), smoothstep(1.2, 2.6, r));
  float spread = width * 2.0 / (len + width * 2.0);
  // On a small screen the sparks cannot get any thinner, so they get dimmer.
  hot *= min(1.0, grain * FIT * uRadius * 0.5 / (0.55 * uScale) + 0.25);
  vColor = mix(hot * mix(1.1, 0.3, smoothstep(0.0, 0.5, uCrush) * (1.0 - step(0.0001, uBurst))) * mix(spread, 1.0, 0.25), calm, still) * uFade.x;
}`;

export const forgeFragment = `#version 300 es
precision highp float;
in vec3 vColor;
in vec3 vShape;
out vec4 outColor;
void main() {
  float x = vShape.x - clamp(vShape.x, 0.0, vShape.z);
  float d = length(vec2(x, vShape.y));
  float soft = fwidth(vShape.y);
  outColor = vec4(vColor * (1.0 - smoothstep(1.0 - soft, 1.0 + soft, d)), 1.0);
}`;

export const bloomFragment = `#version 300 es
precision highp float;
uniform sampler2D uSource;
uniform vec2 uSize;
uniform vec2 uAxis;
out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 sum = texture(uSource, uv).rgb * 0.1964;
  vec2 d = uAxis / uSize;
  sum += (texture(uSource, uv + d * 1.41).rgb + texture(uSource, uv - d * 1.41).rgb) * 0.2969;
  sum += (texture(uSource, uv + d * 3.29).rgb + texture(uSource, uv - d * 3.29).rgb) * 0.0945;
  sum += (texture(uSource, uv + d * 5.18).rgb + texture(uSource, uv - d * 5.18).rgb) * 0.0104;
  outColor = vec4(sum, 1.0);
}`;

export const LAYERS = 5;

// Draws everything behind the hole (stars, words, screenshots) through its lens,
// then puts the traced disk on top.
export const viewFragment = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec2 uSize, uHole;
uniform float uRadius, uTime, uLens, uScale, uGlow, uHaze;
uniform vec3 uTraced; // where the hole was in the disk picture, and how much bigger
uniform sampler2D uDisk, uBloomNear, uBloomFar, uDuck;
uniform sampler2D uLayer0, uLayer1, uLayer2, uLayer3, uLayer4;
uniform vec4 uRect[${LAYERS}];
uniform vec2 uInfo[${LAYERS}]; // opacity, mip level
uniform vec2 uTurn[${LAYERS}]; // cos, sin
uniform vec2 uBall[${LAYERS}]; // how round, light from behind us
uniform vec4 uDuckAt; // centre, size, in front
uniform vec4 uDuckPull; // direction to the hole, stretch, opacity
uniform float uDuckFit; // how much of its picture is used
uniform vec3 uRipple; // radius, width, strength
// Holding the hole. These use uUnit, the resting radius, so they survive the collapse.
uniform float uUnit, uRoll, uShade;
uniform vec2 uShake;
uniform vec4 uFall; // swallowed area, swirl, speed line travel, speed line strength (negative flies out)
uniform vec4 uNova; // flash, dimmed sky, jets, heat
uniform vec2 uCloud; // radius, strength
uniform vec2 uWorld; // cos, sin of the turned sky
uniform vec2 uTunnel; // strength, distance travelled
out vec4 outColor;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

vec3 stars(vec2 p, float cell, float chance) {
  vec2 g = p / cell, id = floor(g), f = fract(g) - 0.5;
  float seed = hash(id);
  if (seed > chance) return vec3(0.0);
  vec2 off = vec2(hash(id + 3.1), hash(id + 8.7)) * 0.7 - 0.35;
  float d = length(f - off) * cell;
  float size = mix(0.55, 1.35, pow(hash(id + 5.5), 4.0));
  float blink = 0.75 + 0.25 * sin(uTime * (0.4 + seed * 9.0) + seed * 80.0);
  vec3 tint = mix(vec3(0.72, 0.68, 1.0), vec3(1.0, 0.86, 0.72), hash(id + 1.7));
  return tint * (1.0 - smoothstep(size - 0.5, size + 0.7, d)) * blink * mix(0.25, 1.0, hash(id + 2.2));
}

vec2 bend(vec2 q, float power) {
  float r2 = max(dot(q, q), 0.04);
  return q * (1.0 - power * exp(-r2 / 26.0) / r2);
}

vec4 layer(sampler2D image, vec4 rect, vec2 info, vec2 turn, vec2 at) {
  vec2 d = at - rect.xy - rect.zw * 0.5;
  vec2 uv = mat2(turn.x, turn.y, -turn.y, turn.x) * d / rect.zw + 0.5;
  vec2 edge = smoothstep(vec2(0.0), 1.5 / rect.zw, uv) * smoothstep(vec2(0.0), 1.5 / rect.zw, 1.0 - uv);
  float inside = edge.x * edge.y;
  if (inside <= 0.0) return vec4(0.0);
  return textureLod(image, vec2(uv.x, 1.0 - uv.y), info.y) * inside * info.x;
}

// The same picture as a drop: a screen that rounds off near the hole, lit by the disk.
vec4 drop(sampler2D image, vec4 rect, vec2 info, vec2 turn, vec2 ball, vec2 at) {
  mat2 local = mat2(turn.x, turn.y, -turn.y, turn.x);
  vec2 centre = rect.xy + rect.zw * 0.5;
  vec2 size = mix(rect.zw * 0.5, vec2(rect.w * 0.56), ball.x);
  vec2 p = local * (at - centre) / size;
  vec2 a = abs(p);
  if (max(a.x, a.y) > 1.7) return vec4(0.0);
  // The outline goes from a rectangle to a circle.
  float n = 2.0 / max(ball.x, 0.05);
  float m = max(a.x, a.y);
  m = m > 0.0 ? m * pow(pow(a.x / m, n) + pow(a.y / m, n), 1.0 / n) : 0.0;
  vec2 light = local * (uHole - centre);
  vec3 sun = normalize(vec3(light / max(length(light), uRadius), ball.y));
  vec3 air = vec3(1.0, 0.5, 0.26);
  if (m > 1.0) {
    float side = 0.25 + 0.75 * smoothstep(-0.5, 1.0, dot(p / m, sun.xy) + max(sun.z, 0.0));
    return vec4(air * exp((1.0 - m) * 11.0) * 0.45 * side * ball.x * info.x, 0.0);
  }
  vec2 s = length(p) > 0.0 ? p / length(p) * m : p;
  float z = sqrt(max(1.0 - m * m, 0.0));
  vec2 globe = vec2(atan(s.x, z + 0.0001), asin(clamp(s.y, -1.0, 1.0))) / 3.14159;
  vec2 uv = mix(p * 0.5, globe, ball.x) + 0.5;
  vec4 c = textureLod(image, vec2(uv.x, 1.0 - uv.y), info.y + ball.x * 0.5);
  float lit = smoothstep(-0.45, 0.75, dot(vec3(s, z), sun));
  vec3 shaded = c.rgb * mix(vec3(0.07, 0.05, 0.13), vec3(1.0, 0.87, 0.74) * mix(2.4, 0.8, dot(c.rgb, vec3(0.3, 0.6, 0.1))), lit)
    + air * pow(1.0 - z, 3.0) * (0.12 + lit * 0.75);
  float inside = 1.0 - smoothstep(1.0 - 1.5 / min(size.x, size.y), 1.0, m);
  return vec4(mix(c.rgb, shaded, ball.x), 1.0) * inside * info.x;
}

vec4 behind(vec2 at) {
  vec4 c = vec4(0.0), s;
  #define DRAW(n, image) if (uInfo[n].x > 0.0) { s = uBall[n].x > 0.0 ? drop(image, uRect[n], uInfo[n], uTurn[n], uBall[n], at) : layer(image, uRect[n], uInfo[n], uTurn[n], at); c = s + c * (1.0 - s.a); }
  DRAW(0, uLayer0) DRAW(1, uLayer1) DRAW(2, uLayer2) DRAW(3, uLayer3) DRAW(4, uLayer4)
  return c;
}

vec4 duck(vec2 at) {
  vec2 d = at - uDuckAt.xy;
  vec2 along = uDuckPull.xy, across = vec2(-along.y, along.x);
  d = vec2(dot(d, along) / uDuckPull.z, dot(d, across) * sqrt(uDuckPull.z));
  d = along * d.x + across * d.y;
  vec2 uv = d / uDuckAt.z + 0.5;
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) return vec4(0.0);
  return textureLod(uDuck, uv * uDuckFit, 0.0) * uDuckPull.w;
}

// Everything slides towards the hole and is gone once it gets there.
vec2 fall(vec2 q) {
  float r = max(length(q), 0.001);
  float a = uFall.y / (0.6 + r);
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c) * q / r * sqrt(max(r * r + uFall.x, 0.0));
}

float lines(vec2 q, float lanes, float seed) {
  float r = length(q);
  float depth = log(r + 0.001);
  float a = (atan(q.y, q.x) / 6.28318 + 0.5) * lanes + depth * (uFall.w > 0.0 ? 7.0 : 0.0);
  float lane = mod(floor(a), lanes);
  float y = depth * 1.3 + uFall.z * (0.6 + hash(vec2(lane, seed))) + hash(vec2(seed, lane)) * 19.0;
  float along = fract(y);
  float head = uFall.w > 0.0 ? along : 1.0 - along;
  float width = (fract(a) - 0.5) * 6.28318 / lanes * r / (0.012 + 0.004 * r);
  return step(hash(vec2(lane + seed, floor(y))), 0.5) * exp(-width * width)
    * smoothstep(0.0, 0.05, head) * pow(1.0 - head, 2.5);
}

// Two beams out of the poles.
vec3 jets(vec2 q) {
  float c = cos(uRoll), s = sin(uRoll);
  q = mat2(c, -s, s, c) * q;
  float y = abs(q.y);
  float w = 0.09 + 0.055 * y;
  float x = q.x / w;
  float knots = 0.55 + 0.9 * noise(vec2(q.x * 3.0, y * 1.1 - uTime * 16.0));
  float beam = (exp(-x * x * 2.5) * 2.4 + exp(-x * x * 0.16) * 0.4) * knots;
  return mix(vec3(0.85, 0.93, 1.0), vec3(0.36, 0.42, 1.0), smoothstep(0.0, 7.0, y))
    * beam * smoothstep(1.0, 1.7, y) * exp(-y * 0.16);
}

// What is left after the blast.
vec3 cloud(vec2 q) {
  float r = length(q);
  vec2 dir = q / max(r, 0.001);
  float t = r / uCloud.x;
  if (t > 1.5) return vec3(0.0);
  vec2 p = dir * (2.0 + t * 1.6);
  p += (vec2(noise(p * 1.7 + 3.0), noise(p * 1.7 + 31.0)) - 0.5) * 1.6;
  float broad = noise(p * 1.4 + 4.0);
  float ridge = 0.0, size = 0.5;
  for (int i = 0; i < 4; i++) {
    p = mat2(0.8, 0.6, -0.6, 0.8) * p * 1.95 + 7.0;
    float n = 1.0 - abs(noise(p) * 2.0 - 1.0);
    ridge += n * n * size;
    size *= 0.55;
  }
  float thread = smoothstep(0.42, 0.95, ridge);
  float d = (t - 0.72 - broad * 0.36) / 0.17;
  float shell = exp(-d * d);
  float inside = smoothstep(0.1, 0.9, t) * (1.0 - smoothstep(0.75, 1.15, t));
  vec3 tint = mix(vec3(0.34, 0.2, 0.95), vec3(0.95, 0.22, 0.42), smoothstep(0.25, 0.6, broad));
  tint = mix(tint, vec3(1.0, 0.72, 0.42), smoothstep(0.55, 0.85, broad) * 0.8 + thread * 0.25);
  return tint * (shell * (0.1 + thread * 1.1) + inside * thread * 0.4);
}

// The way through: walls of light rushing past a dark middle.
vec3 tunnel(vec2 p) {
  float r = max(length(p), 0.001);
  vec2 dir = p / r;
  float z = -0.55 / (r + 0.08) + uTunnel.y;
  float twist = 0.35 / (r + 0.25) + uTunnel.y * 0.12;
  dir = mat2(cos(twist), sin(twist), -sin(twist), cos(twist)) * dir;
  float broad = noise(dir * 1.6 + vec2(z * 0.5, 7.0));
  float fine = noise(dir * 9.0 + vec2(z * 1.7, z * 0.6)) * 0.6 + noise(dir * 21.0 + vec2(z * 2.3, 3.0)) * 0.4;
  float thread = smoothstep(0.52, 0.9, fine) + 0.18 * fine;
  float ring = pow(0.5 + 0.5 * sin(z * 5.0 + broad * 5.0), 12.0);
  vec3 tint = mix(vec3(0.38, 0.16, 1.0), vec3(1.0, 0.24, 0.34), smoothstep(0.3, 0.55, broad));
  tint = mix(tint, vec3(1.0, 0.7, 0.32), smoothstep(0.52, 0.75, broad));
  float wall = smoothstep(0.16, 0.95, r);
  vec3 far = vec3(1.0, 0.86, 0.66) * exp(-r * r * 900.0) * 0.9;
  return tint * (thread * 1.5 + ring * 0.45) * wall * wall + far;
}

void main() {
  vec2 at = gl_FragCoord.xy + uShake;
  vec2 q = (at - uHole) / uRadius;
  float r = length(q);
  vec2 u = (at - uHole) / uUnit;
  float ur = length(u);
  float wave = 0.0;
  if (uRipple.z > 0.0) {
    float w = (ur - uRipple.x) / uRipple.y;
    wave = exp(-w * w) * sin(w * 3.2) * uRipple.z;
  }
  vec2 warp = ur > 0.001 ? u / ur * wave * uUnit : vec2(0.0);
  vec2 f = uFall.x == 0.0 ? q : fall(u) * (uUnit / uRadius);

  vec2 g = uHole + bend(f, uLens) * uRadius + warp;
  vec3 color = vec3(0.012, 0.006, 0.026);
  vec2 sky = (uHole + mat2(uWorld.x, uWorld.y, -uWorld.y, uWorld.x) * (g - uHole)) / uScale;
  color += stars(sky, 34.0, 0.13) + stars(sky + 517.0, 90.0, 0.16) * 1.5;

  float split = 0.035 * uLens * exp(-r * 0.55) + min(abs(wave) * 0.05, 0.2);
  vec4 cg = behind(g);
  vec4 cr = cg, cb = cg;
  if (split > 0.004) {
    cr = behind(uHole + bend(f, uLens * (1.0 - split)) * uRadius + warp * 0.9);
    cb = behind(uHole + bend(f, uLens * (1.0 + split)) * uRadius + warp * 1.1);
  }
  // The second image inside the ring is tiny, so let it melt away.
  float outside = smoothstep(1.25, 1.8, r);
  color = color * (1.0 - vec3(cr.a, cg.a, cb.a) * outside) + vec3(cr.r, cg.g, cb.b) * outside;

  if (uFall.w != 0.0) {
    float glow = lines(u, 90.0, 3.0) + lines(u, 150.0, 41.0) * 0.7;
    vec3 tint = mix(vec3(1.0, 0.8, 0.55), vec3(0.62, 0.6, 1.0), smoothstep(1.0, 6.0, ur));
    color += tint * glow * abs(uFall.w);
  }
  if (uCloud.y > 0.0) color += cloud(u) * uCloud.y;

  if (uDuckPull.w > 0.0 && uDuckAt.w < 0.5) {
    vec4 d = duck(mix(at, g, 0.12));
    color = color * (1.0 - d.a) + d.rgb;
  }

  vec2 uv = (uTraced.xy + (at - uHole) * uTraced.z) / uSize;
  vec4 disk = texture(uDisk, uv);
  vec3 bloom = texture(uBloomNear, uv).rgb * 0.22 + texture(uBloomFar, uv).rgb * 0.34 * uHaze;
  bloom *= mix(0.3, 1.0, smoothstep(0.75, 1.15, r));
  vec3 light = disk.rgb + bloom;
  // Light that nearly orbits the hole piles up into a thin bright ring.
  float rim = (r - 1.02) * 34.0 * clamp(uRadius / uScale / 130.0, 1.0, 3.0);
  light += mix(vec3(1.0, 0.74, 0.46), vec3(0.8, 0.9, 1.0), uNova.w) * exp(-rim * rim) * 1.3 * uGlow;
  if (uNova.z > 0.0) light += jets(q) * uNova.z;
  light *= 1.0 - uShade;
  color *= 1.0 - uShade;
  light = 1.0 - exp(-light * 1.15);
  color *= smoothstep(1.0, 1.14, r) * (1.0 - uNova.y);
  color = color * (1.0 - disk.a) * (1.0 - light * 0.6) + light;

  if (uTunnel.x > 0.0) {
    vec3 way = tunnel((at - uSize * 0.5) / min(uSize.x, uSize.y) * 1.15);
    color += (1.0 - exp(-way * 1.4)) * uTunnel.x * (1.0 - smoothstep(0.8, 1.02, r));
  }

  if (uDuckPull.w > 0.0 && uDuckAt.w > 0.5) {
    vec4 d = duck(at);
    color = color * (1.0 - d.a) + d.rgb;
  }

  float front = (ur - uRipple.x) / uRipple.y;
  color += vec3(1.0, 0.82, 0.66) * exp(-front * front * 7.0) * min(uRipple.z * 0.16, 0.5);
  // The shadow turns black again before the rest of the flash is gone.
  vec3 flash = uNova.x * mix(vec3(0.42, 0.2, 0.44), vec3(1.0, 0.95, 0.86), exp(-ur * 0.28));
  flash *= mix(smoothstep(0.98, 1.2, r), 1.0, smoothstep(0.55, 0.95, uNova.x));
  color = 1.0 - (1.0 - color) * (1.0 - flash);

  color += (hash(at + fract(uTime) * 61.0) - 0.5) / 160.0;
  outColor = vec4(color, 1.0);
}`;

// Space itself, as a net that sinks under the hole, see grid.js.
export const gridVertex = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aAt; // on the flat net, the hole in the middle
uniform vec2 uSize, uHole;
uniform float uUnit, uWave;
out float vLight;

void main() {
  float r = length(aAt);
  float well = 5.2 / sqrt(r * r * 0.32 + 0.9);
  // Every line that falls in shakes the net.
  float front = uWave * 15.0;
  float wave = exp(-uWave * 1.5) * 0.75 * sin((r - front) * 1.5) * exp(-pow((r - front) * 0.3, 2.0));
  float tall = 5.2 / sqrt(0.9) - well + wave;
  float far = 1.0 + (aAt.y + 1.0) * 0.032; // further back is smaller
  vec2 p = vec2(aAt.x, aAt.y * 0.36 + (tall - 0.9) * 0.9) / max(far, 0.25);
  vec2 at = uHole + p * uUnit;
  vLight = smoothstep(0.7, 2.6, r) * (1.0 - smoothstep(9.0, 24.0, r)) + abs(wave) * 0.8;
  gl_Position = vec4(at / uSize * 2.0 - 1.0, 0.0, 1.0);
}`;

export const gridFragment = `#version 300 es
precision highp float;
in float vLight;
uniform float uShow;
out vec4 color;
void main() {
  color = vec4(mix(vec3(0.45, 0.32, 0.95), vec3(1.0, 0.72, 0.42), clamp(vLight - 0.75, 0.0, 1.0)) * vLight * uShow, 1.0);
}`;


// The duck from the 2020 site, as a real solid: black glass that mirrors the disk, or the tunnel.
export const duckFragment = `#version 300 es
precision highp float;
uniform float uSide, uTime, uTunnel, uAwake;
uniform mat3 uPose; // from the eye to the duck
uniform vec3 uLight; // where the hole is, seen from the duck
uniform vec2 uPlane; // which way the disk runs on the screen
out vec4 outColor;

float ball(vec3 p, vec3 r) {
  float k = length(p / r);
  return k * (k - 1.0) / max(length(p / (r * r)), 0.001);
}
float stick(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  vec3 d = b - a;
  float h = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0);
  return length(p - a - d * h) - mix(ra, rb, h);
}
float blend(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

float glass(vec3 p) {
  vec3 m = vec3(p.xy, abs(p.z));
  float d = ball(p - vec3(0.1, -0.16, 0.0), vec3(0.42, 0.29, 0.28));
  d = blend(d, stick(p, vec3(0.28, -0.08, 0.0), vec3(0.66, 0.2, 0.0), 0.19, 0.025), 0.16);
  d = blend(d, stick(p, vec3(-0.25, -0.12, 0.0), vec3(-0.28, 0.48, 0.0), 0.17, 0.155), 0.14);
  d = blend(d, ball(m - vec3(0.2, -0.1, 0.235), vec3(0.29, 0.14, 0.06)), 0.09);
  return min(d, stick(m, vec3(0.08, -0.38, 0.1), vec3(0.08, -0.6, 0.1), 0.035, 0.03));
}
float ember(vec3 p) {
  vec3 m = vec3(p.xy, abs(p.z));
  float bill = ball(p - vec3(-0.48, 0.42 + (p.x + 0.48) * 0.12, 0.0), vec3(0.17, 0.05, 0.11));
  return min(bill, ball(m - vec3(0.03, -0.61, 0.11), vec3(0.14, 0.032, 0.085)));
}
float eyes(vec3 p) {
  return ball(vec3(p.xy, abs(p.z)) - vec3(-0.33, 0.51, 0.122), vec3(0.047, 0.047, 0.04));
}
float solid(vec3 p) {
  return min(glass(p), min(ember(p), eyes(p)));
}

// What a mirror sees out here: the disk as a bright band around the hole, or walls rushing by.
vec3 around(vec3 d) {
  float to = dot(d, uLight);
  float off = dot(d, normalize(cross(uLight, vec3(uPlane, 0.0)) + vec3(0.0, 0.001, 0.0)));
  float band = exp(-off * off * 60.0) * smoothstep(-0.5, 0.75, to);
  float halo = exp(-pow((to - 0.86) * 11.0, 2.0));
  vec3 disk = vec3(1.0, 0.68, 0.34) * (band * 1.5 + halo * 1.3) + vec3(0.8, 0.2, 0.3) * exp(-off * off * 7.0) * smoothstep(-0.9, 0.8, to) * 0.35;
  float a = atan(d.y, d.x);
  float run = d.z * 5.0 + uTime * 3.0;
  float streak = pow(0.5 + 0.5 * sin(a * 7.0 + sin(run) * 1.3), 5.0) * (0.45 + 0.55 * sin(run * 1.7 + a * 2.0));
  vec3 wall = mix(vec3(0.42, 0.2, 1.0), vec3(1.0, 0.42, 0.3), 0.5 + 0.5 * sin(a * 2.0 + uTime * 0.6));
  wall = wall * (0.12 + max(streak, 0.0) * 1.5) * (1.0 - to * to * 0.4) + vec3(1.0, 0.82, 0.6) * pow(max(to, 0.0), 24.0) * 2.2;
  return mix(disk + vec3(0.05, 0.035, 0.11), wall, uTunnel);
}

void main() {
  vec2 q = (gl_FragCoord.xy / uSide * 2.0 - 1.0) * 0.88;
  if (length(q) > 0.88) { outColor = vec4(0.0); return; }
  vec3 eye = vec3(0.0, 0.0, 4.2);
  vec3 ray = normalize(vec3(q, 0.0) - eye);
  vec3 o = uPose * eye, w = uPose * ray;
  float t = 3.2, near = 1.0, best = 3.2, d;
  for (int i = 0; i < 56; i++) {
    d = solid(o + w * t);
    if (d < near) { near = d; best = t; }
    if (d < 0.0012 || t > 5.2) break;
    t += d * 0.9;
  }
  float edge = 1.76 / uSide;
  float cover = 1.0 - smoothstep(0.0, edge * 1.4, near - 0.0012);
  if (cover <= 0.0) { outColor = vec4(0.0); return; }
  vec3 p = o + w * best;
  vec2 e = vec2(0.004, -0.004);
  vec3 n = normalize(e.xyy * solid(p + e.xyy) + e.yyx * solid(p + e.yyx) + e.yxy * solid(p + e.yxy) + e.xxx * solid(p + e.xxx));
  n = normalize(n * uPose); // back to the eye's side
  float g = glass(p), b = ember(p), y = eyes(p);
  float face = clamp(-dot(n, ray), 0.0, 1.0);
  float rim = pow(1.0 - face, 3.0);
  vec3 see = around(reflect(ray, n));
  float lit = max(dot(n, uLight) * 0.75 + 0.25, 0.0);
  vec3 warm = mix(vec3(1.0, 0.72, 0.44), vec3(1.0, 0.62, 0.62), uTunnel);
  vec3 cool = vec3(0.4, 0.28, 0.95);
  // The side that faces the hole glows like hot metal, the rest is only an outline of night.
  float hot = smoothstep(-0.15, 0.9, dot(n, uLight));
  vec3 c = vec3(0.012, 0.009, 0.02) + see * (0.42 + 0.75 * rim) + warm * hot * (0.2 + rim * 2.6) * vec3(1.0, 0.85, 0.7)
    + mix(cool, vec3(0.95, 0.3, 0.4), 0.25) * rim * 0.4;
  vec3 beak = vec3(1.0, 0.3, 0.06) * (0.42 + lit * 1.1) + see * (0.15 + rim * 0.6);
  c = mix(c, beak, smoothstep(-0.006, 0.006, g - b));
  c = mix(c, vec3(1.0, 0.93, 0.82) * (1.3 + uAwake), smoothstep(-0.004, 0.008, min(g, b) - y));
  c *= 1.0 + uAwake * 0.35;
  c = 1.0 - exp(-c * 1.35);
  outColor = vec4(c * cover, cover);
}`;

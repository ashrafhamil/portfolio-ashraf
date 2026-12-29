export const quadVertex = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

// Traces light through the curved space around the hole and shades the disk it crosses.
// Lengths are in units of the horizon radius. uHole and uRadius are in pixels.
export const diskFragment = `#version 300 es
precision highp float;
uniform vec2 uHole;
uniform float uRadius, uTime, uTilt, uRoll, uGlow, uFront, uHeat;
uniform int uSteps;
out vec4 outColor;

const float CAMERA = 18.0;
const float SPREAD = 0.1417; // tan of the shadow's angular radius at CAMERA
const float INNER = 2.35;
const float OUTER = 8.6;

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
    + noise(p * vec3(3.0, 3.0, 7.0) + 19.0) * 0.18;
}

vec3 ramp(float t) {
  vec3 c = mix(vec3(1.0, 0.93, 0.80), vec3(1.0, 0.63, 0.20), smoothstep(0.0, 0.22, t));
  c = mix(c, vec3(1.0, 0.24, 0.10), smoothstep(0.16, 0.45, t));
  c = mix(c, vec3(0.80, 0.06, 0.38), smoothstep(0.38, 0.70, t));
  return mix(c, vec3(0.26, 0.06, 0.72), smoothstep(0.62, 1.0, t));
}

vec4 shade(vec3 p, vec3 dir) {
  float r = length(p.xz);
  float t = (r - INNER) / (OUTER - INNER);
  if (t < 0.0 || t > 1.0) return vec4(0.0);
  float angle = atan(p.z, p.x);
  float speed = 2.6 / pow(r, 1.5);

  // Two overlapping copies fade in and out so the shear never winds up.
  float cycle = uTime / 14.0;
  float a = fract(cycle), b = fract(cycle + 0.5);
  float n = mix(
    streaks(r, angle - speed * a * 14.0),
    streaks(r + 11.0, angle - speed * b * 14.0),
    abs(a * 2.0 - 1.0));

  float body = smoothstep(0.0, 0.05, t) * pow(1.0 - t, 1.35);
  float gas = smoothstep(0.22, 0.78, n);
  float density = body * mix(0.22, 1.5, gas);

  vec3 orbit = normalize(vec3(-p.z, 0.0, p.x));
  float beam = pow(1.0 - 0.52 * dot(orbit, dir) * inversesqrt(r * 0.42), 2.6);
  vec3 hot = mix(vec3(0.92, 0.96, 1.0), vec3(0.16, 0.34, 1.0), smoothstep(0.0, 0.5, t)) * mix(0.3, 1.1, gas * gas);
  vec3 light = mix(ramp(t), hot, uHeat) * density * beam * mix(4.3, 1.5, smoothstep(0.0, 0.5, t));
  return vec4(light * uGlow, clamp(density * 1.25, 0.0, 0.96));
}

void main() {
  vec2 q = (gl_FragCoord.xy - uHole) / uRadius;
  if (dot(q, q) > 17.0) { outColor = vec4(0.0); return; }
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
  if (miss > shell * shell) { outColor = vec4(0.0); return; }
  vec3 p = origin + dir * (mid - sqrt(shell * shell - miss));
  vec3 v = dir;
  vec3 h = cross(p, v);
  float h2 = dot(h, h);

  vec3 color = vec3(0.0);
  float clear = 1.0;
  int crossing = 0;

  for (int i = 0; i < uSteps; i++) {
    float r2 = dot(p, p);
    float r = sqrt(r2);
    if (r < 1.02) { clear = 0.0; break; }
    if (r > shell + 0.1 && dot(p, v) > 0.0) break;
    float dt = clamp(0.13 * (r - 0.55), 0.045, 0.9);
    vec3 last = p;
    v += -1.5 * h2 * p / (r2 * r2 * r) * dt;
    p += v * dt;
    if (last.y * p.y < 0.0) {
      vec3 hit = mix(last, p, last.y / (last.y - p.y));
      vec4 s = shade(hit, normalize(v));
      if (crossing == 0) s *= mix(1.0, uFront, smoothstep(-0.45, 0.1, hit.z / length(hit)));
      // Images that hug the rim are too thin to resolve. The view pass draws a clean line there.
      if (crossing == 1) s *= smoothstep(1.03, 1.13, length(q));
      if (crossing > 1) s = vec4(0.0);
      crossing++;
      color += clear * s.rgb;
      clear *= 1.0 - s.a;
      if (clear < 0.02) break;
    }
  }

  outColor = vec4(color, 1.0 - clear);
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
uniform float uRadius, uTime, uLens, uScale, uGlow;
uniform sampler2D uDisk, uBloomNear, uBloomFar, uDuck;
uniform sampler2D uLayer0, uLayer1, uLayer2, uLayer3, uLayer4;
uniform vec4 uRect[${LAYERS}];
uniform vec2 uInfo[${LAYERS}]; // opacity, mip level
uniform vec2 uTurn[${LAYERS}]; // cos, sin
uniform vec4 uBall[${LAYERS}]; // how round, spin, light from behind us, tilt of its rings
uniform vec4 uDuckAt; // centre, size, in front
uniform vec4 uDuckPull; // direction to the hole, stretch, opacity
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

// The same picture as a planet: a screen that swells into a ball, lit by the disk.
vec4 planet(sampler2D image, vec4 rect, vec2 info, vec2 turn, vec4 ball, vec2 at) {
  mat2 local = mat2(turn.x, turn.y, -turn.y, turn.x);
  vec2 centre = rect.xy + rect.zw * 0.5;
  vec2 size = mix(rect.zw * 0.5, vec2(rect.w * 0.56), ball.x);
  vec2 p = local * (at - centre) / size;
  vec2 a = abs(p);
  if (max(a.x, a.y) > 2.3) return vec4(0.0);
  // The outline goes from a rectangle to a circle.
  float n = 2.0 / max(ball.x, 0.05);
  float m = max(a.x, a.y);
  m = m > 0.0 ? m * pow(pow(a.x / m, n) + pow(a.y / m, n), 1.0 / n) : 0.0;
  vec2 light = local * (uHole - centre);
  vec3 sun = normalize(vec3(light / max(length(light), uRadius), ball.z));
  vec3 air = vec3(1.0, 0.5, 0.26);
  // Rings around it, in the colours of the picture.
  vec4 rings = vec4(0.0);
  if (ball.w != 0.0 && ball.x > 0.5) {
    vec2 e = mat2(0.96, 0.28, -0.28, 0.96) * p;
    float far = length(vec2(e.x, e.y / ball.w));
    float grown = smoothstep(0.5, 1.0, ball.x);
    float wide = 1.35 + 0.8 * grown;
    float band = smoothstep(1.32, 1.36, far) * (1.0 - smoothstep(wide - 0.05, wide, far));
    if (band > 0.0 && (m > 1.0 || e.y * ball.w < 0.0)) {
      float t = (far - 1.33) / 0.82;
      vec3 tint = textureLod(image, vec2(0.12 + t * 0.7, 0.45), info.y + 2.0).rgb;
      float grain = 0.45 + 0.55 * noise(vec2(t * 34.0, 2.0));
      grain *= 0.15 + 0.85 * smoothstep(0.0, 0.03, abs(t - 0.62));
      float bright = 0.35 + 0.65 * smoothstep(-0.8, 0.8, dot(normalize(p), sun.xy) + sun.z);
      float cover = band * grain * grown * info.x * 0.85;
      rings = vec4(mix(tint, vec3(1.0, 0.8, 0.58), 0.35) * bright, 1.0) * cover;
    }
  }
  if (m > 1.0) {
    float side = 0.25 + 0.75 * smoothstep(-0.5, 1.0, dot(p / m, sun.xy) + max(sun.z, 0.0));
    return rings + vec4(air * exp((1.0 - m) * 11.0) * 0.45 * side * ball.x * info.x, 0.0) * (1.0 - rings.a);
  }
  vec2 s = length(p) > 0.0 ? p / length(p) * m : p;
  float z = sqrt(max(1.0 - m * m, 0.0));
  vec2 globe = vec2(atan(s.x, z + 0.0001), asin(clamp(s.y, -1.0, 1.0))) / 3.14159;
  vec2 uv = mix(p * 0.5, globe, ball.x) + 0.5;
  vec4 c = textureLod(image, vec2(fract(uv.x + ball.y), 1.0 - uv.y), info.y + ball.x * 0.5);
  float lit = smoothstep(-0.45, 0.75, dot(vec3(s, z), sun));
  vec3 shaded = c.rgb * mix(vec3(0.07, 0.05, 0.13), vec3(1.0, 0.87, 0.74) * mix(2.4, 1.15, dot(c.rgb, vec3(0.3, 0.6, 0.1))), lit)
    + air * pow(1.0 - z, 3.0) * (0.12 + lit * 0.75);
  float inside = 1.0 - smoothstep(1.0 - 1.5 / min(size.x, size.y), 1.0, m);
  return rings + vec4(mix(c.rgb, shaded, ball.x), 1.0) * inside * info.x * (1.0 - rings.a);
}

vec4 behind(vec2 at) {
  vec4 c = vec4(0.0), s;
  #define DRAW(n, image) if (uInfo[n].x > 0.0) { s = uBall[n].x > 0.0 ? planet(image, uRect[n], uInfo[n], uTurn[n], uBall[n], at) : layer(image, uRect[n], uInfo[n], uTurn[n], at); c = s + c * (1.0 - s.a); }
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
  vec4 c = textureLod(uDuck, vec2(uv.x, 1.0 - uv.y), 1.0) * uDuckPull.w;
  // A small moon, lit by the disk on the side that faces the hole.
  float lit = smoothstep(-0.8, 0.75, -dot(uv - 0.5, along) * 2.0);
  c.rgb *= mix(vec3(0.16, 0.11, 0.2), vec3(1.0, 0.9, 0.76), lit);
  return c;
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

  vec2 uv = at / uSize;
  vec4 disk = texture(uDisk, uv);
  vec3 bloom = texture(uBloomNear, uv).rgb * 0.22 + texture(uBloomFar, uv).rgb * 0.34;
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

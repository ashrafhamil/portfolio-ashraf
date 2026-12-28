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
uniform float uRadius, uTime, uTilt, uRoll, uGlow, uFront;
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
  vec3 light = ramp(t) * density * beam * mix(4.3, 1.5, smoothstep(0.0, 0.5, t));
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
uniform vec4 uDuckAt; // centre, size, in front
uniform vec4 uDuckPull; // direction to the hole, stretch, opacity
uniform vec3 uRipple; // radius, width, strength
out vec4 outColor;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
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

vec4 layer(sampler2D image, vec4 rect, vec2 info, vec2 at) {
  vec2 uv = (at - rect.xy) / rect.zw;
  vec2 edge = smoothstep(vec2(0.0), 1.5 / rect.zw, uv) * smoothstep(vec2(0.0), 1.5 / rect.zw, 1.0 - uv);
  float inside = edge.x * edge.y;
  if (inside <= 0.0) return vec4(0.0);
  return textureLod(image, vec2(uv.x, 1.0 - uv.y), info.y) * inside * info.x;
}

vec4 behind(vec2 at) {
  vec4 c = vec4(0.0), s;
  #define DRAW(n, image) if (uInfo[n].x > 0.0) { s = layer(image, uRect[n], uInfo[n], at); c = s + c * (1.0 - s.a); }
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

void main() {
  vec2 at = gl_FragCoord.xy;
  vec2 q = (at - uHole) / uRadius;
  float r = length(q);
  float wave = 0.0;
  if (uRipple.z > 0.0) {
    float w = (r - uRipple.x) / uRipple.y;
    wave = exp(-w * w) * sin(w * 3.2) * uRipple.z;
  }
  vec2 warp = r > 0.001 ? q / r * wave : vec2(0.0);

  vec2 g = uHole + (bend(q, uLens) + warp) * uRadius;
  vec3 color = vec3(0.012, 0.006, 0.026);
  vec2 sky = g / uScale;
  color += stars(sky, 34.0, 0.13) + stars(sky + 517.0, 90.0, 0.16) * 1.5;

  float split = 0.035 * uLens * exp(-r * 0.55) + abs(wave) * 0.05;
  vec4 cg = behind(g);
  vec4 cr = cg, cb = cg;
  if (split > 0.004) {
    cr = behind(uHole + (bend(q, uLens * (1.0 - split)) + warp * 0.9) * uRadius);
    cb = behind(uHole + (bend(q, uLens * (1.0 + split)) + warp * 1.1) * uRadius);
  }
  // The second image inside the ring is tiny, so let it melt away.
  float outside = smoothstep(1.25, 1.8, r);
  color = color * (1.0 - vec3(cr.a, cg.a, cb.a) * outside) + vec3(cr.r, cg.g, cb.b) * outside;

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
  light += vec3(1.0, 0.74, 0.46) * exp(-rim * rim) * 1.3 * uGlow;
  light = 1.0 - exp(-light * 1.15);
  color *= smoothstep(1.0, 1.14, r);
  color = color * (1.0 - disk.a) * (1.0 - light * 0.6) + light;

  if (uDuckPull.w > 0.0 && uDuckAt.w > 0.5) {
    vec4 d = duck(at);
    color = color * (1.0 - d.a) + d.rgb;
  }

  color += (hash(at + fract(uTime) * 61.0) - 0.5) / 160.0;
  outColor = vec4(color, 1.0);
}`;

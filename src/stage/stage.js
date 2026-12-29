import { quadVertex, gasFragment, traceFragment, diskFragment, bloomFragment, viewFragment, duckFragment, LAYERS } from "./shaders.js";
import { createForge } from "./forge.js";
import { createGrid } from "./grid.js";

const LENS = 2.4;
const ROLL = -0.24;
const CHARGE_TIME = 2.6;
const LIMIT = 4.2; // held this long, it blows by itself
const REST = { tilt: 0.16, front: 1, glow: 1, duck: 0, sink: 0, turn: 0, warp: 0, inside: 0, lens: 1, grid: 0 };
// Pixels in the disk while the hole moves, and once it rests. At rest the slow part is done once,
// so it can be as sharp as the screen.
const LEVELS = [
  { dpr: 2, moving: 1000000, resting: 3200000, steps: 110 },
  { dpr: 1.5, moving: 700000, resting: 2400000, steps: 96 },
  { dpr: 1.25, moving: 480000, resting: 1900000, steps: 84 },
  // From here a moving hole is traced on every other frame, and the disk slides along in between.
  { dpr: 1.25, moving: 380000, resting: 1300000, steps: 72, half: true },
  { dpr: 1, moving: 260000, resting: 900000, steps: 60, half: true },
];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

export function createStage(canvas, { still = false, onLost, onEvent = () => {} }) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    depth: false,
    powerPreference: "high-performance",
  });
  if (!gl) return null;
  const exact = gl.getExtension("EXT_color_buffer_float");
  const half = exact || gl.getExtension("EXT_color_buffer_half_float");

  if (!half) return null;

  const programs = {
    gas: link(gl, quadVertex, gasFragment),
    trace: link(gl, quadVertex, traceFragment),
    disk: link(gl, quadVertex, diskFragment),
    bloom: link(gl, quadVertex, bloomFragment),
    view: link(gl, quadVertex, viewFragment),
    duck: link(gl, quadVertex, duckFragment),
  };
  if (Object.values(programs).some((p) => !p)) return null;

  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.disable(gl.DEPTH_TEST);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  const targets = {};
  const textures = new Map();
  const blank = solidTexture(gl);
  const duckSide = 512;
  targets.duck = target(gl, duckSide, duckSide);

  let level = 1;
  const first = level;
  let width = 0;
  let height = 0;
  let scale = 1;
  let raf = 0;
  let last = 0;
  let started = 0;
  let clock = 20;
  let slow = { sum: 0, count: 0 };
  let good = 0, tries = 0;
  let traced = null; // where the hole was when it was last traced
  let quiet = 0; // frames since it moved
  let gas = null;
  let stalls = 0, before = 0, from = 0, capped = false;
  let stops = [];
  let lensed = [];
  let forge = null;
  let forgeAt = null;
  let grid = null;
  let secret = null;
  let dead = false;
  let built = "";

  const hole = { x: 0.5, y: 0.45, r: 0.15, tilt: 0.16, front: 1, glow: 1, duck: 0, sink: 0, turn: 0, warp: 0, inside: 0, lens: 1, grid: 0 };
  let settled = false;
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  // Holding feeds the hole until it swallows the page. Letting go makes it collapse, then explode.
  const grip = { on: false, held: 0, charge: 0 };
  const nova = { age: 99, power: 0, fuse: 0, lit: false };
  const spring = { size: 1, sizeSpeed: 0, sink: 0, sinkSpeed: 0 };
  let spin = 20;
  let travel = 0;
  let flown = 0;
  let scrolled = window.scrollY;
  const pulled = { x: 0, y: 0, unit: 1, area: 0, swirl: 0 };
  const ripple = { age: 99, strength: 0, speed: 7 };
  const duck = { angle: 2.2, orbit: 9, fall: 0, wait: 0, x: 0, y: 0, size: 0 };

  function resize() {
    const q = LEVELS[level];
    const size = [level, canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio].join();
    if (size === built) return measure();
    built = size;
    traced = null;
    scale = Math.min(window.devicePixelRatio || 1, q.dpr);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const share = (pixels) => Math.min(1, Math.sqrt(pixels / (canvas.width * canvas.height)));
    const make = (name, a, b, options) => {
      drop(gl, targets[name]);
      targets[name] = target(gl, Math.max(1, Math.round(a)), Math.max(1, Math.round(b)), options);
    };
    for (const name of ["moving", "resting"]) {
      const part = share(q[name]);
      const [w, h] = [canvas.width * part, canvas.height * part];
      make(name + "Trace", w, h, { count: 2, exact });
      make(name, w, h);
    }
    const { w, h } = targets.moving;
    make("nearA", w / 4, h / 4);
    make("nearB", w / 4, h / 4);
    make("farA", w / 16, h / 16);
    make("farB", w / 16, h / 16);
    measure();
  }

  // Each [data-hole] element says where the hole sits while that element is centred.
  // A pinned [data-path] element lists many places, "p" screens after it is pinned.
  function measure() {
    onEvent("measure");
    const portrait = height > width;
    const y0 = window.scrollY;
    const least = Math.min(width, height);
    stops = [];
    for (const el of document.querySelectorAll("[data-hole], [data-path]")) {
      if (el.parentElement.closest("[data-path]") && !still) continue;
      const box = el.getBoundingClientRect();
      if (el.dataset.path && !still) {
        const pin = el.firstElementChild.getBoundingClientRect();
        const ring = el.querySelector("[data-ring]")?.getBoundingClientRect();
        for (const { p, tall, ...key } of JSON.parse(el.dataset.path)) {
          const spot = { ...REST, ...key, ...(portrait ? tall : {}), at: Math.max(0, box.top + y0 + p * pin.height) };
          // The rim fits around a picture.
          if (spot.r === "ring") {
            spot.x = (ring.left + ring.width / 2) / width;
            spot.y = (ring.top - pin.top + ring.height / 2) / height;
            spot.r = (ring.width / 2 / least) * 1.12;
          }
          // Or the rim stays at one height, whatever the shape of the screen. Seen from below when negative.
          if (spot.rim) spot.y = Math.abs(spot.rim) + (Math.sign(spot.rim) * spot.r * least) / height;
          stops.push(spot);
        }
        continue;
      }
      if (!el.dataset.hole) continue;
      const more = portrait && el.dataset.holeTall ? JSON.parse(el.dataset.holeTall) : {};
      if (height < 520 && !portrait && el.dataset.holeShort) Object.assign(more, JSON.parse(el.dataset.holeShort));
      const spot = {
        ...REST,
        at: Math.max(0, box.top + y0 + box.height / 2 - height / 2),
        ...JSON.parse(el.dataset.hole),
        ...more,
      };
      // Inside the hole, the rim frames the screen without touching the form.
      if (spot.r === "frame") spot.r = Math.max(0.45 * Math.max(width, height), Math.min(736, width - 40) * 0.56) / least;
      stops.push(spot);
    }
    stops.sort((a, b) => a.at - b.at);
    lensed = [...document.querySelectorAll("[data-lens]")];
    secret = still ? null : document.querySelector("[data-secret]");
    const logos = document.querySelector("[data-forge]");
    if (logos && !still) (forge ??= createForge(gl, link, innerWidth < 700 ? 12000 : 20000))?.use(logos);
    forgeAt = still ? null : logos;
    for (const el of textures.keys()) {
      if (!el.isConnected) {
        gl.deleteTexture(textures.get(el).texture);
        textures.delete(el);
      } else if (el.dataset.lens === "text") {
        textures.get(el).stale = true;
      }
    }
    wake();
  }

  function goal() {
    if (!stops.length) return hole;
    const y = window.scrollY;
    let i = stops.findIndex((s) => s.at > y);
    if (i === 0) return stops[0];
    if (i === -1) return stops[stops.length - 1];
    const a = stops[i - 1];
    const b = stops[i];
    let t = clamp((y - a.at) / Math.max(1, b.at - a.at), 0, 1);
    // A small hole that changes sides waits until the words it would cross have left.
    const crossing = Math.abs(a.x - b.x) > 0.4 && Math.max(a.r, b.r) < 0.25;
    if (crossing) t = clamp((t - 0.5) / 0.45, 0, 1);
    t = smooth(t);
    const out = {};
    for (const k of ["x", "y", ...Object.keys(REST)]) out[k] = mix(a[k], b[k], t);
    out.r = Math.exp(mix(Math.log(a.r), Math.log(b.r), t));
    if (crossing) out.glow *= 1 - 0.6 * Math.sin(Math.PI * t);
    return out;
  }

  function textureFor(el) {
    let entry = textures.get(el);
    if (!entry) {
      entry = { texture: null, w: 1, h: 1, stale: true, born: 0 };
      textures.set(el, entry);
      if (el.dataset.lens === "image") {
        const img = el.tagName === "IMG" ? el : el.querySelector("img");
        img.loading = "eager";
        const ready = () => {
          entry.texture = upload(gl, img);
          entry.w = img.naturalWidth;
          entry.h = img.naturalHeight;
          wake();
        };
        img.complete && img.naturalWidth ? ready() : img.addEventListener("load", ready, { once: true });
      }
    }
    if (el.dataset.lens === "text" && entry.stale) {
      const art = drawText(el, Math.min(window.devicePixelRatio || 1, 2));
      if (art) {
        if (entry.texture) gl.deleteTexture(entry.texture);
        entry.texture = upload(gl, art.canvas);
        entry.w = art.canvas.width;
        entry.h = art.canvas.height;
        entry.pad = art.pad;
        entry.stale = false;
      }
    }
    return entry;
  }

  function visibleLayers() {
    const list = [];
    for (const el of lensed) {
      const box = el.getBoundingClientRect();
      const reach = height * 0.35;
      const gap = Math.max(-box.bottom, box.top - height, 0);
      const { show = 1, turn = 0, size = 1, ball = [0, 0] } = el.scene || {};
      if (gap >= reach || box.width === 0 || show === 0) continue;
      if (box.right < -width * 0.15 || box.left > width * 1.15) continue;
      const entry = textureFor(el);
      if (!entry.texture) continue;
      const pad = entry.pad || 0;
      // The box around a turned picture is bigger than the picture.
      const w = turn ? el.offsetWidth * size : box.width;
      const h = turn ? el.offsetHeight * size : box.height;
      entry.born = Math.min(1, entry.born + (still ? 1 : 0.05));
      list.push({
        entry,
        alpha: entry.born * (1 - gap / reach) * show,
        turn,
        ball,
        x: (box.left + box.width / 2 - w / 2 - pad) * scale,
        y: canvas.height - (box.top + box.height / 2 + h / 2 + pad) * scale,
        w: (w + pad * 2) * scale,
        h: (h + pad * 2) * scale,
        far: Math.hypot(box.left + box.width / 2 - width / 2, box.top + box.height / 2 - height / 2),
      });
    }
    return list.sort((a, b) => a.far - b.far).slice(0, LAYERS);
  }

  function stepGrip(dt) {
    nova.age += dt;
    if (grip.on) {
      grip.held += dt;
      grip.charge = Math.min(1, grip.charge + dt / CHARGE_TIME);
      if (grip.charge > 0.3) feedDuck();
      if (grip.held > LIMIT) letGo();
    } else if (nova.lit && nova.age >= nova.fuse) explode();
    else if (!nova.lit) grip.charge *= Math.exp(-dt * 5);

    const c = grip.charge;
    if (grip.on || nova.lit) {
      const ease = 1 - Math.exp(-dt * 9);
      spring.size = nova.lit
        ? nova.from * (1 - 0.96 * Math.pow(crush(), 3))
        : mix(spring.size, 1 + c * 0.85, ease);
      spring.sink = mix(spring.sink, Math.pow(c, 1.4), ease);
      spring.sizeSpeed = spring.sinkSpeed = 0;
    } else {
      spring.sizeSpeed += ((1 - spring.size) * 70 - spring.sizeSpeed * 7) * dt;
      spring.size = Math.max(0.04, spring.size + spring.sizeSpeed * dt);
      spring.sinkSpeed += (-spring.sink * 26 - spring.sinkSpeed * 7) * dt;
      spring.sink += spring.sinkSpeed * dt;
      if (Math.abs(spring.sink) < 0.002 && Math.abs(spring.sinkSpeed) < 0.01) spring.sink = spring.sinkSpeed = 0;
    }

    const blast = after();
    spin += dt * (1 + c * c * 7 + (nova.lit ? 8 : 0) + 4 * blast * Math.exp(-since() * 1.2));
    travel += dt * (blast > 0 && !grip.on ? -5.5 * Math.exp(-since() * 1.3) : 0.5 + c * 2.2 + (nova.lit ? 5 : 0));
  }

  // Seconds since the blast, and its power while it still shows.
  const since = () => nova.age - nova.fuse;
  const after = () => (!nova.lit && since() >= 0 && since() < 5 ? nova.power : 0);
  // The collapse ends a little early, so there is a moment of black.
  const crush = () => clamp(nova.age / (nova.fuse * 0.74), 0, 1);
  const busy = () => grip.on || nova.lit || after() > 0;

  function letGo() {
    if (!grip.on) return;
    grip.on = false;
    const power = grip.charge;
    if (power < 0.2) {
      ping(0.35 + power * 2);
      onEvent("tap", 0.35 + power);
      return;
    }
    Object.assign(nova, { age: 0, power, fuse: 0.2 + power * 0.32, lit: true, from: spring.size });
    onEvent("collapse", nova.fuse);
  }

  function explode() {
    nova.lit = false;
    nova.age = nova.fuse;
    grip.charge = 0;
    Object.assign(spring, { size: 0.04, sizeSpeed: 9, sink: -0.55 * nova.power, sinkSpeed: 0 });
    ping(1.2 + nova.power * 2.6, 13);
    if (duck.wait > 0) duck.wait = 0.9;
    onEvent("explode", nova.power);
  }

  function step(dt) {
    const to = goal();
    const ease = settled ? 1 - Math.exp(-dt * 6) : 1;
    // A whole turn looks the same, so never unwind one.
    hole.turn -= Math.PI * 2 * Math.round((hole.turn - to.turn) / (Math.PI * 2));
    for (const k of ["x", "y", "r", ...Object.keys(REST)]) hole[k] = mix(hole[k], to[k] ?? REST[k], ease);
    if (hole.sink < 0.004) hole.sink = 0;
    flown += dt * 0.5 + clamp((window.scrollY - scrolled) / height, -0.3, 0.3) * 2.4;
    scrolled = window.scrollY;
    settled = true;
    if (still) duck.orbit = 2.1;
    const drag = 1 - Math.exp(-dt * 3);
    pointer.sx = mix(pointer.sx, pointer.x, drag);
    pointer.sy = mix(pointer.sy, pointer.y, drag);

    stepGrip(dt);
    ripple.age += dt;
    if (forge && forgeAt) {
      if (!forgeAt.scene?.open) forge.rest();
      else if (forge.step(dt)) {
        if (!busy()) ping(0.55, 6);
        onEvent("forge");
      }
    }

    if (duck.wait > 0) {
      duck.wait -= dt;
      if (duck.wait <= 0) Object.assign(duck, { fall: 0, orbit: 9, wait: 0 });
    } else if (duck.fall > 0) {
      duck.fall += dt * 0.42;
      duck.angle += dt * (0.5 + 9 * duck.fall * duck.fall);
      duck.orbit = mix(duck.from, 0.75, smooth(clamp(duck.fall, 0, 1)));
      if (duck.fall >= 1) {
        duck.wait = 4;
        duck.fall = 0;
        if (!grip.on) ping(0.5);
      }
    } else {
      duck.angle += dt * 0.32;
      duck.orbit = mix(duck.orbit, 2.1, 1 - Math.exp(-dt * 0.9));
    }
  }

  function draw() {
    const intro = still ? 1 : clamp((clock - started) / 2.6, 0, 1);
    const open = 1 - Math.pow(1 - intro, 4);
    const fed = grip.charge;
    const t0 = since();
    const blast = after();
    const collapse = nova.lit ? crush() : 0;
    const least = Math.min(width, height);
    const near = clamp(1 - hole.r, 0, 1);
    const unit = hole.r * least * scale * mix(0.92, 1, open);
    const radius = unit * spring.size;
    const hx = (hole.x * width + pointer.sx * 14 * near) * scale;
    const hy = (height - hole.y * height - pointer.sy * 10 * near) * scale;
    const lens = LENS * hole.lens * (1 + (1 - open) * 7 + fed * 2);
    const tilt = hole.tilt;
    const q = LEVELS[level];
    const heat = Math.max(smooth(clamp(fed * 1.25 - 0.25, 0, 1)) * 0.85, blast * 0.9 * Math.exp(-Math.max(0, t0) * 1.1));

    // How much of the page has gone in, measured to the farthest corner.
    const reach = Math.hypot(Math.max(hx, canvas.width - hx), Math.max(hy, canvas.height - hy)) / unit;
    const sink = Math.min(1.1, spring.sink + hole.sink);
    const area = Math.sign(sink) * Math.pow(sink * reach * 1.05, 2);
    const swirl = sink * 3.4;
    Object.assign(pulled, { x: hx / scale, y: height - hy / scale, unit: unit / scale, area, swirl });
    const jolt = (Math.pow(fed, 3) * 4 * (grip.on ? 1 : 0) + blast * 20 * Math.exp(-Math.max(0, t0) * 3.6)) * scale;

    const lit = forge && forgeAt?.scene?.open > 0 ? forge.pulse * forgeAt.scene.open : 0;

    // 1. Where light meets the disk. Only when the hole changed; small steps just slide the picture.
    const roll = ROLL + hole.turn;
    const moved = !traced || Math.abs(roll - traced.roll) + Math.abs(tilt - traced.tilt) > 0.0006
      || Math.abs(hole.front - traced.front) > 0.004 || Math.abs(radius / traced.r - 1) > 0.0015
      || Math.hypot(hx - traced.x, hy - traced.y) > 20 * scale;
    quiet = moved ? 0 : quiet + 1;
    const sharpen = !moved && traced.name === "moving" && (still || quiet > 5);
    const skip = moved && q.half && traced && !traced.old && !still && !busy();
    if (skip) traced.old = true;
    else if (moved || sharpen) {
      const name = still || sharpen ? "resting" : "moving";
      traced = { x: hx, y: hy, r: radius, roll, tilt, front: hole.front, name, old: false };
      const t = targets[name + "Trace"];
      begin(programs.trace, t);
      set2("uHole", hx * t.w / canvas.width, hy * t.h / canvas.height);
      set1("uRadius", radius * t.w / canvas.width);
      set1("uTilt", tilt);
      set1("uRoll", roll);
      set1("uFront", hole.front);
      gl.uniform1i(at("uSteps"), q.steps);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const disk = targets[traced.name];

    // 2. Its colours, and their glow
    begin(programs.disk, disk);
    bind("uFirst", 0, targets[traced.name + "Trace"].textures[0]);
    bind("uSecond", 1, targets[traced.name + "Trace"].textures[1]);
    bind("uGas", 2, gas);
    set1("uTime", spin);
    set1("uHeat", heat);
    set1("uGlow", hole.glow * mix(1.25, 1, open) * (1 + lit * 0.55 + fed * 0.35 + blast * 0.8 * Math.exp(-Math.max(0, t0) * 1.6)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    blur(disk, targets.nearA, 1, 0);
    blur(targets.nearA, targets.nearB, 0, 1);
    blur(targets.nearB, targets.farA, 1, 0);
    blur(targets.farA, targets.farB, 0, 1);

    const floating = paintDuck({ hx, hy, radius, roll, shown: (1 - collapse) * open });

    // 3. Everything behind, bent. New textures are made here, before any are bound.
    const layers = visibleLayers();
    const p = programs.view;
    begin(p, { frame: null, w: canvas.width, h: canvas.height });
    set2("uSize", canvas.width, canvas.height);
    set2("uHole", hx, hy);
    set1("uRadius", radius);
    set1("uTime", clock);
    set1("uLens", lens);
    gl.uniform3f(at("uTraced"), traced.x, traced.y, traced.r / radius);
    set1("uScale", scale);
    // Around a small hole the wide glow is as big as the hole, and only makes it look out of focus.
    set1("uHaze", mix(0.3, 1, smooth(clamp((radius / scale / least - 0.08) / 0.3, 0, 1))));
    set1("uGlow", hole.glow);
    bind("uDisk", 0, disk.texture);
    bind("uBloomNear", 1, targets.nearB.texture);
    bind("uBloomFar", 2, targets.farB.texture);
    bind("uDuck", 3, targets.duck.texture);

    const rects = new Float32Array(LAYERS * 4);
    const info = new Float32Array(LAYERS * 2);
    const turns = new Float32Array(LAYERS * 2);
    const balls = new Float32Array(LAYERS * 2);
    for (let i = 0; i < LAYERS; i++) {
      const l = layers[i];
      bind(`uLayer${i}`, 4 + i, l ? l.entry.texture : blank);
      if (!l) continue;
      balls.set(l.ball, i * 2);
      turns.set([Math.cos(l.turn), -Math.sin(l.turn)], i * 2);
      rects.set([l.x, l.y, l.w, l.h], i * 4);
      info.set([l.alpha, Math.max(0, Math.log2(l.entry.w / l.w))], i * 2);
    }
    gl.uniform4fv(at("uRect"), rects);
    gl.uniform2fv(at("uInfo"), info);
    gl.uniform2fv(at("uTurn"), turns);
    gl.uniform2fv(at("uBall"), balls);

    set1("uUnit", unit);
    set1("uRoll", ROLL + hole.turn);
    set2("uWorld", Math.cos(hole.turn), Math.sin(hole.turn));
    set2("uTunnel", still ? 0 : hole.warp, flown);
    set1("uShade", 1 - Math.pow(1 - Math.pow(collapse, 4), 2));
    set2("uShake", Math.sin(clock * 71) * jolt, Math.sin(clock * 83 + 1.7) * jolt);
    const inward = Math.max(smooth(clamp(fed * 1.6, 0, 1)) * (1 - collapse * 0.5), hole.sink > 0.02 ? hole.sink * 0.9 : 0);
    const outward = blast * 2.2 * Math.exp(-Math.max(0, t0) * 1.7);
    const speedLines = grip.on || nova.lit || hole.sink > 0.02 ? inward : outward > 0.01 ? -outward : inward;
    gl.uniform4f(at("uFall"), area, swirl, travel, still ? 0 : speedLines);
    gl.uniform4f(
      at("uNova"),
      blast * Math.exp(-Math.max(0, t0) * 5.5),
      fed * fed * 0.45,
      nova.lit ? (1 - collapse) * fed * 1.6 : smooth(clamp((fed - 0.45) / 0.55, 0, 1)) * 1.5 + blast * 2 * Math.exp(-Math.max(0, t0) * 1.5),
      heat
    );
    set2("uCloud", 0.3 + reach * 1.15 * (1 - Math.exp(-Math.max(0, t0) * 1.5)), blast * 1.5 * Math.exp(-Math.max(0, t0)) * clamp(5 - t0, 0, 1));

    const age = ripple.age;
    const live = age < 2.2 && !still;
    gl.uniform3f(at("uRipple"), 0.6 + age * ripple.speed, 0.5 + age * (ripple.speed > 7 ? 1.6 : 0.5), live ? ripple.strength * Math.exp(-age * 1.9) : 0);

    gl.uniform4f(at("uDuckAt"), floating.x, floating.y, floating.size, floating.front);
    gl.uniform4f(at("uDuckPull"), floating.ax, floating.ay, floating.pull, floating.shown);
    set1("uDuckFit", floating.side / duckSide);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 4. The net of space, and sparks. Holding the hole tears the net away.
    const net = still ? 0 : hole.grid * (1 - clamp(fed * 3 + blast, 0, 1));
    if (net > 0.01 && !nova.lit) {
      grid ??= createGrid(gl, link) ?? (() => {});
      grid({ x: hx, y: hy, w: canvas.width, h: canvas.height, unit: Math.max(canvas.width / 30, least * scale * 0.055), wave: ripple.age, show: net * 0.7 });
      gl.bindVertexArray(vao);
    }
    if (forge && forgeAt?.scene?.open > 0 && !nova.lit) {
      forge.draw({
        x: hx, y: hy, w: canvas.width, h: canvas.height, radius, roll, tilt, scale, time: clock,
        px: pointer.sx, py: pointer.sy, open: forgeAt.scene.open, sink: clamp(spring.sink * 1.3, 0, 1),
      });
      gl.bindVertexArray(vao);
    }
  }

  // The duck orbits the hole under the name, and tumbles through the tunnel (placed by scenes.js).
  // It is traced into a picture of its own, only as large as it is on the screen.
  function paintDuck({ hx, hy, radius, roll, shown }) {
    const way = secret?.scene;
    let v;
    duck.size = 0;
    if (way?.show > 0) {
      const x = way.x * scale;
      const y = canvas.height - way.y * scale;
      const dx = x - canvas.width / 2;
      const dy = y - canvas.height / 2;
      const len = Math.hypot(dx, dy) || 1;
      v = {
        x, y, size: way.size * scale, front: 1, ax: dx / len, ay: dy / len, pull: way.pull, shown: way.show,
        light: [-dx / len, -dy / len, -0.75],
        turn: [way.far * 5.2 + clock * 0.35, Math.sin(way.far * 5 + clock * 0.5) * 0.6, way.far * 4.4 - 1.2 + clock * 0.12],
        tunnel: clamp(hole.warp, 0, 1), awake: way.awake ? 1 : 0,
      };
    } else {
      const wide = duck.orbit * radius;
      // Side by side words: orbit over the poles, through the gap. Stacked words: orbit around the waist.
      const s = Math.sin(duck.angle);
      const c = Math.cos(duck.angle);
      const upright = height <= width;
      const lx = upright ? c * wide * 0.3 : c * wide;
      const ly = upright ? s * wide : -s * wide * 0.3;
      const toward = upright ? c : s;
      const cr = Math.cos(-ROLL);
      const sr = Math.sin(-ROLL);
      const dx = lx * cr - ly * sr;
      const dy = lx * sr + ly * cr;
      const len = Math.hypot(dx, dy) || 1;
      const size = clamp(radius * 0.72, 58 * scale, 136 * scale) * (1 + toward * 0.25) * (1 - duck.fall * 0.55);
      shown *= duck.wait > 0 ? 0 : clamp(hole.duck * 2 - 1, 0, 1);
      duck.x = (hx + dx) / scale;
      duck.y = height - (hy + dy) / scale;
      if (shown > 0.5) duck.size = size / scale;
      v = {
        x: hx + dx, y: hy + dy, size, front: toward > 0 ? 1 : 0, ax: dx / len, ay: dy / len, pull: 1 + duck.fall * duck.fall * 4, shown,
        light: [-dx / len, -dy / len, -toward * 0.55],
        turn: [0.5 + clock * 0.45, 0.22 * Math.sin(clock * 0.37), 0.28 * Math.sin(clock * 0.29) + duck.fall * 7],
        tunnel: 0, awake: 0,
      };
    }
    v.side = Math.ceil(clamp(v.size, 16, duckSide - 1));
    if (v.shown <= 0) return v;
    begin(programs.duck, { ...targets.duck, w: v.side, h: v.side });
    const [yaw, pitch, bank] = v.turn;
    const [cy, sy, cp, sp, cb, sb] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(bank), Math.sin(bank)];
    gl.uniformMatrix3fv(at("uPose"), false, [
      cb * cy - sb * sp * sy, -sb * cp, cb * sy + sb * sp * cy,
      sb * cy + cb * sp * sy, cb * cp, sb * sy - cb * sp * cy,
      -cp * sy, sp, cp * cy,
    ]);
    const far = Math.hypot(...v.light);
    gl.uniform3f(at("uLight"), ...v.light.map((n) => n / far));
    set2("uPlane", Math.cos(roll), Math.sin(roll));
    set1("uSide", v.side);
    set1("uTime", clock);
    set1("uTunnel", v.tunnel);
    set1("uAwake", v.awake);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return v;
  }

  let current = null;
  let currentTarget = null;
  const spots = new Map();
  function begin(program, t) {
    current = program;
    currentTarget = t;
    gl.useProgram(program);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.frame);
    gl.viewport(0, 0, t.w, t.h);
  }
  function at(name) {
    let map = spots.get(current);
    if (!map) spots.set(current, (map = {}));
    if (!(name in map)) map[name] = gl.getUniformLocation(current, name);
    return map[name];
  }
  const set1 = (n, v) => gl.uniform1f(at(n), v);
  const set2 = (n, a, b) => gl.uniform2f(at(n), a, b);
  function bind(name, unit, texture) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(at(name), unit);
  }
  function blur(from, to, x, y) {
    begin(programs.bloom, to);
    bind("uSource", 0, from.texture);
    set2("uSize", currentTarget.w, currentTarget.h);
    set2("uAxis", x, y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function frame(now) {
    raf = 0;
    if (dead) return;
    const dt = clamp((now - last) / 1000 || 0.016, 0.001, 0.05);
    const real = now - last;
    last = now;
    if (!still) clock += dt;
    if (still) settled = false;
    else watch(real);
    if (dead) return;
    onEvent("move", hole);
    step(dt);
    draw();
    onEvent("frame", hole, pulled);
    if (still) return;
    cancelAnimationFrame(raf); // wake() may have queued one while this frame ran
    raf = requestAnimationFrame(frame);
  }

  // Trade sharpness for speed until frames arrive on time.
  function watch(ms) {
    if (busy()) {
      slow = { sum: 0, count: 0 };
      return;
    }
    // A hidden or covered window gets a frame now and then. That says nothing about the machine.
    if (!canvas.clientWidth) return;
    stalls = ms > 250 ? stalls + 1 : 0;
    if (stalls > 0 && stalls < 12) return;
    slow.sum += ms;
    slow.count++;
    if (slow.count < 45 && slow.sum < 2500) return;
    const mean = slow.sum / slow.count;
    slow = { sum: 0, count: 0 };
    // Fast again for a few seconds: give the sharpness back, but do not keep trying.
    good = mean < 17.6 ? good + 1 : 0;
    if (good >= 5 && level > first && tries < 3) {
      good = before = 0;
      tries++;
      level--;
      return resize();
    }
    // Below level 2 it starts to look soft, so there a few lost frames are the better deal.
    if (mean < (capped ? 36 : level < 2 ? 21 : 27)) return;
    // Low Power Mode caps the screen at 30 Hz. If less work did not help, put the sharpness back.
    if (before && mean < 36 && mean > before * 0.93) {
      capped = true;
      level = from;
      return resize();
    }
    if (!before) from = level;
    before = mean;
    if (level < LEVELS.length - 1) {
      level = Math.min(LEVELS.length - 1, level + (mean > 40 ? 2 : 1));
      resize();
    } else if (mean > 70) {
      destroy();
      onLost?.();
    }
  }

  function wake() {
    if (!raf && !dead && !document.hidden) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  function feedDuck() {
    if (duck.fall > 0 || duck.wait > 0 || still) return false;
    duck.from = duck.orbit;
    duck.fall = 0.001;
    return true;
  }

  function ping(strength = 1, speed = 7) {
    ripple.age = 0;
    ripple.speed = speed;
    ripple.strength = strength;
  }

  function destroy() {
    dead = true;
    cancelAnimationFrame(raf);
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  canvas.addEventListener("webglcontextlost", (e) => {
    if (dead) return;
    e.preventDefault(); // lets the browser give the context back
    dead = true;
    cancelAnimationFrame(raf);
    onLost?.();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
      slow = { sum: 0, count: 0 };
    } else wake();
  });

  gas = target(gl, 1024, 2048);
  begin(programs.gas, gas);
  set2("uSize", gas.w, gas.h);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gas = gas.texture;
  gl.bindTexture(gl.TEXTURE_2D, gas);
  gl.generateMipmap(gl.TEXTURE_2D);
  sampling(gl, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);

  started = clock;
  resize();

  return {
    resize,
    measure,
    wake,
    ping,
    destroy,
    point(x, y) {
      if (still) return;
      pointer.x = (x / width) * 2 - 1;
      pointer.y = (y / height) * 2 - 1;
    },
    grip(on) {
      if (!on) return letGo();
      if (still || grip.on || nova.lit) return false;
      Object.assign(grip, { on: true, held: 0 });
      return true;
    },
    overDuck: (x, y) => duck.size > 0 && Math.hypot(x - duck.x, y - duck.y) < Math.max(24, duck.size * 0.7),
    feedDuck,
    // Uploads one picture that will be needed soon. Says whether there was one.
    warm() {
      const next = lensed.find((el) => el.dataset.lens === "image" && !textures.has(el));
      if (next) textureFor(next);
      return Boolean(next);
    },
    setStill(value) {
      still = value;
      Object.assign(pointer, { x: 0, y: 0 });
      Object.assign(grip, { on: false, charge: 0 });
      Object.assign(nova, { age: 99, lit: false });
      Object.assign(spring, { size: 1, sizeSpeed: 0, sink: 0, sinkSpeed: 0 });
      wake();
    },
    get hole() {
      return hole;
    },
    get level() {
      return level;
    },
  };
}

function link(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  for (const shader of gl.getAttachedShaders(program) || []) console.warn(gl.getShaderInfoLog(shader));
  return null;
}

// Several pictures in one go when count is above 1. "exact" ones are only read pixel by pixel.
function target(gl, w, h, { count = 1, exact = false } = {}) {
  const frame = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  const textures = Array.from({ length: count }, (_, i) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (exact) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    sampling(gl, count > 1 ? gl.NEAREST : gl.LINEAR);
    if (count > 1) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, texture, 0);
    return texture;
  });
  gl.drawBuffers(textures.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
  return { texture: textures[0], textures, frame, w, h };
}

function drop(gl, t) {
  if (!t) return;
  for (const texture of t.textures) gl.deleteTexture(texture);
  gl.deleteFramebuffer(t.frame);
}

function sampling(gl, min) {
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

function upload(gl, source) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.generateMipmap(gl.TEXTURE_2D);
  sampling(gl, gl.LINEAR_MIPMAP_LINEAR);
  return texture;
}

function solidTexture(gl) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  sampling(gl, gl.LINEAR);
  return texture;
}

function drawText(el, dpr) {
  const box = el.getBoundingClientRect();
  if (!box.width) return null;
  const style = getComputedStyle(el);
  const size = parseFloat(style.fontSize);
  const pad = Math.ceil(size * 0.12);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil((box.width + pad * 2) * dpr);
  canvas.height = Math.ceil((box.height + pad * 2) * dpr);
  const c = canvas.getContext("2d");
  c.scale(dpr, dpr);
  c.font = `${style.fontWeight} ${size}px ${style.fontFamily}`;
  if ("letterSpacing" in c) c.letterSpacing = style.letterSpacing;
  c.fillStyle = el.dataset.lensColor || "#f6f2ff";
  c.textBaseline = "alphabetic";
  const m = c.measureText(el.textContent);
  const rise = m.fontBoundingBoxAscent;
  const base = pad + (box.height - (rise + m.fontBoundingBoxDescent)) / 2 + rise;
  c.translate(pad, base);
  c.scale(box.width / m.width, 1);
  c.fillText(el.textContent, 0, 0);
  return { canvas, pad };
}

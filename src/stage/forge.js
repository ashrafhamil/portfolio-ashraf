import { forgeVertex, forgeFragment } from "./shaders.js";

// Logos made of sparks, inside the shadow of the hole. Each logo is crushed to a point, blows out
// over the disk, and the sparks fall back in as the next logo. Times are in seconds.
const HOLD = 1.7;
const CRUSH = 0.95;
const BURST = 1.9;
const LAP = HOLD + CRUSH + BURST;
const GRID = 320;

const clamp = (v) => Math.min(1, Math.max(0, v));

export function createForge(gl, link, count) {
  const program = link(gl, forgeVertex, forgeFragment);
  if (!program) return null;
  const at = {};
  for (const name of ["uHole", "uSize", "uRadius", "uRoll", "uTilt", "uTurn", "uCrush", "uBurst", "uFade", "uScale", "uTime", "uGrain"]) {
    at[name] = gl.getUniformLocation(program, name);
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  // Where a spark sits in this logo and in the next one, and how close it is to the edge.
  const buffers = [0, 1].map((slot) => {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, count * 12, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, 3, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(slot, 1);
    return buffer;
  });
  gl.bindVertexArray(null);

  let list = [];
  let from = null;
  let shapes = [];
  let time = HOLD + CRUSH;
  let index = 0;
  let loaded = -1;
  let grain = [1, 1];

  function load(i) {
    const [a, b] = [shapes[i % shapes.length], shapes[(i + 1) % shapes.length]];
    if (!a || !b) return false;
    [a, b].forEach((shape, slot) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers[slot]);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, shape.data);
    });
    grain = [a.grain, b.grain];
    loaded = i;
    return true;
  }

  return {
    // The logos are ordinary images in the page. Each is read once.
    use(el) {
      if (el === from) return;
      from = el;
      list = [...el.querySelectorAll("img")];
      shapes = [];
      loaded = -1;
      index = 0;
      time = HOLD + CRUSH;
      list.forEach(async (img, i) => {
        try {
          const copy = new Image();
          copy.src = img.src;
          await copy.decode();
          shapes[i] = sample(copy, count);
        } catch {
          shapes[i] = null;
        }
        if (shapes.filter((s) => s !== undefined).length === list.length) shapes = Object.assign(shapes.filter(Boolean), { ready: true });
      });
    },
    // Starts again with a blast the next time it comes into view.
    rest() {
      time = HOLD + CRUSH;
    },
    // Returns true at the moment of a blast.
    step(dt) {
      if (!shapes.ready) return false;
      const before = time;
      time += dt;
      if (time >= LAP) {
        time -= LAP;
        index = (index + 1) % shapes.length;
      }
      return before <= HOLD + CRUSH && time > HOLD + CRUSH;
    },
    // Bright for a moment when everything is in one point.
    get pulse() {
      const t = time - HOLD - CRUSH;
      return shapes.ready ? (t < 0 ? clamp(1 + t / 0.35) ** 3 : Math.exp(-t * 3.2)) : 0;
    },
    draw(v) {
      if (!shapes.ready || v.open <= 0.001) return;
      gl.bindVertexArray(vao);
      if (loaded !== index) load(index);
      gl.useProgram(program);
      gl.uniform2f(at.uHole, v.x, v.y);
      gl.uniform2f(at.uSize, v.w, v.h);
      gl.uniform1f(at.uRadius, v.radius);
      gl.uniform1f(at.uRoll, v.roll);
      gl.uniform1f(at.uTilt, v.tilt);
      gl.uniform2f(at.uTurn, Math.sin(v.time * 0.9) * 0.42 + v.px * 0.35, Math.sin(v.time * 0.63 + 1) * 0.12 + v.py * 0.25);
      gl.uniform1f(at.uCrush, Math.max(clamp((time - HOLD) / CRUSH), 0));
      gl.uniform1f(at.uBurst, clamp((time - HOLD - CRUSH) / BURST));
      gl.uniform2f(at.uFade, v.open, v.sink);
      gl.uniform1f(at.uScale, v.scale);
      gl.uniform1f(at.uTime, v.time);
      gl.uniform2f(at.uGrain, ...grain);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
    },
  };
}

// Spreads `count` sparks evenly over the filled part of a picture. The farthest one is at distance 1.
function sample(img, count) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = GRID;
  const c = canvas.getContext("2d", { willReadFrequently: true });
  c.drawImage(img, 8, 8, GRID - 16, GRID - 16);
  const { data } = c.getImageData(0, 0, GRID, GRID);
  const full = (x, y) => data[(y * GRID + x) * 4 + 3] > 110;
  const inside = [];
  const rim = [];
  let [l, r, t, b] = [GRID, 0, GRID, 0];
  for (let y = 3; y < GRID - 3; y++) {
    for (let x = 3; x < GRID - 3; x++) {
      if (!full(x, y)) continue;
      const deep = full(x - 1, y) && full(x + 1, y) && full(x, y - 1) && full(x, y + 1);
      (deep ? inside : rim).push([x, y]);
      l = Math.min(l, x), r = Math.max(r, x), t = Math.min(t, y), b = Math.max(b, y);
    }
  }
  if (!rim.length) return null;
  const cx = (l + r) / 2;
  const cy = (t + b) / 2;
  let far = 1;
  for (const [x, y] of rim) far = Math.max(far, Math.hypot(x - cx, y - cy));
  // The outline gets a good part of the sparks. The filling lies in neat rows, so it looks smooth.
  const outline = Math.round(count * Math.min(0.5, Math.max(0.3, rim.length / (inside.length + 1))));
  let pitch = Math.max(0.5, Math.sqrt((inside.length + rim.length) / (count - outline)));
  let rows;
  do {
    rows = [];
    for (let y = t, odd = 0; y <= b; y += pitch * 0.93, odd = 1 - odd) {
      for (let x = l + (odd * pitch) / 2; x <= r; x += pitch * 1.07) if (full(Math.round(x), Math.round(y))) rows.push([x, y]);
    }
    pitch *= 1.01;
  } while (rows.length > count - outline);
  // Shuffled, so a spark's place in one logo says nothing about its place in the next.
  const shuffle = (all) => {
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    return all;
  };
  shuffle(rows);
  shuffle(rim);
  const spots = shuffle(
    Array.from({ length: count }, (_, i) => (i < outline || !rows.length ? [...rim[i % rim.length], 1] : [...rows[(i - outline) % rows.length], 0]))
  );
  const out = new Float32Array(count * 3);
  const shake = (edge) => edge * (Math.random() - 0.5);
  spots.forEach(([x, y, edge], i) => out.set([(x + shake(edge) - cx) / far, (cy - y + shake(edge)) / far, edge], i * 3));
  // A spark covers its share of the picture, so thin and solid logos are equally bright.
  return { data: out, grain: pitch / far };
}

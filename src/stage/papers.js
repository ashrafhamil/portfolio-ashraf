import { papersVertex, papersFragment } from "./shaders.js";

// The things people still fill in by hand, drawn as real papers and screens: a chat, a receipt, a
// stock card. While they float, the manual work goes on by itself. The hole lights them from its
// own side, and pulls each one in like a ribbon: the nearest edge leaves first.
const COLS = 10;
const ROWS = 14;
const WIDE = 420; // pixels in the longest side of a drawing
const PAD = 8;
const WORK = 5.5; // seconds until a paper is filled in
const REST = 3;

const PAPER = "#f4effc";
const INK = "#1c1630";
const FAINT = "#9a93b0";
const LINE = "#cfc7e0";

const clamp = (v) => Math.min(1, Math.max(0, v));

export function createPapers(gl, link) {
  const program = link(gl, papersVertex, papersFragment);
  if (!program) return null;
  const at = {};
  for (const name of ["uSize", "uBox", "uTurn", "uHole", "uGo", "uSpan", "uFall", "uShow", "uArt", "uTexel"]) {
    at[name] = gl.getUniformLocation(program, name);
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const points = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const [l, r, t, b] = [x / COLS, (x + 1) / COLS, y / ROWS, (y + 1) / ROWS];
      points.push(l, t, r, t, l, b, l, b, r, t, r, b);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);

  const canvas = document.createElement("canvas");
  const c = canvas.getContext("2d");
  const cards = new Map();
  const sharp = gl.getExtension("EXT_texture_filter_anisotropic");

  function paint(name, step, w, h) {
    const zoom = WIDE / Math.max(w, h);
    canvas.width = Math.round(w * zoom) + PAD * 2;
    canvas.height = Math.round(h * zoom) + PAD * 2;
    c.setTransform(zoom, 0, 0, zoom, PAD, PAD);
    c.lineCap = c.lineJoin = "round";
    art[name].draw(c, step, w, h);
    let card = cards.get(name);
    if (!card) cards.set(name, (card = { texture: gl.createTexture() }));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, card.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (card.step === undefined) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (sharp) gl.texParameteri(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    }
    Object.assign(card, { step, w: canvas.width, h: canvas.height, zoom });
  }

  return {
    // jobs: where each paper rests on screen, and how far it is on its way into the hole (go).
    draw(jobs, v) {
      gl.bindVertexArray(vao);
      // At most one drawing per frame, so nothing stutters.
      let busy = false;
      jobs.forEach(({ name, w, h, go }, i) => {
        if (busy) return;
        const card = cards.get(name);
        const time = (v.time + i * 2.3) % (WORK + REST);
        const step = Math.floor(clamp(time / WORK) * art[name].steps);
        if (card && (card.step === step || go > 0)) return;
        paint(name, step, w, h);
        busy = true;
      });
      gl.useProgram(program);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(at.uArt, 0);
      gl.uniform2f(at.uSize, v.w, v.h);
      gl.uniform3f(at.uHole, v.x, v.y, v.radius);
      gl.uniform3f(at.uFall, v.area, v.swirl, v.unit);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      jobs.forEach((job, i) => {
        const card = cards.get(job.name);
        if (!card || job.show <= 0.002 || job.go >= 1) return;
        const grow = (v.scale * job.size) / card.zoom;
        const hw = (card.w / 2) * grow;
        const hh = (card.h / 2) * grow;
        const x = job.x * v.scale;
        const y = v.h - (job.y + Math.sin(v.time * 0.7 + i * 1.9) * 4) * v.scale;
        const far = Math.hypot(x - v.x, y - v.y);
        const half = Math.hypot(hw, hh);
        gl.bindTexture(gl.TEXTURE_2D, card.texture);
        gl.uniform4f(at.uBox, x, y, hw, hh);
        gl.uniform4f(
          at.uTurn,
          Math.sin(v.time * 0.5 + i * 2.1) * 0.16 - v.py * 0.16,
          // Turned a little towards the light.
          (x < v.x ? 0.3 : -0.3) + Math.sin(v.time * 0.42 + i * 1.3) * 0.16 + v.px * 0.2,
          art[job.name].lean + Math.sin(v.time * 0.36 + i) * 0.035,
          art[job.name].curl
        );
        gl.uniform1f(at.uGo, job.go);
        gl.uniform2f(at.uSpan, far - half, far + half);
        gl.uniform1f(at.uShow, job.show);
        gl.uniform2f(at.uTexel, 1 / card.w, 1 / card.h);
        gl.drawArrays(gl.TRIANGLES, 0, points.length / 2);
      });
      gl.disable(gl.BLEND);
      gl.bindVertexArray(null);
    },
  };
}

// Drawing helpers. Every drawing gets its size in the same units as `size` in src/data/chores.js.
const body = () => getComputedStyle(document.body).fontFamily;
let family = "";

function box(c, x, y, w, h, r, fill) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}
function say(c, words, x, y, size, color = INK, { weight = 600, align = "left", font } = {}) {
  family ||= body();
  c.font = `${weight} ${size}px ${font || family}`;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = "alphabetic";
  c.fillText(words, x, y);
}
function rule(c, x1, y1, x2, y2, color = LINE, width = 1) {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function sheet(c, w, h, color = PAPER) {
  box(c, 0, 0, w, h, 3, color);
  // Paper is never one flat colour.
  const shade = c.createLinearGradient(0, 0, w, h);
  shade.addColorStop(0, "#ffffff55");
  shade.addColorStop(0.5, "#ffffff00");
  shade.addColorStop(1, "#4b3f7a26");
  box(c, 0, 0, w, h, 3, shade);
}

// lean and curl: how the thing hangs in space. steps: how many bits of work are shown one by one.
const MONO = '"Courier New", Courier, monospace';
const art = {
  chat: {
    lean: 0.08, curl: 0, steps: 5,
    draw(c, step, w, h) {
      box(c, 0, 0, w, h, 15, "#322b47");
      box(c, 1.5, 1.5, w - 3, h - 3, 13.5, "#0d0a17");
      box(c, 4, 4, w - 8, h - 8, 11, "#efe7dc");
      c.save();
      c.beginPath();
      c.roundRect(4, 4, w - 8, h - 8, 11);
      c.clip();
      c.fillStyle = "#0b7a5c";
      c.fillRect(4, 4, w - 8, 25);
      c.beginPath();
      c.arc(17, 17, 6.5, 0, 7);
      c.fillStyle = "#bfe5d6";
      c.fill();
      say(c, "Pelanggan", 28, 20.5, 10, "#fff", { weight: 700 });
      const bubbles = [["Nak order 2", 0, 60], ["Saiz M, L", 0, 50], ["Okay, jap ya", 1, 64], ["Berapa semua?", 0, 72], ["Dah salin?", 0, 56]];
      bubbles.slice(0, step + 1).forEach(([words, mine, wide], i) => {
        const y = 36 + i * 25;
        box(c, mine ? w - wide - 9 : 9, y, wide, 20, 6, mine ? "#c9f7b8" : "#fff");
        say(c, words, (mine ? w - wide - 9 : 9) + 6, y + 13.5, 9.2, INK);
      });
      c.restore();
    },
  },
  receipt: {
    lean: -0.07, curl: 0.34, steps: 7,
    draw(c, step, w, h) {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(w, 0);
      const teeth = 11;
      for (let i = 0; i <= teeth * 2; i++) c.lineTo(w - (i * w) / (teeth * 2), i % 2 ? h - 5 : h);
      c.closePath();
      c.fillStyle = PAPER;
      c.fill();
      say(c, "RESIT", w / 2, 24, 17, INK, { weight: 700, align: "center", font: MONO });
      say(c, "No. 0148", w / 2, 36, 9, FAINT, { align: "center", font: MONO });
      const dots = (y) => {
        c.setLineDash([2, 3]);
        rule(c, 9, y, w - 9, y, FAINT, 1);
        c.setLineDash([]);
      };
      dots(44);
      const rows = [["Baju x2", "90.00"], ["Tudung x1", "25.00"], ["Pin x3", "15.00"], ["Pos", "10.00"]];
      rows.slice(0, step).forEach(([a, b], i) => {
        say(c, a, 9, 60 + i * 16, 9, INK, { font: MONO, weight: 700 });
        say(c, b, w - 9, 60 + i * 16, 9, INK, { font: MONO, weight: 700, align: "right" });
      });
      dots(118);
      if (step > 4) say(c, "JUMLAH", 9, 135, 11, INK, { font: MONO, weight: 700 });
      if (step > 5) say(c, "140.00", w - 9, 135, 13, INK, { font: MONO, weight: 700, align: "right" });
      if (step < 4) box(c, 9, 52 + step * 16, 5.5, 10, 0, INK);
    },
  },
  stock: {
    lean: 0.05, curl: -0.16, steps: 23,
    draw(c, step, w, h) {
      sheet(c, w, h);
      say(c, "Kira stok", 11, 23, 14, INK, { weight: 800 });
      rule(c, 11, 31, w - 11, 31, INK, 1.6);
      const names = ["Merah", "Biru", "Hitam", "Putih"];
      const totals = [8, 4, 7, 4];
      let left = step;
      names.forEach((name, i) => {
        const y = 52 + i * 26;
        say(c, name, 11, y, 11);
        rule(c, 11, y + 8, w - 11, y + 8);
        const strokes = Math.min(left, totals[i]);
        left -= strokes;
        // Counted by hand: four strokes, and the fifth across them.
        for (let s = 0; s < strokes; s++) {
          const x = 54 + Math.floor(s / 5) * 31 + (s % 5) * 5.5;
          const shake = Math.sin(s * 5.1 + i * 3) * 1.4;
          if (s % 5 === 4) rule(c, x - 26, y + 2, x - 1, y - 11, "#d42f4b", 2.1);
          else rule(c, x + shake, y - 12, x - shake * 0.6, y + 3, "#2c49c9", 2.1);
        }
      });
    },
  },
  slip: {
    lean: -0.05, curl: 0.12, steps: 4,
    draw(c, step, w, h) {
      sheet(c, w, h);
      box(c, 0, 0, w, 27, [3, 3, 0, 0], "#2446b8");
      say(c, "Slip bank", 11, 18.5, 12.5, "#fff", { weight: 800 });
      c.beginPath();
      c.arc(w / 2, 51, 14, 0, 7);
      c.fillStyle = "#1fa463";
      c.fill();
      c.beginPath();
      c.moveTo(w / 2 - 6, 51);
      c.lineTo(w / 2 - 1.5, 56);
      c.lineTo(w / 2 + 7, 46);
      c.strokeStyle = "#fff";
      c.lineWidth = 3;
      c.stroke();
      say(c, "RM 140.00", w / 2, 85, 17, INK, { weight: 800, align: "center" });
      const rows = ["Nama", "Tarikh", "Rujukan"];
      rows.forEach((name, i) => {
        const y = 104 + i * 15;
        say(c, name, 11, y, 9, FAINT);
        box(c, 52, y - 7, [44, 34, 40][i], 7, 2, "#c4bbd9");
        // Checked one by one with a pen.
        if (step > i) {
          c.beginPath();
          c.moveTo(w - 17, y - 4);
          c.lineTo(w - 13.5, y);
          c.lineTo(w - 6, y - 10);
          c.strokeStyle = "#d42f4b";
          c.lineWidth = 2.2;
          c.stroke();
        }
      });
    },
  },
  label: {
    lean: 0.1, curl: 0, steps: 4,
    draw(c, step, w, h) {
      box(c, 0, 0, w, h, 4, "#c4945c");
      const shade = c.createLinearGradient(0, 0, 0, h);
      shade.addColorStop(0, "#ffffff2e");
      shade.addColorStop(1, "#3b1e0055");
      box(c, 0, 0, w, h, 4, shade);
      c.fillStyle = "#e8d2ae99";
      c.fillRect(w / 2 - 12, 0, 24, h);
      sheetAt(c, 13, 15, w - 26, h - 30);
      say(c, "KEPADA", 21, 32, 10, FAINT, { weight: 800 });
      ["Puan Aina", "12, Jalan Melur", "31400 Ipoh", "Perak"].slice(0, step).forEach((words, i) => say(c, words, 21, 47 + i * 13.5, 11.5, "#2c49c9", { weight: 700 }));
      let x = 21;
      for (let i = 0; x < w - 24; i++) {
        const bar = 1 + ((i * 7) % 4) * 0.8;
        c.fillStyle = INK;
        c.fillRect(x, h - 36, bar, 14);
        x += bar + 1.4 + ((i * 5) % 3) * 0.7;
      }
    },
  },
  calendar: {
    lean: -0.06, curl: -0.12, steps: 13,
    draw(c, step, w, h) {
      sheet(c, w, h);
      box(c, 0, 0, w, 26, [3, 3, 0, 0], "#c62a45");
      say(c, "Jadual", w / 2, 18, 13, "#fff", { weight: 800, align: "center" });
      for (const x of [w * 0.2, w * 0.8]) box(c, x - 2, -4, 4, 11, 2, "#d9d3e6");
      const [cw, ch] = [(w - 16) / 5, (h - 36) / 4];
      let full = 0;
      for (let i = 0; i < 20; i++) {
        const x = 8 + (i % 5) * cw;
        const y = 31 + Math.floor(i / 5) * ch;
        const open = i === 13;
        box(c, x + 1.2, y + 1.2, cw - 2.4, ch - 2.4, 3, open && step > 12 ? "#ffcf5c" : "#e4ddf1");
        say(c, String(i + 1), x + cw / 2, y + ch / 2 + 4, 11, INK, { weight: 700, align: "center" });
        if (i > 13 || open) continue;
        if (full++ < step) {
          rule(c, x + 5, y + 5, x + cw - 5, y + ch - 5, "#d42f4b", 2);
          rule(c, x + cw - 5, y + 5, x + 5, y + ch - 5, "#d42f4b", 2);
        }
      }
    },
  },
  invoice: {
    lean: 0.06, curl: 0.2, steps: 3,
    draw(c, step, w, h) {
      sheet(c, w, h);
      say(c, "INVOIS", 11, 25, 16, INK, { weight: 800 });
      rule(c, 11, 34, w - 11, 34, INK, 1.6);
      [70, 82, 58, 76, 64].forEach((wide, i) => {
        box(c, 11, 44 + i * 15, wide * 0.62, 6, 2, "#c4bbd9");
        box(c, w - 33, 44 + i * 15, 22, 6, 2, "#c4bbd9");
      });
      say(c, "RM 480", w - 11, h - 13, 14, INK, { weight: 800, align: "right" });
      // Stamped again and again.
      const stamps = [[0.5, 0.5, -0.24], [0.46, 0.34, 0.1], [0.54, 0.68, -0.1]];
      stamps.slice(0, step + 1).reverse().forEach(([x, y, turn], i, all) => {
        c.save();
        c.translate(w * x, h * y);
        c.rotate(turn);
        c.globalAlpha = i === all.length - 1 ? 1 : 0.5;
        c.strokeStyle = "#d42f4b";
        c.lineWidth = 2.6;
        c.beginPath();
        c.roundRect(-46, -13, 92, 26, 4);
        c.stroke();
        say(c, "BELUM BAYAR", 0, 5, 12.6, "#d42f4b", { weight: 800, align: "center" });
        c.restore();
      });
    },
  },
  excel: {
    lean: -0.05, curl: 0, steps: 16,
    draw(c, step, w, h) {
      box(c, 0, 0, w, h, 6, "#f7f5fb");
      box(c, 0, 0, w, 20, [6, 6, 0, 0], "#15734a");
      say(c, "Laporan.xlsx", 10, 14, 10.5, "#fff", { weight: 700 });
      box(c, 0, 20, w, 13, 0, "#dcd6e8");
      const cw = (w - 16) / 4;
      const ch = (h - 33) / 6;
      box(c, 0, 33, 16, h - 33, [0, 0, 0, 6], "#dcd6e8");
      ["A", "B", "C", "D"].forEach((name, i) => say(c, name, 16 + (i + 0.5) * cw, 30, 9, "#6a6185", { weight: 700, align: "center" }));
      for (let i = 0; i < 6; i++) say(c, String(i + 1), 8, 33 + (i + 0.68) * ch, 8.5, "#6a6185", { weight: 700, align: "center" });
      const values = ["Jan", "42", "18", "760", "Feb", "37", "21", "690", "Mac", "51", "16", "880", "Apr", "46", "19", "810"];
      values.slice(0, step).forEach((v, i) => say(c, v, 21 + (i % 4) * cw, 33 + (Math.floor(i / 4) + 0.72) * ch, 10, INK, { weight: 600 }));
      for (let i = 0; i <= 4; i++) rule(c, 16 + i * cw, 20, 16 + i * cw, h, "#c3bad6", 0.8);
      for (let i = 0; i < 6; i++) rule(c, 0, 33 + i * ch, w, 33 + i * ch, "#c3bad6", 0.8);
      const on = Math.min(step, 15);
      c.strokeStyle = "#15734a";
      c.lineWidth = 2.4;
      c.strokeRect(16 + (on % 4) * cw, 33 + Math.floor(on / 4) * ch, cw, ch);
    },
  },
};

function sheetAt(c, x, y, w, h) {
  c.save();
  c.translate(x, y);
  sheet(c, w, h);
  c.restore();
}

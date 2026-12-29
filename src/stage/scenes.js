// The pinned part of the homepage. Scrolling plays it like a film: the page stays put and
// `t` counts the screens scrolled since it was pinned. The hole follows the same clock
// through data-path. Times here and in src/data/trip.js must agree.
import { pace } from "../data/pace.js";
import { sides, times } from "../data/trip.js";

const root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
const soft = (t) => (t + smooth(t)) / 2;
// 0 before a, 1 between b and c, 0 after d
const during = (t, a, b, c, d) => smooth(clamp((t - a) / (b - a))) * (1 - smooth(clamp((t - c) / (d - c))));

let trip = null;

function rest(el) {
  const box = el.getBoundingClientRect();
  return { el, box, pinned: true, x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

function show(el, amount) {
  el.style.opacity = amount;
  el.classList.toggle("on", amount > 0.5);
}

function measure() {
  measureBelt();
  measureChores();
  const el = document.querySelector(".trip");
  if (!el || root.matches(".flat, .calm")) {
    if (trip) reset();
    return;
  }
  if (trip?.el !== el) {
    const all = (q) => [...el.querySelectorAll(q)];
    trip = {
      el,
      pin: el.firstElementChild,
      lines: all(".line"),
      slides: all(".slide"),
      orbs: all(".orb"),
      stands: all(".stand"),
      duck: el.querySelector("[data-secret]"),
      note: el.querySelector(".secret-note"),
      words: [],
    };
    el.addEventListener("focusin", (e) => {
      const at = trip?.jumps.get(e.target.closest("article"));
      if (at !== undefined && e.target.matches(":focus-visible")) scrollTo(0, trip.top + at * trip.unit);
    });
  }
  const { pin, slides, orbs, stands } = trip;
  trip.unit = pin.clientHeight;
  trip.top = el.getBoundingClientRect().top + scrollY;
  const offset = pin.getBoundingClientRect().top;
  trip.shots = slides.map((s) => {
    const shot = s.querySelector(".shot");
    shot.style.transform = "";
    const spot = rest(shot);
    return { ...spot, y: spot.y - offset };
  });
  // The last orbiting project is swallowed too, so its words come first here.
  trip.words = [slides.at(-1), ...orbs].map((item) => {
    const words = [...item.querySelectorAll("h3, p")];
    for (const w of words) w.style.transform = "";
    return words.map((w) => {
      const word = rest(w);
      word.y -= offset;
      return word;
    });
  });
  trip.jumps = new Map([
    ...slides.map((s, i) => [s, times.slide + i * times.slideStep]),
    ...orbs.map((o, i) => [o, times.orb + i * times.orbStep + 0.7]),
    ...stands.map((s, i) => [s, times.stand + i * times.standStep]),
  ]);
  move();
}

function reset() {
  for (const el of trip.el.querySelectorAll("[style]")) el.removeAttribute("style");
  for (const el of trip.el.querySelectorAll("[data-lens]")) el.scene = undefined;
  trip = null;
}

// The logos in the hole, see forge.js. They only show while their section is pinned.
let belt = null;

function measureBelt() {
  const el = document.querySelector("[data-forge]");
  belt = el && !root.matches(".flat, .calm") ? { el, section: el.closest("section"), say: el.nextElementSibling } : null;
  if (el && !belt) for (const styled of document.querySelectorAll(".tech [style]")) styled.removeAttribute("style");
}

function moveBelt() {
  if (!belt?.el.isConnected) return (belt = null);
  const box = belt.section.getBoundingClientRect();
  const vh = belt.el.clientHeight;
  const t = -box.top / vh;
  const last = box.height / vh - 1;
  const open = smooth(clamp((t + 0.3) / 0.25)) * (1 - smooth(clamp((t - last - 0.02) / 0.25)));
  belt.el.scene = { open };
  belt.say.style.opacity = open;
}

// Manual work that the hole swallows, one line at a time.
let chores = null;

function measureChores() {
  const list = document.querySelector("[data-chores]");
  if (!list || root.matches(".flat, .calm")) {
    for (const copy of document.querySelectorAll("[data-chores] [aria-hidden]")) copy.remove();
    for (const el of document.querySelectorAll("[data-chores] .quiet")) el.classList.remove("quiet");
    for (const el of document.querySelectorAll(".chores [style*=opacity]")) el.style.opacity = el.style.scale = "";
    return (chores = null);
  }
  const pin = list.parentElement;
  const offset = pin.getBoundingClientRect().top;
  const eaten = chores?.list === list ? chores.eaten : 0;
  chores = { list, pin, section: pin.parentElement, say: list.previousElementSibling, eaten };
  chores.jobs = [...list.children].map((li) => {
    if (!li.querySelector("[aria-hidden]")) split(li);
    const letters = [...li.querySelectorAll("i")];
    for (const el of letters) el.style.transform = el.style.color = el.style.opacity = "";
    return {
      li,
      go: li.dataset.go,
      size: parseFloat(getComputedStyle(li).fontSize),
      letters: letters.map((el) => {
        const box = el.getBoundingClientRect();
        // A space in front counts as half a letter on the ring.
        const gap = el.previousElementSibling || el.parentElement === el.closest("[aria-hidden]").firstElementChild ? 0 : 1;
        return { el, gap, w: box.width, x: box.left + box.width / 2, y: box.top + box.height / 2 - offset };
      }),
    };
  });
}

// The whole sentence stays in the page for screen readers. The letters are a copy.
function split(li) {
  const text = li.querySelector("span");
  const copy = document.createElement("span");
  copy.ariaHidden = "true";
  for (const part of text.textContent.split(" ")) {
    const word = document.createElement("span");
    word.className = "word";
    for (const letter of part) word.append(Object.assign(document.createElement("i"), { textContent: letter }));
    copy.append(word, " ");
  }
  text.classList.add("quiet");
  li.append(copy);
}

// How each line leaves. Every rule gets one letter and the hole, in pixels, and answers where the
// letter is now: [x, y, turn, stretch along, stretch across, heat, opacity].
const ways = {
  // Falls straight down to the horizon. The nearest end feels it first and is drawn out.
  sink(letter, job, u) {
    const { dx, dy, far } = letter;
    const p = clamp(u * 1.5 - 0.5 * ((far - job.near) / (job.far - job.near || 1)) - 0.12 * letter.luck);
    const deep = Math.pow(p, 2.1);
    const r = far + (hole.px * 0.97 - far) * deep;
    // Turned so that its feet point at the hole, without going the long way round.
    const down = Math.atan2(-dy, -dx) - Math.PI / 2;
    const tip = Math.atan2(Math.sin(down), Math.cos(down));
    const lean = Math.abs(tip) < 1 ? tip : 0;
    const k = r / far;
    const up = Math.abs(dy) > Math.abs(dx);
    const long = 1 + 2.6 * Math.pow(p, 1.6);
    const thin = 1 - 0.6 * deep;
    return [dx * k, dy * k, lean * smooth(p), up ? thin : long, up ? long : thin, smooth(clamp((p - 0.35) / 0.5)), 1 - smooth(clamp((p - 0.8) / 0.2))];
  },
  // Seen from far, nothing ever crosses the horizon. It gets slower and redder, and fades there.
  freeze(letter, job, u) {
    const { dx, dy, far } = letter;
    const p = clamp(u * 1.45 - 0.45 * ((far - job.near) / (job.far - job.near || 1)));
    const near = 1 - Math.exp(-4.2 * Math.pow(p, 1.5));
    const k = (far + (hole.px * 1.06 - far) * near) / far;
    const along = Math.abs(dy) > Math.abs(dx);
    const thin = 1 - 0.72 * near;
    const long = 1 + 0.35 * near;
    const red = smooth(clamp(near * 1.3 - 0.2));
    return [dx * k, dy * k, 0, along ? long : thin, along ? thin : long, red, 1 - smooth(clamp((u - 0.74) / 0.26)), "255 74 38"];
  },
  // Rushes away to where the hole is, turning a little. The middle goes first.
  far(letter, job, u) {
    const { dx, dy } = letter;
    const p = clamp(u * 1.35 - 0.35 * Math.abs(letter.place * 2 - 1));
    const k = 1 - soft(Math.pow(p, 1.25));
    const turn = 2.6 * Math.pow(p, 2.2);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    return [(dx * c - dy * s) * k, (dx * s + dy * c) * k, turn, k, k, smooth(clamp((p - 0.45) / 0.45)), 1 - smooth(clamp((p - 0.88) / 0.12))];
  },
  // Lies on a circle around the hole, walks along it, and the circle closes.
  ring(letter, job, u, shown) {
    const p = clamp(u * 1.25 - 0.25 * (1 - letter.place));
    const wide = Math.min(innerWidth * 0.42, chores.pin.clientHeight * 0.37);
    const r = wide * (1.25 - 0.25 * shown) * (1 - Math.pow(p, 2)) + hole.px * Math.pow(p, 2);
    const angle = -Math.PI / 2 + (letter.arc / wide) + (shown - 1) * 0.9 + u * 0.5 + 5 * Math.pow(p, 2.2);
    const size = Math.max(0.12, 1 - 0.8 * Math.pow(p, 1.6));
    return [Math.cos(angle) * r, Math.sin(angle) * r, angle + Math.PI / 2, size * (1 + p), size, smooth(clamp((p - 0.3) / 0.5)), 1 - smooth(clamp((p - 0.86) / 0.14))];
  },
  // One behind the other, faster and faster around the hole.
  chase(letter, job, u) {
    const { dx, dy, far } = letter;
    const p = clamp(u * 1.6 - 0.6 * (1 - letter.place));
    const r = far + (hole.px * 0.95 - far) * Math.pow(p, 1.5);
    const start = Math.atan2(dy, dx);
    const spin = -7.5 * Math.pow(p, 1.9);
    return [Math.cos(start + spin) * r, Math.sin(start + spin) * r, (start - Math.PI / 2) * smooth(clamp(p * 3)) + spin, 1 + 1.3 * p, 1 - 0.45 * p, smooth(clamp((p - 0.2) / 0.45)), smooth(clamp((r / hole.px - 0.98) / 0.3))];
  },
};

function moveChores() {
  if (!chores) return;
  if (!chores.list.isConnected) return (chores = null);
  const { section, pin, jobs, say } = chores;
  const vh = pin.clientHeight;
  const t = -section.getBoundingClientRect().top / vh;
  if (t < -1.2 || t > section.offsetHeight / vh + 0.2) return (chores.pull = null);
  // The question comes first, alone. The camera flies through it.
  const past = smooth(clamp((t - 0.12) / 0.42));
  say.style.opacity = smooth(clamp((t + 0.5) / 0.4)) * (1 - smooth(clamp(past * 1.5)));
  say.style.scale = 1 + past * 0.9;
  const hx = hole.x * innerWidth;
  const hy = hole.y * vh;
  hole.px = hole.r * Math.min(innerWidth, vh);
  let eaten = 0;
  chores.pull = null;
  jobs.forEach((job, i) => {
    const from = pace.first + i * pace.step;
    const u = clamp((t - from - pace.go) / pace.last);
    const shown = smooth(clamp((t - from + 0.1) / 0.24));
    if (u > 0.85) eaten++;
    const on = shown > 0 && u < 1;
    job.li.style.opacity = on ? shown : 0;
    if (!on) return;
    const { letters } = job;
    const total = letters.reduce((sum, l) => sum + l.w + l.gap * job.size * 0.3, 0);
    let along = -total / 2;
    job.near = Infinity;
    job.far = 0;
    letters.forEach((l, j) => {
      l.dx = l.x - hx;
      l.dy = l.y - hy;
      l.far = Math.max(1, Math.hypot(l.dx, l.dy));
      l.place = j / (letters.length - 1);
      l.luck = (j * 0.618) % 1;
      along += l.gap * job.size * 0.3;
      l.arc = along + l.w / 2;
      along += l.w;
      job.near = Math.min(job.near, l.far);
      job.far = Math.max(job.far, l.far);
    });
    if (u > 0 && u < 0.95) chores.pull = { u, side: job.go === "chase" || job.go === "ring" ? Math.cos(u * u * 7) : clamp((hx - innerWidth / 2) / innerWidth, -1, 1) };
    const way = ways[job.go];
    for (const letter of letters) {
      const style = letter.el.style;
      if (u === 0 && job.go !== "ring") {
        style.transform = style.color = style.opacity = "";
        continue;
      }
      const [x, y, turn, long, thin, heat, seen, hot = "255 180 70"] = way(letter, job, u, shown);
      style.transform = `translate(${hx + x - letter.x}px, ${hy + y - letter.y}px) rotate(${turn}rad) scale(${long}, ${thin})`;
      style.color = heat ? `color-mix(in srgb, rgb(${hot}) ${Math.round(heat * 100)}%, var(--light))` : "";
      style.opacity = seen;
    }
  });
  chores.eaten = eaten;
}

let hole = { x: 0.5, y: 0.2, r: 0.1 };
function move(now) {
  if (now) hole = now;
  moveBelt();
  moveChores();
  if (!trip) return;
  if (!trip.el.isConnected) return (trip = null);
  const { lines, slides, shots, orbs, stands, duck, note } = trip;
  const t = (scrollY - trip.top) / trip.unit;
  trip.t = t;

  show(lines[0], during(t, -0.35, 0, 0.45, 0.75));
  lines[0].style.scale = 1 + Math.max(0, t) * 0.3;
  const deep = during(t, 0.7, 0.95, 1.4, 1.7);
  show(lines[1], deep);
  lines[1].style.scale = 0.8 + clamp((t - 0.7) / 1) * 0.25;

  // The secret tumbles past on its way through: out of the light at the far end, around the wall
  // and past us. The canvas draws it, see paintDuck() in stage.js. The button only follows.
  const far = clamp((t - 0.55) / 1.05);
  const near = Math.pow(far, 1.9);
  const angle = 3.9 - far * 4.5;
  const x = innerWidth / 2 + Math.cos(angle) * near * innerWidth * 0.58;
  const y = trip.unit / 2 + Math.sin(angle) * near * trip.unit * 0.6;
  const size = Math.min(innerWidth, trip.unit) * (0.08 + near * 0.72);
  const seen = during(far, 0.08, 0.25, 0.96, 1);
  duck.scene = { x, y, size, far, show: seen, pull: 1 + near * 0.12, awake: trip.el.classList.contains("found") || duck.matches(":hover") };
  show(note, during(t, 0.4, 0.6, 1.5, 1.75));
  duck.style.pointerEvents = seen > 0.4 ? "auto" : "none";
  duck.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${Math.max(48, size * 0.8) / 100})`;

  // Slingshot. The project in front whips around the hole. Right behind it, the hole bends its
  // light into a ring, and out of that ring swings the next project. On the way it is a drop:
  // the screen rounds off as it leaves, still readable, and opens up again when it arrives.
  const k = (t - times.slide) / times.slideStep;
  const step = Math.floor(k);
  const go = clamp((k - step - 0.12) / 0.76) * 2;
  // Slows down at the ring, halfway.
  const at = Math.min(slides.length - 1, step + (soft(clamp(go)) + soft(clamp(go - 1))) / 2);
  trip.swing = Math.floor(at + 0.5);
  const vw = innerWidth;
  const vh = trip.unit;
  slides.forEach((s, i) => {
    const u = at - i;
    const on = u >= -0.5 && u < 0.5 && t < times.orb;
    const { el, x, y } = shots[i];
    const angle = u * Math.PI * 2;
    const front = (1 + Math.cos(angle)) / 2; // 0 behind the hole, 1 closest to us
    // Out on one side and to rest on the other, so the picture never leaves the screen.
    const side = Math.abs(Math.sin(angle)) * sides[i];
    const depth = Math.pow(front, 1.5);
    const size = 0.42 + 0.58 * depth;
    const turn = side * 0.55 || 0;
    // Photos can become a full drop. Screens full of text only round off, or nobody can tell what they are.
    const ball = (1 - smooth(clamp((front - 0.62) / 0.35))) * (s.dataset.round ?? 0.5);
    // The whole drop stays on screen, and below the hole on a narrow one.
    const room = el.offsetHeight * size * 0.66;
    const wish = hole.x * vw * (1 - depth) + x * depth + side * (vw > vh ? Math.min(vw * 0.34, vh * 0.62) : vw * 0.27);
    const px = wish + (clamp(wish, room, vw - room) - wish) * ball;
    const py = hole.y * vh * (1 - depth) + y * depth + (vw > vh ? 0 : side * side * vh * 0.1);
    el.style.transform = `translate(${px - x}px, ${py - y}px) rotate(${turn}rad) scale(${size})`;
    s.classList.toggle("on", on && front > 0.8);
    s.style.opacity = on ? 1 : 0;
    s.querySelector(".label").style.opacity = smooth(clamp((front - 0.965) / 0.03));
    scene(s, on ? 1 : 0, turn, size, [ball, 0.2 - 0.9 * Math.cos(angle)]);
  });

  // Out of the hole, then back in. The stage moves them, see fall() and dragWords().
  orbs.forEach((orb, i) => {
    const from = times.orb + i * times.orbStep;
    const on = t >= from && t < from + times.orbStep ? 1 : 0;
    show(orb, on);
    scene(orb, on);
  });

  // The world turns under the projects.
  const shown = smooth(clamp((t - times.stand + 0.75) / 0.2));
  const turning = 1.9 * (1 - smooth(clamp((t - times.stand + 0.75) / 0.75)));
  const flips = clamp((t - times.stand - 0.3) / (times.standStep - 0.3), 0, stands.length - 1);
  stands.forEach((s, i) => {
    const turn = turning + (i - smooth(flips)) * Math.PI;
    s.style.transform = `rotate(${turn}rad)`;
    // Nothing hangs upside down below the page.
    const up = shown * smooth(clamp(Math.cos(turn) * 2 + 1));
    show(s, up);
    scene(s, up, turn);
  });
}

function scene(item, amount, turn = 0, size = 1, ball) {
  const shot = item.querySelector("[data-lens]");
  shot.scene = { show: amount, turn, size, ball };
}

export const scenes = {
  measure,
  move,
  // Words the hole carries around by itself, even when nobody is holding it.
  words: () => {
    if (!trip) return [];
    return trip.words[Math.max(-1, Math.floor((trip.t - times.orb) / times.orbStep)) + 1] ?? [];
  },
  // The job that is being pulled in right now.
  pull: () => (chores?.list.isConnected && chores.pull) || null,
  // How many jobs are gone.
  eaten: () => chores?.eaten ?? 0,
  // Which project is orbiting now. Changes at the moment of the ring.
  swing: () => (trip && trip.t > times.slide - 0.5 && trip.t < times.orb ? trip.swing : null),
  owns: (el) => Boolean(trip && el.closest(".orb, .slide:last-child")),
};

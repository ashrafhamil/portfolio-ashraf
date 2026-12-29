// The pinned part of the homepage. Scrolling plays it like a film: the page stays put and
// `t` counts the screens scrolled since it was pinned. The hole follows the same clock
// through data-path. Times here and in src/data/trip.js must agree.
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

// Logos the hole on the homepage plays with. Each one is thrown out of the hole, circles it,
// then falls back in and gets stretched on the way. All follow one spiral, evenly spaced, so they
// never cover each other and one always goes in while another comes out.
const LAP = 24; // seconds from out to in
let belt = null;
let spin = 0;
let before = 0;

function measureBelt() {
  const el = document.querySelector(".orbit");
  const items = el ? [...el.children] : [];
  if (!el || root.matches(".flat, .calm")) {
    for (const styled of document.querySelectorAll(".tech [style]")) styled.removeAttribute("style");
    belt = null;
    return;
  }
  const shown = items.filter((li) => li.offsetWidth);
  belt = {
    el,
    section: el.closest("section"),
    say: el.nextElementSibling,
    items: shown.map((li, i) => ({
      li,
      body: li.firstElementChild,
      label: li.querySelector("b"),
      half: li.offsetWidth / 2,
      late: i / shown.length,
    })),
  };
}

function moveBelt() {
  const now = performance.now();
  // Stands still while the hole is eating the page, so main.js can drag the logos.
  if (!root.classList.contains("blast")) spin += Math.min(50, now - before) / 1000;
  before = now;
  if (!belt?.el.isConnected) return (belt = null);
  const box = belt.section.getBoundingClientRect();
  const vw = innerWidth;
  const vh = belt.el.clientHeight;
  if (box.top > vh || box.bottom < 0) return;
  // All of them come out on the way in, and fall back in on the way out.
  const t = -box.top / vh;
  const last = box.height / vh - 1;
  const open = smooth(clamp((t + 0.45) / 0.5)) * (1 - smooth(clamp((t - last + 0.12) / 0.42)));
  belt.say.style.opacity = 1 - smooth(clamp((t - last - 0.02) / 0.25));
  const wide = vw > vh;
  const rim = hole.r * Math.min(vw, vh);
  const top = belt.el.getBoundingClientRect().top;
  const roll = (hole.turn ?? 0) + Math.PI;
  const rx = wide ? Math.min(vw * 0.42, vh * 0.86) : vw * 0.4;
  const ry = wide ? vh * 0.33 : vh * 0.29;
  for (const { li, body, label, half, late } of belt.items) {
    const life = (spin / LAP + late) % 1;
    const out = 1 - Math.pow(1 - clamp(life / 0.1), 2.5);
    const u = clamp((life - 0.08) / 0.92);
    const fall = clamp((u - 0.72) / 0.28);
    const far = out * Math.pow(1 - u, 0.55) * open;
    const angle = spin * 0.04 - (1 - out) * 1.1 + Math.PI * 2 * (0.95 * u + 0.8 * Math.pow(u, 2.5)) + (1 - open) * 3;
    const front = (1 + Math.sin(angle)) / 2; // 0 behind the hole, 1 closest to us
    const ex = Math.cos(angle) * rx * far;
    const ey = Math.sin(angle) * ry * far;
    const room = Math.max(0, vw / 2 - half - 6);
    const x = clamp(ex * Math.cos(roll) - ey * Math.sin(roll), -room, room);
    const y = ex * Math.sin(roll) + ey * Math.cos(roll);
    const near = Math.hypot(x, y) / rim;
    // Tides: longer towards the hole, thinner across. Only on the way in and right after coming out.
    const tide = (fall > 0 ? 1 : 1 - out) * (1 - smooth(clamp((near - 0.85) / 1.1)));
    const long = 1 + tide * 1.6;
    const size = (0.62 + 0.45 * front) * (0.25 + 0.75 * smooth(clamp((near - 0.35) / 1.5)));
    const to = Math.atan2(y, x);
    // Gone once it is inside, and hidden while it passes behind the hole.
    const alive = smooth(clamp((near - 0.3) / 0.45));
    const clear = front > 0.5 ? 1 : smooth(clamp((near - 1.15) / 0.5));
    li.style.translate = `calc(${hole.x * vw + x}px - 50%) calc(${hole.y * innerHeight - top + y}px - 50%)`;
    li.style.opacity = clamp(open * 2) * alive * clear * (0.5 + 0.5 * front);
    body.style.transform = `rotate(${to}rad) scale(${size * long}, ${size / Math.sqrt(long)}) rotate(${-to}rad)`;
    label.style.opacity = clamp(out * 5 - 4) * (1 - clamp(tide * 3));
  }
}

let hole = { x: 0.5, y: 0.2, r: 0.1 };
function move(now) {
  if (now) hole = now;
  moveBelt();
  if (!trip) return;
  if (!trip.el.isConnected) return (trip = null);
  const { lines, slides, shots, orbs, stands, duck, note } = trip;
  const t = (scrollY - trip.top) / trip.unit;
  trip.t = t;

  show(lines[0], during(t, -0.55, -0.15, 0.35, 0.85));
  lines[0].style.scale = 1 + Math.max(0, t) * 0.3;
  const deep = during(t, 1.2, 1.5, 2.1, 2.4);
  show(lines[1], deep);
  lines[1].style.scale = 0.8 + clamp((t - 1.2) / 1.2) * 0.25;

  // The secret tumbles past on its way through.
  const far = clamp((t - 1.25) / 1.05);
  const near = Math.pow(far, 1.6);
  duck.style.opacity = during(far, 0.15, 0.35, 0.85, 1);
  show(note, during(t, 1, 1.2, 2.2, 2.45));
  duck.style.pointerEvents = far > 0.2 && far < 0.95 ? "auto" : "none";
  duck.style.transform = `translate(-50%, -50%) translate(${near * 40}vw, ${-near * 34}svh) rotate(${far * 300}deg) scale(${0.25 + near * 1.1})`;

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
  // Which project is orbiting now. Changes at the moment of the ring.
  swing: () => (trip && trip.t > times.slide - 0.5 && trip.t < times.orb ? trip.swing : null),
  owns: (el) => Boolean(trip && el.closest(".orb, .slide:last-child")),
};

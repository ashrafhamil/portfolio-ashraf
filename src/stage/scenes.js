// The pinned part of the homepage. Scrolling plays it like a film: the page stays put and
// `t` counts the screens scrolled since it was pinned. The hole follows the same clock
// through data-path. Times here and in src/data/trip.js must agree.
import { times } from "../data/trip.js";

const root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (t) => t * t * (3 - 2 * t);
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
      track: el.querySelector(".track"),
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
  trip.track.style.transform = `translate3d(${(1 - slides.length) * 100}vw, 0, 0)`;
  // The last sideways project is swallowed too, so its words come first here.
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

function move() {
  if (!trip) return;
  if (!trip.el.isConnected) return (trip = null);
  const { lines, track, slides, orbs, stands, duck, note } = trip;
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

  // Sideways. Each project gets a moment at the middle.
  const k = (t - times.slide) / times.slideStep;
  const step = Math.floor(k);
  const at = clamp(step + smooth(k - step) * 0.65 + (k - step) * 0.35, -1.1, slides.length - 1);
  const along = t > times.slide - times.slideStep * 1.1 && t < times.orb;
  track.style.transform = `translate3d(${-at * 100}vw, 0, 0)`;
  show(track, along ? 1 - clamp((t - times.orb + 0.15) / 0.15) : 0);
  for (const s of slides) scene(s, along ? 1 : 0);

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

function scene(item, amount, turn = 0) {
  const shot = item.querySelector("[data-lens]");
  shot.scene = { show: amount, turn };
}

export const scenes = {
  measure,
  move,
  // Words the hole carries around by itself, even when nobody is holding it.
  words: () => {
    if (!trip) return [];
    return trip.words[Math.max(-1, Math.floor((trip.t - times.orb) / times.orbStep)) + 1] ?? [];
  },
  owns: (el) => Boolean(trip && el.closest(".orb, .slide:last-child")),
};

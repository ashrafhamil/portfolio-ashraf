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

// Manual work that the hole swallows, one job at a time. Each one leaves letter by letter:
// the picture goes first and the word follows it down like a thread.
let chores = null;

function measureChores() {
  const list = document.querySelector("[data-chores]");
  if (!list || root.matches(".flat, .calm")) {
    for (const copy of document.querySelectorAll("[data-chores] [aria-hidden]")) copy.remove();
    for (const el of document.querySelectorAll("[data-chores] .quiet")) el.classList.remove("quiet");
    list?.previousElementSibling.removeAttribute("style");
    return (chores = null);
  }
  const pin = list.parentElement;
  const offset = pin.getBoundingClientRect().top;
  const eaten = chores?.list === list ? chores.eaten : 0;
  chores = { list, pin, section: pin.parentElement, say: list.previousElementSibling, eaten };
  chores.jobs = [...list.children].map((li) => {
    if (!li.querySelector("[aria-hidden]")) split(li);
    // The picture goes first, then the end of the word that is closest to the hole.
    const word = [...li.querySelectorAll("i")];
    const first = li.getBoundingClientRect();
    if (first.left + first.width / 2 < hole.x * innerWidth) word.reverse();
    // The icon holds the place of the paper, which is drawn by papers.js.
    const icon = li.querySelector("svg");
    const letters = [icon, ...word];
    for (const el of letters) el.style.transform = el.style.color = el.style.opacity = "";
    return {
      li,
      at: null,
      paper: { name: li.dataset.paper, w: +li.style.getPropertyValue("--w"), h: +li.style.getPropertyValue("--h"), wide: icon.getBoundingClientRect().width },
      letters: letters.map((el) => {
        const box = el.getBoundingClientRect();
        return { el, x: box.left + box.width / 2, y: box.top + box.height / 2 - offset };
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

function moveChores() {
  if (!chores) return;
  if (!chores.list.isConnected) return (chores = null);
  const { section, pin, jobs, say } = chores;
  const vh = pin.clientHeight;
  const t = -section.getBoundingClientRect().top / vh;
  if (t < -1.2 || t > section.offsetHeight / vh + 0.2) return (chores.list.scene = undefined);
  const top = pin.getBoundingClientRect().top;
  const end = pace.first + pace.step * (jobs.length - 1) + pace.last;
  say.style.opacity = smooth(clamp((t + 0.5) / 0.4)) * (1 - smooth(clamp((t - end + 0.15) / 0.3)));
  const hx = hole.x * innerWidth;
  const hy = hole.y * vh;
  const rim = hole.r * Math.min(innerWidth, vh);
  let eaten = 0;
  chores.pull = null;
  jobs.forEach((job, i) => {
    const shown = smooth(clamp((t + 0.55 - i * 0.03) / 0.3));
    job.li.style.opacity = shown;
    const u = clamp((t - pace.first - i * pace.step) / pace.last);
    if (u > 0.85) eaten++;
    const { letters, paper } = job;
    const lead = letters[0];
    Object.assign(paper, { x: lead.x, y: lead.y + top, size: paper.wide / paper.w, go: u, show: shown });
    // The one that is deepest in, for the sound: how far it is, and on which side of the hole.
    if (u > 0 && u < 0.95 && !(chores.pull?.u > u)) {
      const angle = Math.atan2(lead.y - hy, lead.x - hx) + Math.pow(clamp(u * 1.55), 1.8) * 4.4;
      chores.pull = { u, side: Math.cos(angle) };
    }
    if (u === job.at) return;
    job.at = u;
    const flip = lead.x < hx;
    letters.forEach((letter, j) => {
      if (!j) return;
      const wait = Math.min(1, 0.4 + j * 0.03);
      const p = clamp(u * 1.55 - wait * 0.55);
      const style = letter.el.style;
      if (p === 0) return (style.transform = style.color = style.opacity = "");
      // Everyone slides into the path of the first letter.
      const join = smooth(clamp(p * 1.7)) * 0.85;
      const dx = letter.x + (lead.x - letter.x) * join - hx;
      const dy = letter.y + (lead.y - letter.y) * join - hy;
      const from = Math.hypot(dx, dy);
      const far = from + (rim * 0.9 - from) * Math.pow(p, 1.7);
      const spin = Math.pow(p, 1.8) * 4.4;
      const start = Math.atan2(dy, dx);
      const angle = start + spin;
      // The letters turn into the direction they travel, so the sentence stays a thread.
      const along = start + 1.9 + (flip ? 0 : Math.PI);
      const turn = along - Math.PI * 2 * Math.round(along / (Math.PI * 2)) + spin;
      const lean = Math.pow(p, 1.3);
      const stretch = 1 + lean * 1.6;
      const thin = 1 - lean * 0.45;
      style.transform = `translate(${hx + Math.cos(angle) * far - letter.x}px, ${hy + Math.sin(angle) * far - letter.y}px) rotate(${turn * smooth(clamp(p * 2.2))}rad) scale(${stretch}, ${thin})`;
      const heat = smooth(clamp((p - 0.25) / 0.45));
      style.color = `rgb(${Math.round(246 + 9 * heat)} ${Math.round(242 - 62 * heat)} ${Math.round(255 - 185 * heat)})`;
      style.opacity = smooth(clamp((far / rim - 0.98) / 0.35));
    });
  });
  chores.eaten = eaten;
  chores.list.scene = { papers: t < end ? jobs.map((job) => job.paper) : [] };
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
  // The job that is being pulled in right now.
  pull: () => (chores?.list.isConnected && chores.pull) || null,
  // How many jobs are gone.
  eaten: () => chores?.eaten ?? 0,
  // Which project is orbiting now. Changes at the moment of the ring.
  swing: () => (trip && trip.t > times.slide - 0.5 && trip.t < times.orb ? trip.swing : null),
  owns: (el) => Boolean(trip && el.closest(".orb, .slide:last-child")),
};

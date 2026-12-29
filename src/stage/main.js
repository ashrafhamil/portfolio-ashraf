import { createStage } from "./stage.js";
import { createSound } from "./sound.js";
import { scenes } from "./scenes.js";

const root = document.documentElement;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let still = reduced.matches;
const canvas = document.querySelector("#stage");
const CONTROLS = "a, button, input, select, textarea, label";

let stage = null;
let ready = false;
let sound = null;
let playing = false;
let hovered = null;
let tickAt = 0;

const store = {
  get: (key = "bunyi") => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set: (v, key = "bunyi") => {
    try {
      localStorage.setItem(key, v);
    } catch {}
  },
};

// Music that plays in this tab goes on after a full page load, also when a hold started it.
const tab = {
  get playing() {
    try {
      return sessionStorage.getItem("bunyi") === "on";
    } catch {
      return false;
    }
  },
  set playing(on) {
    try {
      sessionStorage.setItem("bunyi", on ? "on" : "off");
    } catch {}
  },
};

function setSound(on, remember = true) {
  playing = tab.playing = on;
  if (remember) store.set(on ? "on" : "off");
  if (on) {
    sound ??= createSound();
    sound.start();
  } else sound?.stop();
  paintToggle();
}

function paintToggle() {
  for (const button of document.querySelectorAll("[data-sound]")) button.setAttribute("aria-pressed", String(playing));
}

function setStill(value) {
  still = value;
  root.classList.toggle("calm", still);
  stage?.setStill(still);
  stage?.measure();
  paintMotion();
}

function paintMotion() {
  const button = document.querySelector("[data-motion]");
  if (button) button.textContent = still ? "Sambung gerakan" : "Hentikan gerakan";
}

async function boot() {
  try {
    await document.fonts.load('760 40px "Ashraf Display"');
  } catch {}
  ready = true;
  // High contrast mode repaints the words itself, so it gets the plain page.
  const plain = matchMedia("(forced-colors: active)").matches;
  try {
    stage = plain ? null : createStage(canvas, {
    duckSrc: canvas.dataset.duck,
    still,
    onLost: () => {
      stage = null;
      root.classList.remove("live");
      root.classList.add("flat");
      scenes.measure();
    },
    onEvent: react,
  });
  } catch (error) {
    console.warn(error);
    stage = null;
  }
  root.classList.remove("live", "flat");
  root.classList.add(stage ? "live" : "flat");
  if (stage) stage.measure();
  else scenes.measure();
}
canvas.addEventListener("webglcontextrestored", boot);

let inside = false;
let sunk = false;
let swing = null;
let chime = 0;
let eaten = 0;
function react(event, value, pulled) {
  if (event === "measure") return scenes.measure();
  if (event === "move") return scenes.move(value);
  if (event === "forge") return sound?.tick(chime++);
  if (event === "frame") {
    sound?.near(value.r);
    if (value.inside > 0.5 !== inside) {
      inside = !inside;
      inside ? sound?.enter() : sound?.leave();
    }
    if (value.sink > 0.5 !== sunk) {
      sunk = !sunk;
      sound?.pass();
    }
    const now = scenes.swing();
    if (now !== swing) {
      if (now !== null && swing !== null) {
        stage?.ping(0.8);
        sound?.pass();
      }
      swing = now;
    }
    sound?.suck(scenes.pull());
    const gone = scenes.eaten();
    if (gone > eaten) {
      stage?.ping(0.7);
      sound?.swallow(gone);
    }
    eaten = gone;
    dragWords(pulled);
    root.classList.toggle("blast", words.length > 0 || value.warp > 0.3);
  } else if (event === "collapse") {
    sound?.collapse(value);
  } else {
    sound?.boom(value, event === "explode");
    if (event === "explode") navigator.vibrate?.([120, 40, 60]);
  }
}

// The canvas swallows its own words. These are the ordinary ones on top, moved by the same rule.
let words = [];
function gatherWords() {
  dropWords();
  const all = [...document.querySelectorAll(".ui-home, .ui-end > *, main :is(p, h2, h3, li, dl, form, .job, .face, .links > *)")];
  words = all
    .filter((el) => !scenes.owns(el) && !el.querySelector("[data-lens]") && !el.closest("[data-lens]") && !all.some((o) => o !== el && o.contains(el)))
    .map((el) => {
      const box = el.getBoundingClientRect();
      const [ox, oy] = getComputedStyle(el).transformOrigin.split(" ").map(parseFloat);
      return { el, box, x: box.left + ox, y: box.top + oy, scroll: scrollY };
    })
    .filter(({ box }) => box.width && box.bottom > 0 && box.top < innerHeight);
}

function dropWords() {
  for (const { el } of words) el.style.transform = "";
  words = [];
}

function dragWords({ x, y, unit, area, swirl }) {
  if (words.length && area === 0 && !press) dropWords();
  for (const word of [...words, ...scenes.words()]) {
    const wx = word.x;
    const wy = word.y + (word.pinned ? 0 : word.scroll - scrollY);
    const dx = wx - x;
    const dy = wy - y;
    const far = Math.max(1, Math.hypot(dx, dy));
    const now = Math.sqrt(Math.max(0, far * far - area * unit * unit));
    const turn = swirl / (0.6 + now / unit);
    const c = (Math.cos(turn) * now) / far;
    const s = (Math.sin(turn) * now) / far;
    const size = Math.min(1.15, Math.pow(now / far, 0.8));
    word.el.style.transform = `translate(${x + dx * c - dy * s - wx}px, ${y + dx * s + dy * c - wy}px) rotate(${turn}rad) scale(${size})`;
  }
}

// Hold the hole and it eats the page. Let go and it blows up.
let press = null;
function release() {
  if (!press) return;
  clearTimeout(press.timer);
  if (press.held) stage?.grip(false);
  press = null;
}

addEventListener("pointerdown", (e) => {
  if (press || still || !e.isPrimary || !stage || e.button > 0 || e.target.closest(CONTROLS)) return;
  if (stage.overDuck(e.clientX, e.clientY)) {
    if (stage.feedDuck()) sound?.quack(true);
    return;
  }
  const { x, y, r } = stage.hole;
  const least = Math.min(innerWidth, innerHeight);
  if (r > 0.4 || Math.hypot(e.clientX - x * innerWidth, e.clientY - y * innerHeight) > r * least * 2.4) return;
  press = { x: e.clientX, y: e.clientY, held: false };
  press.timer = setTimeout(
    () => {
      if (!press) return;
      press.held = true;
      if (!playing && store.get() === null) setSound(true, false);
      if (!stage?.grip(true)) return;
      gatherWords();
      sound?.pull();
      navigator.vibrate?.([10, 260, 12, 200, 14, 150, 16, 110, 18, 80, 20, 60, 22, 45, 24, 35, 26, 30, 28, 25, 30]);
    },
    e.pointerType === "mouse" ? 0 : 140
  );
});
// A long hold must not turn into a scroll, a menu or a text selection.
addEventListener("contextmenu", (e) => press && e.preventDefault());
const keepStill = (e) => press?.held && e.cancelable && e.preventDefault();
addEventListener("pointerup", release);
addEventListener("pointercancel", release);
addEventListener("blur", release);
addEventListener("pointermove", (e) => {
  if (press && !press.held && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) release();
  if (e.pointerType !== "mouse" || !stage) return;
  stage.point(e.clientX, e.clientY);
  root.classList.toggle(
    "on-duck",
    !e.target.closest?.(CONTROLS) && stage.overDuck(e.clientX, e.clientY)
  );
});

addEventListener("pointerover", (e) => {
  const link = e.target.closest?.("a, button");
  if (!link || link === hovered || e.pointerType !== "mouse") return (hovered = link);
  hovered = link;
  if (performance.now() - tickAt > 60) sound?.tick(Math.floor(performance.now() / 90));
  tickAt = performance.now();
});

document.addEventListener("click", (e) => {
  if (e.target.closest("[data-sound]")) {
    setSound(!(playing && sound?.running));
    if (playing) stage?.ping(0.6);
  }
  const duck = e.target.closest("[data-secret]");
  if (duck) {
    sound?.quack(false);
    stage?.ping(0.8);
    duck.closest(".trip").classList.add("found");
  }
  if (e.target.closest("[data-motion]")) {
    setStill(!still);
    store.set(still ? "henti" : "jalan", "gerakan");
  }
});

let lastWidth = innerWidth;
let resizing = 0;
addEventListener("resize", () => {
  clearTimeout(resizing);
  // Phones resize while the address bar slides away. Only a new width needs a rebuild right now.
  resizing = setTimeout(() => stage?.resize(), innerWidth === lastWidth ? 250 : 60);
  lastWidth = innerWidth;
});
addEventListener("scroll", () => stage?.wake(), { passive: true });

const seen = new IntersectionObserver(
  (entries) => entries.forEach((e) => e.target.classList.toggle("seen", e.isIntersecting)),
  // Words appear once the hole has moved out of their way.
  { rootMargin: "0px 0px -55% 0px" }
);

document.addEventListener("astro:before-preparation", () => {
  sound?.pass();
  stage?.ping(0.5);
});

// Fetch the pictures of the trip once the visitor starts moving, so none arrives late.
addEventListener("scroll", function warm() {
  const more = () => stage?.warm() && setTimeout(more, 150);
  more();
  removeEventListener("scroll", warm);
}, { passive: true });

document.addEventListener("astro:after-swap", () => {
  root.classList.toggle("calm", still);
  root.classList.add("js", ...(ready ? [stage ? "live" : "flat"] : []));
});

document.addEventListener("astro:page-load", () => {
  words = [];
  document.querySelector(".hero")?.addEventListener("touchmove", keepStill, { passive: false });
  paintToggle();
  paintMotion();
  document.querySelectorAll("[data-reveal]").forEach((el) => seen.observe(el));
  if (!ready) return;
  root.classList.add(stage ? "live" : "flat");
  stage?.measure();
});
addEventListener("load", () => stage?.measure());

playing = store.get() === "on";
// The browser may refuse until the first click. Then unlock() starts it.
if (tab.playing) setSound(true, false);
const unlock = (e) => {
  if (playing && !sound?.running && !e.target.closest?.("[data-sound]")) setSound(true, false);
};
for (const type of ["touchend", "click", "keydown"]) addEventListener(type, unlock);
document.addEventListener("visibilitychange", () => {
  if (playing && sound) document.hidden ? sound.pause() : sound.start();
});
const motion = store.get("gerakan");
setStill(motion ? motion === "henti" : still);
reduced.addEventListener("change", () => setStill(reduced.matches));
boot();

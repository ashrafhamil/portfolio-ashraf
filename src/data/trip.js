// The homepage trip: when each scene plays, counted in screens scrolled since the page was pinned.
export const times = {
  slide: 3.1, // first project of the slingshot scene is in front
  slideStep: 1.4,
  orb: 6.55, // the hole starts to throw out projects
  orbStep: 1.45,
  stand: 10.25, // first project stands upright on the hole
  standStep: 1.35,
  end: 12.05,
};

// Which side of the hole each project of the slingshot scene comes out of: right, left, straight down.
export const sides = [1, -1, 0];

const { slide, slideStep, orb, orbStep, stand, standStep, end } = times;
const middle = { x: 0.5, y: 0.47, r: 0.13, tall: { y: 0.5, r: 0.15 } };
const planet = { x: 0.5, y: 1.1, r: 0.36, tilt: 0.1, glow: 0.85, lens: 0.3, tall: { y: 1.02, r: 0.5 } };
// Above the project in front, then lower and bigger while projects pass behind it.
const top = { x: 0.5, y: 0.17, r: 0.1, tall: { y: 0.21, r: 0.14 } };
const ring = { x: 0.5, y: 0.47, r: 0.18, tilt: 0.1, lens: 0.75, tall: { r: 0.19, lens: 0.5 } };

// Where the hole is at each moment. sink swallows the page (0 to 1), turn rotates the world,
// warp shows the tunnel, inside changes the sound.
export const path = [
  { p: -0.2, x: 0.5, y: 1.44, r: 0.62, tilt: 0.1, tall: { y: 1.12, r: 0.6 } },
  { p: 0.3, x: 0.5, y: 1.44, r: 0.62, tilt: 0.1, tall: { y: 1.12, r: 0.6 } },
  { p: 0.85, x: 0.5, y: 0.8, r: 1.1, tilt: 0.2, front: 0, warp: 0.25, tall: { y: 0.7, r: 1.4 } },
  { p: 1.25, x: 0.5, y: 0.5, r: 3, front: 0, warp: 1, inside: 1, tall: { r: 5 } },
  { p: 2.15, x: 0.5, y: 0.5, r: 3, front: 0, warp: 1, inside: 1, tall: { r: 5 } },
  { p: 2.5, x: 0.5, y: 0.45, r: 0.3, warp: 0.15 },
  { p: slide - 0.1, ...top },
  { p: slide + 0.1, ...top },
  { p: slide + slideStep * 0.5, ...ring, turn: 0.5 },
  { p: slide + slideStep * 0.95, ...top, turn: 1 },
  { p: slide + slideStep * 1.05, ...top, turn: 1 },
  { p: slide + slideStep * 1.5, ...ring, turn: 0.5 },
  { p: slide + slideStep * 1.95, ...top },
  { p: slide + slideStep * 2.1, ...top },
  { p: orb, ...middle, sink: 1 },
  { p: orb + 0.5, ...middle },
  { p: orb + 0.95, ...middle },
  { p: orb + orbStep, ...middle, sink: 1, turn: 0.5 },
  { p: orb + orbStep + 0.5, ...middle, turn: 0.5 },
  { p: orb + orbStep + 0.95, ...middle, turn: 0.5 },
  { p: orb + orbStep * 2, ...middle, sink: 1, turn: 1.9 },
  { p: stand - 0.5, ...planet, turn: 1.4 },
  { p: stand, ...planet },
  { p: stand + 0.3, ...planet },
  { p: stand + standStep, ...planet, turn: -Math.PI },
  { p: end, ...planet, turn: -Math.PI },
];

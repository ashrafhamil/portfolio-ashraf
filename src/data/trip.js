// The homepage trip: when each scene plays, counted in screens scrolled since the page was pinned.
export const times = {
  slide: 3.1, // first project of the sideways scene is centred
  slideStep: 0.85,
  orb: 5.5, // the hole starts to throw out projects
  orbStep: 1.45,
  stand: 9.2, // first project stands upright on the hole
  standStep: 1.35,
  end: 11,
};

const { orb, orbStep, stand, standStep, end } = times;
const middle = { x: 0.5, y: 0.47, r: 0.13, tall: { y: 0.5, r: 0.15 } };
const planet = { x: 0.5, y: 1.1, r: 0.36, tilt: 0.1, glow: 0.85, lens: 0.3, tall: { y: 1.02, r: 0.5 } };
const top = { x: 0.5, y: 0.16, r: 0.085, tall: { y: 0.2, r: 0.12 } };

// Where the hole is at each moment. sink swallows the page (0 to 1), turn rotates the world,
// warp shows the tunnel, inside changes the sound.
export const path = [
  { p: -0.2, x: 0.5, y: 1.44, r: 0.62, tilt: 0.1, tall: { y: 1.12, r: 0.6 } },
  { p: 0.3, x: 0.5, y: 1.44, r: 0.62, tilt: 0.1, tall: { y: 1.12, r: 0.6 } },
  { p: 0.85, x: 0.5, y: 0.8, r: 1.1, tilt: 0.2, front: 0, warp: 0.25, tall: { y: 0.7, r: 1.4 } },
  { p: 1.25, x: 0.5, y: 0.5, r: 3, front: 0, warp: 1, inside: 1, tall: { r: 5 } },
  { p: 2.15, x: 0.5, y: 0.5, r: 3, front: 0, warp: 1, inside: 1, tall: { r: 5 } },
  { p: 2.5, x: 0.5, y: 0.34, r: 0.5, front: 0, warp: 0.2 },
  { p: 2.85, ...top },
  { p: 4.85, ...top, turn: 0.6 },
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

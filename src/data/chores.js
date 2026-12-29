import { pace } from "./pace.js";

// The camera travels all the way around the hole: from the front over the top, down behind it, and
// back underneath. One full round is 2 PI, and nobody sees the jump back inside the wormhole.
const BEHIND = Math.PI - 0.2;
const BELOW = Math.PI * 2 - 0.34;

// Manual work the hole swallows on the homepage: one line on the screen at a time, and the camera
// does something else for each. Only jobs that yap's own systems already do.
// go: how the line leaves, see moveChores() in scenes.js. at: its place on screen, in percent.
// hole: where the hole is meanwhile, see data/trip.js. tall: the same on a phone.
export const chores = [
  // Low over the horizon. The line sinks behind it like a sun.
  { text: "Salin order dari WhatsApp", go: "sink", at: [50, 24], tall: [50, 27], hole: { x: 0.5, rim: 0.82, r: 0.8, tilt: 0.1, tall: { rim: 0.74, r: 1.05 } } },
  // Mass bends space: the line slides down the net into the well.
  { text: "Taip resit satu-satu", go: "far", at: [50, 20], tall: [50, 24], hole: { x: 0.5, y: 0.66, r: 0.04, tilt: 0.3, turn: 0.24, grid: 1, tall: { y: 0.6, r: 0.055 } } },
  // A spinning mass drags space along, so the line has to walk around it.
  { text: "Kira stok guna tangan", go: "ring", at: [50, 50], tall: [50, 48], hole: { x: 0.5, y: 0.5, r: 0.062, tilt: 1.3, turn: 0.35, tall: { y: 0.48, r: 0.062 } } },
  // The world rolls over. Seen from far, time stops at the edge: the line slows down, reddens and freezes there.
  { text: "Cari slot yang kosong", go: "freeze", at: [32, 50], tall: [50, 74], hole: { x: 1.3, y: 0.5, r: 0.78, tilt: BEHIND, turn: -1.25, tall: { x: 0.5, rim: -0.34, r: 0.92, turn: -2.7 } } },
  // The line chases itself around the hole.
  { text: "Kejar orang belum bayar", go: "chase", at: [50, 80], tall: [50, 74], hole: { x: 0.5, y: 0.4, r: 0.15, tilt: BELOW, turn: 0, tall: { r: 0.17 } } },
  // Inside the wormhole.
  { text: "Buat laporan dalam Excel", go: "far", at: [50, 33], tall: [50, 36], hole: { x: 0.5, y: 0.5, r: 3, tilt: BELOW, front: 0, warp: 1, inside: 1, tall: { r: 5 } } },
];

// All of them are gone by then.
export const done = pace.first + pace.step * (chores.length - 1) + pace.go + pace.last;

const start = { x: 0.5, y: 0.4, r: 0.12, tilt: 0.2, tall: { y: 0.4, r: 0.14 } };
export const path = [
  { p: -0.2, ...start },
  { p: 0.15, ...start },
  ...chores.flatMap(({ hole }, i) => {
    const at = pace.first + pace.step * i;
    const { tall, ...wide } = hole;
    // Through the middle of the disk, not around it.
    const dive = wide.warp ? [{ p: at - 0.18, x: 0.5, y: 0.5, r: 0.9, tilt: BELOW, front: 0, warp: 0.2, tall: { r: 1.3 } }] : [];
    // A slow push while the line can be read.
    return [...dive, { p: at + 0.04, ...hole }, { p: at + pace.go + pace.last * 0.62, ...wide, r: wide.r * 1.06, tall: { ...tall, r: (tall.r ?? wide.r) * 1.06 } }];
  }),
];

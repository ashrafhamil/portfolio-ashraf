import { pace } from "./pace.js";

// Manual work the hole swallows on the homepage, in this order: two words and a picture, so a
// customer sees the problem at a glance. Only jobs that yap's own systems already do.
// wide and tall say where each one floats, in percent of the screen.
const files = import.meta.glob("../assets/chores/*.svg", { eager: true, query: "?raw", import: "default" });
const icon = (name) => files[`../assets/chores/${name}.svg`];

export const chores = [
  { text: "Salin order", icon: icon("whatsapp-logo"), wide: [25, 18], tall: [27, 14] },
  { text: "Taip resit", icon: icon("receipt"), wide: [85, 36], tall: [76, 27] },
  { text: "Kira stok", icon: icon("package"), wide: [13, 59], tall: [22, 64] },
  { text: "Semak slip", icon: icon("bank"), wide: [74, 16], tall: [73, 13] },
  { text: "Isi alamat", icon: icon("map-pin"), wide: [74, 70], tall: [73, 76] },
  { text: "Cari slot", icon: icon("calendar-dots"), wide: [14, 38], tall: [22, 27] },
  { text: "Kejar bayaran", icon: icon("bell-ringing"), wide: [87, 57], tall: [78, 64] },
  { text: "Buat laporan", icon: icon("microsoft-excel-logo"), wide: [27, 71], tall: [27, 76] },
];

// All of them are gone by then.
export const done = pace.first + pace.step * (chores.length - 1) + pace.last;

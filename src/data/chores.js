import { pace } from "./pace.js";

// Manual work the hole swallows on the homepage, in this order. Only jobs that yap's own systems
// already do. paper: the drawing in src/stage/papers.js, with its size. icon: used in the plain
// list, for visitors without motion or WebGL.
// wide and tall say where each one floats, in percent of the screen.
const files = import.meta.glob("../assets/chores/*.svg", { eager: true, query: "?raw", import: "default" });
const icon = (name) => files[`../assets/chores/${name}.svg`];

export const chores = [
  { text: "Salin order dari WhatsApp", paper: "chat", size: [100, 164], icon: icon("whatsapp-logo"), wide: [25, 23], tall: [27, 9.5] },
  { text: "Taip resit satu-satu", paper: "receipt", size: [104, 152], icon: icon("receipt"), wide: [90, 33], tall: [76, 25] },
  { text: "Kira stok guna tangan", paper: "stock", size: [124, 148], icon: icon("package"), wide: [10, 67], tall: [22, 60.5] },
  { text: "Semak slip bank", paper: "slip", size: [120, 146], icon: icon("bank"), wide: [75, 23], tall: [73, 9.5] },
  { text: "Salin alamat untuk pos", paper: "label", size: [156, 132], icon: icon("map-pin"), wide: [75, 63], tall: [73, 76] },
  { text: "Cari slot yang kosong", paper: "calendar", size: [142, 132], icon: icon("calendar-dots"), wide: [10, 31], tall: [22, 25] },
  { text: "Kejar orang belum bayar", paper: "invoice", size: [116, 148], icon: icon("bell-ringing"), wide: [90, 67], tall: [78, 60.5] },
  { text: "Buat laporan dalam Excel", paper: "excel", size: [172, 124], icon: icon("microsoft-excel-logo"), wide: [25, 64], tall: [27, 76] },
];

// All of them are gone by then.
export const done = pace.first + pace.step * (chores.length - 1) + pace.last;

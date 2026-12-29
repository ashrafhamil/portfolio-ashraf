// Manual work the hole swallows on the homepage, in this order. Only jobs that yap's own systems
// already do. wide and tall say where each one floats, in percent of the screen.
export const chores = [
  { text: "Salin order dari WhatsApp ke Excel", wide: [21, 21], tall: [29, 15] },
  { text: "Taip resit dan invois", wide: [84, 40], tall: [73, 27] },
  { text: "Kira stok satu-satu", wide: [15, 60], tall: [25, 63] },
  { text: "Semak slip bayaran", wide: [73, 17], tall: [74, 17] },
  { text: "Isi alamat pos setiap order", wide: [74, 74], tall: [71, 74] },
  { text: "Cari slot yang masih kosong", wide: [13, 40], tall: [27, 26] },
  { text: "Hantar peringatan bayaran", wide: [86, 59], tall: [75, 64] },
  { text: "Siapkan laporan hujung bulan", wide: [29, 76], tall: [28, 73] },
];

// When they go, in screens scrolled since the section was pinned.
export const pace = { first: 0.2, step: 0.19, last: 0.6 };
export const done = pace.first + pace.step * (chores.length - 1) + pace.last;

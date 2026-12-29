import azmi from "../assets/projek/azmi.jpg";
import teratak from "../assets/projek/teratakpaklong.jpg";
import santuy from "../assets/projek/santuyplay.jpg";
import shay from "../assets/projek/shayahmad.jpg";
import norismiza from "../assets/projek/norismiza.jpg";
import kembara from "../assets/projek/kembaraumrah.jpg";
import kedaikita from "../assets/projek/kedaikita.jpg";

// Systems before plain websites. The homepage trip shows them in this order.
export const projects = [
  {
    slug: "kembara-umrah",
    description:
      "Sistem pendaftaran haji untuk Kembara Umrah: borang jemaah, manifest, bayaran, invois dan QR untuk jejak setiap beg.",
    name: "Kembara Umrah",
    kind: "Sistem pendaftaran haji dan bagasi",
    services: ["sistem-bisnes"],
    place: "Malaysia",
    image: kembara,
    alt: "Panel pejabat Kembara Umrah yang menunjukkan status setiap beg, dengan data contoh",
    title: "Sistem pendaftaran haji dan bagasi: Kembara Umrah",
    summary:
      "Satu sistem untuk pendaftaran, manifest, bayaran dan bagasi jemaah haji.",
    about:
      "Kembara Umrah menguruskan jemaah haji. Jemaah mendaftar sendiri, pejabat menyemak dan menyusun manifest, dan petugas mengimbas QR pada beg di setiap perhentian. Setiap staf hanya nampak bahagian yang berkaitan dengan kerjanya. Gambar di sini menggunakan data contoh.",
    features: [
      "Borang pendaftaran untuk jemaah",
      "Manifest, susunan bilik dan bas",
      "Label QR untuk jejak status setiap beg",
      "Semakan slip bayaran, resit dan invois",
      "Import dan eksport Excel",
      "Akses berbeza ikut peranan staf",
    ],
  },
  {
    slug: "teratak-paklong",
    description:
      "Sistem tempahan untuk Teratak Paklong, homestay dan ruang acara. Tetamu pilih tarikh dan unit yang kosong, pemilik urus semuanya di satu kalendar.",
    name: "Teratak Paklong",
    kind:
      "Sistem tempahan homestay",
    services: ["sistem-booking", "sistem-bisnes"],
    place: "Malaysia",
    link: "https://teratakpaklong.com/",
    image: teratak,
    photo: true, // a photo, not a screen full of text, so it can round off completely
    alt: "Halaman utama website Teratak Paklong, homestay dan ruang acara",
    title:
      "Sistem tempahan homestay: Teratak Paklong",
    summary:
      "Sistem tempahan untuk homestay dan ruang acara, lengkap dengan kalendar untuk pemilik.",
    about:
      "Teratak Paklong ialah homestay dan ruang acara. Tetamu semak tarikh yang masih kosong, pilih unit dan teruskan tempahan melalui WhatsApp. Pemilik nampak semua tempahan dalam satu kalendar, dan dua tempahan yang sudah disahkan tak boleh bertindih.",
    features: [
      "Semak tarikh kosong untuk setiap unit",
      "Tempahan disambung ke WhatsApp pemilik",
      "Kalendar tempahan untuk pemilik",
      "Pemilik boleh tambah tempahan sendiri",
      "Galeri dan halaman pakej acara",
    ],
  },
  {
    slug: "norismiza",
    description:
      "Kedai online untuk sambal buah Norismiza dari Ipoh. Pelanggan pilih paket atau botol, masukkan dalam troli dan hantar order melalui WhatsApp.",
    name: "Norismiza",
    kind: "Kedai online sambal dari Ipoh",
    services: ["kedai-online"],
    place: "Ipoh, Perak",
    link: "https://norismiza.vercel.app/",
    image: norismiza,
    alt: "Halaman utama kedai online Norismiza dengan sambal nanas dan sambal epal hijau",
    title: "Kedai online dengan order WhatsApp di Ipoh: Norismiza",
    summary: "Kedai online untuk sambal buah buatan Ipoh. Order terus masuk WhatsApp.",
    about:
      "Norismiza menjual sambal nanas dan sambal hitam epal hijau dalam paket dan botol. Pelanggan pilih sambal, masukkan dalam troli dan hantar order melalui WhatsApp.",
    features: [
      "Harga paket dan botol untuk setiap sambal",
      "Troli untuk kumpulkan pilihan",
      "Order dihantar ke WhatsApp penjual",
      "Maklumat bahan untuk setiap produk",
    ],
  },
  {
    slug: "santuy-play",
    description:
      "Sistem tempahan slot untuk kelab badminton sosial. Pemain tengok kalendar, pilih sesi dan tempah slot tanpa perlu daftar akaun.",
    name: "Santuy Play",
    kind: "Sistem kelab badminton: slot, pemain dan kewangan",
    services: ["sistem-bisnes", "sistem-booking"],
    place: "KL dan Selangor",
    link: "https://santuy-play.vercel.app/",
    image: santuy,
    alt: "Halaman utama Santuy BC dengan kalendar sesi badminton",
    title: "Sistem tempahan slot badminton: Santuy Play",
    summary: "Sistem tempahan slot, kehadiran dan ganjaran untuk kelab badminton sosial.",
    about:
      "Santuy BC menganjurkan sesi badminton sosial sekitar Kepong, Batu Caves, Selayang dan Gombak. Pemain tengok kalendar, pilih sesi dan tempah slot tanpa perlu daftar akaun.",
    features: [
      "Kalendar sesi dan baki slot",
      "Tempah dan batal slot sendiri, tanpa akaun",
      "Kumpul coin dan putar roda untuk hadiah",
      "Mini liga dengan keputusan langsung",
      "Panel admin untuk sesi, pemain dan kewangan",
    ],
  },
  {
    slug: "kedaikita",
    description:
      "Sistem kedai online untuk peniaga kecil: bayaran online, stok, kadar pos ikut berat dan order terus ke EasyParcel.",
    name: "Kedaikita",
    kind: "Sistem kedai online dengan bayaran dan kurier",
    services: ["kedai-online", "sistem-bisnes"],
    place: "Malaysia",
    link: "https://masukjarum.com/",
    image: kedaikita,
    alt: "Kedai online Masuk Jarum yang dibina atas Kedaikita, dengan kit sulaman tangan dan harganya",
    title: "Sistem kedai online dengan bayaran dan kurier: Kedaikita",
    summary:
      "Satu sistem, banyak kedai. Setiap peniaga ada kedai, stok dan panel admin sendiri.",
    about:
      "Kedaikita ialah sistem kedai online yang saya bina untuk peniaga kecil. Pelanggan bayar terus di kedai, stok ditolak sendiri, dan order yang sudah dibayar dihantar ke EasyParcel untuk urusan pos. Kedai dalam gambar ialah Masuk Jarum, kedai sulaman tangan yang guna Kedaikita.",
    features: [
      "Bayaran online melalui Billplz",
      "Order berbayar dihantar ke EasyParcel",
      "Kadar pos ikut berat dan kawasan",
      "Stok, pilihan produk dan produk digital",
      "Resit melalui emel",
      "Setiap kedai boleh guna domain sendiri",
    ],
  },
  {
    slug: "azmi-co-perak",
    description:
      "Website untuk Azmi & Co (Perak), firma penilaian dan pengurusan hartanah di Ipoh. Ada halaman servis, senarai hartanah dan borang pertanyaan.",
    name: "Azmi & Co (Perak)",
    kind: "Website syarikat hartanah di Ipoh",
    services: ["website-bisnes"],
    place: "Ipoh, Perak",
    link: "https://azmicoperaksdnbhd.com/",
    image: azmi,
    alt: "Halaman utama website Azmi & Co Perak, firma penilaian hartanah di Ipoh",
    title: "Website syarikat hartanah di Ipoh: Azmi & Co",
    summary:
      "Website untuk cawangan Perak sebuah firma penilaian, agensi dan pengurusan hartanah.",
    about:
      "Azmi & Co (Perak) menawarkan penilaian hartanah, agensi, pengurusan hartanah dan kajian pasaran dari pejabat di Greentown, Ipoh. Website ini mengumpulkan semua servis, latar belakang firma dan cara menghubungi cawangan Perak di satu tempat.",
    features: [
      "Penerangan setiap servis dan skop kerjanya",
      "Sejarah firma dan profil pengarah cawangan",
      "Senarai hartanah yang diuruskan di Perak",
      "Borang pertanyaan ikut jenis servis",
      "Peta, waktu pejabat dan nombor telefon",
    ],
  },
  {
    slug: "shay-ahmad",
    description:
      "Konsep landing page untuk ejen hartanah di Perak, Pulau Pinang dan Kedah. Pemilik rumah isi borang pendek dan sambung perbualan di WhatsApp.",
    name: "Shay Ahmad",
    kind:
      "Konsep landing page ejen hartanah",
    services: ["website-bisnes"],
    place: "Perak, Pulau Pinang dan Kedah",
    link: "https://shayahmad.vercel.app/",
    image: shay,
    alt: "Landing page Shay Ahmad dengan borang anggaran harga rumah",
    title:
      "Konsep landing page ejen hartanah: Shay Ahmad",
    summary:
      "Projek konsep untuk ejen hartanah yang nak kumpul permintaan anggaran harga rumah.",
    about:
      "Ini projek konsep, dipaparkan dengan izin Shay Ahmad, ejen hartanah yang meliputi Perak, Pulau Pinang dan Kedah. Halaman ini ada satu tugas: pemilik rumah isi borang pendek untuk dapatkan anggaran harga, dan perbualan bersambung di WhatsApp.",
    features: [
      "Borang pendek yang bersambung ke WhatsApp",
      "Penerangan langkah demi langkah selepas borang dihantar",
      "Profil ejen, anugerah dan ulasan pelanggan",
      "Soalan lazim dan alamat pejabat",
    ],
  },
];

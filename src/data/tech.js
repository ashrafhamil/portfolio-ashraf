// Tools yap has really used: from the v1 skills list, or found in the code of a project.
// Do not add one without either. `orbit` puts it around the hole on the homepage:
// 1 is the inner ring, 3 the outer. Phones only show the ones marked `small`.
export const groups = [
  {
    name: "Cloud, hosting dan domain",
    note: "Tempat sistem anda hidup. Saya pilih ikut saiz bisnes dan bajet anda.",
    items: ["AWS", "Amazon S3", "Cloudflare", "Cloudflare Workers", "Cloudflare R2", "Vercel", "Vercel Blob", "Laravel Cloud", "GitHub Pages", "Exabytes"],
  },
  {
    name: "Deployment dan kod",
    note: "Setiap perubahan disimpan, boleh diundur, dan naik ke server dengan cara yang sama setiap kali.",
    items: ["Git", "GitHub", "GitLab", "Bitbucket", "GitHub Actions", "Docker", "Nginx"],
  },
  {
    name: "Database",
    note: "Tempat rekod pelanggan, tempahan dan jualan anda disimpan.",
    items: ["PostgreSQL", "MySQL", "SQLite", "Redis", "Supabase", "Firebase", "Neon", "Cloudflare D1"],
  },
  {
    name: "Backend",
    note: "Bahagian yang tak nampak: kira harga, semak slot, hantar resit dan jaga siapa boleh tengok apa.",
    items: ["Laravel", "PHP", "Node.js", "TypeScript", "Java", "Spring Boot", "Filament", "Livewire", "Payload CMS", "Drizzle ORM"],
  },
  {
    name: "Skrin yang anda guna",
    note: "Panel admin, borang dan website yang pelanggan anda buka.",
    items: ["Next.js", "React", "Vue", "Astro", "Quasar", "Preact", "Inertia", "Alpine.js", "JavaScript", "HTML", "CSS", "Tailwind CSS", "Bootstrap", "Sass", "shadcn/ui", "Three.js", "WebGL", "Vite"],
  },
  {
    name: "Aplikasi telefon",
    note: "App untuk telefon, atau website yang boleh dipasang macam app.",
    items: ["React Native", "Expo", "Android", "iOS", "PWA"],
  },
  {
    name: "Bayaran, penghantaran dan mesej",
    note: "Sambungan ke servis yang bisnes di Malaysia memang guna.",
    items: ["ToyyibPay", "Billplz", "EasyParcel", "WhatsApp", "Telegram", "Resend", "Brevo"],
  },
  {
    name: "Ujian, statistik dan AI",
    note: "Supaya sistem disemak sebelum anda jumpa masalahnya.",
    items: ["Vitest", "Playwright", "PHPUnit", "Pest", "Postman", "Umami", "Google Analytics", "Claude API"],
  },
];

export const total = groups.reduce((sum, g) => sum + g.items.length, 0);

export const orbit = [
  { name: "AWS", ring: 1, small: true },
  { name: "Laravel", ring: 1, small: true },
  { name: "Docker", ring: 1, small: true },
  { name: "Next.js", ring: 1, small: true },
  { name: "MySQL", ring: 1, small: true },
  { name: "Cloudflare", ring: 2, small: true },
  { name: "GitHub", ring: 2, small: true },
  { name: "PostgreSQL", ring: 2 },
  { name: "GitLab", ring: 2, small: true },
  { name: "Node.js", ring: 2 },
  { name: "Bitbucket", ring: 2, small: true },
  { name: "React", ring: 2 },
  { name: "Vercel", ring: 2, small: true },
  { name: "Redis", ring: 3 },
  { name: "Supabase", ring: 3 },
  { name: "TypeScript", ring: 3 },
  { name: "Nginx", ring: 3 },
  { name: "Firebase", ring: 3 },
  { name: "PHP", ring: 3 },
  { name: "GitHub Actions", ring: 3 },
  { name: "React Native", ring: 3 },
  { name: "Java", ring: 3 },
  { name: "Vue", ring: 3 },
];

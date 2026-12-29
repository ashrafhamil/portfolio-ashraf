// Tools yap has really used: named by yap, from the v1 skills list, or found in the code of a project.
// Do not add one without that. The second word is the logo in src/assets/tech.
export const groups = [
  {
    name: "Cloud, hosting dan domain",
    note: "Tempat sistem anda hidup. Saya pilih ikut saiz bisnes dan bajet anda.",
    items: [["AWS", "aws"], ["Amazon S3", "aws"], ["Cloudflare", "cloudflare"], ["Cloudflare Workers", "cloudflareworkers"], ["Cloudflare R2", "cloudflare"], ["Vercel", "vercel"], ["Vercel Blob", "vercel"], ["Laravel Cloud", "laravel"], ["GitHub Pages", "github"], ["Exabytes"]],
  },
  {
    name: "Deployment dan kod",
    note: "Setiap perubahan disimpan, boleh diundur, dan naik ke server dengan cara yang sama setiap kali.",
    items: [["Git", "git"], ["GitHub", "github"], ["GitLab", "gitlab"], ["Bitbucket", "bitbucket"], ["GitHub Actions", "githubactions"], ["Docker", "docker"], ["Nginx", "nginx"]],
  },
  {
    name: "Database",
    note: "Tempat rekod pelanggan, tempahan dan jualan anda disimpan.",
    items: [["PostgreSQL", "postgresql"], ["MySQL", "mysql"], ["SQLite", "sqlite"], ["Redis", "redis"], ["Supabase", "supabase"], ["Firebase", "firebase"], ["Neon", "neon"], ["Cloudflare D1", "cloudflare"]],
  },
  {
    name: "Backend",
    note: "Bahagian yang tak nampak: kira harga, semak slot, hantar resit dan jaga siapa boleh tengok apa.",
    items: [["Laravel", "laravel"], ["PHP", "php"], ["Node.js", "nodedotjs"], ["TypeScript", "typescript"], ["Java", "java"], ["Spring Boot", "springboot"], ["Filament"], ["Livewire", "livewire"], ["Payload CMS", "payloadcms"], ["Drizzle ORM", "drizzle"]],
  },
  {
    name: "Skrin yang anda guna",
    note: "Panel admin, borang dan website yang pelanggan anda buka.",
    items: [["Next.js", "nextdotjs"], ["React", "react"], ["Vue", "vuedotjs"], ["Astro", "astro"], ["Quasar", "quasar"], ["Preact", "preact"], ["Inertia", "inertia"], ["Alpine.js", "alpinedotjs"], ["JavaScript", "javascript"], ["HTML", "html5"], ["CSS", "css"], ["Tailwind CSS", "tailwindcss"], ["Bootstrap", "bootstrap"], ["Sass", "sass"], ["shadcn/ui", "shadcnui"], ["Three.js", "threedotjs"], ["WebGL", "webgl"], ["Vite", "vite"]],
  },
  {
    name: "Aplikasi telefon",
    note: "App untuk telefon, atau website yang boleh dipasang macam app.",
    items: [["React Native", "react"], ["Expo", "expo"], ["Android", "android"], ["iOS", "ios"], ["PWA", "pwa"]],
  },
  {
    name: "Bayaran, penghantaran dan mesej",
    note: "Sambungan ke servis yang bisnes di Malaysia memang guna.",
    items: [["ToyyibPay"], ["Billplz"], ["EasyParcel"], ["WhatsApp", "whatsapp"], ["Telegram", "telegram"], ["Resend", "resend"], ["Brevo", "brevo"]],
  },
  {
    name: "Ujian dan statistik",
    note: "Supaya sistem disemak sebelum anda jumpa masalahnya.",
    items: [["Vitest", "vitest"], ["Playwright", "playwright"], ["PHPUnit"], ["Pest"], ["Postman", "postman"], ["Umami", "umami"], ["Google Analytics", "googleanalytics"]],
  },
  {
    name: "AI",
    note: "Membantu saya bina dan semak sistem dengan lebih cepat.",
    items: [["Claude", "claude"], ["ChatGPT", "openai"], ["Gemini", "gemini"], ["Antigravity", "antigravity"], ["Cursor", "cursor"]],
  },
];

// The ones the black hole on the homepage builds out of sparks, in this order. Shapes that read well without colour.
export const orbit = ["AWS", "Laravel", "GitHub", "Docker", "Next.js", "Bitbucket", "Cloudflare", "MySQL", "GitLab", "PostgreSQL", "React", "Vercel", "Redis", "Node.js", "Supabase", "Nginx", "TypeScript", "Firebase", "PHP", "Vue"];

const files = import.meta.glob("../assets/tech/*.svg", { eager: true, query: "?url", import: "default" });
export const logo = (name) => {
  const file = groups.flatMap((g) => g.items).find(([n]) => n === name)?.[1];
  return file && files[`../assets/tech/${file}.svg`];
};

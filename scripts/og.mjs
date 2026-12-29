// Remakes public/og-image.jpg and public/og/*.jpg (1200x630), the pictures shown when a link is shared.
// Run `npm run build` first. Needs Playwright, which is not a dependency: npm i --no-save playwright
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { chromium } from "playwright";
import { services } from "../src/data/services.js";

const root = new URL("..", import.meta.url);
const read = (path) => readFile(new URL(path, root));
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg" };
const data = async (path) => `data:${types[extname(path)]};base64,${(await read(path)).toString("base64")}`;

// The data file imports pictures, which only Astro understands, so read what is needed as text.
const text = (await read("src/data/projects.js")).toString();
const files = Object.fromEntries([...text.matchAll(/import (\w+) from "\.\.\/(assets\/projek\/[^"]+)"/g)].map((m) => [m[1], `src/${m[2]}`]));
const projects = text.split(/\n  \{\n/).slice(1).map((part) => {
  const get = (key) => part.match(new RegExp(`\\n?    ${key}:\\s*"([^"]+)"`))[1];
  return { slug: get("slug"), name: get("name"), kind: get("kind"), file: files[part.match(/image: (\w+)/)[1]] };
});

const server = createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  try {
    const body = await read(`dist${path.endsWith("/") ? `${path}index.html` : path}`);
    res.setHeader("content-type", types[extname(path)] ?? "text/html");
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);
const home = `http://localhost:${server.address().port}`;
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, reducedMotion: "reduce" });
const save = (page, name) => page.screenshot({ path: new URL(`public/${name}.jpg`, root).pathname, type: "jpeg", quality: 86 });

const page = await context.newPage();
await page.route((url) => !url.href.startsWith(home) && url.protocol !== "data:", (r) => r.abort());
await page.route(`${home}/`, async (route) => {
  const html = (await read("dist/index.html"))
    .toString()
    .replace(/data-hole="[^"]*"/, (m) => m.replace("0.47", "0.42").replace("0.165", "0.18"))
    .replace('class="name"', 'class="name" style="top:42%"')
    .replace(/(class="job"[^>]*>)[^<]*/, "$1Saya buat sistem untuk bisnes di Ipoh dan Perak.")
    .replace("</head>", "<style>.ui,.hint{display:none!important}.job{font-size:38px!important;max-width:none!important;left:0!important;right:0;text-align:center;bottom:44px!important}</style></head>");
  await route.fulfill({ contentType: "text/html", body: html });
});
await page.goto(`${home}/`);
await page.waitForSelector("html.live");
await page.waitForTimeout(2500);
await save(page, "og-image");

const [display, body, hole] = await Promise.all([
  data("src/assets/fonts/ashraf-display.woff2"),
  data("node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-wght-normal.woff2"),
  data("public/black-hole.webp"),
]);
const css = `
  @font-face { font-family: D; src: url(${display}); font-weight: 760 }
  @font-face { font-family: B; src: url(${body}); font-weight: 200 900 }
  * { box-sizing: border-box; margin: 0 }
  body { position: relative; overflow: hidden; width: 1200px; height: 630px; background: #030207; color: #f6f1ff; font: 500 34px/1.25 B }
  .hole { position: absolute; mix-blend-mode: lighten }
  .words { position: absolute; left: 70px; top: 0; bottom: 0; display: flex; flex-direction: column; justify-content: center; gap: 26px }
  h1 { font: 760 76px/1.04 D; letter-spacing: -.01em; text-wrap: balance }
  p { color: #b3aacd }
  .by { position: absolute; left: 70px; bottom: 48px; font-size: 28px; color: #f6f1ff }
  .shot { position: absolute; right: -40px; top: 85px; width: 640px; height: 460px; object-fit: cover; object-position: top; transform: perspective(1400px) rotateY(-14deg) }`;
async function card(name, html) {
  await page.setContent(`<style>${css}</style>${html}<p class="by">Ashraf Hamil, ashrafhamil.com</p>`);
  await page.evaluate(() => Promise.all([document.fonts.load("760 40px D"), document.fonts.load("500 40px B"), ...[...document.images].map((i) => i.decode())]));
  await save(page, `og/${name}`);
}

const words = (title, line, width) => `<div class="words" style="width:${width}px"><h1>${title}</h1><p>${line}</p></div>`;
const sky = `<img class="hole" src="${hole}" style="right:-330px;top:-185px;width:1000px">`;
for (const s of services) await card(s.slug, sky + words(`${s.name} untuk Ipoh dan Perak`, s.short, 640));
await card("projek", sky + words("Projek sistem dan website", "Sistem haji, tempahan homestay, kelab badminton dan kedai online.", 640));
await card("tech", sky + words("Tech yang saya guna", "AWS, Cloudflare, Docker, GitHub, GitLab, Bitbucket, Laravel, Next.js dan banyak lagi.", 640));
for (const p of projects) {
  await card(p.slug, `<img class="hole" src="${hole}" style="right:120px;top:-330px;width:820px"><img class="shot" src="${await data(p.file)}">` + words(p.name, p.kind, 470));
}

await browser.close();
server.close();

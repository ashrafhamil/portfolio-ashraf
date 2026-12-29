# portfolio-ashraf

Portfolio for ashrafhamil.com. Static Astro site, deployed on Vercel (project `ashrafhamil`, settings in `vercel.json`).

## Commands
- `npm run dev`: dev server
- `npm run build`: static build to `dist/`

## Structure
- `src/data/services.js`: services, one page each at `/<slug>/`
- `src/data/projects.js`: client projects, one page each at `/projek/<slug>/`
- `src/data/site.js`: WhatsApp number and social links
- `src/data/tech.js`: every tool yap has used, listed at `/tech/`, plus the ones on the homepage. Logos are in `src/assets/tech` (Simple Icons, CC0; AWS, Java, Docker and Playwright from Devicon, MIT; ChatGPT, Gemini, Antigravity and Cursor from LobeHub Icons, MIT). The heading is "Tech stack": yap found "tech yang saya guna" too stiff. Only add tools found in the v1 skills list or in the code of a real project.
- `src/components/Ask.astro`: sentence form that opens WhatsApp with the message filled in
- `src/components/Work.astro`: one project block; `Finale.astro`: closing section with the form and links
- `src/layouts/Base.astro`: meta tags, sky canvas, controls at the top (they scroll away with the page: yap does not want a sticky header), analytics
- `src/stage/`: the black hole. `shaders.js` (GLSL), `stage.js` (WebGL2 renderer), `sound.js` (generated music and effects), `scenes.js` (the pinned homepage trip), `main.js` (wires them to the page)
- `src/styles/global.css`: all styles

## v1 and v2
- `public/v1/` is the frozen build of the original 2020 design, served at `/v1/`. Do not edit or restyle it.
- v1 source is at commit `1ac8118`. It was built with `publicPath: '/v1/'`, plus a label linking to `/`, a `noindex` tag, and its own title and og tags.
- v2 is everything else. The duck logo from v1 orbits the black hole.

## How the black hole works
- No 3D library. The disk is ray traced in a shader, then the page is drawn at full resolution through its lens.
- `data-hole='{"x","y","r","tilt","duck"}'` on a section says where the hole sits when that section is centred. x and y are fractions of the screen, r is a fraction of the shorter side. `data-hole-tall` overrides it on portrait screens, `data-hole-short` on phones held sideways.
- `data-lens="text"` and `data-lens="image"` are drawn by the canvas so they bend. The real text and `alt` stay in the HTML for Google and screen readers.
- `data-reveal` hides words until the hole has moved out of their way.
- Root classes: `live` (WebGL running), `flat` (no WebGL, too slow, or script failed: shows `public/black-hole.webp`), `calm` (motion stopped by the visitor or by reduced motion).
- `watch()` in `stage.js` lowers sharpness when frames are late and gives it back when they are on time again (three tries). It must ignore a hidden or covered window, and the canvas never goes below one pixel per CSS pixel: yap saw a blurry hole on an Intel UHD 620 laptop. For the same reason the slow light tracing (`traceFragment`) only runs while the hole moves, at a lower size, and once more at full size when it rests; `diskFragment` colours it every frame from a gas picture painted once. Do not queue frames outside `wake()` and `frame()`.
- Sound is off until the visitor presses Bunyi or holds the hole. Browsers block it before a tap. After that it plays on every page: `ClientRouter` keeps it running, and `tab` in `main.js` (sessionStorage) restarts it after a full page load.
- The hint under the name is English and faint (`.hint`): yap found it distracting.
- Holding the hole charges it for 2.6 s (`stepGrip()` in `stage.js`): it swallows the page, then letting go makes it collapse, go black and explode. It explodes by itself after 4.2 s. A quick tap only sends a ripple. Everything during the effect is measured in `uUnit` (the resting radius), because `uRadius` shrinks to almost nothing. Words that are plain HTML are moved by `dragWords()` in `main.js`, with the same formula as `fall()` in the shader: change both together. Nothing on screen may stay behind while the hole eats the page. Keep it to one flash per blast.
- The homepage trip (`.trip`) is one pinned screen played by scrolling: into the hole, projects that orbit the hole (behind it, each one is bent into a ring and the next comes out of that ring; on the way each picture rounds off into a lit drop but stays readable, `drop()` in `shaders.js`; yap rejected spinning planets with rings; each project takes a different way out, set by `sides` in `trip.js`), projects thrown out of the hole, then the world turning over. `src/data/trip.js` holds the times and the hole's path (`data-path`, in screens scrolled), `src/stage/scenes.js` moves the page to match. Change times only in `trip.js`. No two scenes should put the hole left, then right, again: yap found that repetitive.
- Manual work on the homepage (`[data-chores]`, `src/data/chores.js`, `moveChores()` in `scenes.js`): one short line on the screen at a time, no pictures. yap found eight things at once cluttered, so never show two. While it scrolls, the camera travels all the way around the hole (front, over the top, behind, underneath: `tilt` goes from 0 to 2 PI) and ends in the wormhole, where the trip (`src/data/trip.js`) takes over. Each line leaves by its own rule from space-time physics (`ways` in `scenes.js`): `sink` stretches it over the horizon, `far` slides it down the bent net of space (`grid.js`, shown with `grid: 1`), `ring` is dragged around, `freeze` slows and reddens at the edge, `chase` runs laps. `rim` in a `hole` keeps the edge at one height on every screen shape. Sound: `suck()` follows the scroll while a line falls, `swallow()` plays when it crosses the edge; yap wants it to feel like a galaxy, not a cartoon. Only list jobs that a system of yap already does. The letters are a copy made by script; the plain words stay for Google and screen readers.
- Without WebGL or with motion stopped, the trip falls back to a plain vertical list that uses each project's `data-hole`. Its CSS is under `.js:not(.flat, .calm)`.
- Tech stack on the homepage (`[data-forge]`, `forge.js`): thousands of sparks form one logo inside the shadow, get crushed to a point, blow out over the disk and fall back in as the next logo. No names and no flat coloured logos there: yap found those cheap and cartoonish. The real images stay in the HTML as a list, shown when nothing moves. `/tech/` does use coloured logos, small names centred under them.
- Portrait on the homepage (`.person`): yap found the plain blue picture out of place. `scripts/portrait.py` cuts the drawing out of `src/assets/ashraf.jpg` and lights it like the disk (never change the face itself), giving `ashraf-lit.png`. The figure rises from behind the disk: the mask on `.face img` lets go of the picture along the slope of the disk, so `turn` in the section's `data-path` and the angle of that mask must change together. The slope also keeps the bright tail of the disk above the heading. The fade of the picture is written as separate `animation-*` lines on purpose: the CSS minifier breaks the short form together with `animation-timeline`.
- The duck (from the v1 logo) is a real solid, traced in `duckFragment` in `shaders.js`: black glass that mirrors the disk in the hero and the walls in the tunnel. yap found the flat picture out of place. `paintDuck()` in `stage.js` turns and lights it, and draws it at the size it has on the screen. On the homepage it orbits the hole; pressing it makes it fall in.
- Secret: the same duck tumbles through the tunnel. `scenes.js` places it (`.scene` on `[data-secret]`) and the empty button follows it. Pressing it shows a link to v1.
- If the shader or hero changes, remake `public/black-hole.webp` (hero without text, square, 140vmin) and run `scripts/og.mjs`.
- The display font is Mona Sans (OFL) cut to one width and weight, renamed as its licence requires.

## Content rules
- Systems and automating manual work are the main work, websites come second (yap, 2026-12-29 and 2026-12-30). Keep that order in the hero, titles, services and projects. Do not claim front-end skill or write lines about eye-catching websites.
- Copy is in Malay, addressed to small business owners in Perak/Ipoh (saya/anda).
- Label unpaid or pitch work as "konsep" (Shay Ahmad is one, shown with permission). Do not invent prices, results or testimonials.
- `link` is optional in a project. Kembara Umrah has none: its screenshot was taken from a local copy with sample data. The shop system (repo `kedaikita`) is shown as Masuk Jarum, its only live shop, and the badminton system (repo `santuy-play`) as Santuy BC (yap said to). Their old addresses redirect in `vercel.json`. Never use real customer data in an image.
- Check feature lists against the project's own repo. Teratak Paklong's repo is `amira-homestay`.

## SEO
- Every page needs a unique title and description, one h1, and alt text on images.
- Share pictures: `public/og-image.jpg` for the homepage, `public/og/<slug>.jpg` for every other page, made by `scripts/og.mjs`. Run it after changing a service, project name or project picture. The og title is the title without the name, or `ogTitle`.
- URLs end with a slash. The sitemap is generated at build time and leaves out v1.
- v1 stays `noindex`, so do not block `/v1/` in robots.txt (Google must be able to read the tag).
- Branches: `v2` is the version yap approved on 2026-12-29 (58c431f) and stays as it is. `v3` was merged into `master` and went live the same day. Vercel deploys `master` to ashrafhamil.com. `v4` added the tools section and `/tech/` and went live on 2026-12-30. `v5` (automation first, the trip around the hole, the lit portrait, the glass duck) went live later the same day. The next version is not live until yap says so.

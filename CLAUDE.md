# portfolio-ashraf

Portfolio for ashrafhamil.com. Static Astro site, deployed on Vercel (project `ashrafhamil`, settings in `vercel.json`).

## Commands
- `npm run dev`: dev server
- `npm run build`: static build to `dist/`

## Structure
- `src/data/services.js`: services, one page each at `/<slug>/`
- `src/data/projects.js`: client projects, one page each at `/projek/<slug>/`
- `src/data/site.js`: WhatsApp number and social links
- `src/components/Ask.astro`: sentence form that opens WhatsApp with the message filled in
- `src/layouts/Base.astro`: meta tags, header, footer, analytics
- `src/styles/global.css`: all styles

## v1 and v2
- `public/v1/` is the frozen build of the original 2020 design, served at `/v1/`. Do not edit or restyle it.
- v1 source is at commit `1ac8118`. It was built with `publicPath: '/v1/'`, plus a label linking to `/`, a `noindex` tag, and its own title and og tags.
- v2 is everything else. It keeps the galaxy artwork, duck logo and Rubik font from v1.

## Content rules
- Copy is in Malay, addressed to small business owners in Perak/Ipoh (saya/anda).
- Only list real client work. Do not invent prices, results or testimonials.

## SEO
- Every page needs a unique title and description, one h1, and alt text on images.
- URLs end with a slash. The sitemap is generated at build time and leaves out v1.
- v1 stays `noindex`, so do not block `/v1/` in robots.txt (Google must be able to read the tag).

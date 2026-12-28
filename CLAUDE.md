# portfolio-ashraf

Portfolio for ashrafhamil.com. Vue 2 + Vue CLI 4, single page, deployed on Vercel (project `ashrafhamil`).

## Commands
- `npm run serve`: dev server on http://localhost:8080
- `npm run build`: production build to `dist/`

## Structure
- `src/data/data.json`: all site content (bio, skills, projects, contact)
- `src/Vue/pages`, `src/Vue/components`: page sections
- `src/assets/images/portfolio`: project thumbnails
- `public/index.html`: meta tags, analytics, CDN libraries

## v1 and v2
- `public/v1/` is the frozen build of the original 2020 design, served at `/v1`. Do not edit or restyle it.
- v1 was built from commit `1ac8118` with `publicPath: '/v1/'`, plus a label linking to `/`, a `noindex` tag, and its own title and og tags.
- The root site is where v2 is built.

## SEO
- Target clients: small businesses in Perak/Ipoh.
- v1 stays `noindex`, so do not block `/v1` in robots.txt (Google must be able to read the tag).

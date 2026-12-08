# Cheddar

The website for Cheddar, a safe, playful first camera app for kids ages 3 and up.
Live at **[cheddar.cam](https://cheddar.cam)**.

Get the app on the [App Store](https://apps.apple.com/us/app/cheddar-creative-kids-camera/id6837011205)
or [Google Play](https://play.google.com/store/apps/details?id=com.cheddarcam.android).

Plain static HTML, CSS and vanilla JavaScript. No build step, no framework, no trackers.

## Run it locally

Serve the folder with any static server, then open <http://localhost:8000>:

```sh
python3 -m http.server 8000
```

Use a server rather than opening the files from disk: the fonts and audio need HTTP.

## What's here

| Path | What it is |
| --- | --- |
| `index.html` | The home page: a working camera demo, the talking photos, storybooks, the nine games, the parent settings and the download section. |
| `faq.html` | Questions from parents, as native `<details>` that work without JavaScript. |
| `privacy.html` | The privacy policy, in plain language. |
| `contact.html`, `404.html` | Contact and not-found pages. |
| `css/styles.css` | The whole design system. |
| `js/main.js` | The interactive parts: animated mascots, the voice and story audio, the camera and settings demos, the games demo and the mobile menu. |
| `fonts/` | Nunito, self-hosted. |
| `assets/` | Icons, images, app screenshots, mascot video, voice clips and story recordings. |
| `_headers` | Security and cache headers for Cloudflare Pages. |
| `PALETTE.md` | The "Warm Camera" palette shared by the site and the app. |

## How it's built

- **Readable with JavaScript off.** Every script adds to a page that already works.
- **Nothing from third parties.** Fonts, images and audio are all served from this site, and a strict Content Security Policy in `_headers` keeps it that way.
- **Gentle on motion.** Animation and the mascot video turn off under `prefers-reduced-motion`.
- **One clip at a time.** Starting a voice or a story stops whatever was playing.

## Making changes

The store links live in two places that must match: `STORE_URLS` at the top of `js/main.js`, and the `href` on each
`[data-app-store]` and `[data-play-store]` link in the HTML. The HTML copy is what crawlers and visitors without
JavaScript get.

## Deploy

Cloudflare Pages serves the repo root as the site, with no build command. Anything committed here goes public.

---

© Tay Boy Interactive LLC · [tayboyinteractive.com](https://tayboyinteractive.com)

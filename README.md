# Mafos Design — portfolio website

Double-click `index.html` to open the site. Nothing to install, no build step, no server.

Brand rules (logo, colours, fonts, components) live in the Mafos Design brandbook: https://claude.ai/artifact/Qk8rk1i7ShiaxU5a6TRHEf. The colour and spacing tokens at the top of `assets/css/style.css` use the same names and values.

## How it is built, and why

- **Plain HTML, CSS and one JavaScript file.** Free to host anywhere, nothing to update, nothing to break.
- **All content lives in `content/content.js`**: projects, categories, packages, contact details and every sentence in Albanian and English. Adding work never means touching the HTML, CSS or JavaScript.
- **One seam for growth.** `loadContent()` in `assets/js/app.js` is the only code that knows where content comes from. Moving to a JSON file or a CMS later changes that function and nothing else.
- **English first, Albanian one click away.** The visitor's choice is remembered. `?lang=sq` in a link opens the Albanian version. The default and the order of the switch are `site.defaultLang` and `site.languages` in `content/content.js`.
- **Shareable category links.** `index.html?c=logos` opens the site filtered to logos, ready to send in a WhatsApp chat.
- **WhatsApp everywhere.** Every package and project has a button that opens WhatsApp with a pre-written message naming that package or project.

```
index.html              Home: hero, work grid with category filters, packages, about, contact
project.html            One project: project.html?p=<project-slug> (template for the pre-built pages)
content/content.js      ALL content: edit this file
assets/css/style.css    Styles; brand colours and fonts are tokens at the top
assets/js/app.js        Language switch, filters, image viewer, sharing
assets/js/render.js     Page markup, shared by the browser and scripts/build-pages.js
assets/img/favicon.svg  Browser tab icon
images/projects/        Put real project images here, one folder per project
add-project.cmd         Drag a folder of project files onto it to add a project
publish.cmd             Double-click to publish your changes
scripts/add-project.ps1 What add-project.cmd runs (web copies + content entry)
scripts/check-content.js  Checks content before every deploy
scripts/build-pages.js  Pre-builds every project page on publish (work/<slug>, sq/work/<slug>)
.github/workflows/      The publishing pipeline (GitHub Actions)
```

## Add a project (any file size)

1. Put the project's files in one folder anywhere on your computer: JPG, PNG, TIFF, PSD, HEIC, WebP or PDF, at any size. Name them in the order they should appear (`01`, `02`, …). A file named `cover` becomes the cover; otherwise the first file does.
2. Drag the folder onto **`add-project.cmd`**.
3. Answer the questions: title in English and Albanian, category, year, an optional client name, a one-sentence description, and an optional YouTube or Vimeo link.
4. A preview opens in your browser. If it looks right, double-click `publish.cmd`.

What happens to the files:

- **Originals stay on your computer** and are never uploaded. Keep them backed up (Google Drive, an external disk).
- Every image, and every page of every PDF, becomes web copies 800, 1600 and 2400 px wide in WebP: usually 100–600 KB each instead of tens of MB. Colours are converted for screens (CMYK print files too), photos are turned upright, and hidden data such as camera details and GPS location is removed.
- Each visitor's browser downloads only the size its screen needs. Click any image on a project page to see it full screen; use the arrow keys or buttons to move through the project.
- **Videos** are never uploaded to the site. Put them on YouTube (Unlisted is fine) or Vimeo and give `add-project.cmd` the link; it plays on the project page.
- Larger work (a 60-page brand book, a full photo shoot) is fine: every page or photo becomes its own image. For a downloadable original, share a Google Drive link in the description instead.

`add-project.cmd` needs ImageMagick and Poppler, which are installed on this computer. On another Windows computer, run once: `winget install ImageMagick.ImageMagick oschwartz10612.Poppler`.

### By hand

For images that are already small:

1. Create `images/projects/<project-slug>/` and put the images in it.
2. In `content/content.js`, copy one block from `"projects"`, paste it at the top of the list (newest first), and edit it:

```js
{
  "slug": "hotel-durres-identity",
  "category": "logos",
  "title": { "sq": "Identitet për një hotel në Durrës", "en": "Identity for a hotel in Durrës" },
  "summary": { "sq": "Logo, tabela dhe uniforma për stafin.", "en": "Logo, signage and staff uniforms." },
  "client": "Hotel Example",
  "year": 2026,
  "cover": "images/projects/hotel-durres-identity/cover.jpg",
  "images": [
    "images/projects/hotel-durres-identity/01.jpg",
    "images/projects/hotel-durres-identity/02.jpg"
  ]
},
```

- `slug`: lowercase letters, numbers and dashes, unique. It becomes the project's link.
- `category`: must match a `slug` in `"categories"`.
- `client` is optional. Leave it out if the client hasn't agreed to be named.
- Leave out `"sample": true`. That flag marks placeholder work and shows a "Shembull / Sample" badge.

If something doesn't show up, open the browser console (F12). The site prints a warning for unknown categories, duplicate slugs and missing covers.

## Add a category

Add a block to `"categories"` with a `slug`, a `label` and a `description`. A category appears in the filters as soon as one project uses it.

## Images

- Use `add-project.cmd` and file size stops mattering. Added by hand, keep images to JPG or WebP, about 1600 px on the long side and under ~400 KB.
- Grid covers are cropped to 4:5 (portrait), so keep the subject near the centre.
- The host refuses any file over 25 MB, and the publishing check stops a deploy with a clear message if one slips in. Anything over 2 MB gets a warning.

## Before launch

- [ ] Confirm the name. The logo says **MAFOS**; change `site.name` if that is wrong.
- [ ] Real WhatsApp number (country code, no `+` or spaces), email and Instagram in `site.contact`.
- [x] Replace the sample projects with real work.
- [x] Packages show "Contact us for pricing" instead of prices (text: `packages.price` in `content.js`). Delete the whole `"packages"` list to hide the section.
- [ ] Check the city ("Tiranë / Tirana") in `text`.
- [ ] Optional: the header wordmark is typeset in Archivo Expanded to match the logo. To use the real logo file, export it as SVG into `assets/img/` and swap the `.brand` contents in both HTML files for an `<img>`.
- [ ] Add your real email to `site.contact.email` (an address you control, such as your new Gmail), and to the privacy policy if you change how you are contacted.
- [ ] Once the business is registered, add your business name, NIPT and address to section 1 of `privacy.html`.
- [ ] Keep written consent (a model release) from every person who appears in portfolio photos, such as the models on the magazine covers.

## Privacy, cookies and security

The site is built so that it needs **no cookie banner**: it sets no cookies, has no forms and loads nothing from other companies until a visitor chooses to.

- **Fonts are served from this site** (`assets/fonts/`, Archivo under the SIL Open Font License in `assets/fonts/OFL.txt`). Never add Google Fonts, Google Analytics, a Facebook pixel or any other third-party script: each one sends visitor data abroad and would require a consent banner.
- **YouTube and Vimeo videos load only after a click**, behind a notice that says the provider will receive the visitor’s data.
- **The one thing stored in the browser** is the language choice (`mafos:lang`). It is strictly necessary, so it needs no consent; the privacy policy explains it.
- **`privacy.html`** is the privacy policy in English and Albanian. Update it, and its date, whenever you add a new service (analytics, a contact form, a newsletter).
- **`404.html`** is shown, with a real 404 status, for any address that does not exist.
- **`_headers`** sets the security headers on Cloudflare, including a Content-Security-Policy that blocks scripts from anywhere but this site. If you ever add an outside service, it must be allowed there too. The hash in it belongs to the one-line script at the top of `404.html`: if you change that line, recompute the hash.
- **Every project has its own page**, built on every publish by `scripts/build-pages.js`: `mafos.pages.dev/work/<slug>` in English and `/sq/work/<slug>` in Albanian. Each has its own title, description and link-preview image, and the project is already in the HTML, so Google, WhatsApp and Facebook see it without running JavaScript. The preview image is `images/projects/<slug>/share.jpg` (1200×630 JPEG), which `add-project.cmd` makes from the cover; without it the general `assets/img/og.jpg` is used. Old `project.html?p=<slug>` links move to the new address by themselves. Opened from this computer, the site still uses `project.html?p=<slug>`, because the pre-built pages only exist online.
- **`robots.txt`** and a **sitemap** (built on every publish by `scripts/build-sitemap.js` from `site.url` in `content.js`) help search engines find every project.
- **Contact channels left empty** in `site.contact` are hidden everywhere. The email is empty until you have a real address you control.

## Publishing (automatic, free)

The site is live at **https://mafos.pages.dev** (Cloudflare Pages), with a backup copy at https://ribraima.github.io/mafos-website/ (GitHub Pages). Both are free. Every change that reaches the `main` branch on GitHub goes live on both by itself in about a minute:

```
edit files ──► publish.cmd ──► GitHub ──► check content ──► deploy ──► live site
                (or edit on github.com)        │
                                               └─ problem found? deploy stops, live site unchanged
```

- **From this computer:** make your changes, then double-click `publish.cmd`. It asks what you changed, saves a version and sends it to GitHub.
- **From anywhere:** open the repository on github.com, edit `content/content.js` or upload images in the browser, and commit. That publishes too. (Run `publish.cmd` once afterwards on this computer, or before your next local edit, so both copies stay in step. It pulls the web edits down first.)
- **Safety net:** before every deploy, `scripts/check-content.js` looks for typos in `content.js`, images that don't exist (file names are case-sensitive online) and duplicate slugs. If it finds a problem, the deploy stops, the live site stays as it was, and the reason is shown in the repository's **Actions** tab.
- **Every version is kept.** Any earlier state of the site can be brought back from the history on GitHub.
- **Your own domain:** buy one (e.g. mafos.al), then in Cloudflare open **Workers & Pages → mafos → Custom domains** and add it. HTTPS is free.
- **Cloudflare access:** the pipeline uses an API token named "Mafos website deploy" (Cloudflare Pages → Edit only), stored as the encrypted GitHub secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. To revoke it, delete it at dash.cloudflare.com/profile/api-tokens.

The pipeline is `.github/workflows/deploy.yml`. Only the site files (`index.html`, `project.html`, `assets/`, `content/`, `images/`) are published; this README, the scripts and the logo PDF are not.

## When to scale, and how

Don't do any of this until the trigger happens.

| When this happens | Do this | What changes |
| --- | --- | --- |
| Non-technical teammates need to add projects | Move content into `content.json` and add [Decap CMS](https://decapcms.org) (free, gives an admin page at `/admin`) | `loadContent()` fetches the JSON; nothing else |
| The home page also needs to rank, or there are 100+ projects | Move the pre-building to Astro or Eleventy | Same content and CSS; `render.js` becomes components |
| You want a contact form | Netlify Forms or Formspree | One `<form>` in `index.html` |
| The repository passes ~1 GB of images (roughly 500+ projects) | Move `images/projects/` to Cloudflare R2 (10 GB free) and have `add-project.ps1` upload there | Image paths only |
| A third language (e.g. Italian for diaspora clients) | Add `"it"` to `site.languages`, an `"it"` block in `text`, and `"it"` keys on project fields | Content only |

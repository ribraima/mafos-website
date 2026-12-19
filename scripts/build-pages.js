/*
 * Pre-builds one page per project and language from project.html and
 * content/content.js, so Google, WhatsApp, Facebook and Instagram can read
 * each project without running JavaScript:
 *   work/<slug>.html     English (the default language)  -> mafos.pages.dev/work/<slug>
 *   sq/work/<slug>.html  Albanian                         -> mafos.pages.dev/sq/work/<slug>
 * Each page has its own title, description, link-preview image and address,
 * and the project itself already in the HTML. The markup comes from
 * assets/js/render.js, the same file the browser uses.
 * Runs on every publish (deploy.yml), on the copy of the site in _site:
 *   node scripts/build-pages.js _site
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { createRenderer, escapeHtml } = require("../assets/js/render.js");

const root = path.resolve(__dirname, "..");
const siteDir = path.resolve(process.argv[2] || path.join(root, "_site"));

const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, "content", "content.js"), "utf8"), sandbox);
const content = sandbox.window.SITE_CONTENT;
const { site } = content;

const base = String(site.url || "").replace(/\/$/, "");
if (!base) {
  console.error("content.js has no site.url, so project pages were not built.");
  process.exit(1);
}

const template = fs.readFileSync(path.join(siteDir, "project.html"), "utf8");
const state = { content, lang: site.defaultLang };
const r = createRenderer(state, { built: true });
const LOCALES = { en: "en_US", sq: "sq_AL" };

// Replaces exactly one match, so a changed template stops the build instead of
// quietly publishing pages without their title or preview image.
function replaceOnce(html, pattern, replacement, what) {
  const matches = html.match(new RegExp(pattern.source, `${pattern.flags.replace("g", "")}g`)) || [];
  if (matches.length !== 1) throw new Error(`project.html: expected one ${what}, found ${matches.length}.`);
  return html.replace(pattern, replacement);
}

function previewImage(project) {
  const share = `images/projects/${project.slug}/share.jpg`;
  if (fs.existsSync(path.join(root, share))) return { url: `${base}/${share}`, width: 1200, height: 630 };
  return { url: `${base}/assets/img/og.jpg`, width: 1200, height: 630 };
}

function buildPage(project, lang) {
  state.lang = lang;
  const own = r.builtPath(project, lang);
  const baseHref = "../".repeat(own.split("/").length - 1);
  const title = r.tr(project.title);
  const category = r.categoryBySlug(project.category);
  const pageTitle = `${title} — ${r.brandTitle()}`;
  const description =
    r.tr(project.summary) ||
    [title, category ? r.tr(category.label) : "", r.brandTitle()].filter(Boolean).join(" · ");
  const image = previewImage(project);
  const e = escapeHtml;

  const head = [
    `<link rel="canonical" href="${e(r.projectAddress(project, lang))}">`,
    ...site.languages.map((l) => `<link rel="alternate" hreflang="${l}" href="${e(r.projectAddress(project, l))}">`),
    `<link rel="alternate" hreflang="x-default" href="${e(r.projectAddress(project, site.defaultLang))}">`,
    `<meta property="og:title" content="${e(pageTitle)}">`,
    `<meta property="og:description" content="${e(description)}">`,
    `<meta property="og:url" content="${e(r.projectAddress(project, lang))}">`,
    `<meta property="og:locale" content="${LOCALES[lang] || lang}">`,
    `<meta property="og:image" content="${e(image.url)}">`,
    `<meta property="og:image:width" content="${image.width}">`,
    `<meta property="og:image:height" content="${image.height}">`,
    `<meta property="og:image:alt" content="${e(title)}">`,
  ].join("\n  ");

  const links = {
    whatsapp: site.contact.whatsapp && r.whatsappUrl(r.ui("whatsapp.general", { brand: site.name })),
    email: site.contact.email && `mailto:${site.contact.email}`,
    instagram: site.contact.instagram && `https://instagram.com/${site.contact.instagram}`,
  };

  let html = template;
  html = replaceOnce(html, /<html lang="[^"]*">/, `<html lang="${lang}">`, "<html lang>");
  // Relative links (styles, images, scripts) then work from work/ and sq/work/, on both hosts.
  html = replaceOnce(html, /<meta charset="utf-8">/, `<meta charset="utf-8">\n  <base href="${baseHref}">`, "charset meta");
  html = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${e(pageTitle)}</title>`, "<title>");
  html = replaceOnce(html, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${e(description)}">`, "description meta");
  html = replaceOnce(
    html,
    /<meta property="og:image" content="[^"]*">\s*<meta property="og:image:width" content="\d+">\s*<meta property="og:image:height" content="\d+">/,
    head,
    "og:image block"
  );
  html = replaceOnce(
    html,
    /<body data-page="project">/,
    `<body data-page="project" data-slug="${e(project.slug)}" data-page-lang="${lang}">`,
    "<body>"
  );
  html = replaceOnce(
    html,
    /<div class="container" data-project><\/div>/,
    () => `<div class="container" data-project>${r.projectHtml(project)}\n    </div>`,
    "project container"
  );

  // With <base>, "#main" would mean the home page; point the skip link at this page.
  html = replaceOnce(html, /href="#main"/, `href="${own}#main"`, "skip link");

  // Interface words in the page's language, as app.js would fill them in.
  html = html.replace(/(<(\w+)[^>]*\sdata-i18n="([\w.]+)"[^>]*>)[^<]*(<\/\2>)/g, (_, open, tag, key, close) =>
    `${open}${e(r.ui(key, { brand: site.name }))}${close}`
  );
  html = html.replace(/<[^>]+\sdata-i18n-aria="([\w.]+)"[^>]*>/g, (tag, key) =>
    tag.replace(/aria-label="[^"]*"/, `aria-label="${e(r.ui(key))}"`)
  );
  html = html.replace(/<a[^>]+\sdata-link="(\w+)"[^>]*>/g, (tag, kind) =>
    links[kind] ? tag.replace(/href="[^"]*"/, `href="${e(links[kind])}"`) : tag.replace(/<a/, "<a hidden")
  );
  return { file: path.join(siteDir, `${own}.html`), html };
}

let count = 0;
for (const lang of site.languages) {
  for (const project of content.projects) {
    const { file, html } = buildPage(project, lang);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
    count += 1;
  }
}

// Tells app.js that every project now has its own page, so links point there.
fs.appendFileSync(path.join(siteDir, "content", "content.js"), "\nwindow.SITE_BUILT = true;\n");
console.log(`Project pages: ${count} (${content.projects.length} projects × ${site.languages.length} languages).`);

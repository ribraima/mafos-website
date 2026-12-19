/*
 * Writes sitemap.xml for search engines: the home page, the privacy page and
 * every project's own page in every language. Runs on every publish (deploy.yml).
 * Usage: node scripts/build-sitemap.js <output file>
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { createRenderer } = require("../assets/js/render.js");

const root = path.resolve(__dirname, "..");
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(root, "content", "content.js"), "utf8"), sandbox);
const content = sandbox.window.SITE_CONTENT;
const { site, projects } = content;

const base = String(site.url || "").replace(/\/$/, "");
if (!base) {
  console.error("content.js has no site.url, so no sitemap was written.");
  process.exit(1);
}

const r = createRenderer({ content, lang: site.defaultLang }, { built: true });
const today = new Date().toISOString().slice(0, 10);
const escapeXml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const urls = ["", "privacy", ...site.languages.flatMap((lang) => projects.map((p) => r.builtPath(p, lang)))];

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map((u) => `  <url><loc>${escapeXml(`${base}/${u}`)}</loc><lastmod>${today}</lastmod></url>`),
  "</urlset>",
  "",
].join("\n");

fs.writeFileSync(process.argv[2] || path.join(root, "sitemap.xml"), xml);
console.log(`Sitemap: ${urls.length} pages.`);

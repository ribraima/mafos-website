/*
 * Mafos Design — page markup, shared by the browser (assets/js/app.js) and the
 * publish step (scripts/build-pages.js). Because both use this one file, the
 * pre-built project pages that Google and WhatsApp read are the same pages
 * visitors see.
 * Plain JavaScript with no dependencies; it never touches the page itself.
 */
(function (root) {
  "use strict";

  const escapeHtml = (value) =>
    String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

  // How wide each image is shown, so the browser can pick the right web copy.
  const CARD_SIZES = "(max-width: 560px) 50vw, (max-width: 1240px) 33vw, 400px";
  const GALLERY_SIZES = "(max-width: 1240px) 100vw, 1120px";

  const WHATSAPP_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M12 2.6a9.4 9.4 0 0 0-8.1 14.2L2.6 21.4l4.7-1.2A9.4 9.4 0 1 0 12 2.6z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
    <path fill="currentColor" d="M9.1 7.4c-.2 0-.6.1-.9.4-.3.3-1.1 1-1.1 2.5s1.1 2.9 1.2 3.1c.2.2 2.1 3.2 5.1 4.4 2.5 1 3 .8 3.5.7.5-.1 1.7-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.4l-2-1c-.3-.1-.5-.2-.7.1l-.9 1.1c-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.8-.8-1.4-1.7-1.6-2-.2-.3 0-.4.1-.6l.4-.5.3-.5c.1-.2 0-.4 0-.5l-.9-2.3c-.2-.6-.5-.5-.7-.5h-.5z"/>
  </svg>`;

  /*
   * state: { content, lang }. It is read on every call, so a language switch
   * applies straight away.
   * env:   { built, reducedMotion(), nativeShare() }
   *   built: the site was published by the pipeline, so every project also has
   *   its own pre-built page (work/<slug>, sq/work/<slug>).
   */
  function createRenderer(state, env = {}) {
    const site = () => state.content.site;

    // A content field is either a plain value or { en: ..., sq: ... }.
    function pick(value) {
      if (value == null || typeof value !== "object" || Array.isArray(value)) return value;
      return value[state.lang] ?? value[site().defaultLang];
    }
    const tr = (value) => String(pick(value) ?? "");

    // Interface text from content.text, with {placeholders} filled in.
    function ui(key, vars = {}) {
      const { text } = state.content;
      const raw = text[state.lang]?.[key] ?? text[site().defaultLang]?.[key] ?? key;
      return raw.replace(/\{(\w+)\}/g, (_, name) => vars[name] ?? "");
    }

    const brandTitle = () => `${site().name} ${site().descriptor}`.trim();
    const categoryBySlug = (slug) => state.content.categories.find((c) => c.slug === slug);
    const galleryOf = (project) => (project.images && project.images.length ? project.images : [project.cover]);
    const isEmbed = (item) => Boolean(item && item.embed);
    const isVideo = (item) => Boolean(item && item.video);

    // Where a pre-built project page lives, relative to the site root.
    const builtPath = (project, lang = state.lang) =>
      `${lang === site().defaultLang ? "" : `${lang}/`}work/${encodeURIComponent(project.slug)}`;

    // The link used inside the site. Opened from disk or a test copy, only project.html exists.
    const projectPath = (project, lang = state.lang) =>
      env.built ? builtPath(project, lang) : `project.html?p=${encodeURIComponent(project.slug)}`;

    // The full public address: for sharing, search engines and link previews.
    const projectAddress = (project, lang = state.lang) => `${String(site().url || "").replace(/\/$/, "")}/${builtPath(project, lang)}`;

    function whatsappUrl(message) {
      return `https://wa.me/${site().contact.whatsapp}?text=${encodeURIComponent(message)}`;
    }

    // An image is a plain path (placeholders, hand-added files) or the object that
    // scripts/add-project.ps1 writes: { src, srcset, width, height }.
    function imageAttrs(image, sizes) {
      if (!image || typeof image === "string") return `src="${escapeHtml(image || "")}" width="800" height="1000"`;
      const srcset = image.srcset ? ` srcset="${escapeHtml(image.srcset)}" sizes="${sizes}"` : "";
      return `src="${escapeHtml(image.src)}"${srcset} width="${Number(image.width) || 800}" height="${Number(image.height) || 1000}"`;
    }

    // YouTube and Vimeo links become privacy-friendly player URLs; anything else is ignored.
    function embedUrl(link) {
      const youtube = /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/.exec(link);
      if (youtube) return `https://www.youtube-nocookie.com/embed/${youtube[1]}`;
      const vimeo = /vimeo\.com\/(?:video\/)?(\d+)/.exec(link);
      if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}?dnt=1`;
      console.warn(`[content] Unsupported video link: ${link}`);
      return null;
    }

    function cardHtml(project) {
      const category = categoryBySlug(project.category);
      const title = tr(project.title);
      return `
      <a class="card" href="${projectPath(project)}">
        <div class="card-media">
          <img ${imageAttrs(project.cover, CARD_SIZES)} alt="${escapeHtml(title)}" loading="lazy" decoding="async">
          ${project.sample ? `<span class="badge">${escapeHtml(ui("work.sample"))}</span>` : ""}
        </div>
        <div class="card-body">
          <h3 class="card-title">${escapeHtml(title)}</h3>
          <p class="card-meta">${escapeHtml(category ? tr(category.label) : "")}${project.year ? ` · ${project.year}` : ""}</p>
        </div>
      </a>`;
    }

    function nextProject(current) {
      const { projects } = state.content;
      const sameCategory = projects.filter((p) => p.category === current.category);
      const pool = sameCategory.length > 1 ? sameCategory : projects;
      if (pool.length < 2) return null;
      return pool[(pool.indexOf(current) + 1) % pool.length];
    }

    const fact = (label, value) => (value ? `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>` : "");

    // Phones get the system share sheet; computers (and pre-built pages) get WhatsApp + copy link.
    function shareHtml(project, title) {
      const url = projectAddress(project);
      const text = ui("share.text", { title, brand: brandTitle() });
      const first = env.nativeShare && env.nativeShare()
        ? `<button type="button" class="share-btn" data-share-native>${escapeHtml(ui("share.native"))}</button>`
        : `<a class="share-btn" href="https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}" target="_blank" rel="noopener">${WHATSAPP_ICON}<span>WhatsApp</span></a>`;
      return `<div class="share" role="group" aria-label="${escapeHtml(ui("share.label"))}" data-share-url="${escapeHtml(url)}" data-share-title="${escapeHtml(title)}" data-share-text="${escapeHtml(text)}">
        <span class="share-label">${escapeHtml(ui("share.label"))}</span>
        ${first}
        <button type="button" class="share-btn" data-share-copy>${escapeHtml(ui("share.copy"))}</button>
        <span class="share-status" role="status"></span>
      </div>`;
    }

    // Everything inside <div data-project> on a project page.
    function projectHtml(project) {
      const title = tr(project.title);
      const category = categoryBySlug(project.category);
      const media = galleryOf(project);
      const highlights = pick(project.highlights) || [];
      const next = nextProject(project);
      const reducedMotion = env.reducedMotion ? env.reducedMotion() : false;

      let pictureIndex = -1;
      const mediaHtml = (item, i) => {
        if (isVideo(item)) {
          // Short render animations play silently on a loop, like a moving image.
          const ratio = item.width && item.height ? item.width / item.height : 16 / 9;
          return `<figure class="clip" style="--ratio: ${ratio.toFixed(4)}">
          <video src="${escapeHtml(item.video)}"${item.poster ? ` poster="${escapeHtml(item.poster)}"` : ""} width="${Number(item.width) || 1280}" height="${Number(item.height) || 720}" muted loop playsinline controls preload="metadata"${reducedMotion ? "" : " autoplay"}></video>
        </figure>`;
        }
        if (isEmbed(item)) {
          // The player loads only after a click, so YouTube or Vimeo receive nothing until the visitor chooses.
          const src = embedUrl(item.embed);
          const host = src && src.includes("vimeo") ? "Vimeo" : "YouTube";
          return src
            ? `<figure class="embed"><button type="button" class="embed-consent" data-embed-src="${escapeHtml(src)}" data-embed-title="${escapeHtml(title)}">
              <span class="embed-play" aria-hidden="true">▶</span>
              <span class="embed-label">${escapeHtml(ui("video.play", { host }))}</span>
              <span class="embed-note">${escapeHtml(ui("video.note", { host }))}</span>
            </button></figure>`
            : "";
        }
        pictureIndex += 1;
        // The ratio lets tall images shrink to fit the screen height instead of filling the width.
        const ratio = item && item.width && item.height ? item.width / item.height : 0.8;
        return `<figure><button type="button" class="zoom" data-zoom="${pictureIndex}" style="--ratio: ${ratio.toFixed(4)}" aria-label="${escapeHtml(ui("project.zoom"))}">
          <img ${imageAttrs(item, GALLERY_SIZES)} alt="${escapeHtml(`${title} — ${pictureIndex + 1}`)}"${i > 0 ? ' loading="lazy"' : ""} decoding="async">
        </button></figure>`;
      };

      return `
      <a class="back-link" href="index.html?c=${encodeURIComponent(project.category)}#work">← ${escapeHtml(ui("project.back"))}</a>
      <header class="project-head">
        <p class="eyebrow">${escapeHtml(category ? tr(category.label) : "")}</p>
        <h1 class="project-title">${escapeHtml(title)}</h1>
        ${project.summary ? `<p class="project-summary">${escapeHtml(tr(project.summary))}</p>` : ""}
        ${highlights.length ? `<ul class="project-highlights">${highlights.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : ""}
        <dl class="project-facts">
          ${fact(ui("project.client"), tr(project.client))}
          ${fact(ui("project.year"), project.year)}
        </dl>
        ${shareHtml(project, title)}
        ${project.sample ? `<p class="sample-note">${escapeHtml(ui("project.sampleNote"))}</p>` : ""}
      </header>
      <div class="project-gallery">
        ${media.map(mediaHtml).join("")}
      </div>
      <section class="project-cta">
        <h2>${escapeHtml(ui("project.ctaTitle"))}</h2>
        <a class="btn btn-dark" href="${whatsappUrl(ui("whatsapp.project", { title }))}" target="_blank" rel="noopener">${escapeHtml(ui("project.ctaButton"))}</a>
      </section>
      ${
        next
          ? `<a class="next-project" href="${projectPath(next)}"><span>${escapeHtml(ui("project.next"))}</span><strong>${escapeHtml(tr(next.title))} →</strong></a>`
          : ""
      }`;
    }

    return {
      pick, tr, ui, brandTitle, categoryBySlug, galleryOf, isEmbed, isVideo,
      builtPath, projectPath, projectAddress, whatsappUrl, imageAttrs, embedUrl,
      cardHtml, projectHtml,
    };
  }

  const api = { createRenderer, escapeHtml, WHATSAPP_ICON, CARD_SIZES, GALLERY_SIZES };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.MafosRender = api;
})(typeof window !== "undefined" ? window : globalThis);

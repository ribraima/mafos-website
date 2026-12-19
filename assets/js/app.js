/*
 * Mafos Design — site script.
 * Plain JavaScript: no build step, no dependencies. Open index.html and it works.
 * All words, projects and categories come from content/content.js; the page
 * markup itself comes from assets/js/render.js (shared with the publish step).
 */
(() => {
  "use strict";

  const LANG_KEY = "mafos:lang";
  const state = { content: null, lang: "en", category: "all" };
  const lightbox = { pictures: [], index: 0, title: "" };

  /* ---------- Content source ----------
   * The only place that knows where content comes from. To move content into a
   * JSON file or a headless CMS later, change this function and nothing else.
   */
  function loadContent() {
    if (!window.SITE_CONTENT) {
      return Promise.reject(new Error("content/content.js did not load. Check it for a typo (a missing comma or quote)."));
    }
    if (!window.MafosRender) {
      return Promise.reject(new Error("assets/js/render.js did not load."));
    }
    return Promise.resolve(window.SITE_CONTENT);
  }

  /* ---------- Helpers ---------- */
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Phones get the system share sheet; computers get WhatsApp + copy link.
  const canNativeShare = () => Boolean(navigator.share) && window.matchMedia("(pointer: coarse)").matches;

  const { escapeHtml, WHATSAPP_ICON } = window.MafosRender || {};
  const render$ = window.MafosRender
    ? window.MafosRender.createRenderer(state, {
        // The pipeline marks the published copy of content.js; there, every project has its own page.
        built: Boolean(window.SITE_BUILT),
        reducedMotion: prefersReducedMotion,
        nativeShare: canNativeShare,
      })
    : null;
  const { pick, tr, ui, brandTitle, galleryOf, isEmbed, isVideo, projectPath, projectAddress, whatsappUrl, cardHtml, projectHtml } =
    render$ || {};

  const getParam = (name) => new URLSearchParams(location.search).get(name);

  // Updates the address bar without reloading. Some browsers refuse this for
  // pages opened straight from disk (file://); the page still works.
  function setAddress(url) {
    try {
      history.replaceState(null, "", url);
    } catch {
      /* ignore */
    }
  }

  function setParam(name, value) {
    try {
      const url = new URL(location.href);
      if (value) url.searchParams.set(name, value);
      else url.searchParams.delete(name);
      setAddress(url);
    } catch {
      /* ignore */
    }
  }

  function readSavedLang() {
    try {
      return localStorage.getItem(LANG_KEY);
    } catch {
      return null;
    }
  }

  function saveLang(lang) {
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      /* private mode or blocked storage: the choice just isn't remembered */
    }
  }

  // Copies straight away while the click still counts as the visitor's action
  // (works everywhere, also from disk). The clipboard API is the backup: some
  // browsers leave it waiting on a permission prompt, so it gets a time limit.
  function copyText(text) {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.className = "offscreen";
    document.body.append(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      /* fall through to the clipboard API */
    }
    area.remove();
    if (ok || !navigator.clipboard) return Promise.resolve(ok);
    const timeout = new Promise((resolve) => setTimeout(() => resolve(false), 1500));
    return Promise.race([navigator.clipboard.writeText(text).then(() => true, () => false), timeout]);
  }

  /* ---------- Floating WhatsApp button (every page) ---------- */
  function createWhatsappFloat() {
    if (!state.content.site.contact.whatsapp || $(".wa-float")) return;
    const button = document.createElement("a");
    button.className = "wa-float";
    button.target = "_blank";
    button.rel = "noopener";
    button.dataset.link = "whatsapp";
    button.dataset.i18nAria = "whatsapp.float";
    button.innerHTML = WHATSAPP_ICON;
    document.body.append(button);
  }

  // The button steps aside while a section that already has a WhatsApp button
  // (contact, project call-to-action) or the footer is on screen.
  let floatWatcher = null;
  function watchWhatsappFloat() {
    const button = $(".wa-float");
    if (!button || !("IntersectionObserver" in window)) return;
    floatWatcher?.disconnect();
    const visible = new Set();
    floatWatcher = new IntersectionObserver((entries) => {
      entries.forEach((entry) => (entry.isIntersecting ? visible.add(entry.target) : visible.delete(entry.target)));
      button.classList.toggle("is-away", visible.size > 0);
    });
    $$("#contact, .project-cta, .site-footer").forEach((el) => floatWatcher.observe(el));
  }

  /* ---------- Content checks (shown in the browser console) ---------- */
  function checkContent(content) {
    const categories = new Set(content.categories.map((c) => c.slug));
    const seen = new Set();
    content.projects.forEach((p) => {
      if (seen.has(p.slug)) console.warn(`[content] Two projects use the slug "${p.slug}". Each needs its own.`);
      seen.add(p.slug);
      if (!categories.has(p.category)) console.warn(`[content] Project "${p.slug}" uses unknown category "${p.category}".`);
      if (!p.cover) console.warn(`[content] Project "${p.slug}" has no cover image.`);
    });
  }

  /* ---------- Shared: text, language switch, contact links ---------- */
  function renderShared() {
    const { site } = state.content;
    document.documentElement.lang = state.lang;

    $$("[data-i18n]").forEach((el) => {
      el.textContent = ui(el.dataset.i18n, { brand: site.name });
    });
    $$("[data-i18n-aria]").forEach((el) => el.setAttribute("aria-label", ui(el.dataset.i18nAria)));
    $$("[data-brand-name]").forEach((el) => (el.textContent = site.name));
    $$("[data-brand-sub]").forEach((el) => (el.textContent = site.descriptor));
    $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

    // A contact channel left empty in content.js is hidden everywhere instead of linking nowhere.
    const links = {
      whatsapp: site.contact.whatsapp && whatsappUrl(ui("whatsapp.general", { brand: site.name })),
      email: site.contact.email && `mailto:${site.contact.email}`,
      instagram: site.contact.instagram && `https://instagram.com/${site.contact.instagram}`,
    };
    $$("[data-link]").forEach((el) => {
      const href = links[el.dataset.link];
      el.hidden = !href;
      if (href) el.href = href;
    });
    $$("[data-contact-value]").forEach((el) => (el.textContent = site.contact[el.dataset.contactValue] || "—"));

    // Long bilingual pages (privacy) carry both languages; show the one in use.
    $$("[data-lang-block]").forEach((el) => (el.hidden = el.dataset.langBlock !== state.lang));
    $$("[data-if]").forEach((el) => (el.hidden = !site.contact[el.dataset.if]));

    $$("[data-contact-meta]").forEach((el) => {
      el.textContent = [site.contact.email, site.contact.phone, ui("contact.city")].filter(Boolean).join("  ·  ");
    });

    const switcher = $("[data-lang-switch]");
    if (switcher) {
      switcher.innerHTML = site.languages
        .map((code) => `<button type="button" data-lang="${code}" aria-pressed="${code === state.lang}">${code.toUpperCase()}</button>`)
        .join("");
    }
  }

  /* ---------- Home page ---------- */
  function renderHome() {
    document.title = `${brandTitle()} — ${ui("meta.homeTitle")}`;
    renderWork();
    renderPackages();
    renderServices();
  }

  function renderWork() {
    const { categories, projects } = state.content;
    const counts = {};
    projects.forEach((p) => (counts[p.category] = (counts[p.category] || 0) + 1));

    const filters = [{ slug: "all", label: ui("work.all"), count: projects.length }].concat(
      categories.filter((c) => counts[c.slug]).map((c) => ({ slug: c.slug, label: tr(c.label), count: counts[c.slug] }))
    );

    const filterBar = $("[data-filters]");
    filterBar.setAttribute("aria-label", ui("work.filterLabel"));
    filterBar.innerHTML = filters
      .map(
        (f) => `<button type="button" class="chip" data-filter="${f.slug}" aria-pressed="${f.slug === state.category}">
          ${escapeHtml(f.label)}<span class="chip-count">${f.count}</span>
        </button>`
      )
      .join("");

    const shown = state.category === "all" ? projects : projects.filter((p) => p.category === state.category);
    $("[data-grid]").innerHTML = shown.length
      ? shown.map(cardHtml).join("")
      : `<p class="empty">${escapeHtml(ui("work.empty"))}</p>`;
  }

  function renderPackages() {
    const section = $("[data-packages-section]");
    if (!section) return;
    const packages = state.content.packages || [];
    section.hidden = packages.length === 0;

    $("[data-packages]").innerHTML = packages
      .map((pkg) => {
        const name = tr(pkg.name);
        const items = pick(pkg.includes) || [];
        return `
        <article class="package${pkg.highlight ? " is-highlight" : ""}">
          ${pkg.highlight ? `<p class="package-flag">${escapeHtml(ui("packages.highlight"))}</p>` : ""}
          <h3>${escapeHtml(name)}</h3>
          <p class="package-for">${escapeHtml(tr(pkg.for))}</p>
          <ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>
          <p class="package-price">${escapeHtml(ui("packages.price"))}</p>
          <a class="btn ${pkg.highlight ? "btn-light" : "btn-primary"}" href="${whatsappUrl(ui("whatsapp.package", { name }))}" target="_blank" rel="noopener">${escapeHtml(ui("packages.cta"))}</a>
        </article>`;
      })
      .join("");
  }

  function renderServices() {
    const list = $("[data-services]");
    if (!list) return;
    list.innerHTML = state.content.categories
      .map(
        (c) => `<li><a href="index.html?c=${encodeURIComponent(c.slug)}#work">
          <strong>${escapeHtml(tr(c.label))}</strong>
          <span>${escapeHtml(tr(c.description))}</span>
        </a></li>`
      )
      .join("");
  }

  /* ---------- Project page ----------
   * Two ways in: project.html?p=<slug> (works anywhere, also from disk) and the
   * pre-built pages work/<slug> and sq/work/<slug>, which carry data-slug and
   * data-page-lang on <body> and already contain the project for search engines.
   * Either way the browser draws it again here, in the visitor's language.
   */
  const currentSlug = () => getParam("p") || document.body.dataset.slug;

  function renderProject() {
    const root = $("[data-project]");
    const project = state.content.projects.find((p) => p.slug === currentSlug());

    if (!project) {
      setNoindex();
      document.title = `${ui("project.notFound")} — ${brandTitle()}`;
      root.innerHTML = `
        <div class="not-found">
          <h1 class="project-title">${escapeHtml(ui("project.notFound"))}</h1>
          <a class="btn btn-primary" href="index.html#work">${escapeHtml(ui("project.back"))}</a>
        </div>`;
      return;
    }

    const title = tr(project.title);
    document.title = `${title} — ${brandTitle()}`;
    setCanonical(projectAddress(project));
    const float = $(".wa-float");
    if (float && !float.hidden) float.href = whatsappUrl(ui("whatsapp.project", { title }));
    lightbox.pictures = galleryOf(project).filter((item) => !isEmbed(item) && !isVideo(item));
    lightbox.title = title;
    root.innerHTML = projectHtml(project);

    // On a pre-built page, the address follows the language shown (work/… or sq/work/…).
    if (document.body.dataset.slug) setAddress(new URL(projectPath(project), document.baseURI));
  }

  /* ---------- Full-screen image viewer (project page) ---------- */
  function showPicture(index) {
    const dialog = $("[data-lightbox]");
    const count = lightbox.pictures.length;
    lightbox.index = (index + count) % count;
    const picture = lightbox.pictures[lightbox.index];
    const img = $(".lightbox-image", dialog);
    img.removeAttribute("srcset");
    if (picture && typeof picture === "object" && picture.srcset) {
      img.sizes = "100vw";
      img.srcset = picture.srcset;
    }
    img.src = typeof picture === "string" ? picture : picture.src;
    img.alt = `${lightbox.title} — ${lightbox.index + 1}`;
    $(".lightbox-count", dialog).textContent = `${lightbox.index + 1} / ${count}`;
    dialog.classList.toggle("is-single", count < 2);
  }

  function openLightbox(index) {
    const dialog = $("[data-lightbox]");
    if (!dialog || !lightbox.pictures.length) return;
    showPicture(index);
    document.documentElement.classList.add("lightbox-open");
    dialog.showModal();
  }

  /* ---------- Search engines ---------- */
  function setNoindex() {
    if ($('meta[name="robots"]')) return;
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex";
    document.head.append(meta);
  }

  function setCanonical(url) {
    if (!state.content.site.url) return;
    let link = $('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.append(link);
    }
    link.href = url;
  }

  /* ---------- Wiring ---------- */
  function render() {
    renderShared();
    const page = document.body.dataset.page;
    if (page === "project") renderProject();
    else if (page === "home") renderHome();
    else document.title = `${ui(`${page}.title`)} — ${brandTitle()}`;
    watchWhatsappFloat();
  }

  function closeMenu() {
    document.body.classList.remove("menu-open");
    $(".menu-toggle")?.setAttribute("aria-expanded", "false");
  }

  let copyStatusTimer = 0;

  function bindEvents() {
    document.addEventListener("click", (event) => {
      const langButton = event.target.closest("[data-lang]");
      if (langButton) {
        state.lang = langButton.dataset.lang;
        saveLang(state.lang);
        setParam("lang", null);
        render();
        $(`[data-lang="${state.lang}"]`)?.focus();
        return;
      }

      const chip = event.target.closest("[data-filter]");
      if (chip) {
        state.category = chip.dataset.filter;
        setParam("c", state.category === "all" ? null : state.category);
        renderWork();
        $(`[data-filter="${state.category}"]`)?.focus();
        return;
      }

      const share = event.target.closest(".share");
      if (share && event.target.closest("[data-share-native]")) {
        const { shareTitle, shareText, shareUrl } = share.dataset;
        navigator.share({ title: shareTitle, text: shareText, url: shareUrl }).catch(() => {
          /* the visitor closed the share sheet */
        });
        return;
      }
      if (share && event.target.closest("[data-share-copy]")) {
        const status = $(".share-status", share);
        copyText(share.dataset.shareUrl).then((ok) => {
          status.textContent = ui(ok ? "share.copied" : "share.copyFailed");
          clearTimeout(copyStatusTimer);
          copyStatusTimer = setTimeout(() => (status.textContent = ""), 2500);
        });
        return;
      }

      const consent = event.target.closest("[data-embed-src]");
      if (consent) {
        const frame = document.createElement("iframe");
        frame.src = `${consent.dataset.embedSrc}${consent.dataset.embedSrc.includes("?") ? "&" : "?"}autoplay=1`;
        frame.title = consent.dataset.embedTitle;
        frame.allow = "autoplay; fullscreen; picture-in-picture";
        frame.allowFullscreen = true;
        consent.replaceWith(frame);
        return;
      }

      const zoom = event.target.closest("[data-zoom]");
      if (zoom) {
        openLightbox(Number(zoom.dataset.zoom));
        return;
      }

      const dialog = event.target.closest("[data-lightbox]");
      if (dialog) {
        if (event.target.closest("[data-lightbox-prev]")) showPicture(lightbox.index - 1);
        else if (event.target.closest("[data-lightbox-next]")) showPicture(lightbox.index + 1);
        else if (event.target.closest("[data-lightbox-close]") || event.target === dialog) dialog.close();
        return;
      }

      const menuToggle = event.target.closest(".menu-toggle");
      if (menuToggle) {
        const open = document.body.classList.toggle("menu-open");
        menuToggle.setAttribute("aria-expanded", String(open));
        return;
      }

      if (event.target.closest(".site-nav a")) closeMenu();
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
      if ($("[data-lightbox]")?.open) {
        if (event.key === "ArrowLeft") showPicture(lightbox.index - 1);
        if (event.key === "ArrowRight") showPicture(lightbox.index + 1);
      }
    });

    $("[data-lightbox]")?.addEventListener("close", () => document.documentElement.classList.remove("lightbox-open"));
  }

  function init(content) {
    state.content = content;
    checkContent(content);

    const { site, categories } = content;
    // Address (?lang=) first, then the visitor's earlier choice, then the page's own language.
    state.lang =
      [getParam("lang"), readSavedLang(), document.body.dataset.pageLang].find((code) => site.languages.includes(code)) ||
      site.defaultLang;

    // On the published site, old project.html?p=… links move to the project's own page.
    if (window.SITE_BUILT && document.body.dataset.page === "project" && !document.body.dataset.slug) {
      const project = content.projects.find((p) => p.slug === getParam("p"));
      if (project) {
        location.replace(new URL(projectPath(project), document.baseURI));
        return;
      }
    }

    const requested = getParam("c");
    state.category = categories.some((c) => c.slug === requested) ? requested : "all";

    bindEvents();
    createWhatsappFloat();
    render();
  }

  loadContent()
    .then(init)
    .catch((error) => {
      console.error(error);
      const target = $("[data-grid]") || $("[data-project]");
      if (target) target.innerHTML = `<p class="empty">${String(error.message).replace(/</g, "&lt;")}</p>`;
    });
})();

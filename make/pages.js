#!/usr/bin/env node
/* ============================================================
   pages.js — writes a file for every public page of a one-page app, so
   each has its words, title, description and picture without JavaScript.
   It runs the app's own script, asks for its pages, and keeps what the
   templates render. Plain Node, no packages.

     node make/pages.js DIST RENDER_JS       run by the Makefile

   DIST holds index.html (the composed layout) with app.js and app.css.
   RENDER_JS is the script with the online blocks deleted: the rows are put
   where loadLocal finds them, and nothing calls out.

   Environment:
     SITE_URL   the address of the home page, ending in /
     SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, DB_ENV
                read the rows from here; without them, the demo's are used
     NOINDEX    yes: keep everything out of search engines
     EMPTY      yes: allow a build that finds no rows

   The app's script gives:
     PUBLIC_MODELS     { model: "columns" } to read, as for loadPublic
     publicPages()     [{ path: "makers/ada/", updated: "2026-01-31T…" }]
     oldAddresses()    [{ from, to }], paths that have moved   (optional)
     PRIVATE_PAGES     ["manage/"]: files without content, so the address
                       answers 200; not for search engines     (optional)
   and its routes answer with pages (js/head.js). Each view is a global
   named after its element: <div id="maker"></div> is `maker`.

   Writes: path/index.html for each, 404.html, a page that leads on for
   each old address, sitemap.xml and robots.txt. It stops, and so nothing
   is deployed, when the rows can't be read or a page lacks its title,
   description, picture, single <h1>, or an image's alt text.
   ============================================================ */

const fs = require("fs"), path = require("path"), vm = require("vm"), crypto = require("crypto");
const [dist, renderJs] = process.argv.slice(2);
const env = process.env, hidden = env.NOINDEX === "yes", siteUrl = env.SITE_URL || "";

function stop(message) { console.error("pages: " + message); process.exit(1); }
if (!/^https?:\/\/[^/]+\/(.*\/)?$/.test(siteUrl)) stop("SITE_URL must be a whole address ending in /, not '" + siteUrl + "'");

// our own css and js carry their contents' hash, so a new page never meets an old cached file
const layout = fs.readFileSync(path.join(dist, "index.html"), "utf8").replace(/"(app\.(?:css|js))"/g, (all, file) =>
  '"' + file + "?v=" + crypto.createHash("sha256").update(fs.readFileSync(path.join(dist, file))).digest("hex").slice(0, 10) + '"');
if (!/<!-- head-start -->[\s\S]*<!-- head-end -->/.test(layout)) stop("the layout has no <!-- head-start --> … <!-- head-end -->");

/* ---- Just enough of a browser for mounts to render into ---- */

const roots = {}, nothing = () => {};
function element() {
  return { innerHTML: "", style: {}, dataset: {}, classList: { add: nothing, remove: nothing, toggle: nothing, contains: () => false },
    firstChild: null, hasAttribute: () => false, getAttribute: () => null, setAttribute: nothing, removeAttribute: nothing,
    addEventListener: nothing, querySelector: () => null, querySelectorAll: () => [], focus: nothing,
    insertAdjacentHTML: nothing, appendChild(node) { this.innerHTML = node.html; } };
}
function template() {            // what patch() parses into: one node holding the markup
  const node = { html: "", nextSibling: null };
  return { set innerHTML(html) { node.html = html; }, content: { firstChild: node } };
}
const site = new URL(siteUrl), stored = {};
const page = {
  console, URL, URLSearchParams, TextEncoder, TextDecoder, Intl, crypto: globalThis.crypto, Promise,
  setTimeout: nothing, clearTimeout: nothing, setInterval: nothing, clearInterval: nothing, requestAnimationFrame: nothing,
  addEventListener: nothing, scrollTo: nothing, fetch: () => Promise.reject(new Error("no network while building")),
  matchMedia: () => ({ matches: false, addEventListener: nothing }),
  navigator: { userAgent: "build", language: "en" }, history: { pushState: nothing, replaceState: nothing },
  location: { protocol: site.protocol, host: site.host, origin: site.origin, href: siteUrl, pathname: site.pathname, hash: "", search: "" },
  localStorage: { getItem: (k) => k in stored ? stored[k] : null, setItem: (k, v) => { stored[k] = String(v); }, removeItem: (k) => { delete stored[k]; } },
  document: {
    baseURI: siteUrl, title: unescape(/<title>([^<]*)<\/title>/.exec(layout)[1]), body: element(), head: element(), documentElement: element(),
    referrer: "", activeElement: null, addEventListener: nothing, querySelector: () => null, querySelectorAll: () => [],
    createElement: (tag) => tag === "template" ? template() : element(),
    getElementById: (id) => roots[id] || (layout.includes('id="' + id + '"') ? (roots[id] = element()) : null),
  },
};
page.window = page.self = page;
vm.createContext(page);
function unescape(text) { return text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&"); }

/* ---- The rows ---- */

async function rowsOf(model, columns) {
  const all = [];
  for (;;) {
    const url = env.SUPABASE_URL + "/rest/v1/" + model + "?select=" + columns + "&env=eq." + env.DB_ENV + "&order=id&limit=1000&offset=" + all.length;
    const res = await fetch(url, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY } });
    if (!res.ok) throw new Error(model + ": " + res.status + " " + await res.text());
    const rows = await res.json();
    all.push(...rows);
    if (rows.length < 1000) return all;
  }
}

/* ---- One page ---- */

const settle = () => new Promise((done) => setImmediate(done));

// Show a path the way opening it directly would: with no view on yet.
async function show(at) {
  page.location.pathname = site.pathname + at;
  for (const r of page.routes) r.view.visible = false;
  await settle();
  page.applyRoute();
  await settle();
  return page.current.page;
}

function fill(html, built) {
  for (const id of Object.keys(roots)) {
    if (!roots[id].innerHTML) continue;
    const view = page.routes.some((r) => r.view === page[id]);
    const empty = new RegExp('(<([a-z]+)[^>]*\\bid="' + id + '"[^>]*)>\\s*</\\2>');
    if (!empty.test(html)) { if (view) stop('the layout has no empty element with id="' + id + '"'); continue; }
    html = html.replace(empty, (all, open, tag) => open + (view && built ? " data-built" : "") + ">" + roots[id].innerHTML + "</" + tag + ">");
  }
  return html;
}

const robots = hidden ? '<meta name="robots" content="noindex, nofollow">\n    ' : "";
const withHead = (html, tags) => html.replace(/<!-- head-start -->[\s\S]*<!-- head-end -->/, () => robots + tags.replace(/\n/g, "\n    "));
const viewsOf = (html) => html.slice(html.indexOf("<body"));

function write(at, html) {
  // a path comes from the database: only plain slugs may become folders
  if (!/^([a-z0-9]+(-[a-z0-9]+)*\/)*$/.test(at)) stop("'" + at + "' is not an address that can be built");
  fs.mkdirSync(path.join(dist, at), { recursive: true });
  fs.writeFileSync(path.join(dist, at, "index.html"), html);
}

function faults(html, head, tags) {
  const body = viewsOf(html), out = [];
  if (!head.title) out.push("no title");
  if (!head.description) out.push("no description");
  if (!/property="og:image"/.test(tags)) out.push("no picture for previews, and no PAGE_IMAGE");
  const h1 = (body.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) out.push(h1 + " <h1> elements");
  for (const img of body.match(/<img\b[^>]*>/g) || []) if (!/\balt="[^"]+"/.test(img)) out.push("no alt text: " + img);
  return out;
}

/* ---- All of them ---- */

(async () => {
  vm.runInContext(fs.readFileSync(renderJs, "utf8"), page, { filename: "app.js" });
  if (!page.PUBLIC_MODELS || !page.publicPages) stop("the app's script gives no PUBLIC_MODELS or publicPages()");
  if (env.SUPABASE_URL) {
    const models = Object.keys(page.PUBLIC_MODELS);
    const rows = await Promise.all(models.map((m) => rowsOf(m, page.PUBLIC_MODELS[m])));
    models.forEach((m, i) => page.saveLocal(m, rows[i]));
    // an empty answer is more often a wrong setting than an empty site, and would take every page down
    if (!rows.some((r) => r.length) && env.EMPTY !== "yes") stop("the database gave no public rows. If that is right, build with EMPTY=yes");
  }

  const pages = page.publicPages(), titles = new Map(), broken = [];
  for (const p of pages) {
    const head = await show(p.path);
    if (head.noindex || page.current.path !== p.path.replace(/\/$/, "")) { broken.push("/" + p.path + ": its route shows something else"); continue; }
    const tags = page.headTags(p.path, head), html = withHead(fill(layout, true), tags);
    faults(html, head, tags).forEach((f) => broken.push("/" + p.path + ": " + f));
    if (titles.has(head.title)) console.warn("pages: /" + p.path + " and /" + titles.get(head.title) + " have the same title");
    titles.set(head.title, p.path);
    write(p.path, html);
  }
  if (broken.length) stop("\n  " + broken.join("\n  "));

  for (const at of page.PRIVATE_PAGES || []) write(at, withHead(layout, page.headTags(at, { title: page.SITE_TITLE, noindex: true })));

  // no file, no page: GitHub Pages answers 404 with this one
  const lost = await show("404");
  fs.writeFileSync(path.join(dist, "404.html"), withHead(fill(layout, false), page.headTags("404", { ...lost, noindex: true })));

  // GitHub Pages can't redirect. Search engines take an instant refresh as a permanent move.
  const moved = page.oldAddresses ? page.oldAddresses() : [];
  for (const m of moved) {
    const to = page.esc(page.absoluteUrl(m.to));
    write(m.from, '<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="UTF-8">\n' + robots.trim() + '<title>Moved</title>\n<link rel="canonical" href="' + to +
      '">\n<meta http-equiv="refresh" content="0; url=' + page.esc(site.pathname + m.to) + '">\n</head>\n<body><p>This page has <a href="' + page.esc(site.pathname + m.to) + '">moved</a>.</p></body>\n</html>\n');
  }

  if (hidden) {
    fs.writeFileSync(path.join(dist, "robots.txt"), "User-agent: *\nDisallow: /\n");
  } else {
    fs.writeFileSync(path.join(dist, "robots.txt"), "User-agent: *\nAllow: /\nSitemap: " + siteUrl + "sitemap.xml\n");
    fs.writeFileSync(path.join(dist, "sitemap.xml"), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      pages.map((p) => "  <url><loc>" + page.esc(page.absoluteUrl(p.path)) + "</loc>" +
        (p.updated ? "<lastmod>" + new Date(p.updated).toISOString().slice(0, 10) + "</lastmod>" : "") + "</url>\n").join("") + "</urlset>\n");
  }
  console.log("pages: " + pages.length + " pages, " + moved.length + " old addresses");
})().catch((e) => stop(e.stack || e.message));

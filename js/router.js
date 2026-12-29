/* ============================================================
   router.js — an address for every view.

   Paths, under the <base href> the build writes: /base/parts/m3-screw.
   GitHub Pages has no routing, so the build also publishes the page as
   404.html: any deep path loads it and the router reads the path.
   Opened from disk (file://), or with ROUTER_HASH = true, addresses are
   #/parts/m3-screw instead, which need no 404.html and no <base>.

   Declare the views in order; the first that matches wins:

     route("",            listing, function () { listing.cat = null; });
     route("parts/:slug", product, function (p) {
         var row = findBy("products", "slug", p.slug);
         if (!row) return false;              // not found → try the next
         product.current = row.id;
         return row.name;                     // the tab's title
     });
     route("*",           listing);           // anything else
     startRouter();

   Each view is a mount whose template renders "" unless state.visible.
   The router turns one on and the others off.

   Needs: reactivity.js (esc).
   Gives: route, startRouter, go, applyRoute, linkAttrs, hrefFor,
          onRoute, current.
   ============================================================ */

var BASE = new URL(document.baseURI).pathname;
var SITE_TITLE = document.title;
if (typeof ROUTER_HASH === "undefined") var ROUTER_HASH = location.protocol === "file:";

var routes = [];
var routeHooks = [];
var current = { path: "", params: {} };     // what is showing now

function route(pattern, view, enter) {
    routes.push({ parts: pattern.split("/").filter(Boolean), view: view, enter: enter || function () {} });
}

/* Call fn before every view change: close the drawer, the search box… */
function onRoute(fn) { routeHooks.push(fn); }

function hrefFor(path) {
    return ROUTER_HASH ? location.pathname + "#/" + path : BASE + path;
}

/* Attributes for an <a> into the site. The href is real, so new-tab and
   copy-link work; a plain click navigates in place. */
function linkAttrs(path) {
    return 'href="' + esc(hrefFor(path)) + '" data-path="' + esc(path) + '" onclick="return followLink(event, this)"';
}

function followLink(event, link) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button === 1) return true;
    event.preventDefault();
    go(link.getAttribute("data-path"));
    return false;
}

/* Show a path. `replace` leaves no step in the history: go("order/7", true)
   makes Back skip the spent checkout. */
function go(path, replace) {
    var href = hrefFor(path);
    if (href !== location.pathname + location.hash) {
        history[replace ? "replaceState" : "pushState"](null, "", href);
    }
    applyRoute();
    window.scrollTo({ top: 0 });
}

function currentPath() {
    if (ROUTER_HASH) return location.hash.indexOf("#/") === 0 ? location.hash.slice(2) : "";
    var p = location.pathname;
    return (p.indexOf(BASE) === 0 ? p.slice(BASE.length) : p).replace(/^index\.html$/, "");
}

function matchRoute(r, parts) {
    if (r.parts[0] === "*") return {};
    if (r.parts.length !== parts.length) return null;
    var params = {};
    for (var i = 0; i < parts.length; i++) {
        if (r.parts[i].charAt(0) === ":") params[r.parts[i].slice(1)] = parts[i];
        else if (r.parts[i] !== parts[i]) return null;
    }
    return params;
}

/* Show whatever the address names. Runs on start, on go(), and on
   Back/Forward; call it again when data the views need has arrived. */
function applyRoute() {
    var path = currentPath().replace(/^\/+|\/+$/g, "");
    var parts = path.split("/").filter(Boolean).map(function (part) {
        try { return decodeURIComponent(part); } catch (e) { return part; }
    });
    routeHooks.forEach(function (fn) { fn(path); });
    for (var i = 0; i < routes.length; i++) {
        var params = matchRoute(routes[i], parts);
        if (!params) continue;
        var title = routes[i].enter(params);
        if (title === false) continue;
        current = { path: path, params: params };
        routes.forEach(function (r) { if (r.view !== routes[i].view) r.view.visible = false; });
        routes[i].view.visible = true;
        document.title = title ? title + " — " + SITE_TITLE : SITE_TITLE;
        return;
    }
}

function startRouter() {
    window.addEventListener("popstate", applyRoute);
    applyRoute();
}
